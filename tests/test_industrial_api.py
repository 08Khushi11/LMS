import os
import tempfile
import pytest
from fastapi.testclient import TestClient

import database.db_connection as db_conn
from database.db_connection import initialize_database
from controllers.book_controller import BookController
from controllers.member_controller import MemberController
from controllers.transaction_controller import TransactionController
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


def test_global_search_branch_scoping_and_member_qr():
    client = TestClient(app)
    token = client.post("/api/auth/login", json={"username": "admin", "password": "Admin@123"}).json()["access_token"]
    hdrs = {"Authorization": f"Bearer {token}"}

    b1 = BookController.add_book("978-IND-1", "Industrial Design Patterns", "Erich Gamma", "SE", "Addison", 3, rack_location="CS-A1", branch_id=1)
    m1 = MemberController.add_member("Kamlesh Tewari", "kamlesh.tewari@example.com", "9876543210")

    # Global search finds book and member
    gs = client.get("/api/search/global?q=Industrial", headers=hdrs)
    assert gs.status_code == 200
    assert len(gs.json()["books"]) == 1
    assert gs.json()["books"][0]["book_id"] == b1

    # Member QR card endpoint returns PNG
    qr = client.get(f"/api/members/{m1}/card-qr", headers=hdrs)
    assert qr.status_code == 200
    assert qr.headers["content-type"] == "image/png"
    assert qr.content.startswith(b"\x89PNG")

    # Branch scoping works cleanly
    b_res = client.get("/api/books?branch_id=1", headers=hdrs)
    assert b_res.status_code == 200
    assert b_res.json()["total"] == 1
    b_empty = client.get("/api/books?branch_id=99", headers=hdrs)
    assert b_empty.status_code == 200
    assert b_empty.json()["total"] == 0


def test_student_opac_summary_sse_fine_receipt_and_plan_upgrade():
    client = TestClient(app)
    admin_tok = client.post("/api/auth/login", json={"username": "admin", "password": "Admin@123"}).json()["access_token"]
    admin_hdrs = {"Authorization": f"Bearer {admin_tok}"}

    bid = BookController.add_book("978-OPAC-1", "Clean Code", "Robert Martin", "CS", "Prentice", 2)
    mid = MemberController.add_member("Kamlesh Tewari", "kamlesh.tewari@example.com", "9876543210")
    txn = TransactionController.issue_book(bid, mid, days_to_due=-4)
    TransactionController.return_book(txn["transaction_id"])

    # Fine receipt endpoint
    fines = client.get("/api/fines", headers=admin_hdrs).json()
    assert len(fines) == 1
    rcp = client.get(f"/api/fines/{fines[0]['fine_id']}/receipt", headers=admin_hdrs)
    assert rcp.status_code == 200
    assert rcp.json()["receipt_no"].startswith("RCP-")

    # Student OPAC summary auto-links by email
    stu_tok = client.post("/api/auth/login", json={"username": "student", "password": "Student@123"}).json()["access_token"]
    stu_hdrs = {"Authorization": f"Bearer {stu_tok}"}
    opac = client.get("/api/opac/my-summary", headers=stu_hdrs)
    assert opac.status_code == 200
    assert opac.json()["member"]["member_id"] == mid
    assert len(opac.json()["history"]) == 1

    # SSE stream emits CONNECTED
    sse = client.get("/api/events/stream?once=true")
    assert sse.status_code == 200
    assert "CONNECTED" in sse.text

    # Self-serve plan upgrade
    up = client.patch("/api/saas/institutions/current/plan", headers=admin_hdrs, json={"plan_tier": "Enterprise", "subscription_status": "Active"})
    assert up.status_code == 200
    assert up.json()["max_branches"] == 100
