import logging
import os
import sqlite3
import tempfile
import unittest
from contextlib import closing
from unittest.mock import patch

import app as phaegis
from ml_models import PharmaceuticalDataPreprocessor, PharmaceuticalRiskDetector


class Phase3WorkflowTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.db_path = os.path.join(self.temp.name, "workflows.sqlite3")
        self.orig_workflow_db = phaegis.WORKFLOW_DB_PATH
        phaegis.WORKFLOW_DB_PATH = self.db_path
        phaegis.initialize_workflow_database(self.db_path)
        self.client = phaegis.app.test_client()

    def tearDown(self):
        phaegis.WORKFLOW_DB_PATH = self.orig_workflow_db
        self.temp.cleanup()

    def test_duplicate_medicines_produce_one_pair_and_no_invented_severity(self):
        result = phaegis.build_interaction_match_details(
            ["Warfarin (Coumadin)", "Ibuprofen (Brufen)", "Warfarin (Coumadin)"],
            phaegis.state.drugs_db,
            logging.getLogger("phase3-test"),
        )
        self.assertEqual(len(result["pairs"]), 1)
        self.assertIn(result["severity"], ("Major", "Unspecified"))
        self.assertIn(result["pairs"][0]["severity"], ("Major", "Unspecified"))
        self.assertIn("ph.Aegis", result["pairs"][0]["source"])

    def test_missing_drug_interaction_data_is_not_a_no_interaction_result(self):
        result = phaegis.build_interaction_match_details(["Known", "Missing data"], {"Known": {"interactions": []}, "Missing data": {}}, logging.getLogger("phase3-test"))
        self.assertEqual(result["data_status"], "insufficient_data")
        self.assertIn("does not establish safety", result["summary"])

    def test_food_interaction_empty_and_approved_provenance_paths(self):
        empty = phaegis.analyze_food_interactions(["UncataloguedDrugFixture"], self.db_path)
        self.assertEqual(empty["status"], "insufficient_data")
        self.assertIn("Insufficient verified", empty["message"])
        with closing(sqlite3.connect(self.db_path)) as connection:
            connection.execute("INSERT INTO verified_food_interactions (drug_key, food_key, severity, description, precaution, source_title, source_authority, source_url, source_page, approved) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)", ("UncataloguedDrugFixture", "Synthetic fixture food", "Not rated", "Synthetic test fixture, not clinical evidence", "For software testing only", "Synthetic fixture", "Test fixture", "https://example.invalid/fixture", "1"))
            connection.commit()
        result = phaegis.analyze_food_interactions(["UncataloguedDrugFixture"], self.db_path)
        self.assertEqual(result["status"], "verified_matches")
        self.assertEqual(result["pairs"][0]["source"]["authority"], "Test fixture")

    def test_unknown_medication_stays_pending_and_requires_verified_review(self):
        with patch.object(phaegis, "WORKFLOW_DB_PATH", self.db_path), patch.dict(os.environ, {"PHAEGIS_REVIEW_TOKEN": "test-review-token"}):
            response = self.client.post("/api/medication-research", json={"name": "Unknown brand fixture", "identifier": "QR-UNKNOWN-1"})
            self.assertEqual(response.status_code, 202)
            record_id = response.json["id"]
            self.assertEqual(response.json["sources"], [])
            headers = {"X-Review-Token": "test-review-token"}
            early_approval = self.client.post(f"/api/medication-research/{record_id}/review", json={"action": "approve", "reviewer": "Test pharmacist"}, headers=headers)
            self.assertEqual(early_approval.status_code, 422)
            edit = self.client.patch(f"/api/medication-research/{record_id}", headers=headers, json={"reviewer": "Test pharmacist", "record": {"name": "Phase3 Test Drug", "active_ingredient": "Fixture ingredient", "strength": "10 mg", "dosage_form": "Tablet", "manufacturer": "Fixture manufacturer"}, "sources": [{"title": "Synthetic software test reference", "authority": "Test fixture only", "url": "https://example.invalid/fixture", "page": "1"}]})
            self.assertEqual(edit.status_code, 200)
            approved = self.client.post(f"/api/medication-research/{record_id}/review", json={"action": "approve", "reviewer": "Test pharmacist"}, headers=headers)
            self.assertEqual(approved.status_code, 200)
            self.assertIn("Phase3 Test Drug", phaegis.state.drugs_db)
            self.assertIsNone(phaegis.state.drugs_db["Phase3 Test Drug"]["interactions"])
            phaegis.state.drugs_db.pop("Phase3 Test Drug", None)

    def test_review_mutations_fail_closed_without_server_credential(self):
        with patch.object(phaegis, "WORKFLOW_DB_PATH", self.db_path), patch.dict(os.environ, {}, clear=True):
            create = self.client.post("/api/medication-research", json={"name": "Needs review"})
            response = self.client.post(f"/api/medication-research/{create.json['id']}/review", json={"action": "reject", "reviewer": "Reviewer"})
            self.assertEqual(response.status_code, 403)

    def test_review_queue_rejects_invalid_fields_and_unknown_entry(self):
        with patch.object(phaegis, "WORKFLOW_DB_PATH", self.db_path):
            self.assertEqual(self.client.post("/api/medication-research", json={}).status_code, 400)
            self.assertEqual(self.client.get("/api/medication-research?status=other").status_code, 400)

    def test_food_api_returns_insufficient_not_safe_for_known_medication(self):
        with patch.object(phaegis, "WORKFLOW_DB_PATH", self.db_path):
            response = self.client.post("/api/drug-food-interactions", json={"medications": ["Warfarin (Coumadin)"]})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["status"], "insufficient_data")
        self.assertEqual(response.json["pairs"], [])

    def test_model_is_not_presented_as_clinically_enabled(self):
        result = phaegis.build_ml_status(phaegis.state.risk_detector, phaegis.state.ml_enabled, phaegis.state.drugs_db, logging.getLogger("phase3-test"))
        self.assertFalse(result["ml_enabled"])
        self.assertEqual(result["validation_status"], "not_clinically_validated")
        self.assertNotIn("predictions", result)

    def test_saved_random_forest_prediction_is_structured_but_not_clinical_claim(self):
        detector = phaegis.state.risk_detector
        self.assertIsNotNone(detector)
        self.assertTrue(detector.is_trained)
        predictions = detector.predict_risk(phaegis.state.drugs_db)
        self.assertEqual(predictions["total_drugs"], len(phaegis.state.drugs_db))
        self.assertIn("risk_probability", predictions["predictions"][0])
        frame = detector.preprocessor.preprocess_drugs_data(phaegis.state.drugs_db)
        reordered = frame[["drug_name", *reversed([name for name in frame.columns if name != "drug_name"])]]
        self.assertEqual(detector.preprocessor.transform(reordered).shape[1], len(detector.preprocessor.feature_names))
        self.assertIsNone(detector.preprocessor.transform(reordered.drop(columns=["interaction_count"])))
        with tempfile.TemporaryDirectory() as missing:
            self.assertFalse(PharmaceuticalRiskDetector().load_model(os.path.join(missing, "missing.joblib")))

    def test_qwen_success_empty_and_unavailable_handling(self):
        import ollama
        with patch.object(ollama, "list", return_value={"models": [{"name": phaegis.MODEL_NAME, "size": 1}]}), patch.object(ollama, "chat", return_value={"message": {"content": "Supported explanation."}}):
            self.assertEqual(phaegis.query_llm("structured prompt", logging.getLogger("phase3-test")), "Supported explanation.")
        with patch.object(ollama, "list", return_value={"models": [{"name": phaegis.MODEL_NAME, "size": 1}]}), patch.object(ollama, "chat", return_value={"message": {"content": ""}}):
            self.assertEqual(phaegis.query_llm("structured prompt", logging.getLogger("phase3-test")), "")
        with patch.object(ollama, "list", return_value={"models": [{"name": phaegis.MODEL_NAME, "size": 1}]}), patch.object(ollama, "chat", side_effect=TimeoutError("model timeout")):
            with self.assertRaises(RuntimeError):
                phaegis.query_llm("structured prompt", logging.getLogger("phase3-test"))

    def test_analysis_validates_range_deduplicates_and_includes_limitation_fields(self):
        meds = ["Warfarin (Coumadin)", "Ibuprofen (Brufen)"]
        with patch.object(phaegis, "query_llm", return_value="Clinical explanation fixture."):
            response = self.client.post("/api/analyze", json={"patient_id": "P-1", "patient_name": "Test", "age": 33, "weight": 68, "medications": meds + meds[:1]})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json["patient"]["medications"]), 2)
        self.assertEqual(response.json["risk_assessment"]["prediction"], None)
        self.assertIn(response.json["food_interactions"]["status"], ("verified_matches", "insufficient_data"))
        invalid = self.client.post("/api/analyze", json={"patient_id": "P-2", "patient_name": "Test", "age": 140, "weight": 68, "medications": meds})
        self.assertEqual(invalid.status_code, 400)

    def test_unknown_qr_creates_research_queue_entry_without_fake_sources(self):
        with patch.object(phaegis, "WORKFLOW_DB_PATH", self.db_path):
            response = self.client.post("/api/medication-research", json={"name": "Unknown QR product", "identifier": "QR-EXAMPLE-4"})
        self.assertEqual(response.status_code, 202)
        self.assertEqual(response.json["sources"], [])
        self.assertEqual(response.json["status"], "pending_review")
        self.assertIn("no verified source research", response.json["message"].lower())


if __name__ == "__main__":
    unittest.main()
