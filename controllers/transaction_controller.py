from database.db_connection import fetch_all, fetch_one
from services.circulation_service import CirculationService


class TransactionController:
    @staticmethod
    def check_overdue_transactions():
        """Updates active issued transactions that passed their due date to Overdue status."""
        CirculationService.check_overdue_transactions()

    @staticmethod
    def get_dashboard_stats(institution_id=1):
        CirculationService.check_overdue_transactions()

        total_books_row = fetch_one(
            "SELECT COUNT(*) as count FROM books WHERE institution_id = ? AND is_archived = 0",
            (int(institution_id),),
        )
        total_members_row = fetch_one(
            "SELECT COUNT(*) as count FROM members WHERE institution_id = ? AND is_archived = 0",
            (int(institution_id),),
        )
        issued_row = fetch_one(
            "SELECT COUNT(*) as count FROM transactions WHERE institution_id = ? AND status IN ('Issued', 'Overdue')",
            (int(institution_id),),
        )
        overdue_row = fetch_one(
            "SELECT COUNT(*) as count FROM transactions WHERE institution_id = ? AND status = 'Overdue'",
            (int(institution_id),),
        )

        return {
            "total_books": total_books_row['count'] if total_books_row else 0,
            "total_members": total_members_row['count'] if total_members_row else 0,
            "currently_issued": issued_row['count'] if issued_row else 0,
            "overdue_books": overdue_row['count'] if overdue_row else 0,
        }

    @staticmethod
    def issue_book(book_id, member_id, days_to_due=14, issued_by_user_id=None, actor_username="system"):
        return CirculationService.issue_book(
            book_id=book_id,
            member_id=member_id,
            days_to_due=days_to_due,
            issued_by_user_id=issued_by_user_id,
            actor_username=actor_username,
        )

    @staticmethod
    def return_book(transaction_id, condition="Good", notes="", returned_to_user_id=None, actor_username="system"):
        return CirculationService.return_book(
            transaction_id=transaction_id,
            condition=condition,
            notes=notes,
            returned_to_user_id=returned_to_user_id,
            actor_username=actor_username,
        )

    @staticmethod
    def renew_book(transaction_id, extra_days=14, actor_username="system"):
        return CirculationService.renew_book(
            transaction_id=transaction_id,
            extra_days=extra_days,
            actor_username=actor_username,
        )

    @staticmethod
    def get_active_transactions(search_query="", institution_id=1, branch_id=None):
        CirculationService.check_overdue_transactions()
        clean = str(search_query).strip()
        branch_clause = " AND t.branch_id = ?" if branch_id is not None else ""
        if not clean:
            query = f"""
                SELECT t.transaction_id, b.book_id, b.title, b.isbn, m.member_id, m.full_name,
                       t.issue_date, t.due_date, t.status, t.renewal_count, t.max_renewals, t.branch_id
                FROM transactions t
                JOIN books b ON t.book_id = b.book_id
                JOIN members m ON t.member_id = m.member_id
                WHERE t.institution_id = ? AND t.status IN ('Issued', 'Overdue'){branch_clause}
                ORDER BY t.due_date ASC
            """
            params = [int(institution_id)] + ([int(branch_id)] if branch_id is not None else [])
            return fetch_all(query, tuple(params))
        else:
            like = f"%{clean}%"
            try:
                tid = int(clean)
            except ValueError:
                tid = -1
            query = f"""
                SELECT t.transaction_id, b.book_id, b.title, b.isbn, m.member_id, m.full_name,
                       t.issue_date, t.due_date, t.status, t.renewal_count, t.max_renewals, t.branch_id
                FROM transactions t
                JOIN books b ON t.book_id = b.book_id
                JOIN members m ON t.member_id = m.member_id
                WHERE t.institution_id = ? AND t.status IN ('Issued', 'Overdue'){branch_clause}
                  AND (m.full_name LIKE ? OR b.title LIKE ? OR b.isbn LIKE ? OR t.transaction_id = ? OR m.member_id = ?)
                ORDER BY t.due_date ASC
            """
            params = [int(institution_id)] + ([int(branch_id)] if branch_id is not None else []) + [like, like, like, tid, tid]
            return fetch_all(query, tuple(params))

    @staticmethod
    def get_member_active_loans(member_id):
        """Retrieves all currently issued or overdue books for a specific member."""
        CirculationService.check_overdue_transactions()
        try:
            mid = int(member_id)
        except (ValueError, TypeError):
            return []

        query = """
            SELECT t.transaction_id, b.book_id, b.title, b.author, b.isbn,
                   t.issue_date, t.due_date, t.status, t.renewal_count, t.max_renewals
            FROM transactions t
            JOIN books b ON t.book_id = b.book_id
            WHERE t.member_id = ? AND t.status IN ('Issued', 'Overdue')
            ORDER BY t.due_date ASC
        """
        return fetch_all(query, (mid,))

    @staticmethod
    def get_member_loan_history(member_id, limit=30):
        """Retrieves complete loan history (issued, returned, overdue) for a member."""
        try:
            mid = int(member_id)
        except (ValueError, TypeError):
            return []

        query = """
            SELECT t.transaction_id, b.title, b.author,
                   t.issue_date, t.due_date, t.return_date, t.status,
                   t.condition_on_return, t.renewal_count
            FROM transactions t
            JOIN books b ON t.book_id = b.book_id
            WHERE t.member_id = ?
            ORDER BY t.issue_date DESC
            LIMIT ?
        """
        return fetch_all(query, (mid, limit))

    @staticmethod
    def get_overdue_transactions(institution_id=1):
        """Returns all overdue loans."""
        CirculationService.check_overdue_transactions()
        query = """
            SELECT t.transaction_id, b.book_id, b.title, m.member_id, m.full_name, m.phone, m.email,
                   t.issue_date, t.due_date, t.status
            FROM transactions t
            JOIN books b ON t.book_id = b.book_id
            JOIN members m ON t.member_id = m.member_id
            WHERE t.institution_id = ? AND t.status = 'Overdue'
            ORDER BY t.due_date ASC
        """
        return fetch_all(query, (int(institution_id),))
