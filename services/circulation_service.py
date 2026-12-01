from datetime import datetime, timedelta
from database.db_connection import fetch_all, fetch_one, get_db
from services.audit_service import AuditService
from services.fine_service import FineService


class CirculationService:
    """Atomic book circulation engine with borrowing limits, fines, renewals, and reservation promotion."""

    @staticmethod
    def check_overdue_transactions(institution_id=None):
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        with get_db() as conn:
            if institution_id is not None:
                conn.execute(
                    "UPDATE transactions SET status = 'Overdue' WHERE status = 'Issued' AND due_date < ? AND institution_id = ?",
                    (now_str, int(institution_id)),
                )
            else:
                conn.execute(
                    "UPDATE transactions SET status = 'Overdue' WHERE status = 'Issued' AND due_date < ?",
                    (now_str,),
                )
            conn.commit()

    @staticmethod
    def issue_book(
        book_id,
        member_id,
        days_to_due=14,
        institution_id=1,
        branch_id=1,
        issued_by_user_id=None,
        actor_username="system",
    ):
        CirculationService.check_overdue_transactions()
        try:
            book_id = int(book_id)
            member_id = int(member_id)
            days_to_due = int(days_to_due)
        except (ValueError, TypeError):
            raise ValueError("Book ID, Member ID, and Loan Duration must be valid integers.")

        issue_date = datetime.now()
        due_date = issue_date + timedelta(days=days_to_due)
        issue_str = issue_date.strftime("%Y-%m-%d %H:%M:%S")
        due_str = due_date.strftime("%Y-%m-%d %H:%M:%S")
        now_str = issue_str

        with get_db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            try:
                member = conn.execute(
                    "SELECT * FROM members WHERE member_id = ? AND is_archived = 0",
                    (member_id,),
                ).fetchone()
                if not member:
                    raise ValueError(f"Invalid Member ID ({member_id}): Member does not exist in database.")

                member = dict(member)
                if member.get("account_status", "Active") != "Active":
                    raise ValueError(
                        f"Member '{member['full_name']}' account is {member.get('account_status')}. Cannot issue books."
                    )
                if member.get("expiry_date"):
                    try:
                        exp_dt = datetime.strptime(str(member["expiry_date"])[:19], "%Y-%m-%d %H:%M:%S")
                        if exp_dt < issue_date:
                            raise ValueError(f"Member '{member['full_name']}' membership expired on {member['expiry_date'][:10]}.")
                    except ValueError as ve:
                        if "membership expired" in str(ve):
                            raise

                active_count = conn.execute(
                    "SELECT COUNT(*) FROM transactions WHERE member_id = ? AND status IN ('Issued', 'Overdue')",
                    (member_id,),
                ).fetchone()[0]
                max_allowed = int(member.get("max_books_allowed") or 5)
                if active_count >= max_allowed:
                    raise ValueError(
                        f"Borrowing limit reached: '{member['full_name']}' already has {active_count}/{max_allowed} active loans."
                    )

                book = conn.execute(
                    "SELECT * FROM books WHERE book_id = ? AND is_archived = 0",
                    (book_id,),
                ).fetchone()
                if not book:
                    raise ValueError(f"Invalid Book ID ({book_id}): Book does not exist in database.")
                book = dict(book)

                if book["available_copies"] <= 0:
                    raise ValueError(
                        f"No available copies to issue: Cannot issue '{book['title']}' (0 of {book['total_copies']} available in stock)."
                    )

                existing = conn.execute(
                    "SELECT transaction_id FROM transactions WHERE book_id = ? AND member_id = ? AND status IN ('Issued', 'Overdue')",
                    (book_id, member_id),
                ).fetchone()
                if existing:
                    raise ValueError(
                        f"Member '{member['full_name']}' already has an active copy of '{book['title']}' on loan."
                    )

                # Atomic conditional decrement prevents race-condition overselling
                upd = conn.execute(
                    "UPDATE books SET available_copies = available_copies - 1, updated_at = ? WHERE book_id = ? AND available_copies > 0",
                    (now_str, book_id),
                )
                if upd.rowcount != 1:
                    raise ValueError(f"No available copies to issue for '{book['title']}'.")

                cursor = conn.execute(
                    """
                    INSERT INTO transactions (
                        institution_id, branch_id, book_id, member_id,
                        issued_by_user_id, issue_date, due_date, status
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'Issued')
                    """,
                    (
                        book.get("institution_id", institution_id),
                        book.get("branch_id", branch_id),
                        book_id,
                        member_id,
                        issued_by_user_id,
                        issue_str,
                        due_str,
                    ),
                )
                txn_id = cursor.lastrowid

                # Fulfill any Ready/Pending reservation for this member & book
                conn.execute(
                    """
                    UPDATE reservations SET status = 'Fulfilled'
                    WHERE book_id = ? AND member_id = ? AND status IN ('Pending', 'Ready')
                    """,
                    (book_id, member_id),
                )
                conn.commit()
            except Exception:
                conn.rollback()
                raise

        AuditService.log_action(
            "ISSUE_BOOK",
            "transaction",
            txn_id,
            f"Issued '{book['title']}' (#{book_id}) to '{member['full_name']}' (#{member_id}), due {due_str[:10]}",
            user_id=issued_by_user_id,
            username=actor_username,
            institution_id=book.get("institution_id", institution_id),
        )
        return {
            "transaction_id": txn_id,
            "book_id": book_id,
            "book_title": book["title"],
            "member_id": member_id,
            "member_name": member["full_name"],
            "issue_date": issue_str,
            "due_date": due_str,
            "remaining_available": book["available_copies"] - 1,
        }

    @staticmethod
    def return_book(
        transaction_id,
        condition="Good",
        notes="",
        returned_to_user_id=None,
        actor_username="system",
    ):
        CirculationService.check_overdue_transactions()
        try:
            transaction_id = int(transaction_id)
        except (ValueError, TypeError):
            raise ValueError("Transaction ID must be a valid integer.")

        if condition not in ("Good", "Fair", "Damaged", "Lost"):
            raise ValueError("Return condition must be Good, Fair, Damaged, or Lost.")

        now = datetime.now()
        return_date = now.strftime("%Y-%m-%d %H:%M:%S")
        fine_amount = 0.0
        days_overdue = 0
        promoted_member_id = None

        with get_db() as conn:
            conn.execute("BEGIN IMMEDIATE")
            try:
                row = conn.execute(
                    """
                    SELECT t.*, b.title AS book_title, m.full_name AS member_name, m.email AS member_email
                    FROM transactions t
                    JOIN books b ON t.book_id = b.book_id
                    JOIN members m ON t.member_id = m.member_id
                    WHERE t.transaction_id = ?
                    """,
                    (transaction_id,),
                ).fetchone()
                if not row:
                    raise ValueError(f"Transaction ID #{transaction_id} not found in database.")
                row = dict(row)
                if row["status"] not in ("Issued", "Overdue"):
                    raise ValueError(f"Transaction #{transaction_id} is already marked as '{row['status']}'.")

                conn.execute(
                    """
                    UPDATE transactions
                    SET status = 'Returned', return_date = ?, condition_on_return = ?,
                        notes = ?, returned_to_user_id = ?
                    WHERE transaction_id = ?
                    """,
                    (return_date, condition, str(notes or "").strip(), returned_to_user_id, transaction_id),
                )

                book_id = row["book_id"]
                if condition in ("Good", "Fair"):
                    conn.execute(
                        "UPDATE books SET available_copies = MIN(total_copies, available_copies + 1), updated_at = ? WHERE book_id = ?",
                        (return_date, book_id),
                    )
                elif condition == "Damaged":
                    conn.execute(
                        "UPDATE books SET damaged_copies = damaged_copies + 1, updated_at = ? WHERE book_id = ?",
                        (return_date, book_id),
                    )
                elif condition == "Lost":
                    conn.execute(
                        "UPDATE books SET lost_copies = lost_copies + 1, updated_at = ? WHERE book_id = ?",
                        (return_date, book_id),
                    )

                # Overdue / Lost / Damaged fine assessment
                days_overdue, overdue_amt, daily_rate = FineService.calculate_overdue_fine(row["due_date"], now)
                extra_penalty = 500.0 if condition == "Lost" else (150.0 if condition == "Damaged" else 0.0)
                fine_amount = round(overdue_amt + extra_penalty, 2)

                if fine_amount > 0:
                    reason = "Overdue Return" if extra_penalty == 0 else f"{condition} Copy + Overdue"
                    conn.execute(
                        """
                        INSERT INTO fines (
                            institution_id, transaction_id, member_id,
                            days_overdue, fine_rate_per_day, amount, reason, status
                        )
                        VALUES (?, ?, ?, ?, ?, ?, ?, 'Unpaid')
                        """,
                        (
                            row.get("institution_id", 1),
                            transaction_id,
                            row["member_id"],
                            days_overdue,
                            daily_rate,
                            fine_amount,
                            reason,
                        ),
                    )

                # Promote next pending reservation if copy returned in borrowable condition
                if condition in ("Good", "Fair"):
                    next_res = conn.execute(
                        """
                        SELECT r.reservation_id, r.member_id, m.email, m.full_name
                        FROM reservations r
                        JOIN members m ON r.member_id = m.member_id
                        WHERE r.book_id = ? AND r.status = 'Pending'
                        ORDER BY r.reserved_at ASC
                        LIMIT 1
                        """,
                        (book_id,),
                    ).fetchone()
                    if next_res:
                        next_res = dict(next_res)
                        hold_exp = (now + timedelta(hours=48)).strftime("%Y-%m-%d %H:%M:%S")
                        conn.execute(
                            "UPDATE reservations SET status = 'Ready', expires_at = ? WHERE reservation_id = ?",
                            (hold_exp, next_res["reservation_id"]),
                        )
                        promoted_member_id = next_res["member_id"]
                        conn.execute(
                            """
                            INSERT INTO notifications (
                                institution_id, member_id, recipient_email, notification_type, subject, body, status
                            )
                            VALUES (?, ?, ?, 'RESERVATION_READY', ?, ?, 'Queued')
                            """,
                            (
                                row.get("institution_id", 1),
                                next_res["member_id"],
                                next_res.get("email") or "",
                                f"Reserved Book Available: {row['book_title']}",
                                f"Hello {next_res['full_name']}, '{row['book_title']}' is now available for pickup until {hold_exp[:16]}.",
                            ),
                        )

                conn.commit()
            except Exception:
                conn.rollback()
                raise

        AuditService.log_action(
            "RETURN_BOOK",
            "transaction",
            transaction_id,
            f"Returned '{row['book_title']}' (condition={condition}, days_overdue={days_overdue}, fine={fine_amount})",
            user_id=returned_to_user_id,
            username=actor_username,
            institution_id=row.get("institution_id", 1),
        )
        return {
            "transaction_id": transaction_id,
            "book_title": row["book_title"],
            "member_name": row["member_name"],
            "return_date": return_date,
            "condition": condition,
            "days_overdue": days_overdue,
            "fine_amount": fine_amount,
            "promoted_reservation_member_id": promoted_member_id,
        }

    @staticmethod
    def renew_book(transaction_id, extra_days=14, actor_username="system"):
        CirculationService.check_overdue_transactions()
        row = fetch_one(
            """
            SELECT t.*, b.title AS book_title, m.full_name AS member_name
            FROM transactions t
            JOIN books b ON t.book_id = b.book_id
            JOIN members m ON t.member_id = m.member_id
            WHERE t.transaction_id = ?
            """,
            (int(transaction_id),),
        )
        if not row:
            raise ValueError(f"Transaction #{transaction_id} not found.")
        if row["status"] not in ("Issued", "Overdue"):
            raise ValueError("Only active loans can be renewed.")
        if row.get("renewal_count", 0) >= row.get("max_renewals", 2):
            raise ValueError(f"Maximum renewal limit ({row.get('max_renewals', 2)}) reached for this loan.")

        waiting = fetch_one(
            "SELECT reservation_id FROM reservations WHERE book_id = ? AND member_id != ? AND status IN ('Pending', 'Ready')",
            (row["book_id"], row["member_id"]),
        )
        if waiting:
            raise ValueError("Cannot renew: another member has an active reservation on this title.")

        base_dt = max(datetime.now(), datetime.strptime(str(row["due_date"])[:19], "%Y-%m-%d %H:%M:%S"))
        new_due = (base_dt + timedelta(days=int(extra_days))).strftime("%Y-%m-%d %H:%M:%S")
        with get_db() as conn:
            conn.execute(
                """
                UPDATE transactions
                SET due_date = ?, renewal_count = renewal_count + 1, status = 'Issued'
                WHERE transaction_id = ?
                """,
                (new_due, int(transaction_id)),
            )
            conn.commit()

        AuditService.log_action(
            "RENEW_BOOK",
            "transaction",
            transaction_id,
            f"Renewed '{row['book_title']}' for {row['member_name']} until {new_due[:10]}",
            username=actor_username,
            institution_id=row.get("institution_id", 1),
        )
        return {"transaction_id": int(transaction_id), "new_due_date": new_due, "renewal_count": row.get("renewal_count", 0) + 1}
