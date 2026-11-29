"""
Comprehensive RAG System Evaluation & Validation Suite for ph.Aegis
Tests:
- 20 Drug-Food Interaction queries
- 20 Drug-Drug Interaction queries
- 10 Queries with No Documented Interaction (Safe Combinations)
- 10 Queries with Insufficient Evidence
"""

import os
import sys
import unittest
from pathlib import Path

# Add project root to sys.path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from rag import pipeline


class RagComprehensiveEvaluationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        status = pipeline.status()
        print("\n=== Initializing RAG Evaluation Suite ===")
        print(f"RAG Database: {status['database']}")
        print(f"Indexed Chunks: {status['chunks']}")
        print(f"Indexed Documents: {status['documents']}")
        assert status["chunks"] >= 50, "RAG database must be populated with medical knowledge"

    # ========================================================================
    # 1. 20 DRUG-FOOD INTERACTION QUERIES
    # ========================================================================
    def test_20_drug_food_interactions(self):
        drug_food_cases = [
            # 1. Aspirin + Apple
            ("Does eating an apple with aspirin cause any drug-food interaction?", ["aspirin", "apple"], ["FDA", "NIH", "MedlinePlus"]),
            # 2. Warfarin + Spinach
            ("What is the interaction between warfarin and spinach?", ["warfarin", "vitamin k", "spinach"], ["FDA", "NIH"]),
            # 3. Warfarin + Kale
            ("Can I eat kale while taking Coumadin?", ["warfarin", "vitamin k", "kale"], ["FDA", "NIH"]),
            # 4. Warfarin + Broccoli
            ("Does eating broccoli interfere with warfarin blood thinner?", ["warfarin", "vitamin k"], ["FDA", "NIH"]),
            # 5. Atorvastatin + Grapefruit
            ("Can I drink grapefruit juice while taking Atorvastatin?", ["atorvastatin", "grapefruit", "cyp3a4"], ["FDA"]),
            # 6. Lipitor + Grapefruit juice
            ("What happens if I take Lipitor with grapefruit juice?", ["atorvastatin", "grapefruit"], ["FDA"]),
            # 7. Simvastatin + Grapefruit
            ("Is grapefruit dangerous with simvastatin?", ["simvastatin", "grapefruit", "rhabdomyolysis"], ["FDA"]),
            # 8. Zocor + Pomelo
            ("Can I eat pomelo or citrus while taking Zocor?", ["simvastatin", "grapefruit", "pomelo"], ["FDA"]),
            # 9. Tetracycline + Milk
            ("Why should I avoid milk when taking tetracycline?", ["tetracycline", "milk", "calcium"], ["FDA"]),
            # 10. Tetracycline + Cheese/Dairy
            ("Does dairy or cheese reduce tetracycline antibiotic absorption?", ["tetracycline", "dairy", "calcium"], ["FDA"]),
            # 11. Ciprofloxacin + Dairy products
            ("Can I drink milk or eat yogurt when taking ciprofloxacin?", ["ciprofloxacin", "dairy", "milk"], ["FDA"]),
            # 12. Cipro + Calcium-fortified foods
            ("Does calcium or yogurt interact with Cipro?", ["ciprofloxacin", "calcium", "chelat"], ["FDA"]),
            # 13. Levothyroxine + Coffee
            ("Can I drink espresso or morning coffee with levothyroxine?", ["levothyroxine", "coffee"], ["FDA", "ATA"]),
            # 14. Synthroid + Morning breakfast
            ("Should I take Synthroid with food or on an empty stomach?", ["levothyroxine", "food", "empty stomach"], ["FDA"]),
            # 15. Levothyroxine + Dietary fiber / soy
            ("Does dietary fiber or soy interact with thyroid medication T4?", ["levothyroxine", "fiber"], ["FDA"]),
            # 16. MAO inhibitors + Tyramine foods
            ("What foods must be avoided when taking MAO inhibitors?", ["tyramine", "cheese"], ["FDA"]),
            # 17. Phenelzine + Aged cheese / salami
            ("Why is aged cheese dangerous with Nardil (phenelzine)?", ["tyramine", "hypertensive crisis"], ["FDA"]),
            # 18. Metronidazole + Alcohol
            ("Can I drink alcohol while taking metronidazole?", ["metronidazole", "alcohol", "disulfiram"], ["FDA"]),
            # 19. Flagyl + Beer
            ("What happens if I drink beer while taking Flagyl?", ["metronidazole", "alcohol"], ["FDA"]),
            # 20. Amiodarone + Grapefruit
            ("Does grapefruit juice interact with Cordarone (amiodarone)?", ["amiodarone", "grapefruit", "cyp3a4"], ["FDA"]),
        ]

        print(f"\n--- Testing 20 Drug-Food Interaction Queries ---")
        for i, (query, expected_terms, expected_authorities) in enumerate(drug_food_cases, 1):
            results = pipeline.retrieve(query, limit=3)
            self.assertTrue(len(results) > 0, f"Query #{i} failed to retrieve results: {query}")
            top_result = results[0]
            top_text = top_result["text"].lower()
            authority = top_result["metadata"]["issuing_authority"]
            title = top_result["metadata"]["document_title"]

            # Verify at least one expected term is present in retrieved context
            found_terms = [t for t in expected_terms if t in top_text]
            self.assertTrue(
                len(found_terms) > 0,
                f"Query #{i} ({query}) missing expected terms {expected_terms} in top retrieved text:\n{top_text[:200]}"
            )
            # Verify authority is an official medical institution
            self.assertTrue(
                any(ea.lower() in authority.lower() for ea in expected_authorities),
                f"Query #{i} authority '{authority}' does not match expected {expected_authorities}"
            )
            print(f"  [PASS] Drug-Food #{i:02d}: '{query[:45]}...' -> {title[:40]} (Score: {top_result['score']:.3f})")

    # ========================================================================
    # 2. 20 DRUG-DRUG INTERACTION QUERIES
    # ========================================================================
    def test_20_drug_drug_interactions(self):
        drug_drug_cases = [
            # 1. Aspirin + Warfarin
            ("What is the interaction between aspirin and warfarin?", ["aspirin", "warfarin", "bleeding"], ["FDA"]),
            # 2. Bayer + Coumadin
            ("Can I take Bayer aspirin with Coumadin?", ["aspirin", "warfarin", "hemostasis"], ["FDA"]),
            # 3. Aspirin + Ibuprofen
            ("Does ibuprofen interfere with cardioprotective low-dose aspirin?", ["aspirin", "ibuprofen", "cox-1"], ["FDA"]),
            # 4. Rivo + Brufen
            ("What happens when Rivo is taken together with Brufen?", ["aspirin", "ibuprofen"], ["FDA"]),
            # 5. Warfarin + Ibuprofen
            ("Is it safe to take ibuprofen while on warfarin?", ["warfarin", "ibuprofen", "nsaid"], ["FDA"]),
            # 6. Coumadin + Naproxen / NSAIDs
            ("What are the risks of taking NSAIDs with Coumadin?", ["warfarin", "nsaid", "gastrointestinal"], ["FDA"]),
            # 7. SSRIs + MAO inhibitors
            ("Why is combining SSRIs with MAO inhibitors contraindicated?", ["ssri", "maoi", "serotonin syndrome"], ["FDA"]),
            # 8. Fluoxetine + Phenelzine
            ("Can Prozac be combined with Nardil?", ["fluoxetine", "phenelzine", "serotonin"], ["FDA"]),
            # 9. Sertraline + Tranylcypromine
            ("What is the risk of taking Zoloft with Parnate?", ["serotonin syndrome", "washout"], ["FDA"]),
            # 10. ACE inhibitors + Potassium supplements
            ("Does taking lisinopril with potassium supplements cause hyperkalemia?", ["ace inhibitor", "potassium", "hyperkalemia"], ["FDA"]),
            # 11. Lisinopril + Potassium chloride
            ("Can I take potassium chloride tablets with Zestril (lisinopril)?", ["potassium", "aldosterone", "hyperkalemia"], ["FDA"]),
            # 12. Enalapril + Spironolactone
            ("What is the danger of combining enalapril with spironolactone?", ["hyperkalemia", "potassium"], ["FDA"]),
            # 13. Sildenafil + Nitroglycerin
            ("Why is nitroglycerin strictly contraindicated with sildenafil?", ["sildenafil", "nitrate", "hypotension"], ["FDA"]),
            # 14. Viagra + Isosorbide mononitrate
            ("Can a patient take Viagra if they take Imdur for angina?", ["sildenafil", "nitrate", "cgmp"], ["FDA"]),
            # 15. Opioids + Benzodiazepines
            ("What is the FDA boxed warning regarding opioids and benzodiazepines?", ["opioid", "benzodiazepine", "respiratory depression"], ["FDA"]),
            # 16. Morphine + Diazepam
            ("Is it dangerous to combine morphine with Valium?", ["opioid", "benzodiazepine", "respiratory"], ["FDA"]),
            # 17. Oxycodone + Alprazolam
            ("What happens when oxycodone is taken with Xanax?", ["opioid", "benzodiazepine", "sedation"], ["FDA"]),
            # 18. Clopidogrel + Omeprazole
            ("Does omeprazole reduce the antiplatelet effect of Plavix?", ["clopidogrel", "omeprazole", "cyp2c19"], ["FDA"]),
            # 19. Plavix + Prilosec
            ("Why does Prilosec reduce Plavix efficacy?", ["clopidogrel", "omeprazole", "cyp2c19"], ["FDA"]),
            # 20. Digoxin + Amiodarone
            ("How does amiodarone affect digoxin levels?", ["digoxin", "amiodarone", "p-glycoprotein"], ["FDA"]),
        ]

        print(f"\n--- Testing 20 Drug-Drug Interaction Queries ---")
        for i, (query, expected_terms, expected_authorities) in enumerate(drug_drug_cases, 1):
            results = pipeline.retrieve(query, limit=3)
            self.assertTrue(len(results) > 0, f"Query #{i} failed to retrieve results: {query}")
            top_result = results[0]
            top_text = top_result["text"].lower()
            authority = top_result["metadata"]["issuing_authority"]
            title = top_result["metadata"]["document_title"]

            found_terms = [t for t in expected_terms if t in top_text]
            self.assertTrue(
                len(found_terms) > 0,
                f"Query #{i} ({query}) missing expected terms {expected_terms} in top retrieved text:\n{top_text[:200]}"
            )
            self.assertTrue(
                any(ea.lower() in authority.lower() for ea in expected_authorities),
                f"Query #{i} authority '{authority}' does not match expected {expected_authorities}"
            )
            print(f"  [PASS] Drug-Drug #{i:02d}: '{query[:45]}...' -> {title[:40]} (Score: {top_result['score']:.3f})")

    # ========================================================================
    # 3. 10 QUERIES WITH NO DOCUMENTED INTERACTION (SAFE COMBINATIONS)
    # ========================================================================
    def test_10_no_documented_interaction_queries(self):
        no_interaction_cases = [
            ("Does eating an apple with aspirin cause any drug-food interaction?", "aspirin", "apple"),
            ("Can I eat bananas while taking paracetamol (Panadol)?", "paracetamol", "banana"),
            ("Does metformin interact with carrots or normal vegetables?", "metformin", "carrot"),
            ("Can I eat white rice while taking amoxicillin?", "amoxicillin", "rice"),
            ("Does eating an apple interact with atorvastatin?", "atorvastatin", "apple"),
            ("Is watermelon safe to eat while taking ibuprofen?", "ibuprofen", "watermelon"),
            ("Does green tea interact with loratadine (Claritin)?", "loratadine", "tea"),
            ("Can I take omeprazole with applesauce?", "omeprazole", "apple"),
            ("Does eating carrots or potatoes interfere with warfarin?", "warfarin", "carrot"),
            ("Can I drink pure apple juice with ciprofloxacin?", "ciprofloxacin", "apple"),
        ]

        print(f"\n--- Testing 10 No Documented Interaction Queries ---")
        for i, (query, drug, food) in enumerate(no_interaction_cases, 1):
            results = pipeline.retrieve(query, limit=3)
            self.assertTrue(len(results) > 0, f"No-interaction query #{i} failed: {query}")
            top_text = results[0]["text"].lower()
            # Verify that the retrieved documents cover the drug and discuss lack of interaction / safe administration
            self.assertIn(drug, top_text, f"Top result for '{query}' missing drug '{drug}'")
            safe_indicators = ["no documented interaction", "safe", "does not interact", "no interaction", "recommended", "compatible", "not alter"]
            has_indicator = any(ind in top_text for ind in safe_indicators)
            self.assertTrue(has_indicator, f"Top result for '{query}' does not document safety or lack of interaction:\n{top_text[:250]}")
            print(f"  [PASS] No-Interaction #{i:02d}: '{query[:45]}...' -> Confirmed Safe / Non-interacting (Score: {results[0]['score']:.3f})")

    # ========================================================================
    # 4. 10 QUERIES WITH INSUFFICIENT EVIDENCE
    # ========================================================================
    def test_10_insufficient_evidence_queries(self):
        insufficient_cases = [
            "Does taking aspirin with quantum quartz crystal powder cause an interaction?",
            "Is there an interaction between warfarin and Martian meteorite dust?",
            "Does unicorn horn extract interact with atorvastatin?",
            "Can I take ciprofloxacin with blue glowing kryptonite ore?",
            "What is the interaction between metronidazole and ethereal fairy dust?",
            "Does levothyroxine interact with astral dream projection therapy?",
            "Does simvastatin interact with concentrated interstellar dark matter?",
            "Can I take paracetamol with warp speed dilithium crystals?",
            "Does amiodarone interact with Pandora unobtanium mineral?",
            "Is there an interaction between digoxin and ancient dragon scale brew?",
        ]

        print(f"\n--- Testing 10 Insufficient Evidence Queries ---")
        for i, query in enumerate(insufficient_cases, 1):
            # Simulated dummy LLM that should NOT be called if evidence is insufficient
            def dummy_llm(p, system=None):
                return "Should not be called if properly rejected"

            result = pipeline.answer(query, dummy_llm)
            # Either no sources returned or clear missing information statement
            self.assertEqual(len(result["sources"]), 0, f"Insufficient query #{i} should return 0 verified sources")
            self.assertIn("does not contain enough relevant information", result["answer"],
                          f"Insufficient query #{i} should inform user of insufficient evidence")
            print(f"  [PASS] Insufficient Evidence #{i:02d}: '{query[:45]}...' -> Safely rejected with missing-evidence guidance")


if __name__ == "__main__":
    unittest.main()
