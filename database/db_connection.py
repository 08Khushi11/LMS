import sqlite3
import os
import contextlib
from datetime import datetime, timedelta

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'library.db')
SCHEMA_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'schema.sql')

# Incremental column upgrades for pre-existing library.db installations
_COLUMN_MIGRATIONS = {
    "books": [
        ("institution_id", "INTEGER NOT NULL DEFAULT 1"),
        ("branch_id", "INTEGER NOT NULL DEFAULT 1"),
        ("rack_location", "TEXT DEFAULT ''"),
        ("edition", "TEXT DEFAULT ''"),
        ("publication_year", "INTEGER"),
        ("damaged_copies", "INTEGER NOT NULL DEFAULT 0"),
        ("lost_copies", "INTEGER NOT NULL DEFAULT 0"),
        ("is_archived", "INTEGER NOT NULL DEFAULT 0"),
        ("updated_at", "TIMESTAMP"),
    ],
    "members": [
        ("institution_id", "INTEGER NOT NULL DEFAULT 1"),
        ("branch_id", "INTEGER NOT NULL DEFAULT 1"),
        ("member_code", "TEXT"),
        ("membership_tier", "TEXT NOT NULL DEFAULT 'Student'"),
        ("max_books_allowed", "INTEGER NOT NULL DEFAULT 5"),
        ("expiry_date", "TIMESTAMP"),
        ("account_status", "TEXT NOT NULL DEFAULT 'Active'"),
        ("is_archived", "INTEGER NOT NULL DEFAULT 0"),
    ],
    "transactions": [
        ("institution_id", "INTEGER NOT NULL DEFAULT 1"),
        ("branch_id", "INTEGER NOT NULL DEFAULT 1"),
        ("issued_by_user_id", "INTEGER"),
        ("returned_to_user_id", "INTEGER"),
        ("renewal_count", "INTEGER NOT NULL DEFAULT 0"),
        ("max_renewals", "INTEGER NOT NULL DEFAULT 2"),
        ("condition_on_return", "TEXT DEFAULT 'Good'"),
        ("notes", "TEXT DEFAULT ''"),
    ],
    "stakeholders": [
        ("institution_id", "INTEGER NOT NULL DEFAULT 1"),
    ],
}

_INDEX_STATEMENTS = [
    "CREATE INDEX IF NOT EXISTS idx_books_title ON books(title)",
    "CREATE INDEX IF NOT EXISTS idx_books_author ON books(author)",
    "CREATE INDEX IF NOT EXISTS idx_books_category ON books(category)",
    "CREATE INDEX IF NOT EXISTS idx_books_inst_arch ON books(institution_id, is_archived)",
    "CREATE INDEX IF NOT EXISTS idx_members_name ON members(full_name)",
    "CREATE INDEX IF NOT EXISTS idx_members_email ON members(email)",
    "CREATE INDEX IF NOT EXISTS idx_members_inst_arch ON members(institution_id, is_archived)",
    "CREATE INDEX IF NOT EXISTS idx_txns_status_due ON transactions(status, due_date)",
    "CREATE INDEX IF NOT EXISTS idx_txns_member ON transactions(member_id)",
    "CREATE INDEX IF NOT EXISTS idx_txns_book ON transactions(book_id)",
    "CREATE INDEX IF NOT EXISTS idx_fines_member_status ON fines(member_id, status)",
    "CREATE INDEX IF NOT EXISTS idx_res_book_status ON reservations(book_id, status)",
    "CREATE INDEX IF NOT EXISTS idx_audit_inst_time ON audit_logs(institution_id, created_at)",
]


def get_connection():
    """Returns a SQLite connection to the database with FK and WAL enabled."""
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA busy_timeout = 5000")
    try:
        conn.execute("PRAGMA journal_mode = WAL")
    except sqlite3.Error:
        pass
    return conn


@contextlib.contextmanager
def get_db():
    """Context manager for SQLite connections that ensures proper closing."""
    conn = get_connection()
    try:
        yield conn
    finally:
        conn.close()


def _apply_incremental_migrations(conn):
    """Safely adds any new enterprise columns and indexes to existing databases."""
    cursor = conn.cursor()
    for table, col_defs in _COLUMN_MIGRATIONS.items():
        cursor.execute(f"PRAGMA table_info({table})")
        existing_cols = {row[1] for row in cursor.fetchall()}
        for col_name, col_type in col_defs:
            if col_name not in existing_cols:
                cursor.execute(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_type}")

    for idx_sql in _INDEX_STATEMENTS:
        cursor.execute(idx_sql)


def _hash_default_password(plain_text):
    """Hashes a password using bcrypt when available, with pbkdf2 fallback."""
    try:
        import bcrypt
        return bcrypt.hashpw(plain_text.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")
    except Exception:
        import hashlib
        import secrets
        salt = secrets.token_hex(16)
        dk = hashlib.pbkdf2_hmac("sha256", plain_text.encode("utf-8"), salt.encode("utf-8"), 120000).hex()
        return f"pbkdf2_sha256${salt}${dk}"


def _seed_platform_defaults(conn):
    """Ensures default institution, branch, settings, and demo RBAC users exist."""
    cursor = conn.cursor()

    cursor.execute("SELECT COUNT(*) FROM institutions")
    if cursor.fetchone()[0] == 0:
        trial_end = (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d %H:%M:%S")
        cursor.execute(
            """
            INSERT INTO institutions (
                institution_id, name, slug, plan_tier, subscription_status,
                max_books, max_members, max_branches, monthly_price_inr, trial_ends_at
            )
            VALUES (1, 'Central Academic Library', 'central-academic', 'Institution', 'Active', 50000, 10000, 10, 5999, ?)
            """,
            (trial_end,),
        )

    cursor.execute("SELECT COUNT(*) FROM branches")
    if cursor.fetchone()[0] == 0:
        cursor.execute(
            """
            INSERT INTO branches (branch_id, institution_id, name, code, address, is_active)
            VALUES (1, 1, 'Main Campus Central Library', 'MAIN-01', 'Academic Block A, Campus', 1)
            """
        )

    default_settings = [
        ("daily_fine_rate", "5.0"),
        ("grace_days", "0"),
        ("default_loan_days", "14"),
        ("max_renewals", "2"),
        ("currency_symbol", "₹"),
    ]
    for k, v in default_settings:
        cursor.execute(
            "INSERT OR IGNORE INTO system_settings (setting_key, setting_value) VALUES (?, ?)",
            (k, v),
        )

    cursor.execute("SELECT COUNT(*) FROM users")
    if cursor.fetchone()[0] == 0:
        demo_users = [
            ("superadmin", "Platform Super Admin", "platform@lmspro.io", _hash_default_password("Admin@123"), "SuperAdmin", None),
            ("admin", "Dr. R. K. Malhotra", "rk.malhotra@college.edu", _hash_default_password("Admin@123"), "Admin", None),
            ("librarian", "Khushi Tewari", "khushbutewari68@gmail.com", _hash_default_password("Lib@123"), "Librarian", None),
            ("staff", "Suresh Nair", "suresh.nair@library.edu", _hash_default_password("Staff@123"), "Staff", None),
            ("student", "Kamlesh Tewari", "kamlesh.tewari@example.com", _hash_default_password("Student@123"), "Student", None),
        ]
        cursor.executemany(
            """
            INSERT INTO users (institution_id, branch_id, username, full_name, email, password_hash, role, member_id)
            VALUES (1, 1, ?, ?, ?, ?, ?, ?)
            """,
            demo_users,
        )


def initialize_database(seed_sample=False):
    """Initializes the database schema, runs migrations, and optionally seeds sample data."""
    with get_db() as conn:
        with open(SCHEMA_PATH, 'r', encoding='utf-8') as f:
            schema_script = f.read()
        conn.executescript(schema_script)
        _apply_incremental_migrations(conn)
        _seed_platform_defaults(conn)
        conn.commit()
    if seed_sample:
        seed_sample_data_if_empty()


def seed_sample_data_if_empty():
    """Seeds realistic sample books, members, transactions, and stakeholders if tables are empty."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM books")
        books_count = cursor.fetchone()[0]

        if books_count == 0:
            # Sample books: (isbn, title, author, category, publisher, rack_location, edition, year, total_copies, available_copies)
            sample_books = [
                ("978-0132350884", "Clean Code: A Handbook of Agile Software Craftsmanship", "Robert C. Martin", "Computer Science", "Prentice Hall", "CS-A1", "1st", 2008, 5, 4),
                ("978-0262033848", "Introduction to Algorithms (4th Edition)", "Thomas H. Cormen", "Algorithms", "MIT Press", "CS-A2", "4th", 2022, 4, 3),
                ("978-1593279288", "Python Crash Course: Hands-on Project-Based", "Eric Matthes", "Programming", "No Starch Press", "CS-B1", "3rd", 2023, 6, 5),
                ("978-0446310789", "To Kill a Mockingbird", "Harper Lee", "Classic Literature", "J.B. Lippincott & Co.", "LIT-C1", "Reprint", 1960, 3, 3),
                ("978-0451524935", "1984: A Dystopian Novel", "George Orwell", "Classic Literature", "Secker & Warburg", "LIT-C2", "1st", 1949, 4, 4),
                ("978-0134685991", "Effective Java (3rd Edition)", "Joshua Bloch", "Software Engineering", "Addison-Wesley", "CS-B4", "3rd", 2018, 3, 2),
                ("978-0141439518", "Pride and Prejudice", "Jane Austen", "Classic Literature", "T. Egerton", "LIT-C3", "Penguin", 1813, 3, 3),
                ("978-0078022159", "Database System Concepts (7th Edition)", "Abraham Silberschatz", "Database Systems", "McGraw-Hill", "DB-D1", "7th", 2019, 4, 4),
                ("978-0201633610", "Design Patterns: Elements of Reusable OO Software", "Erich Gamma", "Software Engineering", "Addison-Wesley", "CS-A5", "1st", 1994, 2, 0),
                ("978-0135957059", "The Pragmatic Programmer (20th Anniversary)", "David Thomas & Andrew Hunt", "Software Engineering", "Addison-Wesley", "CS-A6", "2nd", 2019, 3, 3),
            ]
            cursor.executemany(
                """
                INSERT INTO books (
                    isbn, title, author, category, publisher,
                    rack_location, edition, publication_year,
                    total_copies, available_copies
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                sample_books
            )

            expiry_std = (datetime.now() + timedelta(days=365)).strftime("%Y-%m-%d %H:%M:%S")
            # Sample members: (member_code, full_name, email, phone, address, tier, max_books, expiry)
            sample_members = [
                ("MEM-1001", "Kamlesh Tewari", "kamlesh.tewari@example.com", "+91 9876543210", "Civil Lines, Prayagraj", "Student", 5, expiry_std),
                ("MEM-1002", "Aarav Sharma", "aarav.sharma@example.com", "+91 9812345678", "Sector 62, Noida", "Student", 5, expiry_std),
                ("MEM-1003", "Priya Patel", "priya.patel@example.com", "+91 9723456789", "Navrangpura, Ahmedabad", "Student", 5, expiry_std),
                ("MEM-1004", "Rohan Verma", "rohan.verma@example.com", "+91 9934567890", "Indiranagar, Bengaluru", "Student", 5, expiry_std),
                ("MEM-1005", "Ananya Sen", "ananya.sen@example.com", "+91 9845678901", "Salt Lake, Kolkata", "Student", 5, expiry_std),
                ("MEM-2001", "Dr. Meera Joshi", "meera.joshi@college.edu", "+91 9823011223", "Faculty Block A, Campus", "Faculty", 10, expiry_std),
                ("MEM-1006", "Vikram Nair", "vikram.nair@student.edu", "+91 9765012345", "Hostel Block C, Room 214", "Student", 5, expiry_std),
            ]
            cursor.executemany(
                """
                INSERT INTO members (
                    member_code, full_name, email, phone, address,
                    membership_tier, max_books_allowed, expiry_date
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                sample_members
            )

            now = datetime.now()
            issue_1 = (now - timedelta(days=5)).strftime("%Y-%m-%d %H:%M:%S")
            due_1 = (now + timedelta(days=9)).strftime("%Y-%m-%d %H:%M:%S")

            issue_2 = (now - timedelta(days=20)).strftime("%Y-%m-%d %H:%M:%S")
            due_2 = (now - timedelta(days=6)).strftime("%Y-%m-%d %H:%M:%S")

            issue_3 = (now - timedelta(days=30)).strftime("%Y-%m-%d %H:%M:%S")
            due_3 = (now - timedelta(days=16)).strftime("%Y-%m-%d %H:%M:%S")
            return_3 = (now - timedelta(days=18)).strftime("%Y-%m-%d %H:%M:%S")

            issue_4 = (now - timedelta(days=3)).strftime("%Y-%m-%d %H:%M:%S")
            due_4 = (now + timedelta(days=11)).strftime("%Y-%m-%d %H:%M:%S")

            issue_5 = (now - timedelta(days=25)).strftime("%Y-%m-%d %H:%M:%S")
            due_5 = (now - timedelta(days=11)).strftime("%Y-%m-%d %H:%M:%S")

            issue_6 = (now - timedelta(days=2)).strftime("%Y-%m-%d %H:%M:%S")
            due_6 = (now + timedelta(days=12)).strftime("%Y-%m-%d %H:%M:%S")

            issue_7 = (now - timedelta(days=4)).strftime("%Y-%m-%d %H:%M:%S")
            due_7 = (now + timedelta(days=10)).strftime("%Y-%m-%d %H:%M:%S")

            sample_txns = [
                (1, 1, issue_1, due_1, None, "Issued"),
                (2, 2, issue_2, due_2, None, "Overdue"),
                (5, 3, issue_3, due_3, return_3, "Returned"),
                (3, 4, issue_4, due_4, None, "Issued"),
                (6, 5, issue_5, due_5, None, "Overdue"),
                (9, 6, issue_6, due_6, None, "Issued"),
                (9, 7, issue_7, due_7, None, "Issued"),
            ]
            cursor.executemany(
                """
                INSERT INTO transactions (book_id, member_id, issue_date, due_date, return_date, status)
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                sample_txns
            )

            # Seed realistic overdue fines, reservations, branches, notifications, and audit events
            cursor.execute("SELECT COUNT(*) FROM branches")
            if cursor.fetchone()[0] <= 1:
                cursor.executemany(
                    "INSERT OR IGNORE INTO branches (institution_id, name, code, address, is_active) VALUES (1, ?, ?, ?, 1)",
                    [
                        ("Engineering & CS Wing Library", "ENG-02", "Tech Block B, Floor 2"),
                        ("Digital & Reference Reading Room", "REF-03", "Research Annex, Ground Floor"),
                    ],
                )

            cursor.execute("SELECT COUNT(*) FROM fines")
            if cursor.fetchone()[0] == 0:
                cursor.executemany(
                    """
                    INSERT INTO fines (institution_id, transaction_id, member_id, days_overdue, fine_rate_per_day, amount, paid_amount, reason, status)
                    VALUES (1, ?, ?, ?, 5.0, ?, ?, ?, ?)
                    """,
                    [
                        (2, 2, 6, 30.0, 0.0, "Overdue Return", "Unpaid"),
                        (5, 5, 11, 55.0, 20.0, "Overdue Return", "Partial"),
                        (3, 3, 2, 10.0, 10.0, "Late Return Settlement", "Paid"),
                    ],
                )

            cursor.execute("SELECT COUNT(*) FROM reservations")
            if cursor.fetchone()[0] == 0:
                hold_exp = (now + timedelta(hours=48)).strftime("%Y-%m-%d %H:%M:%S")
                cursor.executemany(
                    """
                    INSERT INTO reservations (institution_id, branch_id, book_id, member_id, expires_at, status)
                    VALUES (1, 1, ?, ?, ?, ?)
                    """,
                    [
                        (9, 1, None, "Pending"),
                        (9, 3, None, "Pending"),
                        (1, 4, hold_exp, "Ready"),
                    ],
                )

            cursor.execute("SELECT COUNT(*) FROM notifications")
            if cursor.fetchone()[0] == 0:
                cursor.executemany(
                    """
                    INSERT INTO notifications (institution_id, member_id, recipient_email, notification_type, subject, body, status)
                    VALUES (1, ?, ?, ?, ?, ?, 'Queued')
                    """,
                    [
                        (2, "aarav.sharma@example.com", "OVERDUE_ALERT", "Overdue Notice: Introduction to Algorithms (4th Edition)", "Dear Aarav Sharma, your loan is 6 days overdue. Please return to avoid additional fines."),
                        (5, "ananya.sen@example.com", "OVERDUE_ALERT", "Overdue Notice: Effective Java (3rd Edition)", "Dear Ananya Sen, your loan is 11 days overdue. Current balance: INR 35.00."),
                        (4, "rohan.verma@example.com", "RESERVATION_READY", "Reserved Book Available: Clean Code", "Dear Rohan Verma, your reserved copy of Clean Code is ready for pickup for 48 hours."),
                    ],
                )

            cursor.execute("SELECT COUNT(*) FROM audit_logs")
            if cursor.fetchone()[0] == 0:
                cursor.executemany(
                    "INSERT INTO audit_logs (institution_id, username, action, entity_type, entity_id, details) VALUES (1, ?, ?, ?, ?, ?)",
                    [
                        ("admin", "SEED_CATALOG", "book", "1-10", "Initialized core academic catalog (10 titles, 37 copies)"),
                        ("librarian", "ISSUE_BOOK", "transaction", "1", "Issued 'Clean Code' to Kamlesh Tewari"),
                        ("librarian", "ISSUE_BOOK", "transaction", "6", "Issued 'Design Patterns' to Dr. Meera Joshi"),
                        ("staff", "CREATE_RESERVATION", "reservation", "1", "Queued waitlist for Design Patterns (Out of Stock)"),
                    ],
                )

        cursor.execute("SELECT COUNT(*) FROM stakeholders")
        stakeholders_count = cursor.fetchone()[0]
        if stakeholders_count == 0:
            cursor.execute("SELECT member_id, full_name FROM members")
            member_map = {row[1]: row[0] for row in cursor.fetchall()}

            sample_stakeholders = [
                ("Khushi Tewari", "khushbutewari68@gmail.com", "+91 9411134112", "Central Library Wing, Campus", "Librarian", "Chief Librarian & TQM Project Lead", None),
                ("Dr. R. K. Malhotra", "rk.malhotra@college.edu", "+91 9810011223", "Admin Block, Room 101", "Admin", "Library Committee Chairperson & System Approver", None),
                ("Dr. Meera Joshi", "meera.joshi@college.edu", "+91 9823011223", "Faculty Block A, Campus", "Faculty", "Dept. of Computer Science — Book Recommendations", member_map.get("Dr. Meera Joshi")),
                ("Kamlesh Tewari", "kamlesh.tewari@example.com", "+91 9876543210", "Civil Lines, Prayagraj", "Student", "B.Tech CS — Active Borrower", member_map.get("Kamlesh Tewari")),
                ("Aarav Sharma", "aarav.sharma@example.com", "+91 9812345678", "Sector 62, Noida", "Student", "MCA Student — Regular Library User", member_map.get("Aarav Sharma")),
                ("Priya Patel", "priya.patel@example.com", "+91 9723456789", "Navrangpura, Ahmedabad", "Student", "B.Sc IT — Reference & Literature", member_map.get("Priya Patel")),
                ("Suresh Nair", "suresh.nair@library.edu", "+91 9833044556", "Circulation Desk 2", "Library Staff", "Circulation & Shelving Assistant", None),
                ("Apex Academic Books Pvt. Ltd.", "orders@apexacademic.in", "+91 1126543210", "Daryaganj, New Delhi", "Supplier", "Primary Technical & Textbook Supplier", None),
                ("Pearson India Education", "institutional@pearson.in", "+91 1204306500", "Sector 62, Noida", "Supplier", "Publisher & Bulk Catalog Vendor", None),
                ("IQAC Quality Audit Cell", "iqac.audit@college.edu", "+91 9899077665", "Quality Assurance Wing", "Other", "TQM Internal Review & Accreditation Auditor", None),
            ]
            cursor.executemany(
                """
                INSERT INTO stakeholders (full_name, email, contact_number, address, stakeholder_type, notes, member_id)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                sample_stakeholders
            )

        conn.commit()


def fetch_all(query, params=()):
    """Executes a SELECT query and returns all rows as list of dicts, safely closing connection."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(query, params)
        return [dict(row) for row in cursor.fetchall()]


def fetch_one(query, params=()):
    """Executes a SELECT query and returns a single row as dict (or None), safely closing connection."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(query, params)
        row = cursor.fetchone()
        return dict(row) if row else None


def execute_write(query, params=()):
    """Executes an INSERT/UPDATE/DELETE statement, commits and safely closes connection."""
    with get_db() as conn:
        cursor = conn.cursor()
        cursor.execute(query, params)
        conn.commit()
        return cursor.lastrowid


@contextlib.contextmanager
def execute_query(query, params=(), commit=False):
    """Context manager that executes a query, optionally commits, and always closes the connection."""
    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(query, params)
        if commit:
            conn.commit()
        yield cursor, conn
    except Exception as e:
        conn.rollback()
        raise e
    finally:
        conn.close()
