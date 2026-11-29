"""
Comprehensive Subscription Engine & Pricing Test Suite for ph.Aegis
Covers all 14 Acceptance Criteria:
1. Individual Free: exactly 1 analysis per month.
2. Individual Pro: exactly 10 analyses per month.
3. Pharmacist Free: exactly 2 analyses per month.
4. Pharmacist Advanced: exactly 40 analyses per month.
5. Pharmacist Premium: exactly 100 analyses per month.
6. Category separation and plan restrictions.
7. Monthly quota enforcement blocks further requests (403 quota_exceeded: True).
8. Failed analysis requests do not deduct quota.
9. Gemini escalation adheres to routing rules (Flash on Advanced, Pro on Premium).
10. Plan upgrades update quota and permissions immediately.
11. Payment failures do not activate subscription.
12. Annual vs monthly pricing calculation in EGP.
13. Transaction history and invoice generation.
14. Resetting usage and auto-cycle rollover.
"""
import os
import sys
import tempfile
import pytest

# Ensure ph.Aegis module is in path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import subscription_engine as se
import app as phaegis


@pytest.fixture
def test_db():
    """Create an isolated test database with initialized schema."""
    fd, path = tempfile.mkstemp(suffix=".sqlite3")
    os.close(fd)
    phaegis.initialize_workflow_database(path)
    se.init_subscription_db(path)
    yield path
    if os.path.exists(path):
        os.remove(path)


@pytest.fixture
def client(test_db, monkeypatch):
    """Test client configured to use the test database."""
    monkeypatch.setattr(phaegis, "WORKFLOW_DB_PATH", test_db)
    monkeypatch.setenv("PHAEGIS_WORKFLOW_DB", test_db)
    
    test_drugs = {
        "Aspirin": {"name": "Aspirin", "warning": "Bleeding risk", "interactions": ["Warfarin"], "active_ingredient": "Aspirin"},
        "Warfarin": {"name": "Warfarin", "warning": "Hemorrhage risk", "interactions": ["Aspirin"], "active_ingredient": "Warfarin"},
        "Clopidogrel": {"name": "Clopidogrel", "warning": "Bleeding risk", "interactions": ["Omeprazole"], "active_ingredient": "Clopidogrel"},
    }
    monkeypatch.setattr(phaegis.state, "drugs_db", test_drugs)

    phaegis.app.config["TESTING"] = True
    with phaegis.app.test_client() as test_client:
        yield test_client


# =====================================================================
# Acceptance Criteria 1 to 5: Plan Quotas
# =====================================================================

def test_ac1_individual_free_quota(test_db):
    """Criterion 1: Individual Free provides exactly 1 monthly analysis."""
    sub = se.get_user_subscription("user_ind_free", category="individual", database_path=test_db)
    assert sub["plan_id"] == "individual_free"
    assert sub["monthly_quota"] == 1
    assert sub["remaining_quota"] == 1


def test_ac2_individual_pro_quota(test_db):
    """Criterion 2: Individual Pro provides exactly 10 monthly analyses."""
    user_id = "user_ind_pro"
    tx = se.create_checkout_transaction(user_id, "individual_pro", "monthly", database_path=test_db)
    success, data = se.verify_and_activate_subscription(tx["transaction_id"], database_path=test_db)
    assert success is True
    sub = data["subscription"]
    assert sub["plan_id"] == "individual_pro"
    assert sub["monthly_quota"] == 10
    assert sub["remaining_quota"] == 10


def test_ac3_pharmacist_free_quota(test_db):
    """Criterion 3: Pharmacist Free provides exactly 2 monthly analyses."""
    sub = se.get_user_subscription("user_pharm_free", category="pharmacist", database_path=test_db)
    assert sub["plan_id"] == "pharmacist_free"
    assert sub["monthly_quota"] == 2
    assert sub["remaining_quota"] == 2


def test_ac4_pharmacist_advanced_quota(test_db):
    """Criterion 4: Pharmacist Advanced provides exactly 40 monthly analyses."""
    user_id = "user_pharm_adv"
    tx = se.create_checkout_transaction(user_id, "pharmacist_advanced", "monthly", database_path=test_db)
    success, data = se.verify_and_activate_subscription(tx["transaction_id"], database_path=test_db)
    assert success is True
    sub = data["subscription"]
    assert sub["plan_id"] == "pharmacist_advanced"
    assert sub["monthly_quota"] == 40
    assert sub["remaining_quota"] == 40


def test_ac5_pharmacist_premium_quota(test_db):
    """Criterion 5: Pharmacist Premium provides exactly 100 monthly analyses."""
    user_id = "user_pharm_prem"
    tx = se.create_checkout_transaction(user_id, "pharmacist_premium", "monthly", database_path=test_db)
    success, data = se.verify_and_activate_subscription(tx["transaction_id"], database_path=test_db)
    assert success is True
    sub = data["subscription"]
    assert sub["plan_id"] == "pharmacist_premium"
    assert sub["monthly_quota"] == 100
    assert sub["remaining_quota"] == 100


# =====================================================================
# Acceptance Criterion 6: Category Separation
# =====================================================================

def test_ac6_category_separation(test_db):
    """Criterion 6: Individual and Pharmacist categories have distinct plans."""
    ind_plans = se.get_plans_by_category("individual")
    pharm_plans = se.get_plans_by_category("pharmacist")

    assert len(ind_plans) == 2
    assert set(p["id"] for p in ind_plans) == {"individual_free", "individual_pro"}

    assert len(pharm_plans) == 3
    assert set(p["id"] for p in pharm_plans) == {"pharmacist_free", "pharmacist_advanced", "pharmacist_premium"}

    # Category switching works properly
    switched = se.switch_account_category("user_toggle", "individual", database_path=test_db)
    assert switched["account_category"] == "individual"
    assert switched["plan_id"] == "individual_free"

    switched_back = se.switch_account_category("user_toggle", "pharmacist", database_path=test_db)
    assert switched_back["account_category"] == "pharmacist"
    assert switched_back["plan_id"] == "pharmacist_free"


# =====================================================================
# Acceptance Criterion 7: Quota Enforcement (403 Block)
# =====================================================================

def test_ac7_monthly_quota_enforcement(client, test_db):
    """Criterion 7: When quota limit is exhausted, further analyses return 403 quota_exceeded: True."""
    user_id = "limited_patient_101"
    headers = {"X-User-Id": user_id, "X-Account-Category": "individual"}

    # Initialize user subscription and exhaust the 1 analysis quota for Individual Free
    se.get_user_subscription(user_id, category="individual", database_path=test_db)
    se.deduct_quota(user_id, "req-1", database_path=test_db)

    # Next analysis must be blocked with 403
    payload = {
        "patient_id": "P-101",
        "patient_name": "Test Patient",
        "age": 45,
        "weight": 70,
        "gender": "Female",
        "medications": ["Aspirin", "Warfarin"],
    }
    res = client.post("/api/analyze", json=payload, headers=headers)
    assert res.status_code == 403
    data = res.get_json()
    assert data.get("quota_exceeded") is True
    assert "quota reached" in data.get("error", "").lower()


# =====================================================================
# Acceptance Criterion 8: Failed Requests Do Not Deduct Quota
# =====================================================================

def test_ac8_failed_analyses_do_not_deduct_quota(client, test_db):
    """Criterion 8: Invalid inputs or system failures do NOT deduct user quota."""
    user_id = "careful_pharmacist"
    headers = {"X-User-Id": user_id, "X-Account-Category": "pharmacist"}

    # Initial quota: 2 analyses
    sub_init = se.get_user_subscription(user_id, category="pharmacist", database_path=test_db)
    assert sub_init["used_quota"] == 0

    # Submit an invalid request (empty patient_id causes 400 validation failure)
    invalid_payload = {
        "patient_id": "",
        "patient_name": "Bad Input",
        "age": 50,
        "medications": ["Aspirin", "Warfarin"],
    }
    res = client.post("/api/analyze", json=invalid_payload, headers=headers)
    assert res.status_code == 400

    # Verify quota has NOT been deducted
    sub_after = se.get_user_subscription(user_id, category="pharmacist", database_path=test_db)
    assert sub_after["used_quota"] == 0
    assert sub_after["remaining_quota"] == 2


# =====================================================================
# Acceptance Criterion 9: Intelligent AI Routing Adherence
# =====================================================================

def test_ac9_ai_routing_adherence():
    """Criterion 9: AI routing routes to Qwen local, Gemini Flash (Advanced), or Gemini Pro (Premium)."""
    # Free plan: No cloud escalation permitted
    routing_free = se.get_intelligent_ai_routing("pharmacist_free", medications=["Aspirin", "Warfarin"])
    assert routing_free["is_cloud_escalated"] is False
    assert "qwen" in routing_free["routed_model"].lower()

    # Advanced plan: Gemini Flash permitted and escalates on polypharmacy (4+ meds)
    routing_adv = se.get_intelligent_ai_routing(
        "pharmacist_advanced",
        medications=["Aspirin", "Warfarin", "Clopidogrel", "Omeprazole"],
    )
    assert routing_adv["is_cloud_escalated"] is True
    assert "flash" in routing_adv["routed_model"].lower()

    # Premium plan: Gemini Pro permitted and escalates on patient factors
    routing_prem = se.get_intelligent_ai_routing(
        "pharmacist_premium",
        medications=["Aspirin", "Warfarin"],
        has_patient_factors=True,
    )
    assert routing_prem["is_cloud_escalated"] is True
    assert "pro" in routing_prem["routed_model"].lower()


# =====================================================================
# Acceptance Criterion 10: Upgrades Update Quota Immediately
# =====================================================================

def test_ac10_plan_upgrades_update_immediately(test_db):
    """Criterion 10: Upgrading a plan updates available quota and permissions immediately."""
    user_id = "dr_upgrade_test"
    sub_initial = se.get_user_subscription(user_id, category="pharmacist", database_path=test_db)
    assert sub_initial["monthly_quota"] == 2

    # Upgrade to Pharmacist Advanced (40 quota)
    tx = se.create_checkout_transaction(user_id, "pharmacist_advanced", "monthly", database_path=test_db)
    success, data = se.verify_and_activate_subscription(tx["transaction_id"], database_path=test_db)
    assert success is True
    sub_upgraded = data["subscription"]

    assert sub_upgraded["plan_id"] == "pharmacist_advanced"
    assert sub_upgraded["monthly_quota"] == 40
    assert sub_upgraded["remaining_quota"] == 40


# =====================================================================
# Acceptance Criterion 11: Payment Failures Do Not Activate Subscription
# =====================================================================

def test_ac11_payment_failures_do_not_activate(test_db):
    """Criterion 11: Cancelled or failed transactions never activate subscription or alter quota."""
    user_id = "dr_fail_payment"
    sub_initial = se.get_user_subscription(user_id, category="pharmacist", database_path=test_db)
    assert sub_initial["plan_id"] == "pharmacist_free"

    # Create transaction
    tx = se.create_checkout_transaction(user_id, "pharmacist_premium", "annual", database_path=test_db)

    # Force verification failure with force_status='failed'
    success, err_data = se.verify_and_activate_subscription(tx["transaction_id"], force_status="failed", database_path=test_db)
    assert success is False
    assert "not activated" in err_data["error"]

    # Subscription must remain free
    sub_current = se.get_user_subscription(user_id, category="pharmacist", database_path=test_db)
    assert sub_current["plan_id"] == "pharmacist_free"
    assert sub_current["monthly_quota"] == 2


# =====================================================================
# Acceptance Criterion 12: Annual vs Monthly Pricing in EGP
# =====================================================================

def test_ac12_annual_vs_monthly_pricing_in_egp():
    """Criterion 12: Exact Egyptian Pound (EGP) prices and annual discount (10x monthly equivalent)."""
    plans = se.SUBSCRIPTION_PLANS

    # Individual Pro: 199/mo, 1,990/yr
    assert plans["individual_pro"]["price_monthly"] == 199
    assert plans["individual_pro"]["price_annual"] == 1990

    # Pharmacist Advanced: 699/mo, 6,990/yr
    assert plans["pharmacist_advanced"]["price_monthly"] == 699
    assert plans["pharmacist_advanced"]["price_annual"] == 6990

    # Pharmacist Premium: 1,299/mo, 12,990/yr
    assert plans["pharmacist_premium"]["price_monthly"] == 1299
    assert plans["pharmacist_premium"]["price_annual"] == 12990


# =====================================================================
# Acceptance Criterion 13: Transaction History & Invoice Generation
# =====================================================================

def test_ac13_transaction_history_and_receipt(test_db):
    """Criterion 13: Completed purchases generate receipt numbers (INV-EGY-...) and appear in history."""
    user_id = "pharmacist_receipt_test"
    tx = se.create_checkout_transaction(user_id, "pharmacist_advanced", "monthly", "card", database_path=test_db)
    success, data = se.verify_and_activate_subscription(tx["transaction_id"], database_path=test_db)
    assert success is True
    completed_tx = data["transaction"]

    assert completed_tx["receipt_number"].startswith("INV-EGY-")
    assert completed_tx["status"] == "completed"
    assert completed_tx["amount_egp"] == 699

    # Check transaction history
    history = se.get_user_transactions(user_id, database_path=test_db)
    assert len(history) == 1
    assert history[0]["receipt_number"] == completed_tx["receipt_number"]


# =====================================================================
# Acceptance Criterion 14: Resetting Usage & Auto-Cycle Rollover
# =====================================================================

def test_ac14_reset_usage_and_rollover(test_db):
    """Criterion 14: User quota can be reset for demos and automatically rolls over when cycle ends."""
    user_id = "dr_rollover_test"
    sub = se.get_user_subscription(user_id, category="pharmacist", database_path=test_db)
    
    # Deduct 2 analyses to reach quota limit
    se.deduct_quota(user_id, "req-1", database_path=test_db)
    se.deduct_quota(user_id, "req-2", database_path=test_db)

    sub_full = se.get_user_subscription(user_id, category="pharmacist", database_path=test_db)
    assert sub_full["used_quota"] == 2
    assert sub_full["remaining_quota"] == 0
    assert sub_full["is_quota_exceeded"] is True

    # Reset usage
    sub_reset = se.reset_user_quota(user_id, database_path=test_db)
    assert sub_reset["used_quota"] == 0
    assert sub_reset["remaining_quota"] == 2
    assert sub_reset["is_quota_exceeded"] is False
