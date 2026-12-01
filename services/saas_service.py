import re
from datetime import datetime, timedelta
from database.db_connection import fetch_all, fetch_one, execute_write
from services.audit_service import AuditService

SAAS_PLANS = {
    "Starter": {"monthly_price_inr": 0, "max_books": 500, "max_members": 100, "max_branches": 1, "label": "Free Trial / Starter"},
    "Standard": {"monthly_price_inr": 1999, "max_books": 15000, "max_members": 2000, "max_branches": 3, "label": "School Pro"},
    "Institution": {"monthly_price_inr": 5999, "max_books": 50000, "max_members": 10000, "max_branches": 10, "label": "College & University"},
    "Enterprise": {"monthly_price_inr": 14999, "max_books": 500000, "max_members": 100000, "max_branches": 100, "label": "Multi-Branch Enterprise"},
}


class SaaSService:
    """Multi-tenant institution onboarding, subscription tiers, quotas, and branch management."""

    @staticmethod
    def list_plans():
        return SAAS_PLANS

    @staticmethod
    def get_institution(institution_id=1):
        return fetch_one("SELECT * FROM institutions WHERE institution_id = ?", (int(institution_id),))

    @staticmethod
    def list_institutions():
        return fetch_all(
            """
            SELECT i.*,
                   (SELECT COUNT(*) FROM branches b WHERE b.institution_id = i.institution_id) AS branch_count,
                   (SELECT COUNT(*) FROM books bk WHERE bk.institution_id = i.institution_id AND bk.is_archived = 0) AS book_count,
                   (SELECT COUNT(*) FROM members m WHERE m.institution_id = i.institution_id AND m.is_archived = 0) AS member_count
            FROM institutions i
            ORDER BY i.institution_id ASC
            """
        )

    @staticmethod
    def check_quota(institution_id, resource_type):
        inst = SaaSService.get_institution(institution_id)
        if not inst:
            raise ValueError("Institution not found.")
        if inst["subscription_status"] == "Suspended":
            raise ValueError("Institution subscription is suspended. Please renew your plan.")

        if resource_type == "books":
            count = fetch_one("SELECT COUNT(*) AS c FROM books WHERE institution_id = ? AND is_archived = 0", (institution_id,))["c"]
            if count >= inst["max_books"]:
                raise ValueError(f"Plan quota reached: {count}/{inst['max_books']} books on {inst['plan_tier']} plan.")
        elif resource_type == "members":
            count = fetch_one("SELECT COUNT(*) AS c FROM members WHERE institution_id = ? AND is_archived = 0", (institution_id,))["c"]
            if count >= inst["max_members"]:
                raise ValueError(f"Plan quota reached: {count}/{inst['max_members']} members on {inst['plan_tier']} plan.")
        elif resource_type == "branches":
            count = fetch_one("SELECT COUNT(*) AS c FROM branches WHERE institution_id = ?", (institution_id,))["c"]
            if count >= inst["max_branches"]:
                raise ValueError(f"Plan quota reached: {count}/{inst['max_branches']} branches on {inst['plan_tier']} plan.")

    @staticmethod
    def create_institution(name, slug=None, plan_tier="Standard", actor_username="superadmin"):
        clean_name = str(name or "").strip()
        if not clean_name:
            raise ValueError("Institution name is required.")
        if plan_tier not in SAAS_PLANS:
            raise ValueError(f"Invalid plan tier '{plan_tier}'.")

        clean_slug = re.sub(r"[^a-z0-9-]+", "-", (slug or clean_name).lower()).strip("-")
        if fetch_one("SELECT institution_id FROM institutions WHERE slug = ?", (clean_slug,)):
            raise ValueError(f"Institution slug '{clean_slug}' already exists.")

        plan = SAAS_PLANS[plan_tier]
        trial_end = (datetime.now() + timedelta(days=14)).strftime("%Y-%m-%d %H:%M:%S")
        inst_id = execute_write(
            """
            INSERT INTO institutions (
                name, slug, plan_tier, subscription_status,
                max_books, max_members, max_branches, monthly_price_inr, trial_ends_at
            )
            VALUES (?, ?, ?, 'Active', ?, ?, ?, ?, ?)
            """,
            (
                clean_name, clean_slug, plan_tier,
                plan["max_books"], plan["max_members"], plan["max_branches"], plan["monthly_price_inr"], trial_end,
            ),
        )
        execute_write(
            "INSERT INTO branches (institution_id, name, code, address) VALUES (?, 'Main Branch', 'MAIN-01', '')",
            (inst_id,),
        )
        AuditService.log_action(
            "CREATE_INSTITUTION", "institution", inst_id,
            f"Onboarded '{clean_name}' on {plan_tier} plan",
            username=actor_username, institution_id=inst_id,
        )
        return SaaSService.get_institution(inst_id)

    @staticmethod
    def update_subscription(institution_id, plan_tier, subscription_status="Active", actor_username="superadmin"):
        if plan_tier not in SAAS_PLANS:
            raise ValueError(f"Invalid plan tier '{plan_tier}'.")
        if subscription_status not in ("Trial", "Active", "PastDue", "Suspended"):
            raise ValueError("Invalid subscription status.")
        plan = SAAS_PLANS[plan_tier]
        execute_write(
            """
            UPDATE institutions
            SET plan_tier = ?, subscription_status = ?,
                max_books = ?, max_members = ?, max_branches = ?, monthly_price_inr = ?
            WHERE institution_id = ?
            """,
            (
                plan_tier, subscription_status,
                plan["max_books"], plan["max_members"], plan["max_branches"], plan["monthly_price_inr"],
                int(institution_id),
            ),
        )
        AuditService.log_action(
            "UPDATE_SUBSCRIPTION", "institution", institution_id,
            f"Updated plan={plan_tier}, status={subscription_status}",
            username=actor_username, institution_id=institution_id,
        )
        return SaaSService.get_institution(institution_id)

    @staticmethod
    def list_branches(institution_id=1):
        return fetch_all(
            "SELECT * FROM branches WHERE institution_id = ? ORDER BY branch_id ASC",
            (int(institution_id),),
        )

    @staticmethod
    def create_branch(institution_id, name, code, address="", actor_username="admin"):
        SaaSService.check_quota(int(institution_id), "branches")
        clean_name = str(name or "").strip()
        clean_code = str(code or "").strip().upper()
        if not clean_name or not clean_code:
            raise ValueError("Branch name and code are required.")
        if fetch_one("SELECT branch_id FROM branches WHERE institution_id = ? AND code = ?", (int(institution_id), clean_code)):
            raise ValueError(f"Branch code '{clean_code}' already exists.")
        bid = execute_write(
            "INSERT INTO branches (institution_id, name, code, address) VALUES (?, ?, ?, ?)",
            (int(institution_id), clean_name, clean_code, str(address or "").strip()),
        )
        AuditService.log_action(
            "CREATE_BRANCH", "branch", bid,
            f"Added branch '{clean_name}' ({clean_code})",
            username=actor_username, institution_id=institution_id,
        )
        return fetch_one("SELECT * FROM branches WHERE branch_id = ?", (bid,))

    @staticmethod
    def get_saas_revenue_overview():
        insts = SaaSService.list_institutions()
        active_mrr = sum(i["monthly_price_inr"] for i in insts if i["subscription_status"] == "Active")
        return {
            "total_tenants": len(insts),
            "active_tenants": sum(1 for i in insts if i["subscription_status"] == "Active"),
            "mrr_inr": active_mrr,
            "arr_inr": active_mrr * 12,
            "tenants": insts,
        }
