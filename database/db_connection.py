import sqlite3
import os
import contextlib
from datetime import datetime, timedelta

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'library.db')
SCHEMA_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'schema.sql')

def get_connection():
    """Returns a SQLite connection to the database."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    # Enable foreign keys
    conn.execute("PRAGMA foreign_keys = ON")
    return conn

@contextlib.contextmanager
def get_db():
    """Context manager for SQLite connections that ensures proper closing."""
    conn = get_connection()
    try:
        yield conn
    finally:
        conn.close()

def initialize_database(seed_sample=False):
    """Initializes the database schema if it doesn't exist, and optionally seeds sample data."""
    with get_db() as conn:
        with open(SCHEMA_PATH, 'r', encoding='utf-8') as f:
            schema_script = f.read()
        conn.executescript(schema_script)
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
            # Sample books: (isbn, title, author, category, publisher, total_copies, available_copies)
            sample_books = [
                ("978-0132350884", "Clean Code: A Handbook of Agile Software Craftsmanship", "Robert C. Martin", "Computer Science", "Prentice Hall", 5, 4),
                ("978-0262033848", "Introduction to Algorithms (4th Edition)", "Thomas H. Cormen", "Algorithms", "MIT Press", 4, 3),
                ("978-1593279288", "Python Crash Course: Hands-on Project-Based", "Eric Matthes", "Programming", "No Starch Press", 6, 5),
                ("978-0446310789", "To Kill a Mockingbird", "Harper Lee", "Classic Literature", "J.B. Lippincott & Co.", 3, 3),
                ("978-0451524935", "1984: A Dystopian Novel", "George Orwell", "Classic Literature", "Secker & Warburg", 4, 4),
                ("978-0134685991", "Effective Java (3rd Edition)", "Joshua Bloch", "Software Engineering", "Addison-Wesley", 3, 2),
                ("978-0141439518", "Pride and Prejudice", "Jane Austen", "Classic Literature", "T. Egerton", 3, 3),
                ("978-0078022159", "Database System Concepts (7th Edition)", "Abraham Silberschatz", "Database Systems", "McGraw-Hill", 4, 4),
                ("978-0201633610", "Design Patterns: Elements of Reusable OO Software", "Erich Gamma", "Software Engineering", "Addison-Wesley", 2, 0),
                ("978-0135957059", "The Pragmatic Programmer (20th Anniversary)", "David Thomas & Andrew Hunt", "Software Engineering", "Addison-Wesley", 3, 3),
            ]
            cursor.executemany(
                """
                INSERT INTO books (isbn, title, author, category, publisher, total_copies, available_copies)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                sample_books
            )

            # Sample members: (full_name, email, phone, address)
            sample_members = [
                ("Kamlesh Tewari", "kamlesh.tewari@example.com", "+91 9876543210", "Civil Lines, Prayagraj"),
                ("Aarav Sharma", "aarav.sharma@example.com", "+91 9812345678", "Sector 62, Noida"),
                ("Priya Patel", "priya.patel@example.com", "+91 9723456789", "Navrangpura, Ahmedabad"),
                ("Rohan Verma", "rohan.verma@example.com", "+91 9934567890", "Indiranagar, Bengaluru"),
                ("Ananya Sen", "ananya.sen@example.com", "+91 9845678901", "Salt Lake, Kolkata"),
                ("Dr. Meera Joshi", "meera.joshi@college.edu", "+91 9823011223", "Faculty Block A, Campus"),
                ("Vikram Nair", "vikram.nair@student.edu", "+91 9765012345", "Hostel Block C, Room 214"),
            ]
            cursor.executemany(
                """
                INSERT INTO members (full_name, email, phone, address)
                VALUES (?, ?, ?, ?)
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

        cursor.execute("SELECT COUNT(*) FROM stakeholders")
        stakeholders_count = cursor.fetchone()[0]
        if stakeholders_count == 0:
            # Fetch existing member IDs safely so member_id foreign key never fails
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
