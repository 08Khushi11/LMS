import pytest
import customtkinter as ctk
from controllers.navigation_controller import NavigationController
from views.books import BooksView
from views.members import MembersView
from views.dashboard import DashboardView
from views.transactions import IssueBookView, ReturnBookView
from views.stakeholders import StakeholdersView
from views.reports import ReportsView
from views.operations_pro import OperationsProView

class DummyView(ctk.CTkFrame):
    def __init__(self, master, nav_controller, **kwargs):
        super().__init__(master, **kwargs)
        self.nav_controller = nav_controller

def test_navigation_controller(app_root):
    nav = NavigationController(app_root)
    
    nav.register_views({
        "Dashboard": DummyView,
        "Books": DummyView,
        "Members": DummyView
    })
    
    # Test navigation routing
    nav.navigate("Dashboard")
    assert app_root.active_sidebar == "Dashboard"
    assert isinstance(nav.current_frame, DummyView)
    assert nav.current_view_name == "Dashboard"
    
    # Test navigation Home
    nav.navigate_home()
    assert app_root.active_sidebar == "Dashboard"
    
    # Test different view
    nav.navigate("Books")
    assert app_root.active_sidebar == "Books"
    assert nav.current_view_name == "Books"

    # Test Members view
    nav.navigate("Members")
    assert app_root.active_sidebar == "Members"

    # Test navigating to unknown view does not crash
    nav.navigate("NonExistentView")
    assert app_root.active_sidebar == "Members"  # remains unchanged

def test_real_views_instantiation_no_blank_screen(app_root):
    nav = NavigationController(app_root)
    nav.register_views({
        "Dashboard": DashboardView,
        "Books": BooksView,
        "Members": MembersView,
        "IssueBook": IssueBookView,
        "ReturnBook": ReturnBookView,
        "Reports": ReportsView,
        "Stakeholders": StakeholdersView,
        "Operations": OperationsProView,
    })

    views = ["Dashboard", "Books", "Members", "IssueBook", "ReturnBook", "Reports", "Stakeholders", "Operations"]
    for v in views:
        nav.navigate(v)
        app_root.update()
        assert nav.current_frame is not None, f"View {v} resulted in empty frame"
        assert nav.current_view_name == v

    # Verify BooksView methods
    nav.navigate("Books")
    app_root.update()
    assert isinstance(nav.current_frame, BooksView)
    assert hasattr(nav.current_frame, 'focus_search')
    assert hasattr(nav.current_frame, 'open_add_dialog')
    nav.current_frame.focus_search()

    # Verify MembersView methods
    nav.navigate("Members")
    app_root.update()
    assert isinstance(nav.current_frame, MembersView)
    assert hasattr(nav.current_frame, 'focus_search')
    assert hasattr(nav.current_frame, 'open_add_dialog')
    nav.current_frame.focus_search()

    # Verify StakeholdersView methods
    nav.navigate("Stakeholders")
    app_root.update()
    assert isinstance(nav.current_frame, StakeholdersView)
    assert hasattr(nav.current_frame, 'focus_search')
    assert hasattr(nav.current_frame, 'open_add_dialog')
    nav.current_frame.focus_search()
