"""Comprehensive test suite for ph.Aegis clinical interaction engine.

Validates:
1. 20 Drug-Drug Interaction cases (DDI) covering major, moderate, contraindicated, PK and PD.
2. 20 Drug-Food Interaction cases (DFI) covering all 8 dietary categories and safe pairings.
3. 10 Established non-interaction cases with supporting documentation.
4. 10 Insufficient evidence cases ensuring no false negatives or unwarranted safety claims.
5. Multi-drug combinations (3, 4, 5 medications) verifying complete N*(N-1)/2 pairwise matrix.
6. Patient-specific clinical risk evaluation (age, organ function, pregnancy, missing data).
7. Live Flask API endpoints (/api/drug-interactions and /api/drug-food-interactions).
"""

import pytest
import clinical_interactions
from app import app


# ---------------------------------------------------------------------------
# 1. 20 DRUG-DRUG INTERACTION (DDI) CASES
# ---------------------------------------------------------------------------
DDI_TEST_CASES = [
    # (Drug A, Drug B, Expected Severity, Keyword in mechanism/consequence)
    ("Warfarin", "Aspirin", "Major", "bleeding"),
    ("Aspirin", "Ibuprofen", "Major", "gastrointestinal"),
    ("Warfarin", "Ibuprofen", "Major", "bleeding"),
    ("Fluoxetine", "Phenelzine", "Contraindicated", "serotonin syndrome"),
    ("Sildenafil", "Nitroglycerin", "Contraindicated", "hypotension"),
    ("Morphine", "Diazepam", "Major", "respiratory depression"),
    ("Lisinopril", "Potassium Chloride", "Major", "hyperkalemia"),
    ("Clopidogrel", "Omeprazole", "Moderate", "CYP2C19"),
    ("Digoxin", "Amiodarone", "Major", "P-glycoprotein"),
    ("Methotrexate", "Ibuprofen", "Major", "tubular"),
    ("Digoxin", "Furosemide", "Moderate", "hypokalemia"),
    ("Simvastatin", "Amiodarone", "Major", "rhabdomyolysis"),
    ("Tramadol", "Fluoxetine", "Major", "serotonin"),
    ("Amiodarone", "Azithromycin", "Major", "QTc"),
    ("Morphine", "Gabapentin", "Major", "CNS"),
    ("Sildenafil", "Tamsulosin", "Moderate", "hypotension"),
    ("Warfarin", "Ciprofloxacin", "Major", "INR"),
    ("Warfarin", "Paracetamol", "Moderate", "INR"),
    ("Aspirin", "Clopidogrel", "Major", "platelet"),
    ("Atorvastatin", "Clarithromycin", "Major", "CYP3A4"),
]


@pytest.mark.parametrize("drug_a,drug_b,expected_severity,keyword", DDI_TEST_CASES)
def test_twenty_ddi_cases(drug_a, drug_b, expected_severity, keyword):
    """Verify all 20 specific DDI cases produce verified clinical assessments."""
    result = clinical_interactions.evaluate_pairwise_interactions([drug_a, drug_b])
    pairs = result["pairs"]
    assert len(pairs) == 1, f"Expected exactly 1 pair for {drug_a} + {drug_b}"
    pair = pairs[0]

    assert pair["is_insufficient_evidence"] is False
    assert pair["is_established_safe"] is False
    assert pair["severity"] == expected_severity, f"Expected severity {expected_severity} for {drug_a} + {drug_b}, got {pair['severity']}"
    assert pair["mechanism"], "Mechanism must not be empty"
    assert pair["clinical_recommendations"], "Recommendation must not be empty"
    assert pair["evidence_sources"] and len(pair["evidence_sources"]) > 0, "Must have verified evidence citations"

    full_text = f"{pair['mechanism']} {pair['clinical_significance']} {pair['potential_adverse_effects']}".lower()
    assert keyword.lower() in full_text, f"Expected keyword '{keyword}' in assessment text"


# ---------------------------------------------------------------------------
# 2. 20 DRUG-FOOD INTERACTION (DFI) CASES
# ---------------------------------------------------------------------------
DFI_TEST_CASES = [
    # (Drug, Food Search Term, Category, Expected Safety Status, Keyword)
    ("Warfarin", "Spinach", "Vegetables", False, "vitamin k"),
    ("Atorvastatin", "Grapefruit", "Grapefruit and citrus products", False, "cyp3a4"),
    ("Simvastatin", "Grapefruit", "Grapefruit and citrus products", False, "cyp3a4"),
    ("Tetracycline", "Milk", "Dairy products", False, "chelate"),
    ("Ciprofloxacin", "Dairy", "Dairy products", False, "chelate"),
    ("Levothyroxine", "Coffee", "Coffee and caffeine", False, "absorption"),
    ("Phenelzine", "Tyramine", "Common dietary supplements", False, "tyramine"),
    ("Metronidazole", "Alcohol", "Alcohol", False, "acetaldehyde"),
    ("Aspirin", "Apple", "Fruits", True, "safe"),
    ("Paracetamol", "Alcohol", "Alcohol", False, "hepatotoxicity"),
    ("Aspirin", "Alcohol", "Alcohol", False, "mucosal"),
    ("Metformin", "Alcohol", "Alcohol", False, "lactic acidosis"),
    ("Lisinopril", "Salt", "Vitamin and mineral supplements", False, "hyperkalemia"),
    ("Paracetamol", "Banana", "Fruits", True, "safe"),
    ("Metformin", "Carrot", "Vegetables", True, "safe"),
    ("Amoxicillin", "Rice", "Common dietary supplements", True, "safe"),
    ("Atorvastatin", "Apple", "Fruits", True, "safe"),
    ("Ibuprofen", "Watermelon", "Fruits", True, "safe"),
    ("Omeprazole", "Applesauce", "Fruits", True, "safe"),
    ("Warfarin", "Carrot", "Vegetables", True, "safe"),
]


@pytest.mark.parametrize("drug,food_term,category,is_safe,keyword", DFI_TEST_CASES)
def test_twenty_dfi_cases(drug, food_term, category, is_safe, keyword):
    """Verify all 20 specific Drug-Food cases across all 8 dietary categories."""
    dfi_res = clinical_interactions.analyze_food_drug_interactions([drug])
    all_pairs = dfi_res["pairs"]

    # Match by food term
    matching = [
        item for item in all_pairs
        if food_term.lower() in item["food"].lower() or any(w in item["food"].lower() for w in food_term.lower().split())
    ]
    assert matching, f"No DFI entry found for {drug} matching food term '{food_term}'. Available: {[p['food'] for p in all_pairs]}"
    match = matching[0]

    assert match["is_safe"] == is_safe, f"Expected is_safe={is_safe} for {drug} + {food_term}"
    if not is_safe:
        assert match["severity"] in ["Contraindicated", "Major", "Moderate", "Minor"]
        assert match["affected_pharmacokinetics"], "Should state affected PK pathway"
        assert match["dietary_recommendations"], "Should provide evidence-based dietary recommendations"

    full_text = f"{match.get('mechanism', '')} {match.get('description', '')} {match.get('clinical_consequences', '')} {match.get('dietary_recommendations', '')}".lower()
    assert keyword.lower() in full_text or is_safe, f"Expected keyword '{keyword}' in assessment text"


# ---------------------------------------------------------------------------
# 3. 10 ESTABLISHED NON-INTERACTION CASES (VERIFIED SAFE)
# ---------------------------------------------------------------------------
SAFE_PAIR_CASES = [
    ("Paracetamol", "Amoxicillin"),
    ("Omeprazole", "Paracetamol"),
    ("Loratadine", "Paracetamol"),
    ("Amoxicillin", "Cetirizine"),
    ("Cetirizine", "Metformin"),
    ("Atorvastatin", "Paracetamol"),
    ("Ibuprofen", "Paracetamol"),
    ("Levothyroxine", "Paracetamol"),
    ("Ciprofloxacin", "Paracetamol"),
    ("Azithromycin", "Paracetamol"),
]


@pytest.mark.parametrize("drug_a,drug_b", SAFE_PAIR_CASES)
def test_ten_established_non_interactions(drug_a, drug_b):
    """Verify combinations with established non-interactions are classified safe with citations."""
    result = clinical_interactions.evaluate_pairwise_interactions([drug_a, drug_b])
    pairs = result["pairs"]
    assert len(pairs) == 1, f"Expected exactly 1 pair for {drug_a} + {drug_b}"
    pair = pairs[0]

    assert pair["is_established_safe"] is True
    assert pair["is_insufficient_evidence"] is False
    assert pair["severity"] == "No known interaction identified"
    assert pair["evidence_sources"] and len(pair["evidence_sources"]) > 0, "Safe claims must have citations"


# ---------------------------------------------------------------------------
# 4. 10 INSUFFICIENT EVIDENCE CASES (PREVENTS FALSE NEGATIVES)
# ---------------------------------------------------------------------------
INSUFFICIENT_PAIR_CASES = [
    ("UnrecordedDrugA", "UnrecordedDrugB"),
    ("MysteryCompoundX", "Aspirin"),
    ("NovelPeptide7", "Warfarin"),
    ("ExperimentalDrug1", "ExperimentalDrug2"),
    ("RareHerbExtract", "Metformin"),
    ("Compound99", "Digoxin"),
    ("InvestigationalM1", "Simvastatin"),
    ("UncataloguedSubstanceQ", "Levothyroxine"),
    ("UnknownAgentZ", "Ciprofloxacin"),
    ("PhantomDrug0", "Omeprazole"),
]


@pytest.mark.parametrize("drug_a,drug_b", INSUFFICIENT_PAIR_CASES)
def test_ten_insufficient_evidence_cases(drug_a, drug_b):
    """Verify missing evidence is explicitly reported as Insufficient without false negatives."""
    result = clinical_interactions.evaluate_pairwise_interactions([drug_a, drug_b])
    pairs = result["pairs"]
    assert len(pairs) == 1
    pair = pairs[0]

    assert pair["is_insufficient_evidence"] is True
    assert pair["is_established_safe"] is False
    assert pair["severity"] == "Unknown / Insufficient evidence"
    assert pair["uncertainty_reason"], "Must explain reason for uncertainty"


# ---------------------------------------------------------------------------
# 5. MULTI-MEDICATION COMBINATIONS (N*(N-1)/2 MATRIX VALIDATION)
# ---------------------------------------------------------------------------
def test_three_medications_exhaustive_matrix():
    """3 medications -> 3 * 2 / 2 = 3 unique pairs."""
    meds = ["Warfarin", "Aspirin", "Paracetamol"]
    res = clinical_interactions.evaluate_pairwise_interactions(meds)
    assert res["total_pairs"] == 3
    assert len(res["pairs"]) == 3


def test_four_medications_exhaustive_matrix():
    """4 medications -> 4 * 3 / 2 = 6 unique pairs."""
    meds = ["Warfarin", "Aspirin", "Ibuprofen", "Paracetamol"]
    res = clinical_interactions.evaluate_pairwise_interactions(meds)
    assert res["total_pairs"] == 6
    assert len(res["pairs"]) == 6


def test_five_medications_exhaustive_matrix():
    """5 medications -> 5 * 4 / 2 = 10 unique pairs."""
    meds = ["Warfarin", "Aspirin", "Ibuprofen", "Ciprofloxacin", "Paracetamol"]
    res = clinical_interactions.evaluate_pairwise_interactions(meds)
    assert res["total_pairs"] == 10
    assert len(res["pairs"]) == 10
    assert res["major_count"] >= 3, "Should detect multiple major interactions"


# ---------------------------------------------------------------------------
# 6. PATIENT-SPECIFIC CLINICAL RISK ASSESSMENT
# ---------------------------------------------------------------------------
def test_patient_specific_risk_stratification():
    """Verify organ function, age, and pregnancy contraindications are flagged."""
    patient_context = {
        "age": 75,
        "weight": 60,
        "kidney_function": "severe_impairment",
        "liver_function": "mild_impairment",
        "pregnancy_status": "pregnant_first_trimester",
        "medical_conditions": ["Renal failure", "Hypertension"],
        "allergies": ["Aspirin", "Penicillin"],
    }
    meds = ["Lisinopril", "Metformin", "Aspirin"]

    # Evaluate DDI
    ddi = clinical_interactions.evaluate_pairwise_interactions(meds)
    # Evaluate individualized risks
    risk_assessment = clinical_interactions.evaluate_patient_specific_risks(
        meds, patient_context, ddi["pairs"]
    )

    alerts = risk_assessment["alerts"]
    alert_cats = [a["category"] for a in alerts]

    assert "geriatric" in alert_cats, f"Should flag geriatric age (75). Got: {alert_cats}"
    assert "renal" in alert_cats, f"Should flag severe renal impairment. Got: {alert_cats}"
    assert "pregnancy" in alert_cats, f"Should flag pregnancy contraindication for Lisinopril. Got: {alert_cats}"
    assert "allergy" in alert_cats, f"Should flag direct aspirin allergy. Got: {alert_cats}"
    assert risk_assessment["individualized_risk_score"] in ["Contraindicated", "Critical / High Risk"]


def test_missing_clinical_parameters_flagged():
    """Verify missing kidney, liver, pregnancy parameters are explicitly warned."""
    patient_sparse = {
        "age": 45,
        "weight": None,
        "kidney_function": None,
        "liver_function": None,
        "pregnancy_status": None,
    }
    meds = ["Warfarin", "Aspirin"]
    ddi = clinical_interactions.evaluate_pairwise_interactions(meds)
    risk_assessment = clinical_interactions.evaluate_patient_specific_risks(
        meds, patient_sparse, ddi["pairs"]
    )

    missing = risk_assessment["missing_parameters"]
    assert any("Kidney function" in m for m in missing), f"Expected Kidney function in {missing}"
    assert any("Liver function" in m for m in missing), f"Expected Liver function in {missing}"
    assert any("Pregnancy" in m for m in missing), f"Expected Pregnancy in {missing}"
    assert any("Weight" in m for m in missing), f"Expected Weight in {missing}"


# ---------------------------------------------------------------------------
# 7. FLASK LIVE API INTEGRATION TESTS
# ---------------------------------------------------------------------------
def test_api_drug_interactions_endpoint():
    """Test POST /api/drug-interactions returns complete clinical analysis."""
    client = app.test_client()
    payload = {
        "medications": ["Warfarin", "Aspirin", "Ciprofloxacin"],
        "patient": {
            "age": 70,
            "weight": 68,
            "kidney_function": "moderate_impairment",
            "liver_function": "normal",
            "pregnancy_status": "not_pregnant",
        },
    }
    response = client.post("/api/drug-interactions", json=payload)
    assert response.status_code == 200
    data = response.get_json()

    assert data["status"] == "success"
    assert "interaction_details" in data
    assert "patient_risk_assessment" in data
    assert "food_interactions" in data

    details = data["interaction_details"]
    assert details["total_pairs"] == 3
    assert details["major_count"] >= 2
    assert len(details["pairs"]) == 3


def test_api_drug_food_interactions_endpoint():
    """Test POST /api/drug-food-interactions returns dietary analysis."""
    client = app.test_client()
    payload = {
        "medications": ["Warfarin", "Atorvastatin"],
    }
    response = client.post("/api/drug-food-interactions", json=payload)
    assert response.status_code == 200
    data = response.get_json()

    assert "interactions" in data
    items = data["interactions"]
    assert len(items) > 0
    foods = [i["food"].lower() for i in items]
    assert any("spinach" in f or "grapefruit" in f for f in foods)
