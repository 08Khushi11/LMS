import os
import secrets
from datetime import datetime, timedelta, timezone
import bcrypt
import jwt
from database.db_connection import fetch_one, fetch_all, execute_write, get_db
from services.audit_service import AuditService

JWT_SECRET = os.environ.get("LMS_JWT_SECRET", "lms-pro-dev-secret-change-in-production-2026")
JWT_ALGORITHM = "HS256"
TOKEN_EXPIRE_HOURS = 12
MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 15

ROLE_PERMISSIONS = {
    "SuperAdmin": {
        "books:read", "books:write", "books:delete",
        "members:read", "members:write", "members:delete",
        "circulation:issue", "circulation:return", "circulation:renew",
        "fines:read", "fines:settle", "reservations:manage",
        "stakeholders:read", "stakeholders:write",
        "analytics:read", "reports:export", "audit:read",
        "users:manage", "branches:manage", "saas:manage", "settings:manage",
    },
    "Admin": {
        "books:read", "books:write", "books:delete",
        "members:read", "members:write", "members:delete",
        "circulation:issue", "circulation:return", "circulation:renew",
        "fines:read", "fines:settle", "reservations:manage",
        "stakeholders:read", "stakeholders:write",
        "analytics:read", "reports:export", "audit:read",
        "users:manage", "branches:manage", "settings:manage",
    },
    "Librarian": {
        "books:read", "books:write", "books:delete",
        "members:read", "members:write",
        "circulation:issue", "circulation:return", "circulation:renew",
        "fines:read", "fines:settle", "reservations:manage",
        "stakeholders:read", "stakeholders:write",
        "analytics:read", "reports:export",
    },
    "Staff": {
        "books:read", "books:write",
        "members:read", "members:write",
        "circulation:issue", "circulation:return", "circulation:renew",
        "fines:read", "reservations:manage", "stakeholders:read",
    },
    "Faculty": {
        "books:read", "reservations:self", "opac:read",
    },
    "Student": {
        "books:read", "reservations:self", "opac:read",
    },
}


def hash_password(plain_password: str) -> str:
    """Hashes a plaintext password using bcrypt with a fresh salt."""
    if not plain_password or len(plain_password) < 6:
        raise ValueError("Password must be at least 6 characters long.")
    return bcrypt.hashpw(plain_password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verifies a plaintext password against bcrypt or legacy pbkdf2 hash."""
    if not plain_password or not password_hash:
        return False
    if password_hash.startswith("$2"):
        try:
            return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
        except Exception:
            return False
    if password_hash.startswith("pbkdf2_sha256$"):
        import hashlib
        _, salt, expected = password_hash.split("$", 2)
        dk = hashlib.pbkdf2_hmac("sha256", plain_password.encode("utf-8"), salt.encode("utf-8"), 120000).hex()
        return secrets.compare_digest(dk, expected)
    return False


def has_permission(role: str, permission: str) -> bool:
    return permission in ROLE_PERMISSIONS.get(role, set())


class AuthService:
    """Authentication, JWT token issuance, account lockout, and RBAC user management."""

    @staticmethod
    def create_access_token(user: dict) -> str:
        now = datetime.now(timezone.utc)
        payload = {
            "sub": str(user["user_id"]),
            "username": user["username"],
            "role": user["role"],
            "institution_id": user.get("institution_id", 1),
            "branch_id": user.get("branch_id", 1),
            "member_id": user.get("member_id"),
            "iat": now,
            "exp": now + timedelta(hours=TOKEN_EXPIRE_HOURS),
        }
        return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

    @staticmethod
    def decode_token(token: str) -> dict:
        try:
            return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        except jwt.ExpiredSignatureError:
            raise ValueError("Session token has expired. Please sign in again.")
        except jwt.InvalidTokenError:
            raise ValueError("Invalid authentication token.")

    @staticmethod
    def authenticate(username: str, password: str) -> dict:
        clean_user = str(username or "").strip().lower()
        if not clean_user or not password:
            raise ValueError("Username and password are required.")

        user = fetch_one("SELECT * FROM users WHERE LOWER(username) = ?", (clean_user,))
        if not user:
            raise ValueError("Invalid username or password.")

        if not user.get("is_active", 1):
            raise ValueError("Account is disabled. Contact your administrator.")

        locked_until = user.get("locked_until")
        if locked_until:
            try:
                lock_dt = datetime.strptime(str(locked_until)[:19], "%Y-%m-%d %H:%M:%S")
                if lock_dt > datetime.now():
                    raise ValueError(f"Account temporarily locked due to failed logins until {locked_until}.")
            except ValueError as ve:
                if "Account temporarily locked" in str(ve):
                    raise

        if not verify_password(password, user["password_hash"]):
            attempts = (user.get("failed_attempts") or 0) + 1
            lock_str = None
            if attempts >= MAX_FAILED_ATTEMPTS:
                lock_str = (datetime.now() + timedelta(minutes=LOCKOUT_MINUTES)).strftime("%Y-%m-%d %H:%M:%S")
            execute_write(
                "UPDATE users SET failed_attempts = ?, locked_until = ? WHERE user_id = ?",
                (attempts, lock_str, user["user_id"]),
            )
            AuditService.log_action(
                "LOGIN_FAILED", "user", user["user_id"],
                f"Failed login attempt #{attempts}",
                user_id=user["user_id"], username=user["username"],
                institution_id=user.get("institution_id", 1),
            )
            raise ValueError("Invalid username or password.")

        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        # Auto-link member_id by email if missing on Student/Faculty demo account
        if not user.get("member_id") and user.get("email"):
            matched_member = fetch_one(
                "SELECT member_id FROM members WHERE LOWER(email) = LOWER(?) AND is_archived = 0 LIMIT 1",
                (user["email"],),
            )
            if matched_member:
                user["member_id"] = matched_member["member_id"]
                execute_write("UPDATE users SET member_id = ? WHERE user_id = ?", (user["member_id"], user["user_id"]))

        execute_write(
            "UPDATE users SET failed_attempts = 0, locked_until = NULL, last_login = ? WHERE user_id = ?",
            (now_str, user["user_id"]),
        )
        token = AuthService.create_access_token(user)
        safe_user = {k: v for k, v in user.items() if k != "password_hash"}
        safe_user["permissions"] = sorted(ROLE_PERMISSIONS.get(user["role"], set()))

        AuditService.log_action(
            "LOGIN_SUCCESS", "user", user["user_id"],
            f"Signed in as {user['role']}",
            user_id=user["user_id"], username=user["username"],
            institution_id=user.get("institution_id", 1),
        )
        return {"access_token": token, "token_type": "bearer", "user": safe_user}

    @staticmethod
    def list_users(institution_id=1):
        return fetch_all(
            """
            SELECT user_id, institution_id, branch_id, username, full_name, email,
                   role, member_id, is_active, last_login, created_at
            FROM users
            WHERE institution_id = ?
            ORDER BY user_id ASC
            """,
            (institution_id,),
        )

    @staticmethod
    def create_user(username, full_name, password, role="Staff", email="", institution_id=1, branch_id=1, member_id=None):
        clean_user = str(username or "").strip().lower()
        clean_name = str(full_name or "").strip()
        if not clean_user:
            raise ValueError("Username is required.")
        if not clean_name:
            raise ValueError("Full name is required.")
        if role not in ROLE_PERMISSIONS:
            raise ValueError(f"Unsupported role '{role}'.")
        if fetch_one("SELECT user_id FROM users WHERE LOWER(username) = ?", (clean_user,)):
            raise ValueError(f"Username '{clean_user}' already exists.")

        pw_hash = hash_password(password)
        uid = execute_write(
            """
            INSERT INTO users (institution_id, branch_id, username, full_name, email, password_hash, role, member_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (institution_id, branch_id, clean_user, clean_name, str(email or "").strip(), pw_hash, role, member_id),
        )
        AuditService.log_action(
            "CREATE_USER", "user", uid, f"Created user '{clean_user}' ({role})",
            institution_id=institution_id,
        )
        return uid

    @staticmethod
    def set_user_active(user_id, is_active: bool, actor_username="admin"):
        user = fetch_one("SELECT * FROM users WHERE user_id = ?", (int(user_id),))
        if not user:
            raise ValueError("User not found.")
        execute_write("UPDATE users SET is_active = ? WHERE user_id = ?", (1 if is_active else 0, int(user_id)))
        AuditService.log_action(
            "UPDATE_USER_STATUS", "user", user_id,
            f"Set active={bool(is_active)}", username=actor_username,
            institution_id=user.get("institution_id", 1),
        )
