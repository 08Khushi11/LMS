import os
import smtplib
from datetime import datetime, timedelta
from email.message import EmailMessage
from database.db_connection import fetch_all, execute_write
from services.audit_service import AuditService


class NotificationService:
    """Queues and optionally dispatches due-date reminders and overdue alerts."""

    @staticmethod
    def queue_due_and_overdue_reminders(institution_id=1, actor_username="scheduler"):
        now = datetime.now()
        due_soon_limit = (now + timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S")
        today_prefix = now.strftime("%Y-%m-%d")

        loans = fetch_all(
            """
            SELECT t.transaction_id, t.due_date, t.status,
                   b.title AS book_title, m.member_id, m.full_name, m.email
            FROM transactions t
            JOIN books b ON t.book_id = b.book_id
            JOIN members m ON t.member_id = m.member_id
            WHERE t.institution_id = ? AND t.status IN ('Issued', 'Overdue') AND t.due_date <= ?
            """,
            (int(institution_id), due_soon_limit),
        )

        queued = []
        for loan in loans:
            ntype = "OVERDUE_ALERT" if loan["status"] == "Overdue" else "DUE_SOON_REMINDER"
            subject = (
                f"Overdue Notice: '{loan['book_title']}' (Txn #{loan['transaction_id']})"
                if ntype == "OVERDUE_ALERT"
                else f"Due Soon Reminder: '{loan['book_title']}' due {str(loan['due_date'])[:10]}"
            )
            # Prevent duplicate same-day alerts for the same member & subject
            existing = fetch_all(
                """
                SELECT notification_id FROM notifications
                WHERE member_id = ? AND subject = ? AND substr(created_at, 1, 10) = ?
                """,
                (loan["member_id"], subject, today_prefix),
            )
            if existing:
                continue

            body = (
                f"Dear {loan['full_name']},\n\n"
                f"This is an automated reminder regarding '{loan['book_title']}' "
                f"(Due Date: {str(loan['due_date'])[:10]}, Status: {loan['status']}).\n"
                f"Please return or renew the book at the library desk to avoid late fees."
            )
            nid = execute_write(
                """
                INSERT INTO notifications (institution_id, member_id, recipient_email, notification_type, subject, body, status)
                VALUES (?, ?, ?, ?, ?, ?, 'Queued')
                """,
                (institution_id, loan["member_id"], loan.get("email") or "", ntype, subject, body),
            )
            queued.append({"notification_id": nid, "type": ntype, "member": loan["full_name"], "subject": subject})

        if queued:
            AuditService.log_action(
                "QUEUE_REMINDERS", "notification", None,
                f"Queued {len(queued)} reminder notifications",
                username=actor_username, institution_id=institution_id,
            )
        return queued

    @staticmethod
    def dispatch_queued_smtp(institution_id=1):
        """Attempts SMTP delivery if SMTP_HOST is configured; leaves safe dry-run info otherwise."""
        smtp_host = os.environ.get("SMTP_HOST")
        pending = fetch_all(
            "SELECT * FROM notifications WHERE institution_id = ? AND status = 'Queued'",
            (int(institution_id),),
        )
        if not smtp_host:
            return {"smtp_configured": False, "queued_count": len(pending), "sent_count": 0}

        smtp_port = int(os.environ.get("SMTP_PORT", "587"))
        smtp_user = os.environ.get("SMTP_USER", "")
        smtp_pass = os.environ.get("SMTP_PASSWORD", "")
        sent = 0
        with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as server:
            server.starttls()
            if smtp_user:
                server.login(smtp_user, smtp_pass)
            for item in pending:
                if not item.get("recipient_email"):
                    continue
                msg = EmailMessage()
                msg["Subject"] = item["subject"]
                msg["From"] = smtp_user or "library@lmspro.local"
                msg["To"] = item["recipient_email"]
                msg.set_content(item["body"])
                server.send_message(msg)
                execute_write(
                    "UPDATE notifications SET status = 'Sent', sent_at = CURRENT_TIMESTAMP WHERE notification_id = ?",
                    (item["notification_id"],),
                )
                sent += 1
        return {"smtp_configured": True, "queued_count": len(pending), "sent_count": sent}

    @staticmethod
    def list_notifications(institution_id=1, limit=50):
        return fetch_all(
            """
            SELECT n.*, m.full_name AS member_name
            FROM notifications n
            LEFT JOIN members m ON n.member_id = m.member_id
            WHERE n.institution_id = ?
            ORDER BY n.created_at DESC, n.notification_id DESC
            LIMIT ?
            """,
            (int(institution_id), int(limit)),
        )
