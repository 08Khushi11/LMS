import customtkinter as ctk
from views.components import BreadcrumbHeader, make_modal_dialog
from controllers.member_controller import MemberController, MEMBERSHIP_TIERS
from controllers.transaction_controller import TransactionController
import tkinter.messagebox as messagebox


class MembersView(ctk.CTkFrame):
    def __init__(self, master, nav_controller, open_add=False, **kwargs):
        super().__init__(master, fg_color="transparent", **kwargs)
        self.nav_controller = nav_controller

        # ── Breadcrumb ──
        BreadcrumbHeader(
            self, nav_controller,
            [("🏠 Home", "Dashboard"), ("Members", None)]
        ).pack(anchor="w", padx=20, pady=(15, 5))

        # ── Header bar ──
        header = ctk.CTkFrame(self, fg_color="transparent")
        header.pack(fill="x", padx=20, pady=(0, 10))

        ctk.CTkLabel(
            header, text="Members Management",
            font=ctk.CTkFont(size=22, weight="bold")
        ).pack(side="left")

        ctk.CTkButton(
            header, text="+ Register Member (Ctrl+N)",
            command=self.show_add_member_dialog,
            fg_color="#2fa572", hover_color="#238158",
            font=ctk.CTkFont(size=13, weight="bold"), height=36
        ).pack(side="right", padx=(10, 0))

        # ── Search bar ──
        search_frame = ctk.CTkFrame(self, fg_color="transparent")
        search_frame.pack(fill="x", padx=20, pady=(0, 10))

        self.search_entry = ctk.CTkEntry(
            search_frame,
            placeholder_text="Search by name, email, phone or Member ID... (Ctrl+F)",
            width=380, height=36
        )
        self.search_entry.pack(side="left", padx=(0, 8))
        self.search_entry.bind("<Return>", lambda e: self.load_members())

        ctk.CTkButton(
            search_frame, text="Search", width=90, height=36,
            command=self.load_members
        ).pack(side="left", padx=(0, 5))

        ctk.CTkButton(
            search_frame, text="Reset", width=80, height=36,
            fg_color="gray45", hover_color="gray35",
            command=self.reset_search
        ).pack(side="left")

        # ── Column header row ──
        col_frame = ctk.CTkFrame(self, fg_color=("gray80", "gray25"), corner_radius=6)
        col_frame.pack(fill="x", padx=20, pady=(0, 2))
        self._build_col_headers(col_frame)

        # ── Scrollable table body ──
        self.table_frame = ctk.CTkScrollableFrame(self, fg_color="transparent")
        self.table_frame.pack(fill="both", expand=True, padx=20, pady=(0, 15))
        self.table_frame.grid_columnconfigure(0, weight=1)

        self.load_members()

        if open_add:
            self.after(200, self.show_add_member_dialog)

    def focus_search(self):
        """Focus the search box and select existing text."""
        if self.winfo_exists() and hasattr(self, 'search_entry') and self.search_entry.winfo_exists():
            self.search_entry.focus_set()
            self.search_entry.select_range(0, 'end')

    def open_add_dialog(self):
        """Open the Register Member modal dialog."""
        if self.winfo_exists():
            self.show_add_member_dialog()

    def _build_col_headers(self, parent):
        headers = ["ID", "Full Name", "Email", "Phone", "Registered", "Actions"]
        col_weights = [1, 4, 4, 3, 2, 3]
        for i, w in enumerate(col_weights):
            parent.grid_columnconfigure(i, weight=w, minsize=60)
        for i, h in enumerate(headers):
            ctk.CTkLabel(
                parent, text=h,
                font=ctk.CTkFont(size=12, weight="bold"),
                text_color=("gray20", "gray90")
            ).grid(row=0, column=i, padx=10, pady=6, sticky="w")

    def reset_search(self):
        self.search_entry.delete(0, "end")
        self.load_members()

    def load_members(self):
        if not self.winfo_exists() or not self.table_frame.winfo_exists():
            return

        for w in self.table_frame.winfo_children():
            w.destroy()

        query = self.search_entry.get().strip()
        try:
            members = MemberController.search_members(query) if query else MemberController.get_all_members()
        except Exception as e:
            messagebox.showerror("Error", f"Failed to load members:\n{e}")
            return

        if not members:
            ctk.CTkLabel(
                self.table_frame,
                text="No members found. Click '+ Register Member' to add one.",
                font=ctk.CTkFont(size=13, slant="italic"),
                text_color="gray60"
            ).grid(row=0, column=0, pady=40)
            return

        col_weights = [1, 4, 4, 3, 2, 3]

        for row_idx, member in enumerate(members):
            bg = ("gray92", "gray18") if row_idx % 2 == 0 else ("gray86", "gray22")
            row_frame = ctk.CTkFrame(self.table_frame, fg_color=bg, corner_radius=4)
            row_frame.grid(row=row_idx, column=0, sticky="ew", padx=0, pady=1)
            row_frame.grid_columnconfigure(0, weight=1)

            # Inner grid
            inner = ctk.CTkFrame(row_frame, fg_color="transparent")
            inner.pack(fill="x")
            for ci, cw in enumerate(col_weights):
                inner.grid_columnconfigure(ci, weight=cw, minsize=60)

            reg_date = str(member.get("registration_date", "") or "")[:10] or "-"

            values = [
                str(member["member_id"]),
                member.get("full_name", "") or "",
                member.get("email", "") or "-",
                member.get("phone", "") or "-",
                reg_date,
            ]
            for ci, val in enumerate(values):
                ctk.CTkLabel(
                    inner, text=val,
                    font=ctk.CTkFont(size=12),
                    anchor="w"
                ).grid(row=0, column=ci, padx=10, pady=6, sticky="w")

            # Action buttons
            btn_cell = ctk.CTkFrame(inner, fg_color="transparent")
            btn_cell.grid(row=0, column=5, padx=6, pady=4, sticky="e")

            ctk.CTkButton(
                btn_cell, text="History", width=62, height=28,
                fg_color="#2c6e63", hover_color="#1d4c44",
                font=ctk.CTkFont(size=12),
                command=lambda m=member: self.show_member_history_dialog(m)
            ).pack(side="left", padx=(0, 4))

            ctk.CTkButton(
                btn_cell, text="Edit", width=55, height=28,
                fg_color="#1f538d", hover_color="#14375e",
                font=ctk.CTkFont(size=12),
                command=lambda m=member: self.show_edit_member_dialog(m)
            ).pack(side="left", padx=(0, 4))

            ctk.CTkButton(
                btn_cell, text="Delete", width=58, height=28,
                fg_color="#c23b22", hover_color="#8b2512",
                font=ctk.CTkFont(size=12),
                command=lambda m=member: self.delete_member(m["member_id"])
            ).pack(side="left")

    def _make_dialog(self, title, geometry="460x520"):
        return make_modal_dialog(self, title, geometry)

    def show_member_history_dialog(self, member):
        dialog = self._make_dialog(f"Loan History — {member.get('full_name', '')}", "600x440")
        ctk.CTkLabel(
            dialog,
            text=f"📋 Loan History: {member.get('full_name')} ({member.get('membership_tier', 'Student')} • {member.get('account_status', 'Active')})",
            font=ctk.CTkFont(size=15, weight="bold")
        ).pack(pady=(16, 8), padx=20, anchor="w")

        scroll = ctk.CTkScrollableFrame(dialog, fg_color="transparent")
        scroll.pack(fill="both", expand=True, padx=16, pady=(0, 12))

        history = TransactionController.get_member_loan_history(member["member_id"])
        if not history:
            ctk.CTkLabel(scroll, text="No past or active loan transactions for this member.", text_color="gray60").pack(pady=30)
        else:
            for item in history:
                row = ctk.CTkFrame(scroll, fg_color=("gray90", "gray20"), corner_radius=6)
                row.pack(fill="x", pady=3)
                ret = str(item.get("return_date") or "-")[:10]
                txt = (
                    f"#{item['transaction_id']}  |  {item['title'][:32]}  |  "
                    f"Issued: {str(item['issue_date'])[:10]}  |  Due: {str(item['due_date'])[:10]}  |  "
                    f"Returned: {ret}  |  [{item['status']}]"
                )
                ctk.CTkLabel(row, text=txt, font=ctk.CTkFont(size=11), anchor="w").pack(fill="x", padx=10, pady=6)

        ctk.CTkButton(dialog, text="Close", width=110, command=dialog.destroy).pack(pady=(0, 14))

    def show_add_member_dialog(self):
        dialog = self._make_dialog("Register New Member", "460x530")

        ctk.CTkLabel(
            dialog, text="Register New Member",
            font=ctk.CTkFont(size=18, weight="bold")
        ).pack(pady=(20, 12))

        fields = [
            ("Full Name *", "full_name", ""),
            ("Email", "email", ""),
            ("Phone", "phone", ""),
            ("Address", "address", ""),
        ]

        entries = {}
        for label, key, default in fields:
            ctk.CTkLabel(dialog, text=label, anchor="w", font=ctk.CTkFont(size=12)).pack(
                fill="x", padx=30, pady=(5, 0)
            )
            entry = ctk.CTkEntry(dialog, width=380, height=34)
            if default:
                entry.insert(0, default)
            entry.pack(padx=30, pady=(2, 0))
            entries[key] = entry

        ctk.CTkLabel(dialog, text="Membership Tier", anchor="w", font=ctk.CTkFont(size=12)).pack(
            fill="x", padx=30, pady=(5, 0)
        )
        tier_var = ctk.StringVar(value="Student")
        ctk.CTkOptionMenu(dialog, variable=tier_var, values=list(MEMBERSHIP_TIERS.keys()), width=380, height=34).pack(
            padx=30, pady=(2, 0)
        )

        def _focus_first():
            try:
                if dialog.winfo_exists() and entries["full_name"].winfo_exists():
                    entries["full_name"].focus_set()
            except Exception:
                pass
        dialog.after(200, _focus_first)

        def save(event=None):
            try:
                MemberController.add_member(
                    entries["full_name"].get(),
                    entries["email"].get(),
                    entries["phone"].get(),
                    entries["address"].get(),
                    membership_tier=tier_var.get(),
                )
                dialog.destroy()
                self.load_members()
            except ValueError as e:
                messagebox.showerror("Validation Error", str(e), parent=dialog)
            except Exception as e:
                messagebox.showerror("Error", f"Unexpected error:\n{e}", parent=dialog)

        ctk.CTkButton(
            dialog, text="Register Member", command=save,
            fg_color="#2fa572", hover_color="#238158",
            height=40, font=ctk.CTkFont(size=14, weight="bold")
        ).pack(pady=18, padx=30, fill="x")
        dialog.bind("<Return>", save)

    def show_edit_member_dialog(self, member):
        dialog = self._make_dialog(f"Edit Member  (ID: {member['member_id']})", "460x530")

        ctk.CTkLabel(
            dialog, text=f"Edit Member — {member.get('full_name', '')}",
            font=ctk.CTkFont(size=16, weight="bold"),
            wraplength=400
        ).pack(pady=(20, 12))

        fields = [
            ("Full Name *", "full_name", member.get("full_name", "") or ""),
            ("Email", "email", member.get("email", "") or ""),
            ("Phone", "phone", member.get("phone", "") or ""),
            ("Address", "address", member.get("address", "") or ""),
        ]

        entries = {}
        for label, key, default in fields:
            ctk.CTkLabel(dialog, text=label, anchor="w", font=ctk.CTkFont(size=12)).pack(
                fill="x", padx=30, pady=(5, 0)
            )
            entry = ctk.CTkEntry(dialog, width=380, height=34)
            entry.insert(0, default)
            entry.pack(padx=30, pady=(2, 0))
            entries[key] = entry

        ctk.CTkLabel(dialog, text="Membership Tier", anchor="w", font=ctk.CTkFont(size=12)).pack(
            fill="x", padx=30, pady=(5, 0)
        )
        cur_tier = member.get("membership_tier") if member.get("membership_tier") in MEMBERSHIP_TIERS else "Student"
        tier_var = ctk.StringVar(value=cur_tier)
        ctk.CTkOptionMenu(dialog, variable=tier_var, values=list(MEMBERSHIP_TIERS.keys()), width=380, height=34).pack(
            padx=30, pady=(2, 0)
        )

        def _focus_first():
            try:
                if dialog.winfo_exists() and entries["full_name"].winfo_exists():
                    entries["full_name"].focus_set()
            except Exception:
                pass
        dialog.after(200, _focus_first)

        def save_changes(event=None):
            try:
                MemberController.update_member(
                    member["member_id"],
                    entries["full_name"].get(),
                    entries["email"].get(),
                    entries["phone"].get(),
                    entries["address"].get(),
                    membership_tier=tier_var.get(),
                )
                dialog.destroy()
                self.load_members()
            except ValueError as e:
                messagebox.showerror("Validation Error", str(e), parent=dialog)
            except Exception as e:
                messagebox.showerror("Error", f"Unexpected error:\n{e}", parent=dialog)

        ctk.CTkButton(
            dialog, text="Update Member", command=save_changes,
            fg_color="#1f538d", hover_color="#14375e",
            height=40, font=ctk.CTkFont(size=14, weight="bold")
        ).pack(pady=18, padx=30, fill="x")
        dialog.bind("<Return>", save_changes)

    def delete_member(self, member_id):
        confirm = messagebox.askyesno(
            "Confirm Delete",
            "Are you sure you want to delete this member?\nThis action cannot be undone."
        )
        if confirm:
            try:
                MemberController.delete_member(member_id)
                self.load_members()
            except ValueError as e:
                messagebox.showerror("Cannot Delete", str(e))
            except Exception as e:
                messagebox.showerror("Error", str(e))
