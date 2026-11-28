import sys
import os
import pytest
import customtkinter as ctk

# Add the project root directory to Python path
sys.path.insert(0, os.path.dirname(__file__))

# Ensure TCL_LIBRARY and TK_LIBRARY are set properly for Windows Tkinter initialization
tcl_dir = os.path.join(sys.base_prefix, 'tcl', 'tcl8.6')
tk_dir = os.path.join(sys.base_prefix, 'tcl', 'tk8.6')
if os.path.exists(tcl_dir):
    os.environ['TCL_LIBRARY'] = tcl_dir
if os.path.exists(tk_dir):
    os.environ['TK_LIBRARY'] = tk_dir


class _TestRoot(ctk.CTk):
    def __init__(self):
        super().__init__()
        self.withdraw()
        self.main_content_frame = ctk.CTkFrame(self)
        self.active_sidebar = None

    def update_sidebar_active(self, view_name):
        self.active_sidebar = view_name


@pytest.fixture(scope="session")
def app_root():
    root = _TestRoot()
    yield root
    try:
        root.destroy()
    except Exception:
        pass
