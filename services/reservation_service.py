from datetime import datetime, timedelta
from database.db_connection import fetch_all, fetch_one, execute_write
from services.audit_service import AuditService


class ReservationService:
    """Manages book waitlist reservations and automatic ready-for-pickup holds."""

    @staticmethod
    def create_reservation(book_id, member_id, institution_id=1, branch_id=1, actor_username="system"):
        book = fetch_one("SELECT * FROM books WHERE book_id = ? AND is_archived = 0", (int(book_id),))
        if not book:
            raise ValueError(f"Book #{book_id} not found.")

        member = fetch_one("SELECT * FROM members WHERE member_id = ? AND is_archived = 0", (int(member_id),))
        if not member:
            raise ValueError(f"Member #{member_id} not found.")
        if member.get("account_status", "Active") != "Active":
            raise ValueError(f"Member account is '{member.get('account_status')}'. Cannot reserve books.")

        active_loan = fetch_one(
            "SELECT transaction_id FROM transactions WHERE book_id = ? AND member_id = ? AND status IN ('Issued', 'Overdue')",
            (int(book_id), int(member_id)),
        )
        if active_loan:
            raise ValueError("Member already has an active copy of this book on loan.")

        dup = fetch_one(
            "SELECT reservation_id FROM reservations WHERE book_id = ? AND member_id = ? AND status IN ('Pending', 'Ready')",
            (int(book_id), int(member_id)),
        )
        if dup:
            raise ValueError("Member already has an active reservation for this book.")

        status = "Ready" if book["available_copies"] > 0 else "Pending"
        expires_at = (
            (datetime.now() + timedelta(hours=48)).strftime("%Y-%m-%d %H:%M:%S")
            if status == "Ready"
            else None
        )
        res_id = execute_write(
            """
            INSERT INTO reservations (institution_id, branch_id, book_id, member_id, expires_at, status)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (institution_id, branch_id, int(book_id), int(member_id), expires_at, status),
        )
        AuditService.log_action(
            "CREATE_RESERVATION", "reservation", res_id,
            f"Book #{book_id} reserved for Member #{member_id} (status={status})",
            username=actor_username, institution_id=institution_id,
        )
        return fetch_one("SELECT * FROM reservations WHERE reservation_id = ?", (res_id,))

    @staticmethod
    def list_reservations(institution_id=1, status=None, member_id=None):
        conditions = ["r.institution_id = ?"]
        params = [int(institution_id)]
        if status and status != "All":
            conditions.append("r.status = ?")
            params.append(status)
        if member_id is not None:
            conditions.append("r.member_id = ?")
            params.append(int(member_id))

        return fetch_all(
            f"""
            SELECT r.*, b.title AS book_title, b.isbn, b.available_copies,
                   m.full_name AS member_name, m.email AS member_email
            FROM reservations r
            JOIN books b ON r.book_id = b.book_id
            JOIN members m ON r.member_id = m.member_id
            WHERE {' AND '.join(conditions)}
            ORDER BY r.reserved_at ASC
            """,
            tuple(params),
        )

    @staticmethod
    def cancel_reservation(reservation_id, actor_username="system"):
        row = fetch_one("SELECT * FROM reservations WHERE reservation_id = ?", (int(reservation_id),))
        if not row:
            raise ValueError(f"Reservation #{reservation_id} not found.")
        if row["status"] not in ("Pending", "Ready"):
            raise ValueError(f"Cannot cancel reservation with status '{row['status']}'.")
        execute_write(
            "UPDATE reservations SET status = 'Cancelled' WHERE reservation_id = ?",
            (int(reservation_id),),
        )
        AuditService.log_action(
            "CANCEL_RESERVATION", "reservation", reservation_id,
            "Reservation cancelled", username=actor_username,
            institution_id=row.get("institution_id", 1),
        )
