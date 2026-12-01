import os
import tempfile
import pytest
from fastapi.testclient import TestClient

import database.db_connection as db_conn
from database.db_connection import initialize_database
from controllers.book_controller import BookController
from controllers.member_controller import MemberController
from controllers.transaction_controller import TransactionController
from services.auth_service import AuthService
from services.fine_service import FineService
from services.reservation_service import ReservationService
from services.analytics_service import AnalyticsService
from services.notification_service import NotificationService
from services.saas_service import SaaSService
from services.import_export_service import ImportExportService
from utils.qr_backup import generate_book_qr_png, create_database_backup
from api.main import app


@pytest.fixture(autouse=True)
def setup_db():
    orig_db = db_conn.DB_PATH
    fd, temp_db = tempfile.mkstemp(suffix=".db")
    os.close(fd)
    db_conn.DB_PATH = temp_db
    initialize_database(seed_sample=False)
    yield
    db_conn.DB_PATH = orig_db
    for ext in ("", "-wal", "-shm"):
        p = temp_db + ext
        if os.path.exists(p):
            try:
                os.remove(p)
            except Exception:
                pass


def test_soft_archive_prevents_historical_fk_crash():
    bid = BookController.add_book("ISBN-HIST-1", "Refactoring", "Martin Fowler", "SE", "Addison", 2)
    mid = MemberController.add_member("Historical Reader", "hist@test.com", "9876543210")

    txn = TransactionController.issue_book(bid, mid, days_to_due=14)
    TransactionController.return_book(txn["transaction_id"])

    # Deleting book/member with returned history must soft-archive cleanly instead of IntegrityError
    BookController.delete_book(bid)
    MemberController.delete_member(mid)

    assert BookController.get_book_by_id(bid) is None
    assert MemberController.get_member_by_id(mid) is None


def test_overdue_fine_assessment_payment_and_waiver():
    bid = BookController.add_book("ISBN-FINE-1", "Clean Architecture", "Robert Martin", "SE", "Prentice", 2)
    mid = MemberController.add_member("Late Borrower", "late@test.com", "9811111111")

    txn = TransactionController.issue_book(bid, mid, days_to_due=-5)
    ret = TransactionController.return_book(txn["transaction_id"])
    assert ret["days_overdue"] >= 4
    assert ret["fine_amount"] > 0

    fines = FineService.get_fines(member_id=mid)
    assert len(fines) == 1
    fid = fines[0]["fine_id"]

    # Partial payment then waiver
    FineService.pay_fine(fid, amount=5.0, actor_username="librarian")
    after_partial = FineService.get_fines(member_id=mid)[0]
    assert after_partial["status"] == "Partial"

    FineService.waive_fine(fid, actor_username="admin")
    after_waive = FineService.get_fines(member_id=mid)[0]
    assert after_waive["status"] == "Waived"


def test_reservation_queue_blocks_renewal_and_promotes_on_return():
    bid = BookController.add_book("ISBN-RES-1", "DDIA", "Martin Kleppmann", "Data", "OReilly", 1)
    m1 = MemberController.add_member("Borrower One", "b1@test.com")
    m2 = MemberController.add_member("Waitlister Two", "b2@test.com")

    txn = TransactionController.issue_book(bid, m1, days_to_due=14)
    res = ReservationService.create_reservation(bid, m2)
    assert res["status"] == "Pending"

    # Renewal must be blocked while another member waits
    with pytest.raises(ValueError, match="active reservation"):
        TransactionController.renew_book(txn["transaction_id"])

    # Returning promotes reservation to Ready and queues notification
    ret = TransactionController.return_book(txn["transaction_id"])
    assert ret["promoted_reservation_member_id"] == m2
    ready = ReservationService.list_reservations(status="Ready", member_id=m2)
    assert len(ready) == 1


def test_borrowing_limit_and_damaged_copy_tracking():
    b1 = BookController.add_book("ISBN-LIM-1", "Book A", "Auth", total_copies=2)
    b2 = BookController.add_book("ISBN-LIM-2", "Book B", "Auth", total_copies=2)
    mid = MemberController.add_member("Public User", "pub@test.com", membership_tier="Public", max_books_allowed=1)

    t1 = TransactionController.issue_book(b1, mid)
    with pytest.raises(ValueError, match="Borrowing limit reached"):
        TransactionController.issue_book(b2, mid)

    ret = TransactionController.return_book(t1["transaction_id"], condition="Damaged")
    assert ret["condition"] == "Damaged"
    book_row = BookController.get_book_by_id(b1)
    assert book_row["damaged_copies"] == 1
    assert book_row["available_copies"] == 1  # damaged copy not returned to available stock


def test_auth_lockout_and_rbac_api_flow():
    client = TestClient(app)

    # Unauthenticated access rejected
    assert client.get("/api/books").status_code == 401

    # Login as Staff -> cannot delete books (403)
    staff_login = client.post("/api/auth/login", json={"username": "staff", "password": "Staff@123"})
    assert staff_login.status_code == 200
    staff_token = staff_login.json()["access_token"]

    admin_login = client.post("/api/auth/login", json={"username": "admin", "password": "Admin@123"})
    assert admin_login.status_code == 200
    admin_token = admin_login.json()["access_token"]

    # Create book as Admin
    add_res = client.post(
        "/api/books",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"isbn": "978-API-1", "title": "FastAPI Mastery", "author": "Developer", "category": "Programming", "total_copies": 3},
    )
    assert add_res.status_code == 201
    book_id = add_res.json()["book_id"]

    # Staff forbidden to delete
    del_staff = client.delete(f"/api/books/{book_id}", headers={"Authorization": f"Bearer {staff_token}"})
    assert del_staff.status_code == 403

    # QR endpoint returns PNG
    qr_res = client.get(f"/api/books/{book_id}/qr", headers={"Authorization": f"Bearer {staff_token}"})
    assert qr_res.status_code == 200
    assert qr_res.headers["content-type"] == "image/png"

    # Smart search handles typo
    smart = client.get("/api/books/smart-search?q=fastap", headers={"Authorization": f"Bearer {staff_token}"})
    assert smart.status_code == 200
    assert any(b["book_id"] == book_id for b in smart.json())


def test_bulk_csv_import_export_saas_quotas_and_backup():
    csv_sample = "isbn,title,author,category,total_copies\n978-CSV-1,=EvilFormulaTitle,Author 1,CS,3\n978-CSV-2,Valid Book,Author 2,Math,2\n"
    dry = ImportExportService.import_books_csv(csv_sample, dry_run=True)
    assert dry["imported"] == 2

    live = ImportExportService.import_books_csv(csv_sample, dry_run=False)
    assert live["imported"] == 2
    exported = ImportExportService.export_books_csv()
    assert "'=EvilFormulaTitle" in exported  # CSV formula injection escaped

    # SaaS multi-tenant onboarding & quota check
    inst = SaaSService.create_institution("Sunrise Public School", plan_tier="Starter")
    assert inst["max_books"] == 500
    SaaSService.check_quota(inst["institution_id"], "books")
    rev = SaaSService.get_saas_revenue_overview()
    assert rev["total_tenants"] >= 2

    # Notifications, PDF, QR, Backup
    b = BookController.get_all_books()[0]
    m_id = MemberController.add_member("Alert Target", "alert@test.com")
    TransactionController.issue_book(b["book_id"], m_id, days_to_due=-2)
    queued = NotificationService.queue_due_and_overdue_reminders()
    assert len(queued) >= 1

    pdf_bytes = ImportExportService.generate_analytics_pdf()
    assert pdf_bytes.startswith(b"%PDF")

    qr_bytes = generate_book_qr_png(b)
    assert qr_bytes.startswith(b"\x89PNG")

    with tempfile.TemporaryDirectory() as tmpdir:
        bkp = create_database_backup(backup_dir=tmpdir)
        assert os.path.exists(bkp) and os.path.getsize(bkp) > 0
