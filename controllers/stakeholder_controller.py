import re
from database.db_connection import fetch_all, fetch_one, execute_write
from services.audit_service import AuditService


class StakeholderController:
    """Controller managing CRUD, search, filtering, and statistics for library stakeholders."""

    STAKEHOLDER_ROLES = [
        "Admin",
        "Librarian",
        "Student",
        "Faculty",
        "Library Staff",
        "Supplier",
        "Other",
    ]

    @staticmethod
    def _validate_inputs(full_name, email, contact_number, stakeholder_type):
        full_name = str(full_name).strip() if full_name else ""
        email = str(email).strip() if email else ""
        contact_number = str(contact_number).strip() if contact_number else ""
        stakeholder_type = str(stakeholder_type).strip() if stakeholder_type else ""

        if not full_name:
            raise ValueError("Full Name is required.")

        if not stakeholder_type:
            raise ValueError("Stakeholder Type / Role is required.")

        if email and not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email):
            raise ValueError("Invalid email address format (e.g. name@example.com).")

        if contact_number:
            digits = re.sub(r"\D", "", contact_number)
            if len(digits) < 7 or len(digits) > 15:
                raise ValueError("Contact Number must contain between 7 and 15 digits.")
            if not re.match(r"^[0-9+\-\s()]+$", contact_number):
                raise ValueError("Contact Number contains invalid characters.")

        return full_name, email, contact_number, stakeholder_type

    @staticmethod
    def get_all_stakeholders():
        return fetch_all(
            "SELECT * FROM stakeholders ORDER BY registration_date DESC, stakeholder_id DESC"
        )

    @staticmethod
    def get_stakeholder_by_id(stakeholder_id):
        try:
            sid = int(stakeholder_id)
        except (ValueError, TypeError):
            return None
        return fetch_one("SELECT * FROM stakeholders WHERE stakeholder_id = ?", (sid,))

    @staticmethod
    def add_stakeholder(
        full_name,
        email="",
        contact_number="",
        address="",
        stakeholder_type="Student",
        notes="",
        member_id=None,
    ):
        full_name, email, contact_number, stakeholder_type = StakeholderController._validate_inputs(
            full_name, email, contact_number, stakeholder_type
        )
        address = str(address).strip() if address else ""
        notes = str(notes).strip() if notes else ""

        if member_id is not None:
            member_row = fetch_one("SELECT member_id FROM members WHERE member_id = ?", (member_id,))
            if not member_row:
                raise ValueError(f"Linked Member ID #{member_id} does not exist.")

        query = """
            INSERT INTO stakeholders (
                full_name, email, contact_number, address, stakeholder_type, notes, member_id
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """
        new_id = execute_write(
            query,
            (full_name, email, contact_number, address, stakeholder_type, notes, member_id),
        )
        AuditService.log_action(
            "ADD_STAKEHOLDER", "stakeholder", new_id,
            f"Added {stakeholder_type} '{full_name}'"
        )
        return new_id

    @staticmethod
    def update_stakeholder(
        stakeholder_id,
        full_name,
        email="",
        contact_number="",
        address="",
        stakeholder_type="Student",
        notes="",
        member_id=None,
    ):
        try:
            sid = int(stakeholder_id)
        except (ValueError, TypeError):
            raise ValueError("Invalid Stakeholder ID.")

        existing = fetch_one("SELECT stakeholder_id FROM stakeholders WHERE stakeholder_id = ?", (sid,))
        if not existing:
            raise ValueError(f"Stakeholder #{sid} not found.")

        full_name, email, contact_number, stakeholder_type = StakeholderController._validate_inputs(
            full_name, email, contact_number, stakeholder_type
        )
        address = str(address).strip() if address else ""
        notes = str(notes).strip() if notes else ""

        if member_id is not None:
            member_row = fetch_one("SELECT member_id FROM members WHERE member_id = ?", (member_id,))
            if not member_row:
                raise ValueError(f"Linked Member ID #{member_id} does not exist.")

        query = """
            UPDATE stakeholders
            SET full_name = ?, email = ?, contact_number = ?, address = ?,
                stakeholder_type = ?, notes = ?, member_id = ?
            WHERE stakeholder_id = ?
        """
        execute_write(
            query,
            (full_name, email, contact_number, address, stakeholder_type, notes, member_id, sid),
        )

    @staticmethod
    def delete_stakeholder(stakeholder_id):
        try:
            sid = int(stakeholder_id)
        except (ValueError, TypeError):
            raise ValueError("Invalid Stakeholder ID.")

        existing = fetch_one("SELECT stakeholder_id FROM stakeholders WHERE stakeholder_id = ?", (sid,))
        if not existing:
            raise ValueError(f"Stakeholder #{sid} not found.")

        execute_write("DELETE FROM stakeholders WHERE stakeholder_id = ?", (sid,))
        AuditService.log_action("DELETE_STAKEHOLDER", "stakeholder", sid, "Deleted stakeholder")

    @staticmethod
    def search_and_filter_stakeholders(query_text="", role_filter="All Roles"):
        clean_query = str(query_text).strip() if query_text else ""
        clean_role = str(role_filter).strip() if role_filter else "All Roles"

        conditions = []
        params = []

        if clean_query:
            like = f"%{clean_query}%"
            try:
                sid_val = int(clean_query)
            except ValueError:
                sid_val = -1
            conditions.append(
                "(full_name LIKE ? OR email LIKE ? OR contact_number LIKE ? OR stakeholder_id = ?)"
            )
            params.extend([like, like, like, sid_val])

        if clean_role and clean_role not in ("All", "All Roles"):
            if clean_role == "Librarians & Staff":
                conditions.append("stakeholder_type IN ('Librarian', 'Library Staff')")
            else:
                conditions.append("stakeholder_type = ?")
                params.append(clean_role)

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        query = f"""
            SELECT * FROM stakeholders
            {where_clause}
            ORDER BY registration_date DESC, stakeholder_id DESC
        """
        return fetch_all(query, tuple(params))

    @staticmethod
    def get_stakeholder_stats():
        total_row = fetch_one("SELECT COUNT(*) as count FROM stakeholders")
        students_row = fetch_one(
            "SELECT COUNT(*) as count FROM stakeholders WHERE stakeholder_type = 'Student'"
        )
        faculty_row = fetch_one(
            "SELECT COUNT(*) as count FROM stakeholders WHERE stakeholder_type = 'Faculty'"
        )
        staff_row = fetch_one(
            "SELECT COUNT(*) as count FROM stakeholders WHERE stakeholder_type IN ('Librarian', 'Library Staff')"
        )

        return {
            "total_stakeholders": total_row["count"] if total_row else 0,
            "total_students": students_row["count"] if students_row else 0,
            "total_faculty": faculty_row["count"] if faculty_row else 0,
            "total_librarians_staff": staff_row["count"] if staff_row else 0,
        }
