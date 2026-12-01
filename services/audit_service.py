import logging
import os
from logging.handlers import RotatingFileHandler
from database.db_connection import execute_write, fetch_all

_LOG_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "logs")
_logger = None


def get_logger():
    """Returns a rotating file logger for operational and security events."""
    global _logger
    if _logger is not None:
        return _logger

    os.makedirs(_LOG_DIR, exist_ok=True)
    logger = logging.getLogger("lms_pro")
    logger.setLevel(logging.INFO)
    if not logger.handlers:
        handler = RotatingFileHandler(
            os.path.join(_LOG_DIR, "lms.log"),
            maxBytes=2 * 1024 * 1024,
            backupCount=5,
            encoding="utf-8",
        )
        formatter = logging.Formatter("%(asctime)s [%(levelname)s] %(message)s")
        handler.setFormatter(formatter)
        logger.addHandler(handler)
    _logger = logger
    return logger


class AuditService:
    """Records immutable audit events and retrieves activity history."""

    @staticmethod
    def log_action(
        action,
        entity_type,
        entity_id=None,
        details="",
        user_id=None,
        username="system",
        institution_id=1,
    ):
        try:
            execute_write(
                """
                INSERT INTO audit_logs (institution_id, user_id, username, action, entity_type, entity_id, details)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    int(institution_id or 1),
                    user_id,
                    str(username or "system"),
                    str(action),
                    str(entity_type),
                    str(entity_id) if entity_id is not None else None,
                    str(details or ""),
                ),
            )
            get_logger().info(f"[{username}] {action} {entity_type}({entity_id}): {details}")
        except Exception as exc:
            get_logger().warning(f"Audit log skipped: {exc}")

    @staticmethod
    def get_audit_logs(institution_id=1, entity_type=None, limit=100):
        if entity_type and entity_type != "All":
            return fetch_all(
                """
                SELECT * FROM audit_logs
                WHERE institution_id = ? AND entity_type = ?
                ORDER BY created_at DESC, log_id DESC
                LIMIT ?
                """,
                (institution_id, entity_type, int(limit)),
            )
        return fetch_all(
            """
            SELECT * FROM audit_logs
            WHERE institution_id = ?
            ORDER BY created_at DESC, log_id DESC
            LIMIT ?
            """,
            (institution_id, int(limit)),
        )
