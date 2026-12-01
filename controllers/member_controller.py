import re
from datetime import datetime, timedelta
from database.db_connection import fetch_all, fetch_one, execute_write
from services.audit_service import AuditService

MEMBERSHIP_TIERS = {
    "Student": 5,
    "Faculty": 10,
    "Staff": 6,
    "Public": 3,
}


class MemberController:
    @staticmethod
    def get_all_members(institution_id=1):
        query = """
            SELECT m.*,
                   COUNT(CASE WHEN t.status IN ('Issued', 'Overdue') THEN 1 END) as active_loans,
                   COALESCE((SELECT SUM(f.amount - f.paid_amount) FROM fines f WHERE f.member_id = m.member_id AND f.status IN ('Unpaid','Partial')), 0) as unpaid_fines
            FROM members m
            LEFT JOIN transactions t ON m.member_id = t.member_id
            WHERE m.institution_id = ? AND m.is_archived = 0
            GROUP BY m.member_id
            ORDER BY m.registration_date DESC, m.member_id DESC
        """
        return fetch_all(query, (int(institution_id),))

    @staticmethod
    def get_member_by_id(member_id):
        try:
            mid = int(member_id)
        except (ValueError, TypeError):
            return None
        query = """
            SELECT m.*,
                   COUNT(CASE WHEN t.status IN ('Issued', 'Overdue') THEN 1 END) as active_loans,
                   COALESCE((SELECT SUM(f.amount - f.paid_amount) FROM fines f WHERE f.member_id = m.member_id AND f.status IN ('Unpaid','Partial')), 0) as unpaid_fines
            FROM members m
            LEFT JOIN transactions t ON m.member_id = t.member_id
            WHERE m.member_id = ? AND m.is_archived = 0
            GROUP BY m.member_id
        """
        return fetch_one(query, (mid,))

    @staticmethod
    def get_member_by_name(full_name):
        clean = str(full_name).strip()
        if not clean:
            return None
        query = """
            SELECT m.*,
                   COUNT(CASE WHEN t.status IN ('Issued', 'Overdue') THEN 1 END) as active_loans
            FROM members m
            LEFT JOIN transactions t ON m.member_id = t.member_id
            WHERE LOWER(m.full_name) = LOWER(?) AND m.is_archived = 0
            GROUP BY m.member_id
            LIMIT 1
        """
        member = fetch_one(query, (clean,))
        if not member:
            query_partial = """
                SELECT m.*,
                       COUNT(CASE WHEN t.status IN ('Issued', 'Overdue') THEN 1 END) as active_loans
                FROM members m
                LEFT JOIN transactions t ON m.member_id = t.member_id
                WHERE m.full_name LIKE ? AND m.is_archived = 0
                GROUP BY m.member_id
                LIMIT 1
            """
            member = fetch_one(query_partial, (f"%{clean}%",))
        return member

    @staticmethod
    def search_members_autocomplete(query_text, limit=15, institution_id=1):
        clean = str(query_text).strip()
        if not clean:
            query = """
                SELECT m.*,
                       COUNT(CASE WHEN t.status IN ('Issued', 'Overdue') THEN 1 END) as active_loans
                FROM members m
                LEFT JOIN transactions t ON m.member_id = t.member_id
                WHERE m.institution_id = ? AND m.is_archived = 0
                GROUP BY m.member_id
                ORDER BY m.full_name ASC
                LIMIT ?
            """
            return fetch_all(query, (int(institution_id), limit))
        else:
            like = f"%{clean}%"
            try:
                mid = int(clean)
            except ValueError:
                mid = -1
            query = """
                SELECT m.*,
                       COUNT(CASE WHEN t.status IN ('Issued', 'Overdue') THEN 1 END) as active_loans
                FROM members m
                LEFT JOIN transactions t ON m.member_id = t.member_id
                WHERE m.institution_id = ? AND m.is_archived = 0
                  AND (m.full_name LIKE ? OR m.email LIKE ? OR m.phone LIKE ? OR m.member_code LIKE ? OR m.member_id = ?)
                GROUP BY m.member_id
                ORDER BY
                    CASE WHEN LOWER(m.full_name) LIKE LOWER(?) THEN 1 ELSE 2 END,
                    m.full_name ASC
                LIMIT ?
            """
            return fetch_all(query, (int(institution_id), like, like, like, like, mid, f"{clean}%", limit))

    @staticmethod
    def add_member(
        full_name, email="", phone="", address="",
        membership_tier="Student", max_books_allowed=None, expiry_date=None,
        institution_id=1, branch_id=1, actor_username="system"
    ):
        full_name = str(full_name).strip() if full_name else ""
        email = str(email).strip() if email else ""
        phone = str(phone).strip() if phone else ""
        address = str(address).strip() if address else ""
        membership_tier = str(membership_tier or "Student").strip()
        if membership_tier not in MEMBERSHIP_TIERS:
            membership_tier = "Student"

        if not full_name:
            raise ValueError("Full name is required.")

        if email and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            raise ValueError("Invalid email format.")

        if max_books_allowed is None:
            max_books_allowed = MEMBERSHIP_TIERS[membership_tier]
        else:
            max_books_allowed = max(1, int(max_books_allowed))

        if not expiry_date:
            expiry_date = (datetime.now() + timedelta(days=365)).strftime("%Y-%m-%d %H:%M:%S")

        query = """
            INSERT INTO members (
                institution_id, branch_id, full_name, email, phone, address,
                membership_tier, max_books_allowed, expiry_date, account_status
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')
        """
        new_id = execute_write(
            query,
            (int(institution_id), int(branch_id), full_name, email, phone, address, membership_tier, max_books_allowed, expiry_date),
        )
        member_code = f"MEM-{1000 + new_id}"
        execute_write("UPDATE members SET member_code = ? WHERE member_id = ?", (member_code, new_id))
        AuditService.log_action(
            "ADD_MEMBER", "member", new_id, f"Registered '{full_name}' ({membership_tier})",
            username=actor_username, institution_id=institution_id,
        )
        return new_id

    @staticmethod
    def update_member(
        member_id, full_name, email="", phone="", address="",
        membership_tier=None, max_books_allowed=None, account_status=None, actor_username="system"
    ):
        full_name = str(full_name).strip() if full_name else ""
        email = str(email).strip() if email else ""
        phone = str(phone).strip() if phone else ""
        address = str(address).strip() if address else ""

        if not full_name:
            raise ValueError("Full name is required.")

        if email and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            raise ValueError("Invalid email format.")

        row = fetch_one("SELECT * FROM members WHERE member_id = ? AND is_archived = 0", (member_id,))
        if not row:
            raise ValueError("Member not found.")

        tier = membership_tier if membership_tier in MEMBERSHIP_TIERS else row.get("membership_tier", "Student")
        limit_val = int(max_books_allowed) if max_books_allowed is not None else row.get("max_books_allowed", 5)
        status_val = account_status if account_status in ("Active", "Suspended", "Expired") else row.get("account_status", "Active")

        query = """
            UPDATE members SET
            full_name = ?, email = ?, phone = ?, address = ?,
            membership_tier = ?, max_books_allowed = ?, account_status = ?
            WHERE member_id = ?
        """
        execute_write(query, (full_name, email, phone, address, tier, limit_val, status_val, member_id))
        AuditService.log_action(
            "UPDATE_MEMBER", "member", member_id, f"Updated '{full_name}' (status={status_val})",
            username=actor_username, institution_id=row.get("institution_id", 1),
        )

    @staticmethod
    def search_members(query_text, institution_id=1):
        clean_text = str(query_text).strip()
        like_text = f"%{clean_text}%"
        try:
            member_id_val = int(clean_text)
        except ValueError:
            member_id_val = -1

        query = """
            SELECT m.*,
                   COUNT(CASE WHEN t.status IN ('Issued', 'Overdue') THEN 1 END) as active_loans,
                   COALESCE((SELECT SUM(f.amount - f.paid_amount) FROM fines f WHERE f.member_id = m.member_id AND f.status IN ('Unpaid','Partial')), 0) as unpaid_fines
            FROM members m
            LEFT JOIN transactions t ON m.member_id = t.member_id
            WHERE m.institution_id = ? AND m.is_archived = 0
              AND (m.full_name LIKE ? OR m.email LIKE ? OR m.phone LIKE ? OR m.member_code LIKE ? OR m.member_id = ?)
            GROUP BY m.member_id
            ORDER BY m.registration_date DESC, m.member_id DESC
        """
        return fetch_all(query, (int(institution_id), like_text, like_text, like_text, like_text, member_id_val))

    @staticmethod
    def delete_member(member_id, actor_username="system"):
        row = fetch_one("SELECT * FROM members WHERE member_id = ? AND is_archived = 0", (member_id,))
        if not row:
            raise ValueError("Member not found.")

        active = fetch_one(
            "SELECT COUNT(*) as count FROM transactions WHERE member_id = ? AND status IN ('Issued', 'Overdue')",
            (member_id,),
        )
        if active and active['count'] > 0:
            raise ValueError("Cannot delete member with currently issued or overdue books.")

        history = fetch_one("SELECT COUNT(*) as count FROM transactions WHERE member_id = ?", (member_id,))
        if history and history['count'] > 0:
            execute_write("UPDATE members SET is_archived = 1, account_status = 'Expired' WHERE member_id = ?", (member_id,))
            AuditService.log_action(
                "ARCHIVE_MEMBER", "member", member_id, f"Soft-archived '{row['full_name']}' (has loan history)",
                username=actor_username, institution_id=row.get("institution_id", 1),
            )
        else:
            execute_write("DELETE FROM members WHERE member_id = ?", (member_id,))
            AuditService.log_action(
                "DELETE_MEMBER", "member", member_id, f"Deleted '{row['full_name']}'",
                username=actor_username, institution_id=row.get("institution_id", 1),
            )
