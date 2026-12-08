import socket
import threading
import webbrowser
import customtkinter as ctk
import tkinter.messagebox as messagebox
from database.db_connection import initialize_database
from controllers.navigation_controller import NavigationController
from services.auth_service import AuthService

# Import views
from views.dashboard import DashboardView
from views.books import BooksView
from views.members import MembersView
from views.transactions import IssueBookView, ReturnBookView
from views.reports import ReportsView
from views.stakeholders import StakeholdersView
from views.operations_pro import OperationsProView

ctk.set_appearance_mode("Dark")
ctk.set_default_color_theme("green")

APP_WIDTH = 1140
APP_HEIGHT = 760


class MainApplication(ctk.CTk):
    def __init__(self, current_user=None):
        super().__init__()
        self.current_user = current_user or {"username": "librarian", "full_name": "Khushi Tewari", "role": "Librarian"}
        self._theme_mode = "Dark"

        self.title("LMS Pro — Enterprise Library Management System")
        self.resizable(True, True)
        self.minsize(920, 660)

        # Center window on screen
        self.update_idletasks()
        screen_w = self.winfo_screenwidth()
        screen_h = self.winfo_screenheight()
        x = max(10, (screen_w - APP_WIDTH) // 2)
        y = max(10, (screen_h - APP_HEIGHT) // 2)
        self.geometry(f"{APP_WIDTH}x{APP_HEIGHT}+{x}+{y}")

        # Configure grid layout (1 row, 2 columns)
        self.grid_rowconfigure(0, weight=1)
        self.grid_columnconfigure(1, weight=1)

        # Create sidebar
        self.sidebar_frame = ctk.CTkFrame(self, width=240, corner_radius=0)
        self.sidebar_frame.grid(row=0, column=0, sticky="nsew")
        self.sidebar_frame.grid_rowconfigure(11, weight=1)

        # Sidebar logo
        self.logo_label = ctk.CTkLabel(
            self.sidebar_frame,
            text="📚 LMS Pro\nEnterprise Edition",
            font=ctk.CTkFont(size=18, weight="bold"),
            justify="center"
        )
        self.logo_label.grid(row=0, column=0, padx=20, pady=(18, 12))

        ctk.CTkFrame(self.sidebar_frame, height=1, fg_color=("gray70", "gray30")).grid(
            row=1, column=0, sticky="ew", padx=15, pady=(0, 5)
        )

        # Setup navigation controller
        self.main_content_frame = ctk.CTkFrame(self, corner_radius=0, fg_color="transparent")
        self.main_content_frame.grid(row=0, column=1, sticky="nsew")

        self.nav_controller = NavigationController(self)

        # Register views
        self.nav_controller.register_views({
            "Dashboard": DashboardView,
            "Books": BooksView,
            "Members": MembersView,
            "IssueBook": IssueBookView,
            "ReturnBook": ReturnBookView,
            "Reports": ReportsView,
            "Stakeholders": StakeholdersView,
            "Operations": OperationsProView,
        })

        self.nav_buttons = {}
        self._create_sidebar_buttons()

        # Theme switcher & Login button
        self.btn_theme = ctk.CTkButton(
            self.sidebar_frame, text="☀️  Light Mode",
            command=self.toggle_theme,
            fg_color="transparent", text_color=("gray30", "gray70"),
            hover_color=("gray70", "gray30"),
            anchor="w", font=ctk.CTkFont(size=12)
        )
        self.btn_theme.grid(row=10, column=0, padx=10, pady=(10, 2), sticky="ew")

        self.btn_user = ctk.CTkButton(
            self.sidebar_frame,
            text=f"🔐  {self.current_user['username']} ({self.current_user['role']})",
            command=self.show_login_dialog,
            fg_color="transparent", text_color=("gray20", "gray80"),
            hover_color=("gray70", "gray30"),
            anchor="w", font=ctk.CTkFont(size=12)
        )
        self.btn_user.grid(row=12, column=0, padx=10, pady=(2, 2), sticky="ew")

        btn_help = ctk.CTkButton(
            self.sidebar_frame, text="⌨️  Shortcuts & Help",
            command=self.show_shortcuts_help,
            fg_color="transparent", text_color=("gray30", "gray70"),
            hover_color=("gray70", "gray30"),
            anchor="w", font=ctk.CTkFont(size=12)
        )
        btn_help.grid(row=13, column=0, padx=10, pady=(2, 2), sticky="ew")

        btn_web = ctk.CTkButton(
            self.sidebar_frame, text="🌐  Open Web SaaS GUI",
            command=self.open_web_gui,
            fg_color="#1f538d", hover_color="#14375e",
            text_color="white", anchor="w", font=ctk.CTkFont(size=12, weight="bold")
        )
        btn_web.grid(row=14, column=0, padx=10, pady=(4, 4), sticky="ew")

        ctk.CTkLabel(
            self.sidebar_frame,
            text="v2.1 Pro  |  SQLite WAL  |  RBAC",
            font=ctk.CTkFont(size=10),
            text_color="gray50"
        ).grid(row=15, column=0, padx=10, pady=(0, 10))

        self.nav_controller.navigate_home()

    def _create_sidebar_buttons(self):
        buttons = [
            ("🏠  Dashboard", "Dashboard"),
            ("📖  Books", "Books"),
            ("👥  Members", "Members"),
            ("➕  Issue Book", "IssueBook"),
            ("↩️  Return Book", "ReturnBook"),
            ("📊  Reports", "Reports"),
            ("🤝  Stakeholder Management", "Stakeholders"),
            ("💰  Fines, Ops & Audit", "Operations"),
        ]

        for i, (text, view_name) in enumerate(buttons):
            btn = ctk.CTkButton(
                self.sidebar_frame, text=text,
                command=lambda v=view_name: self.nav_controller.navigate(v),
                fg_color="transparent", text_color=("gray10", "gray90"),
                hover_color=("gray70", "gray30"),
                anchor="w", font=ctk.CTkFont(size=13)
            )
            btn.grid(row=i + 2, column=0, padx=10, pady=3, sticky="ew")
            self.nav_buttons[view_name] = btn

    def toggle_theme(self):
        self._theme_mode = "Light" if self._theme_mode == "Dark" else "Dark"
        ctk.set_appearance_mode(self._theme_mode)
        self.btn_theme.configure(text="🌙  Dark Mode" if self._theme_mode == "Light" else "☀️  Light Mode")

    def open_web_gui(self):
        """Starts the embedded FastAPI + React/Tailwind Web GUI if needed and opens it in the browser."""
        url = "http://127.0.0.1:8000"
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(0.3)
            running = s.connect_ex(("127.0.0.1", 8000)) == 0
        if not running:
            def _serve():
                import uvicorn
                uvicorn.run("api.main:app", host="127.0.0.1", port=8000, log_level="warning")
            threading.Thread(target=_serve, daemon=True).start()
            self.after(900, lambda: webbrowser.open(url))
        else:
            webbrowser.open(url)

    def show_login_dialog(self):
        dialog = ctk.CTkToplevel(self)
        dialog.title("Sign In / Switch User Role")
        dialog.geometry("400x340")
        dialog.resizable(False, False)
        dialog.transient(self)

        ctk.CTkLabel(dialog, text="🔐 LMS Pro Authentication", font=ctk.CTkFont(size=17, weight="bold")).pack(pady=(18, 6))
        ctk.CTkLabel(dialog, text="Demo: admin / Admin@123  |  librarian / Lib@123", font=ctk.CTkFont(size=11), text_color="gray60").pack(pady=(0, 10))

        ctk.CTkLabel(dialog, text="Username", anchor="w").pack(fill="x", padx=30)
        u_entry = ctk.CTkEntry(dialog, height=34)
        u_entry.insert(0, "admin")
        u_entry.pack(fill="x", padx=30, pady=(2, 8))

        ctk.CTkLabel(dialog, text="Password", anchor="w").pack(fill="x", padx=30)
        p_entry = ctk.CTkEntry(dialog, show="*", height=34)
        p_entry.insert(0, "Admin@123")
        p_entry.pack(fill="x", padx=30, pady=(2, 14))

        def do_login():
            try:
                res = AuthService.authenticate(u_entry.get(), p_entry.get())
                self.current_user = res["user"]
                self.btn_user.configure(text=f"🔐  {self.current_user['username']} ({self.current_user['role']})")
                dialog.destroy()
                messagebox.showinfo("Signed In", f"Welcome {self.current_user['full_name']} ({self.current_user['role']})")
            except ValueError as e:
                messagebox.showerror("Authentication Failed", str(e), parent=dialog)

        ctk.CTkButton(dialog, text="Sign In", command=do_login, height=38, fg_color="#2fa572").pack(fill="x", padx=30)

    def update_sidebar_active(self, view_name):
        """Highlights the active navigation button."""
        for name, btn in self.nav_buttons.items():
            if name == view_name:
                btn.configure(fg_color=("gray75", "gray25"), font=ctk.CTkFont(size=13, weight="bold"))
            else:
                btn.configure(fg_color="transparent", font=ctk.CTkFont(size=13))

    def show_shortcuts_help(self):
        """Displays keyboard shortcut help modal dialog."""
        dialog = ctk.CTkToplevel(self)
        dialog.title("Keyboard Shortcuts & Help (TQM Q14)")
        dialog.geometry("470x440")
        dialog.resizable(False, False)
        dialog.transient(self)

        dialog.update_idletasks()
        try:
            pw, py = self.winfo_x(), self.winfo_y()
            pw2, py2 = self.winfo_width(), self.winfo_height()
            dialog.geometry(f"470x440+{max(10, pw + (pw2 - 470) // 2)}+{max(10, py + (py2 - 440) // 2)}")
        except Exception:
            pass

        def _safe_grab():
            try:
                if dialog.winfo_exists():
                    dialog.grab_set()
            except Exception:
                pass
        dialog.after(150, _safe_grab)
        dialog.bind("<Escape>", lambda e: dialog.destroy())

        ctk.CTkLabel(
            dialog, text="⌨️  Q14 Navigation Shortcuts",
            font=ctk.CTkFont(size=18, weight="bold")
        ).pack(pady=(20, 10))

        shortcuts = [
            ("Ctrl + D", "Open Dashboard (Home)"),
            ("Ctrl + B", "Open Books Management"),
            ("Ctrl + M", "Open Members Management"),
            ("Ctrl + I", "Open Issue Book"),
            ("Ctrl + R", "Open Return Book"),
            ("Ctrl + P", "Open Reports & Analytics"),
            ("Ctrl + S", "Open Stakeholder Management"),
            ("Ctrl + O", "Open Fines, Ops & Audit Hub"),
            ("Ctrl + F", "Focus Search Bar"),
            ("Ctrl + N", "Open Add Form"),
            ("Esc", "Close Dialog / Return to Dashboard"),
        ]

        frame = ctk.CTkFrame(dialog, fg_color=("gray90", "gray20"), corner_radius=8)
        frame.pack(fill="both", expand=True, padx=25, pady=10)

        for row, (key, desc) in enumerate(shortcuts):
            ctk.CTkLabel(
                frame, text=key, font=ctk.CTkFont(size=12, weight="bold"),
                text_color=("#1f538d", "#4da6ff")
            ).grid(row=row, column=0, padx=15, pady=3, sticky="w")

            ctk.CTkLabel(
                frame, text=desc, font=ctk.CTkFont(size=12),
                text_color=("gray20", "gray80")
            ).grid(row=row, column=1, padx=10, pady=3, sticky="w")

        ctk.CTkButton(
            dialog, text="Close", command=dialog.destroy, width=120, height=32
        ).pack(pady=(5, 15))


if __name__ == "__main__":
    initialize_database(seed_sample=True)
    app = MainApplication()
    app.mainloop()
