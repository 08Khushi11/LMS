import os
import tempfile
import pytest
import customtkinter as ctk
import database.db_connection
from database.db_connection import initialize_database
from controllers.stakeholder_controller import StakeholderController
from controllers.navigation_controller import NavigationController
from views.stakeholders import StakeholdersView


@pytest.fixture(autouse=True)
def setup_db():
    orig_db = database.db_connection.DB_PATH
    fd, temp_db = tempfile.mkstemp()
    os.close(fd)

    database.db_connection.DB_PATH = temp_db
    initialize_database(seed_sample=False)

    yield

    database.db_connection.DB_PATH = orig_db
    if os.path.exists(temp_db):
        try:
            os.remove(temp_db)
        except Exception:
            pass


def test_add_and_get_stakeholder():
    sid = StakeholderController.add_stakeholder(
        full_name="Dr. Meera Joshi",
        email="meera.joshi@college.edu",
        contact_number="+91 9876543210",
        address="Faculty Block A",
        stakeholder_type="Faculty",
        notes="Department Head - Computer Science",
    )
    assert sid >= 1

    all_rows = StakeholderController.get_all_stakeholders()
    assert len(all_rows) == 1
    row = all_rows[0]
    assert row["stakeholder_id"] == sid
    assert row["full_name"] == "Dr. Meera Joshi"
    assert row["email"] == "meera.joshi@college.edu"
    assert row["contact_number"] == "+91 9876543210"
    assert row["address"] == "Faculty Block A"
    assert row["stakeholder_type"] == "Faculty"
    assert row["notes"] == "Department Head - Computer Science"
    assert row["registration_date"] is not None


def test_stakeholder_validation():
    with pytest.raises(ValueError, match="Full Name is required"):
        StakeholderController.add_stakeholder("", "a@b.com", "9876543210", stakeholder_type="Student")

    with pytest.raises(ValueError, match="Stakeholder Type / Role is required"):
        StakeholderController.add_stakeholder("Valid Name", stakeholder_type="")

    with pytest.raises(ValueError, match="Invalid email address format"):
        StakeholderController.add_stakeholder("Valid Name", email="not-an-email")

    with pytest.raises(ValueError, match="Contact Number must contain between 7 and 15 digits"):
        StakeholderController.add_stakeholder("Valid Name", contact_number="123")

    with pytest.raises(ValueError, match="invalid characters"):
        StakeholderController.add_stakeholder("Valid Name", contact_number="9876543abc")


def test_update_stakeholder_no_duplicate():
    sid = StakeholderController.add_stakeholder(
        "Ritu Verma", "ritu@lib.org", "9811122233", "Gate 2", "Student", "Year 2"
    )
    StakeholderController.update_stakeholder(
        stakeholder_id=sid,
        full_name="Ritu Verma",
        email="ritu.verma@lib.org",
        contact_number="9811122244",
        address="Hostel B",
        stakeholder_type="Librarian",
        notes="Promoted to Assistant Librarian",
    )

    rows = StakeholderController.get_all_stakeholders()
    assert len(rows) == 1  # Ensures update did NOT create a duplicate
    assert rows[0]["stakeholder_id"] == sid
    assert rows[0]["email"] == "ritu.verma@lib.org"
    assert rows[0]["contact_number"] == "9811122244"
    assert rows[0]["stakeholder_type"] == "Librarian"
    assert rows[0]["notes"] == "Promoted to Assistant Librarian"


def test_delete_stakeholder():
    sid = StakeholderController.add_stakeholder("Temp Supplier", stakeholder_type="Supplier")
    assert len(StakeholderController.get_all_stakeholders()) == 1

    StakeholderController.delete_stakeholder(sid)
    assert len(StakeholderController.get_all_stakeholders()) == 0

    with pytest.raises(ValueError, match="not found"):
        StakeholderController.delete_stakeholder(sid)


def test_search_and_filter_stakeholders():
    s1 = StakeholderController.add_stakeholder("Alice Student", "alice@uni.edu", "9000011111", stakeholder_type="Student")
    s2 = StakeholderController.add_stakeholder("Prof. Bob", "bob@uni.edu", "9000022222", stakeholder_type="Faculty")
    s3 = StakeholderController.add_stakeholder("Clara Head", "clara@uni.edu", "9000033333", stakeholder_type="Librarian")
    s4 = StakeholderController.add_stakeholder("David Clerk", "david@uni.edu", "9000044444", stakeholder_type="Library Staff")
    s5 = StakeholderController.add_stakeholder("Apex Books Co.", "sales@apex.com", "9000055555", stakeholder_type="Supplier")

    # Search by Name
    assert len(StakeholderController.search_and_filter_stakeholders("Alice", "All Roles")) == 1
    # Search by ID
    res_id = StakeholderController.search_and_filter_stakeholders(str(s2), "All Roles")
    assert len(res_id) == 1 and res_id[0]["full_name"] == "Prof. Bob"
    # Search by Email
    res_email = StakeholderController.search_and_filter_stakeholders("sales@apex.com", "All Roles")
    assert len(res_email) == 1 and res_email[0]["stakeholder_id"] == s5
    # Search by Contact
    res_phone = StakeholderController.search_and_filter_stakeholders("9000033333", "All Roles")
    assert len(res_phone) == 1 and res_phone[0]["stakeholder_id"] == s3

    # Filter by Role
    assert len(StakeholderController.search_and_filter_stakeholders("", "Faculty")) == 1
    assert len(StakeholderController.search_and_filter_stakeholders("", "Librarians & Staff")) == 2
    assert len(StakeholderController.search_and_filter_stakeholders("Clara", "Librarians & Staff")) == 1
    assert len(StakeholderController.search_and_filter_stakeholders("Alice", "Faculty")) == 0


def test_stakeholder_stats_auto_update():
    stats0 = StakeholderController.get_stakeholder_stats()
    assert stats0 == {
        "total_stakeholders": 0,
        "total_students": 0,
        "total_faculty": 0,
        "total_librarians_staff": 0,
    }

    s1 = StakeholderController.add_stakeholder("Student 1", stakeholder_type="Student")
    s2 = StakeholderController.add_stakeholder("Faculty 1", stakeholder_type="Faculty")
    s3 = StakeholderController.add_stakeholder("Librarian 1", stakeholder_type="Librarian")
    s4 = StakeholderController.add_stakeholder("Staff 1", stakeholder_type="Library Staff")
    s5 = StakeholderController.add_stakeholder("Admin 1", stakeholder_type="Admin")

    stats1 = StakeholderController.get_stakeholder_stats()
    assert stats1["total_stakeholders"] == 5
    assert stats1["total_students"] == 1
    assert stats1["total_faculty"] == 1
    assert stats1["total_librarians_staff"] == 2

    # Edit Student -> Faculty
    StakeholderController.update_stakeholder(s1, "Student 1 Promoted", stakeholder_type="Faculty")
    stats2 = StakeholderController.get_stakeholder_stats()
    assert stats2["total_stakeholders"] == 5
    assert stats2["total_students"] == 0
    assert stats2["total_faculty"] == 2

    # Delete Staff
    StakeholderController.delete_stakeholder(s4)
    stats3 = StakeholderController.get_stakeholder_stats()
    assert stats3["total_stakeholders"] == 4
    assert stats3["total_librarians_staff"] == 1


def test_stakeholders_view_ui_empty_and_populated(app_root):
    nav = NavigationController(app_root)
    nav.register_views({"Stakeholders": StakeholdersView})

    # Empty state
    nav.navigate("Stakeholders")
    app_root.update()
    view = nav.current_frame
    assert isinstance(view, StakeholdersView)

    # Populate and refresh
    StakeholderController.add_stakeholder(
        "UI Test User", "ui@test.com", "9876543210", "Main Campus", "Student", "Test note"
    )
    view.refresh_all()
    app_root.update()

    view.focus_search()
    view.search_entry.insert(0, "UI Test")
    view.load_stakeholders()
    app_root.update()

    view.reset_filters()
    app_root.update()
