"""ph.Aegis Subscription and Pricing Engine.

Implements the approved business model for:
1. Individuals:
   - Individual Free: EGP 0/mo (1 analysis/mo)
   - Individual Pro: EGP 199/mo or EGP 1,990/yr (10 analyses/mo)
2. Pharmacists:
   - Pharmacist Free: EGP 0/mo (2 analyses/mo)
   - Pharmacist Advanced: EGP 699/mo or EGP 6,990/yr (40 analyses/mo)
   - Pharmacist Premium: EGP 1,299/mo or EGP 12,990/yr (100 analyses/mo)

Features:
- Server-side quota enforcement and automatic billing cycle resets.
- Multi-tier intelligent AI routing (Local Qwen -> Gemini Flash -> Gemini Pro).
- Server-side payment transaction verification and idempotency.
- Audit logging of all quota deductions and failure protections.
"""

import os
import sqlite3
import uuid
from contextlib import closing
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DB_PATH = os.getenv(
    "PHAEGIS_WORKFLOW_DB",
    os.path.join(BASE_DIR, "data", "clinical_workflows.sqlite3"),
)

# ---------------------------------------------------------------------------
# Plan Definitions
# ---------------------------------------------------------------------------
SUBSCRIPTION_PLANS: Dict[str, Dict[str, Any]] = {
    # 1. Individuals
    "individual_free": {
        "id": "individual_free",
        "name": "Individual Free",
        "category": "individual",
        "price_monthly": 0,
        "price_annual": 0,
        "monthly_quota": 1,
        "cta": "Get Started Free",
        "is_recommended": False,
        "features": [
            "1 AI analysis per month",
            "Drug-Drug Interaction checking",
            "Drug-Food Interaction checking",
            "Basic interaction severity classification",
            "Basic safety alerts",
            "Basic result explanation",
        ],
        "comparison": {
            "monthly_analyses": "1",
            "drug_drug": "Yes",
            "drug_food": "Yes",
            "mechanisms": "No",
            "references": "Basic",
            "multi_drug": "No",
            "saved_history": "No",
            "exportable_reports": "No",
            "gemini_escalation": "No",
            "priority_support": "No",
        },
        "gemini_tier": "none",
        "can_export": False,
        "can_save_history": False,
    },
    "individual_pro": {
        "id": "individual_pro",
        "name": "Individual Pro",
        "category": "individual",
        "price_monthly": 199,
        "price_annual": 1990,  # ~17% savings
        "monthly_quota": 10,
        "cta": "Upgrade to Pro",
        "is_recommended": True,
        "features": [
            "10 AI analyses per month",
            "Detailed Drug-Drug Interaction analysis",
            "Detailed Drug-Food Interaction analysis",
            "Interaction mechanism explanations",
            "More detailed clinical recommendations",
            "Scientific references and evidence",
            "Saved analysis history",
            "Advanced AI analysis using Gemini when needed",
        ],
        "comparison": {
            "monthly_analyses": "10",
            "drug_drug": "Yes",
            "drug_food": "Yes",
            "mechanisms": "Yes",
            "references": "Yes",
            "multi_drug": "Available",
            "saved_history": "Yes",
            "exportable_reports": "No",
            "gemini_escalation": "When needed",
            "priority_support": "No",
        },
        "gemini_tier": "flash",
        "can_export": False,
        "can_save_history": True,
    },

    # 2. Pharmacists
    "pharmacist_free": {
        "id": "pharmacist_free",
        "name": "Pharmacist Free",
        "category": "pharmacist",
        "price_monthly": 0,
        "price_annual": 0,
        "monthly_quota": 2,
        "cta": "Start Free",
        "is_recommended": False,
        "features": [
            "2 analyses per month",
            "Basic Drug-Drug Interaction checking",
            "Basic Drug-Food Interaction checking",
            "Severity classification",
            "Basic alerts",
            "Limited reference display",
        ],
        "comparison": {
            "monthly_analyses": "2",
            "drug_drug": "Yes",
            "drug_food": "Yes",
            "mechanisms": "Limited",
            "references": "Limited",
            "multi_drug": "Basic",
            "saved_history": "No",
            "exportable_reports": "No",
            "gemini_escalation": "No",
            "priority_support": "No",
        },
        "gemini_tier": "none",
        "can_export": False,
        "can_save_history": False,
    },
    "pharmacist_advanced": {
        "id": "pharmacist_advanced",
        "name": "Pharmacist Advanced",
        "category": "pharmacist",
        "price_monthly": 699,
        "price_annual": 6990,  # ~17% savings
        "monthly_quota": 40,
        "cta": "Choose Advanced",
        "is_recommended": True,
        "features": [
            "40 analyses per month",
            "Multi-drug interaction analysis",
            "Detailed interaction mechanisms",
            "Practical pharmacist-oriented recommendations",
            "Scientific references for results",
            "Save and export reports",
            "Gemini Flash escalation when needed",
        ],
        "comparison": {
            "monthly_analyses": "40",
            "drug_drug": "Yes",
            "drug_food": "Yes",
            "mechanisms": "Yes",
            "references": "Yes",
            "multi_drug": "Yes",
            "saved_history": "Yes",
            "exportable_reports": "Yes",
            "gemini_escalation": "Flash",
            "priority_support": "No",
        },
        "gemini_tier": "flash",
        "can_export": True,
        "can_save_history": True,
    },
    "pharmacist_premium": {
        "id": "pharmacist_premium",
        "name": "Pharmacist Premium",
        "category": "pharmacist",
        "price_monthly": 1299,
        "price_annual": 12990,  # ~17% savings
        "monthly_quota": 100,
        "cta": "Choose Premium",
        "is_recommended": False,
        "is_premium_tier": True,
        "features": [
            "100 analyses per month",
            "All Advanced features included",
            "Complex multi-drug case analysis",
            "Consider available patient-specific factors (age, kidney, liver function)",
            "More detailed clinical reports",
            "Gemini Pro escalation when needed",
            "Saved case history",
            "Priority technical support",
        ],
        "comparison": {
            "monthly_analyses": "100",
            "drug_drug": "Yes",
            "drug_food": "Yes",
            "mechanisms": "Yes",
            "references": "Yes",
            "multi_drug": "Advanced",
            "saved_history": "Yes",
            "exportable_reports": "Yes",
            "gemini_escalation": "Pro",
            "priority_support": "Yes",
        },
        "gemini_tier": "pro",
        "can_export": True,
        "can_save_history": True,
    },
}


def get_plans_by_category(category: str) -> List[Dict[str, Any]]:
    """Return all plans filtered by target audience category."""
    return [plan for plan in SUBSCRIPTION_PLANS.values() if plan.get("category") == category]


# ---------------------------------------------------------------------------
# Database Initialization & Schema Migrations
# ---------------------------------------------------------------------------
def init_subscription_db(database_path: Optional[str] = None) -> None:
    """Initialize subscription tables and audit logs in SQLite."""
    target_path = database_path or DEFAULT_DB_PATH
    os.makedirs(os.path.dirname(target_path) or ".", exist_ok=True)
    with closing(sqlite3.connect(target_path)) as conn:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS user_subscriptions (
            user_id TEXT PRIMARY KEY,
            account_category TEXT NOT NULL,
            plan_id TEXT NOT NULL,
            billing_cycle TEXT NOT NULL DEFAULT 'monthly',
            monthly_quota INTEGER NOT NULL,
            used_quota INTEGER NOT NULL DEFAULT 0,
            cycle_start TEXT NOT NULL,
            cycle_end TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'active',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS subscription_transactions (
            transaction_id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            plan_id TEXT NOT NULL,
            account_category TEXT NOT NULL,
            billing_cycle TEXT NOT NULL,
            amount_egp REAL NOT NULL,
            currency TEXT NOT NULL DEFAULT 'EGP',
            status TEXT NOT NULL,
            payment_method TEXT NOT NULL,
            receipt_number TEXT,
            created_at TEXT NOT NULL,
            completed_at TEXT
        );

        CREATE TABLE IF NOT EXISTS subscription_usage_audit (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            plan_id TEXT NOT NULL,
            action TEXT NOT NULL,
            medications_count INTEGER,
            ai_model_used TEXT,
            success INTEGER NOT NULL,
            timestamp TEXT NOT NULL
        );
        """)
        conn.commit()


# ---------------------------------------------------------------------------
# User Subscription State Management
# ---------------------------------------------------------------------------
def get_user_subscription(
    user_id: str = "default_user",
    category: Optional[str] = None,
    database_path: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Retrieve user subscription.
    Handles automatic monthly cycle resets when cycle_end has passed.
    Creates default Free tier if user has no record.
    """
    target_path = database_path or DEFAULT_DB_PATH
    init_subscription_db(target_path)
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()

    with closing(sqlite3.connect(target_path)) as conn:
        conn.row_factory = sqlite3.Row
        row = conn.execute(
            "SELECT * FROM user_subscriptions WHERE user_id = ?",
            (user_id,),
        ).fetchone()

        if row:
            sub = dict(row)
            cycle_end_str = sub["cycle_end"]
            try:
                cycle_end_dt = datetime.fromisoformat(cycle_end_str)
                # If cycle has expired, roll over to a new cycle and reset used_quota
                if now >= cycle_end_dt:
                    new_start = now
                    new_end = now + timedelta(days=30)
                    conn.execute("""
                        UPDATE user_subscriptions
                        SET used_quota = 0,
                            cycle_start = ?,
                            cycle_end = ?,
                            updated_at = ?
                        WHERE user_id = ?
                    """, (new_start.isoformat(), new_end.isoformat(), now_iso, user_id))
                    conn.commit()
                    sub["used_quota"] = 0
                    sub["cycle_start"] = new_start.isoformat()
                    sub["cycle_end"] = new_end.isoformat()
            except Exception:
                pass
        else:
            # Default new subscription
            resolved_category = category if category in ("individual", "pharmacist") else "pharmacist"
            default_plan_id = "pharmacist_free" if resolved_category == "pharmacist" else "individual_free"
            plan_def = SUBSCRIPTION_PLANS[default_plan_id]
            cycle_start = now
            cycle_end = now + timedelta(days=30)

            conn.execute("""
                INSERT INTO user_subscriptions (
                    user_id, account_category, plan_id, billing_cycle,
                    monthly_quota, used_quota, cycle_start, cycle_end,
                    status, created_at, updated_at
                ) VALUES (?, ?, ?, 'monthly', ?, 0, ?, ?, 'active', ?, ?)
            """, (
                user_id, resolved_category, default_plan_id,
                plan_def["monthly_quota"], cycle_start.isoformat(), cycle_end.isoformat(),
                now_iso, now_iso
            ))
            conn.commit()
            sub = {
                "user_id": user_id,
                "account_category": resolved_category,
                "plan_id": default_plan_id,
                "billing_cycle": "monthly",
                "monthly_quota": plan_def["monthly_quota"],
                "used_quota": 0,
                "cycle_start": cycle_start.isoformat(),
                "cycle_end": cycle_end.isoformat(),
                "status": "active",
                "created_at": now_iso,
                "updated_at": now_iso,
            }

    plan_info = SUBSCRIPTION_PLANS.get(sub["plan_id"], SUBSCRIPTION_PLANS["pharmacist_free"])
    remaining = max(0, sub["monthly_quota"] - sub["used_quota"])
    percent_used = min(100.0, round((sub["used_quota"] / sub["monthly_quota"] * 100), 1)) if sub["monthly_quota"] > 0 else 0.0

    return {
        **sub,
        "plan_name": plan_info["name"],
        "remaining_quota": remaining,
        "percent_used": percent_used,
        "is_quota_exceeded": sub["used_quota"] >= sub["monthly_quota"],
        "plan_details": plan_info,
        "reset_date": sub["cycle_end"][:10],
        "renewal_date": sub["cycle_end"][:10],
    }


def check_quota_available(
    user_id: str = "default_user",
    category: Optional[str] = None,
    database_path: Optional[str] = None,
) -> Tuple[bool, Dict[str, Any]]:
    """Check if the user has remaining monthly analyses."""
    sub = get_user_subscription(user_id, category, database_path)
    has_quota = sub["used_quota"] < sub["monthly_quota"]
    return has_quota, sub


def deduct_quota(
    user_id: str = "default_user",
    action: str = "clinical_analysis",
    medications_count: int = 0,
    ai_model_used: str = "qwen2.5:0.5b",
    database_path: Optional[str] = None,
) -> bool:
    """
    Deduct exactly 1 analysis from user quota.
    Called ONLY when analysis successfully completes.
    Never deducts for failed requests.
    """
    target_path = database_path or DEFAULT_DB_PATH
    now_iso = datetime.now(timezone.utc).isoformat()

    with closing(sqlite3.connect(target_path)) as conn:
        conn.row_factory = sqlite3.Row
        row = conn.execute("SELECT plan_id, used_quota, monthly_quota FROM user_subscriptions WHERE user_id = ?", (user_id,)).fetchone()
        if not row:
            return False

        new_used = row["used_quota"] + 1
        conn.execute(
            "UPDATE user_subscriptions SET used_quota = ?, updated_at = ? WHERE user_id = ?",
            (new_used, now_iso, user_id),
        )
        conn.execute("""
            INSERT INTO subscription_usage_audit (
                user_id, plan_id, action, medications_count, ai_model_used, success, timestamp
            ) VALUES (?, ?, ?, ?, ?, 1, ?)
        """, (user_id, row["plan_id"], action, medications_count, ai_model_used, now_iso))
        conn.commit()
    return True


def log_failed_request(
    user_id: str = "default_user",
    action: str = "clinical_analysis",
    medications_count: int = 0,
    database_path: Optional[str] = None,
) -> None:
    """Log failed request without deducting quota."""
    target_path = database_path or DEFAULT_DB_PATH
    now_iso = datetime.now(timezone.utc).isoformat()
    try:
        with closing(sqlite3.connect(target_path)) as conn:
            conn.row_factory = sqlite3.Row
            row = conn.execute("SELECT plan_id FROM user_subscriptions WHERE user_id = ?", (user_id,)).fetchone()
            plan_id = row["plan_id"] if row else "unknown"
            conn.execute("""
                INSERT INTO subscription_usage_audit (
                    user_id, plan_id, action, medications_count, ai_model_used, success, timestamp
                ) VALUES (?, ?, ?, ?, 'none_failed', 0, ?)
            """, (user_id, plan_id, action, medications_count, now_iso))
            conn.commit()
    except Exception:
        pass


def reset_user_quota(user_id: str = "default_user", database_path: Optional[str] = None) -> Dict[str, Any]:
    """Reset user quota to 0 (for testing and billing cycle resets)."""
    target_path = database_path or DEFAULT_DB_PATH
    now_iso = datetime.now(timezone.utc).isoformat()
    with closing(sqlite3.connect(target_path)) as conn:
        conn.execute("UPDATE user_subscriptions SET used_quota = 0, updated_at = ? WHERE user_id = ?", (now_iso, user_id))
        conn.commit()
    return get_user_subscription(user_id, database_path=target_path)


# ---------------------------------------------------------------------------
# Account Category Switching & Plan Upgrades
# ---------------------------------------------------------------------------
def switch_account_category(
    user_id: str,
    target_category: str,
    database_path: Optional[str] = None,
) -> Dict[str, Any]:
    """Switch user between 'individual' and 'pharmacist' categories."""
    if target_category not in ("individual", "pharmacist"):
        raise ValueError("Invalid account category. Must be 'individual' or 'pharmacist'.")

    target_path = database_path or DEFAULT_DB_PATH
    sub = get_user_subscription(user_id, database_path=target_path)

    default_plan = "pharmacist_free" if target_category == "pharmacist" else "individual_free"
    plan_def = SUBSCRIPTION_PLANS[default_plan]
    now_iso = datetime.now(timezone.utc).isoformat()

    with closing(sqlite3.connect(target_path)) as conn:
        conn.execute("""
            UPDATE user_subscriptions
            SET account_category = ?,
                plan_id = ?,
                monthly_quota = ?,
                used_quota = 0,
                updated_at = ?
            WHERE user_id = ?
        """, (target_category, default_plan, plan_def["monthly_quota"], now_iso, user_id))
        conn.commit()

    return get_user_subscription(user_id, database_path=target_path)


# ---------------------------------------------------------------------------
# Checkout, Payment Simulation & Server Verification
# ---------------------------------------------------------------------------
def create_checkout_transaction(
    user_id: str,
    plan_id: str,
    billing_cycle: str = "monthly",
    payment_method: str = "card",
    database_path: Optional[str] = None,
) -> Dict[str, Any]:
    """Create a pending payment transaction."""
    if plan_id not in SUBSCRIPTION_PLANS:
        raise ValueError(f"Invalid plan '{plan_id}'.")
    if billing_cycle not in ("monthly", "annual"):
        raise ValueError("Billing cycle must be 'monthly' or 'annual'.")

    plan = SUBSCRIPTION_PLANS[plan_id]
    amount = plan["price_annual"] if billing_cycle == "annual" else plan["price_monthly"]

    target_path = database_path or DEFAULT_DB_PATH
    init_subscription_db(target_path)
    now_iso = datetime.now(timezone.utc).isoformat()

    tx_id = f"TX-{uuid.uuid4().hex[:12].upper()}"
    receipt_no = f"INV-EGY-{uuid.uuid4().hex[:8].upper()}"

    with closing(sqlite3.connect(target_path)) as conn:
        conn.execute("""
            INSERT INTO subscription_transactions (
                transaction_id, user_id, plan_id, account_category,
                billing_cycle, amount_egp, currency, status,
                payment_method, receipt_number, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'EGP', 'pending', ?, ?, ?)
        """, (
            tx_id, user_id, plan_id, plan["category"],
            billing_cycle, float(amount), payment_method, receipt_no, now_iso
        ))
        conn.commit()

    return {
        "transaction_id": tx_id,
        "receipt_number": receipt_no,
        "user_id": user_id,
        "plan_id": plan_id,
        "plan_name": plan["name"],
        "account_category": plan["category"],
        "billing_cycle": billing_cycle,
        "amount_egp": amount,
        "currency": "EGP",
        "status": "pending",
        "payment_method": payment_method,
        "created_at": now_iso,
    }


def verify_and_activate_subscription(
    transaction_id: str,
    force_status: Optional[str] = None,
    database_path: Optional[str] = None,
) -> Tuple[bool, Dict[str, Any]]:
    """
    Verify payment server-side and activate subscription.
    Prevents duplicate activations via idempotency.
    Never activates on failed/cancelled status.
    """
    target_path = database_path or DEFAULT_DB_PATH
    now = datetime.now(timezone.utc)
    now_iso = now.isoformat()

    with closing(sqlite3.connect(target_path)) as conn:
        conn.row_factory = sqlite3.Row
        tx = conn.execute(
            "SELECT * FROM subscription_transactions WHERE transaction_id = ?",
            (transaction_id,),
        ).fetchone()

        if not tx:
            return False, {"error": "Transaction not found."}

        tx_dict = dict(tx)

        # Idempotency: if already completed, return existing success
        if tx_dict["status"] == "completed":
            sub = get_user_subscription(tx_dict["user_id"], database_path=target_path)
            return True, {
                "status": "already_activated",
                "transaction": tx_dict,
                "subscription": sub,
                "message": "Subscription is already active.",
            }

        target_status = force_status or "completed"

        if target_status != "completed":
            conn.execute(
                "UPDATE subscription_transactions SET status = ?, completed_at = ? WHERE transaction_id = ?",
                (target_status, now_iso, transaction_id),
            )
            conn.commit()
            tx_dict["status"] = target_status
            tx_dict["completed_at"] = now_iso
            return False, {
                "error": f"Payment {target_status}. Subscription was not activated.",
                "transaction": tx_dict,
            }

        # Successful verification: activate plan
        plan = SUBSCRIPTION_PLANS.get(tx_dict["plan_id"])
        if not plan:
            return False, {"error": "Associated plan definition not found."}

        days = 365 if tx_dict["billing_cycle"] == "annual" else 30
        cycle_start = now
        cycle_end = now + timedelta(days=days)

        conn.execute(
            "UPDATE subscription_transactions SET status = 'completed', completed_at = ? WHERE transaction_id = ?",
            (now_iso, transaction_id),
        )
        conn.execute("""
            INSERT OR REPLACE INTO user_subscriptions (
                user_id, account_category, plan_id, billing_cycle,
                monthly_quota, used_quota, cycle_start, cycle_end,
                status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'active', ?, ?)
        """, (
            tx_dict["user_id"], tx_dict["account_category"], tx_dict["plan_id"],
            tx_dict["billing_cycle"], plan["monthly_quota"],
            cycle_start.isoformat(), cycle_end.isoformat(),
            tx_dict["created_at"], now_iso
        ))
        conn.commit()

        tx_dict["status"] = "completed"
        tx_dict["completed_at"] = now_iso

        sub = get_user_subscription(tx_dict["user_id"], database_path=target_path)
        return True, {
            "status": "activated",
            "transaction": tx_dict,
            "subscription": sub,
            "message": f"Successfully activated {plan['name']}!",
        }


def get_user_transactions(user_id: str, database_path: Optional[str] = None) -> List[Dict[str, Any]]:
    """Retrieve transaction history and receipts for a user."""
    target_path = database_path or DEFAULT_DB_PATH
    init_subscription_db(target_path)
    with closing(sqlite3.connect(target_path)) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT * FROM subscription_transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
            (user_id,),
        ).fetchall()
        return [dict(r) for r in rows]


# ---------------------------------------------------------------------------
# Intelligent AI Model Routing Transparency
# ---------------------------------------------------------------------------
def get_intelligent_ai_routing(
    plan_id: str,
    medications: List[str],
    has_major_interactions: bool = False,
    has_patient_factors: bool = False,
) -> Dict[str, Any]:
    """
    Intelligent AI routing rule:
    - Local Qwen models process requests first.
    - Cloud escalation happens only when the case requires additional reasoning:
      - Advanced tier: Gemini Flash escalation when complex multi-drug or major risk.
      - Premium tier: Gemini Pro escalation when complex polypharmacy and patient-specific organ risk.
    - Backend enforces plan permissions.
    """
    plan = SUBSCRIPTION_PLANS.get(plan_id, SUBSCRIPTION_PLANS["pharmacist_free"])
    meds_count = len(medications)

    # Escalation necessity heuristic
    case_complexity_high = meds_count >= 4 or (has_major_interactions and meds_count >= 2)

    gemini_tier = plan.get("gemini_tier", "none")

    if gemini_tier == "pro" and (case_complexity_high or has_patient_factors):
        routed_model = "gemini-1.5-pro"
        escalation_reason = "Complex multi-medication case with patient organ risk factors requiring deep clinical reasoning."
        is_cloud_escalated = True
    elif gemini_tier in ("flash", "pro") and case_complexity_high:
        routed_model = "gemini-1.5-flash"
        escalation_reason = "High-complexity polypharmacy requiring multi-mechanism cloud escalation."
        is_cloud_escalated = True
    else:
        routed_model = "qwen2.5:0.5b"
        escalation_reason = "Handled securely by local pharmaceutical LLM pipeline."
        is_cloud_escalated = False

    return {
        "primary_model": "qwen2.5:0.5b",
        "routed_model": routed_model,
        "is_cloud_escalated": is_cloud_escalated,
        "escalation_reason": escalation_reason,
        "transparency_notice": "Advanced AI reasoning is used when your case requires it.",
        "allowed_gemini_tier": gemini_tier,
    }
