import tkinter.messagebox as messagebox
import customtkinter as ctk
from views.components import BreadcrumbHeader
from services.fine_service import FineService
from services.reservation_service import ReservationService
from services.audit_service import AuditService
from services.notification_service import NotificationService
from utils.qr_backup import create_database_backup


class OperationsProView(ctk.CTkFrame):
    """Enterprise operations hub: Fines Ledger, Reservations Queue, Notifications, Audit Logs & Backups."""

    def __init__(self, master, nav_controller, **kwargs):
        super().__init__(master, fg_color="transparent", **kwargs)
        self.nav_controller = nav_controller

        BreadcrumbHeader(
            self, nav_controller,
            [("🏠 Home", "Dashboard"), ("Enterprise Ops & Fines", None)]
        ).pack(anchor="w", padx=20, pady=(15, 5))

        header = ctk.CTkFrame(self, fg_color="transparent")
        header.pack(fill="x", padx=20, pady=(0, 8))

        ctk.CTkLabel(
            header, text="Fines, Reservations & Audit Hub",
            font=ctk.CTkFont(size=22, weight="bold")
        ).pack(side="left")

        ctk.CTkButton(
            header, text="💾 Create DB Backup", width=150, height=34,
            fg_color="#1f538d", hover_color="#14375e",
            command=self._run_backup
        ).pack(side="right", padx=(8, 0))

        ctk.CTkButton(
            header, text="📧 Queue Overdue Alerts", width=175, height=34,
            fg_color="#2fa572", hover_color="#238158",
            command=self._queue_alerts
        ).pack(side="right")

        self.tabview = ctk.CTkTabview(self)
        self.tabview.pack(fill="both", expand=True, padx=20, pady=(0, 15))

        self.tab_fines = self.tabview.add("💰 Fines Ledger")
        self.tab_res = self.tabview.add("📌 Reservations")
        self.tab_audit = self.tabview.add("🛡️ Audit Logs")

        self.fines_list = ctk.CTkScrollableFrame(self.tab_fines, fg_color="transparent")
        self.fines_list.pack(fill="both", expand=True, padx=10, pady=10)

        self.res_list = ctk.CTkScrollableFrame(self.tab_res, fg_color="transparent")
        self.res_list.pack(fill="both", expand=True, padx=10, pady=10)

        self.audit_list = ctk.CTkScrollableFrame(self.tab_audit, fg_color="transparent")
        self.audit_list.pack(fill="both", expand=True, padx=10, pady=10)

        self.refresh_all()

    def refresh_all(self):
        self._load_fines()
        self._load_reservations()
        self._load_audit()

    def _load_fines(self):
        for w in self.fines_list.winfo_children():
            w.destroy()
        summary = FineService.get_fine_summary()
        ctk.CTkLabel(
            self.fines_list,
            text=f"Assessed: ₹{summary['total_assessed']:.2f}   |   Collected: ₹{summary['total_collected']:.2f}   |   Outstanding: ₹{summary['total_outstanding']:.2f}",
            font=ctk.CTkFont(size=13, weight="bold"),
            text_color=("#1f538d", "#4da6ff")
        ).pack(anchor="w", pady=(0, 10))

        fines = FineService.get_fines()
        if not fines:
            ctk.CTkLabel(self.fines_list, text="No fine records yet.", text_color="gray60").pack(pady=30)
            return

        for f in fines:
            row = ctk.CTkFrame(self.fines_list, fg_color=("gray90", "gray20"), corner_radius=6)
            row.pack(fill="x", pady=3)
            txt = (
                f"#{f['fine_id']}  •  {f['member_name']}  •  {f['book_title'][:28]}  •  "
                f"₹{f['amount']:.2f} (Paid ₹{f['paid_amount']:.2f})  •  [{f['status']}]"
            )
            ctk.CTkLabel(row, text=txt, font=ctk.CTkFont(size=12)).pack(side="left", padx=12, pady=8)
            if f["status"] in ("Unpaid", "Partial"):
                ctk.CTkButton(
                    row, text="Waive", width=65, height=26, fg_color="gray45",
                    command=lambda fid=f["fine_id"]: self._waive_fine(fid)
                ).pack(side="right", padx=(4, 8), pady=6)
                ctk.CTkButton(
                    row, text="Pay Full", width=75, height=26, fg_color="#2fa572",
                    command=lambda fid=f["fine_id"]: self._pay_fine(fid)
                ).pack(side="right", padx=4, pady=6)

    def _pay_fine(self, fine_id):
        try:
            FineService.pay_fine(fine_id)
            self._load_fines()
            self._load_audit()
        except Exception as e:
            messagebox.showerror("Fine Payment Error", str(e))

    def _waive_fine(self, fine_id):
        try:
            FineService.waive_fine(fine_id)
            self._load_fines()
            self._load_audit()
        except Exception as e:
            messagebox.showerror("Fine Waiver Error", str(e))

    def _load_reservations(self):
        for w in self.res_list.winfo_children():
            w.destroy()
        items = ReservationService.list_reservations()
        if not items:
            ctk.CTkLabel(self.res_list, text="No active or past reservations.", text_color="gray60").pack(pady=30)
            return
        for r in items:
            row = ctk.CTkFrame(self.res_list, fg_color=("gray90", "gray20"), corner_radius=6)
            row.pack(fill="x", pady=3)
            txt = f"#{r['reservation_id']}  •  {r['book_title'][:30]}  •  {r['member_name']}  •  [{r['status']}]"
            ctk.CTkLabel(row, text=txt, font=ctk.CTkFont(size=12)).pack(side="left", padx=12, pady=8)
            if r["status"] in ("Pending", "Ready"):
                ctk.CTkButton(
                    row, text="Cancel", width=70, height=26, fg_color="#c23b22",
                    command=lambda rid=r["reservation_id"]: (ReservationService.cancel_reservation(rid), self._load_reservations())
                ).pack(side="right", padx=8, pady=6)

    def _load_audit(self):
        for w in self.audit_list.winfo_children():
            w.destroy()
        logs = AuditService.get_audit_logs(limit=60)
        if not logs:
            ctk.CTkLabel(self.audit_list, text="No audit events recorded yet.", text_color="gray60").pack(pady=30)
            return
        for lg in logs:
            row = ctk.CTkFrame(self.audit_list, fg_color=("gray90", "gray20"), corner_radius=6)
            row.pack(fill="x", pady=2)
            txt = f"[{str(lg['created_at'])[:19]}]  {lg['username']}  •  {lg['action']}  •  {lg['details']}"
            ctk.CTkLabel(row, text=txt, font=ctk.CTkFont(size=11), anchor="w").pack(fill="x", padx=12, pady=5)

    def _run_backup(self):
        path = create_database_backup()
        AuditService.log_action("CREATE_BACKUP", "system", None, f"Desktop backup created: {path}")
        self._load_audit()
        messagebox.showinfo("Backup Complete", f"Database backup saved to:\n{path}")

    def _queue_alerts(self):
        queued = NotificationService.queue_due_and_overdue_reminders()
        self._load_audit()
        messagebox.showinfo("Notifications Queued", f"Queued {len(queued)} due-soon / overdue reminder alert(s).")
