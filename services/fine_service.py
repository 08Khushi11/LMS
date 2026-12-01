from datetime import datetime
from database.db_connection import fetch_all, fetch_one, execute_write
from services.audit_service import AuditService


class FineService:
    """Manages overdue/damage/lost fine calculation, payment collection, and waivers."""

    @staticmethod
    def get_fine_policy():
        rows = fetch_all("SELECT setting_key, setting_value FROM system_settings")
        cfg = {r["setting_key"]: r["setting_value"] for r in rows}
        return {
            "daily_fine_rate": float(cfg.get("daily_fine_rate", 5.0)),
            "grace_days": int(float(cfg.get("grace_days", 0))),
            "currency_symbol": cfg.get("currency_symbol", "₹"),
        }

    @staticmethod
    def calculate_overdue_fine(due_date_str, return_dt=None):
        """Computes (billable_overdue_days, fine_amount, daily_rate) from due_date."""
        policy = FineService.get_fine_policy()
        now = return_dt or datetime.now()
        due_dt = datetime.strptime(str(due_date_str)[:19], "%Y-%m-%d %H:%M:%S")
        raw_days = max(0, (now - due_dt).days)
        billable_days = max(0, raw_days - policy["grace_days"])
        amount = round(billable_days * policy["daily_fine_rate"], 2)
        return billable_days, amount, policy["daily_fine_rate"]

    @staticmethod
    def get_fines(institution_id=1, status=None, member_id=None):
        conditions = ["f.institution_id = ?"]
        params = [int(institution_id)]
        if status and status != "All":
            conditions.append("f.status = ?")
            params.append(status)
        if member_id is not None:
            conditions.append("f.member_id = ?")
            params.append(int(member_id))

        where_sql = " AND ".join(conditions)
        return fetch_all(
            f"""
            SELECT f.*, m.full_name AS member_name, m.email AS member_email,
                   b.title AS book_title, t.due_date, t.return_date
            FROM fines f
            JOIN members m ON f.member_id = m.member_id
            JOIN transactions t ON f.transaction_id = t.transaction_id
            JOIN books b ON t.book_id = b.book_id
            WHERE {where_sql}
            ORDER BY f.created_at DESC, f.fine_id DESC
            """,
            tuple(params),
        )

    @staticmethod
    def pay_fine(fine_id, amount=None, settled_by_user_id=None, actor_username="system"):
        fine = fetch_one("SELECT * FROM fines WHERE fine_id = ?", (int(fine_id),))
        if not fine:
            raise ValueError(f"Fine #{fine_id} not found.")
        if fine["status"] in ("Paid", "Waived"):
            raise ValueError(f"Fine #{fine_id} is already {fine['status']}.")

        remaining = round(float(fine["amount"]) - float(fine["paid_amount"]), 2)
        pay_amt = remaining if amount is None else round(float(amount), 2)
        if pay_amt <= 0:
            raise ValueError("Payment amount must be greater than zero.")
        if pay_amt > remaining:
            raise ValueError(f"Payment amount ({pay_amt}) exceeds remaining balance ({remaining}).")

        new_paid = round(float(fine["paid_amount"]) + pay_amt, 2)
        new_status = "Paid" if new_paid >= float(fine["amount"]) else "Partial"
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        settled_at = now_str if new_status == "Paid" else None

        execute_write(
            """
            UPDATE fines
            SET paid_amount = ?, status = ?, settled_at = ?, settled_by_user_id = ?
            WHERE fine_id = ?
            """,
            (new_paid, new_status, settled_at, settled_by_user_id, int(fine_id)),
        )
        AuditService.log_action(
            "PAY_FINE", "fine", fine_id,
            f"Collected {pay_amt}; status={new_status}",
            user_id=settled_by_user_id, username=actor_username,
            institution_id=fine.get("institution_id", 1),
        )
        return fetch_one("SELECT * FROM fines WHERE fine_id = ?", (int(fine_id),))

    @staticmethod
    def waive_fine(fine_id, settled_by_user_id=None, actor_username="admin"):
        fine = fetch_one("SELECT * FROM fines WHERE fine_id = ?", (int(fine_id),))
        if not fine:
            raise ValueError(f"Fine #{fine_id} not found.")
        if fine["status"] in ("Paid", "Waived"):
            raise ValueError(f"Fine #{fine_id} is already {fine['status']}.")

        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        execute_write(
            """
            UPDATE fines
            SET status = 'Waived', settled_at = ?, settled_by_user_id = ?
            WHERE fine_id = ?
            """,
            (now_str, settled_by_user_id, int(fine_id)),
        )
        AuditService.log_action(
            "WAIVE_FINE", "fine", fine_id,
            f"Waived remaining fine amount ({fine['amount'] - fine['paid_amount']})",
            user_id=settled_by_user_id, username=actor_username,
            institution_id=fine.get("institution_id", 1),
        )
        return fetch_one("SELECT * FROM fines WHERE fine_id = ?", (int(fine_id),))

    @staticmethod
    def get_fine_summary(institution_id=1):
        row = fetch_one(
            """
            SELECT
                COALESCE(SUM(amount), 0) AS total_assessed,
                COALESCE(SUM(paid_amount), 0) AS total_collected,
                COALESCE(SUM(CASE WHEN status = 'Waived' THEN amount - paid_amount ELSE 0 END), 0) AS total_waived,
                COALESCE(SUM(CASE WHEN status IN ('Unpaid', 'Partial') THEN amount - paid_amount ELSE 0 END), 0) AS total_outstanding,
                COUNT(CASE WHEN status IN ('Unpaid', 'Partial') THEN 1 END) AS open_fines_count
            FROM fines
            WHERE institution_id = ?
            """,
            (int(institution_id),),
        )
        return row or {
            "total_assessed": 0.0,
            "total_collected": 0.0,
            "total_waived": 0.0,
            "total_outstanding": 0.0,
            "open_fines_count": 0,
        }
