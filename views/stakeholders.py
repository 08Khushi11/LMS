import customtkinter as ctk
from views.components import BreadcrumbHeader, make_modal_dialog
from controllers.stakeholder_controller import StakeholderController
from controllers.member_controller import MemberController
import tkinter.messagebox as messagebox


ROLE_COLORS = {
    "Admin": ("#7b2cbf", "#5a189a"),
    "Librarian": ("#1f538d", "#14375e"),
    "Student": ("#2fa572", "#238158"),
    "Faculty": ("#d68a27", "#a86919"),
    "Library Staff": ("#2c6e63", "#1d4c44"),
    "Supplier": ("#5c677d", "#3e4656"),
    "Other": ("#6c757d", "#495057"),
}


class StakeholdersView(ctk.CTkFrame):
    """Dedicated Stakeholder Management view with summary cards, search, role filtering, and CRUD."""

    def __init__(self, master, nav_controller, open_add=False, **kwargs):
        super().__init__(master, fg_color="transparent", **kwargs)
        self.nav_controller = nav_controller
        self._status_after_id = None

        # ── Breadcrumb ──
        BreadcrumbHeader(
            self, nav_controller,
            [("🏠 Home", "Dashboard"), ("Stakeholder Management", None)]
        ).pack(anchor="w", padx=20, pady=(15, 5))

        # ── Header bar ──
        header = ctk.CTkFrame(self, fg_color="transparent")
        header.pack(fill="x", padx=20, pady=(0, 8))

        title_col = ctk.CTkFrame(header, fg_color="transparent")
        title_col.pack(side="left")

        ctk.CTkLabel(
            title_col, text="Stakeholder Management",
            font=ctk.CTkFont(size=22, weight="bold")
        ).pack(anchor="w")

        ctk.CTkLabel(
            title_col,
            text="Manage library admins, librarians, students, faculty, staff, and suppliers",
            font=ctk.CTkFont(size=12), text_color="gray60"
        ).pack(anchor="w")

        ctk.CTkButton(
            header, text="+ Add Stakeholder (Ctrl+N)",
            command=self.show_add_stakeholder_dialog,
            fg_color="#2fa572", hover_color="#238158",
            font=ctk.CTkFont(size=13, weight="bold"), height=36
        ).pack(side="right", padx=(10, 0))

        # ── Notification Banner (hidden until an action occurs) ──
        self.banner_frame = ctk.CTkFrame(self, corner_radius=6, fg_color=("#e6f4ea", "#1e392a"))
        self.banner_label = ctk.CTkLabel(
            self.banner_frame, text="",
            font=ctk.CTkFont(size=12, weight="bold"),
            text_color=("#137333", "#81c995")
        )
        self.banner_label.pack(side="left", padx=12, pady=6)

        # ── Summary Statistics Cards (4 responsive columns) ──
        self.stats_frame = ctk.CTkFrame(self, fg_color="transparent")
        self.stats_frame.pack(fill="x", padx=20, pady=(4, 10))
        for col in range(4):
            self.stats_frame.grid_columnconfigure(col, weight=1, uniform="stat_card")

        # ── Search & Filter Bar ──
        filter_frame = ctk.CTkFrame(self, fg_color="transparent")
        filter_frame.pack(fill="x", padx=20, pady=(0, 10))

        self.search_entry = ctk.CTkEntry(
            filter_frame,
            placeholder_text="Search by Name, Stakeholder ID, Email, or Contact... (Ctrl+F)",
            height=36
        )
        self.search_entry.pack(side="left", fill="x", expand=True, padx=(0, 8))
        self.search_entry.bind("<Return>", lambda e: self.load_stakeholders())

        self.role_filter_var = ctk.StringVar(value="All Roles")
        role_options = ["All Roles"] + StakeholderController.STAKEHOLDER_ROLES + ["Librarians & Staff"]
        self.role_filter_menu = ctk.CTkOptionMenu(
            filter_frame,
            variable=self.role_filter_var,
            values=role_options,
            width=160, height=36,
            command=lambda _: self.load_stakeholders()
        )
        self.role_filter_menu.pack(side="left", padx=(0, 8))

        ctk.CTkButton(
            filter_frame, text="Search", width=85, height=36,
            command=self.load_stakeholders
        ).pack(side="left", padx=(0, 5))

        ctk.CTkButton(
            filter_frame, text="Reset", width=75, height=36,
            fg_color="gray45", hover_color="gray35",
            command=self.reset_filters
        ).pack(side="left")

        # ── Column Header Row ──
        col_frame = ctk.CTkFrame(self, fg_color=("gray80", "gray25"), corner_radius=6)
        col_frame.pack(fill="x", padx=20, pady=(0, 2))
        self._build_col_headers(col_frame)

        # ── Scrollable Table Body ──
        self.table_frame = ctk.CTkScrollableFrame(self, fg_color="transparent")
        self.table_frame.pack(fill="both", expand=True, padx=20, pady=(0, 15))
        self.table_frame.grid_columnconfigure(0, weight=1)

        self.refresh_all()

        if open_add:
            self.after(200, self.show_add_stakeholder_dialog)

    # ── NavigationController Shortcut Hooks ───────────────────────────
    def focus_search(self):
        """Focus the search box and select existing text."""
        if self.winfo_exists() and hasattr(self, "search_entry") and self.search_entry.winfo_exists():
            self.search_entry.focus_set()
            self.search_entry.select_range(0, "end")

    def open_add_dialog(self):
        """Open the Add Stakeholder modal dialog."""
        if self.winfo_exists():
            self.show_add_stakeholder_dialog()

    # ── Notification Helper ───────────────────────────────────────────
    def _show_notification(self, message, is_error=False):
        if not self.winfo_exists():
            return
        if self._status_after_id is not None:
            try:
                self.after_cancel(self._status_after_id)
            except Exception:
                pass
            self._status_after_id = None

        if is_error:
            self.banner_frame.configure(fg_color=("#fce8e6", "#3c2121"))
            self.banner_label.configure(text=message, text_color=("#c5221f", "#f28b82"))
        else:
            self.banner_frame.configure(fg_color=("#e6f4ea", "#1e392a"))
            self.banner_label.configure(text=message, text_color=("#137333", "#81c995"))

        self.banner_frame.pack(fill="x", padx=20, pady=(0, 6), before=self.stats_frame)
        self._status_after_id = self.after(5000, self._hide_notification)

    def _hide_notification(self):
        try:
            if self.winfo_exists() and self.banner_frame.winfo_exists():
                self.banner_frame.pack_forget()
        except Exception:
            pass
        self._status_after_id = None

    # ── Summary Cards ─────────────────────────────────────────────────
    def load_stats(self):
        if not self.winfo_exists() or not self.stats_frame.winfo_exists():
            return

        for w in self.stats_frame.winfo_children():
            w.destroy()

        try:
            stats = StakeholderController.get_stakeholder_stats()
        except Exception:
            stats = {
                "total_stakeholders": 0,
                "total_students": 0,
                "total_faculty": 0,
                "total_librarians_staff": 0,
            }

        cards = [
            ("👥 Total Stakeholders", stats["total_stakeholders"], "#1f538d", "All Roles"),
            ("🎓 Total Students", stats["total_students"], "#2fa572", "Student"),
            ("👨‍🏫 Total Faculty Members", stats["total_faculty"], "#d68a27", "Faculty"),
            ("🏛️ Librarians & Staff", stats["total_librarians_staff"], "#2c6e63", "Librarians & Staff"),
        ]

        for col, (title, value, color, filter_role) in enumerate(cards):
            self._create_stat_card(self.stats_frame, title, value, col, color, filter_role)

    def _create_stat_card(self, parent, title, value, col, color, filter_role):
        padx = (0, 6) if col == 0 else ((6, 0) if col == 3 else 6)
        card = ctk.CTkFrame(parent, corner_radius=10, height=90, fg_color=color)
        card.grid(row=0, column=col, padx=padx, pady=2, sticky="ew")
        card.grid_propagate(False)

        lbl_val = ctk.CTkLabel(
            card, text=str(value),
            font=ctk.CTkFont(size=28, weight="bold"),
            text_color="white"
        )
        lbl_val.place(relx=0.5, rely=0.36, anchor="center")

        lbl_title = ctk.CTkLabel(
            card, text=title,
            font=ctk.CTkFont(size=12),
            text_color="#e8e8e8"
        )
        lbl_title.place(relx=0.5, rely=0.74, anchor="center")

        for w in (card, lbl_val, lbl_title):
            w.bind("<Button-1>", lambda e, r=filter_role: self._apply_role_shortcut(r))
            w.configure(cursor="hand2")

    def _apply_role_shortcut(self, role_value):
        self.role_filter_var.set(role_value)
        self.load_stakeholders()

    # ── Table Builders & Loaders ──────────────────────────────────────
    def _build_col_headers(self, parent):
        headers = ["ID", "Full Name", "Role / Type", "Email", "Contact", "Registered", "Actions"]
        col_weights = [1, 3, 2, 3, 2, 2, 3]
        for i, w in enumerate(col_weights):
            parent.grid_columnconfigure(i, weight=w, minsize=55)
        for i, h in enumerate(headers):
            ctk.CTkLabel(
                parent, text=h,
                font=ctk.CTkFont(size=12, weight="bold"),
                text_color=("gray20", "gray90")
            ).grid(row=0, column=i, padx=10, pady=6, sticky="w")

    def reset_filters(self):
        self.search_entry.delete(0, "end")
        self.role_filter_var.set("All Roles")
        self.load_stakeholders()

    def refresh_all(self):
        self.load_stats()
        self.load_stakeholders()

    def load_stakeholders(self):
        if not self.winfo_exists() or not self.table_frame.winfo_exists():
            return

        for w in self.table_frame.winfo_children():
            w.destroy()

        query = self.search_entry.get().strip()
        role_filter = self.role_filter_var.get()

        try:
            stakeholders = StakeholderController.search_and_filter_stakeholders(query, role_filter)
        except Exception as e:
            messagebox.showerror("Database Error", f"Failed to load stakeholders:\n{e}")
            return

        if not stakeholders:
            empty_box = ctk.CTkFrame(self.table_frame, fg_color="transparent")
            empty_box.grid(row=0, column=0, pady=50)

            if query or (role_filter and role_filter != "All Roles"):
                ctk.CTkLabel(
                    empty_box,
                    text="🔍 No stakeholders match your current search or role filter.",
                    font=ctk.CTkFont(size=14, slant="italic"),
                    text_color="gray60"
                ).pack(pady=(0, 12))
                ctk.CTkButton(
                    empty_box, text="Reset Search & Filters",
                    command=self.reset_filters,
                    fg_color="gray45", hover_color="gray35"
                ).pack()
            else:
                ctk.CTkLabel(
                    empty_box,
                    text="🏛️ No stakeholders are registered yet.",
                    font=ctk.CTkFont(size=16, weight="bold"),
                    text_color="gray70"
                ).pack(pady=(0, 6))
                ctk.CTkLabel(
                    empty_box,
                    text="Keep track of Admins, Librarians, Students, Faculty, Library Staff, and Suppliers in one place.",
                    font=ctk.CTkFont(size=12),
                    text_color="gray55"
                ).pack(pady=(0, 14))
                ctk.CTkButton(
                    empty_box, text="+ Add First Stakeholder",
                    command=self.show_add_stakeholder_dialog,
                    fg_color="#2fa572", hover_color="#238158",
                    font=ctk.CTkFont(size=13, weight="bold"), height=36
                ).pack()
            return

        col_weights = [1, 3, 2, 3, 2, 2, 3]

        for row_idx, st in enumerate(stakeholders):
            bg = ("gray92", "gray18") if row_idx % 2 == 0 else ("gray86", "gray22")
            row_frame = ctk.CTkFrame(self.table_frame, fg_color=bg, corner_radius=6)
            row_frame.grid(row=row_idx, column=0, sticky="ew", padx=0, pady=2)
            row_frame.grid_columnconfigure(0, weight=1)

            inner = ctk.CTkFrame(row_frame, fg_color="transparent")
            inner.pack(fill="x")
            for ci, cw in enumerate(col_weights):
                inner.grid_columnconfigure(ci, weight=cw, minsize=55)

            reg_date = str(st.get("registration_date", "") or "")[:10] or "-"
            role = st.get("stakeholder_type", "Other") or "Other"
            badge_bg, _ = ROLE_COLORS.get(role, ROLE_COLORS["Other"])

            # ID
            ctk.CTkLabel(
                inner, text=f"#{st['stakeholder_id']}",
                font=ctk.CTkFont(size=12, weight="bold"), anchor="w"
            ).grid(row=0, column=0, padx=10, pady=6, sticky="w")

            # Full Name
            ctk.CTkLabel(
                inner, text=st.get("full_name", "") or "",
                font=ctk.CTkFont(size=12, weight="bold"), anchor="w"
            ).grid(row=0, column=1, padx=10, pady=6, sticky="w")

            # Role Badge
            role_pill = ctk.CTkFrame(inner, fg_color=badge_bg, corner_radius=6)
            role_pill.grid(row=0, column=2, padx=10, pady=6, sticky="w")
            ctk.CTkLabel(
                role_pill, text=role,
                font=ctk.CTkFont(size=11, weight="bold"), text_color="white"
            ).pack(padx=8, pady=2)

            # Email, Contact, Registered
            other_vals = [
                (3, st.get("email") or "-"),
                (4, st.get("contact_number") or "-"),
                (5, reg_date),
            ]
            for ci, val in other_vals:
                ctk.CTkLabel(
                    inner, text=val,
                    font=ctk.CTkFont(size=12), anchor="w"
                ).grid(row=0, column=ci, padx=10, pady=6, sticky="w")

            # Actions
            btn_cell = ctk.CTkFrame(inner, fg_color="transparent")
            btn_cell.grid(row=0, column=6, padx=8, pady=4, sticky="e")

            ctk.CTkButton(
                btn_cell, text="Edit", width=60, height=28,
                fg_color="#1f538d", hover_color="#14375e",
                font=ctk.CTkFont(size=12),
                command=lambda s=st: self.show_edit_stakeholder_dialog(s)
            ).pack(side="left", padx=(0, 4))

            ctk.CTkButton(
                btn_cell, text="Delete", width=60, height=28,
                fg_color="#c23b22", hover_color="#8b2512",
                font=ctk.CTkFont(size=12),
                command=lambda s=st: self.delete_stakeholder(s)
            ).pack(side="left")

            # Secondary details line (Address & Notes) if present
            addr = (st.get("address") or "").strip()
            notes = (st.get("notes") or "").strip()
            if addr or notes:
                parts = []
                if addr:
                    parts.append(f"📍 Address: {addr}")
                if notes:
                    preview = notes if len(notes) <= 80 else notes[:77] + "..."
                    parts.append(f"📝 Notes: {preview}")
                ctk.CTkLabel(
                    row_frame, text="   •   ".join(parts),
                    font=ctk.CTkFont(size=11), text_color=("gray40", "gray65"),
                    anchor="w"
                ).pack(fill="x", padx=12, pady=(0, 6))

    # ── Modal Dialog Helpers ──────────────────────────────────────────
    def _make_dialog(self, title, geometry="500x640"):
        return make_modal_dialog(self, title, geometry)

    def _build_stakeholder_form(self, dialog, existing=None):
        """Shared form builder for Add and Edit stakeholder dialogs."""
        scroll = ctk.CTkScrollableFrame(dialog, fg_color="transparent")
        scroll.pack(fill="both", expand=True, padx=10, pady=(0, 10))

        if existing:
            meta_frame = ctk.CTkFrame(scroll, fg_color=("gray88", "gray22"), corner_radius=6)
            meta_frame.pack(fill="x", padx=20, pady=(4, 8))
            reg = str(existing.get("registration_date") or "")[:19] or "-"
            ctk.CTkLabel(
                meta_frame,
                text=f"Stakeholder ID: #{existing['stakeholder_id']}   •   Registered: {reg}",
                font=ctk.CTkFont(size=11, weight="bold"),
                text_color=("gray25", "gray75")
            ).pack(padx=10, pady=6)

        entries = {}
        fields = [
            ("Full Name *", "full_name", existing.get("full_name", "") if existing else ""),
            ("Email Address", "email", existing.get("email", "") if existing else ""),
            ("Contact Number", "contact_number", existing.get("contact_number", "") if existing else ""),
            ("Address", "address", existing.get("address", "") if existing else ""),
        ]

        for label, key, default in fields:
            ctk.CTkLabel(scroll, text=label, anchor="w", font=ctk.CTkFont(size=12, weight="bold")).pack(
                fill="x", padx=20, pady=(8, 0)
            )
            entry = ctk.CTkEntry(scroll, height=34)
            if default:
                entry.insert(0, default)
            entry.pack(fill="x", padx=20, pady=(3, 0))
            entries[key] = entry

        # Stakeholder Type / Role dropdown
        ctk.CTkLabel(
            scroll, text="Stakeholder Type / Role *", anchor="w", font=ctk.CTkFont(size=12, weight="bold")
        ).pack(fill="x", padx=20, pady=(10, 0))

        default_role = (
            existing.get("stakeholder_type", "Student")
            if existing and existing.get("stakeholder_type") in StakeholderController.STAKEHOLDER_ROLES
            else "Student"
        )
        role_var = ctk.StringVar(value=default_role)
        role_menu = ctk.CTkOptionMenu(
            scroll, variable=role_var,
            values=StakeholderController.STAKEHOLDER_ROLES,
            height=34
        )
        role_menu.pack(fill="x", padx=20, pady=(3, 0))
        entries["stakeholder_type"] = role_var

        # Linked Member dropdown (optional)
        ctk.CTkLabel(
            scroll, text="Linked Library Member (Optional)", anchor="w", font=ctk.CTkFont(size=12, weight="bold")
        ).pack(fill="x", padx=20, pady=(10, 0))

        member_choices = ["None"]
        member_id_lookup = {"None": None}
        try:
            for m in MemberController.get_all_members():
                label = f"#{m['member_id']} - {m['full_name']}"
                member_choices.append(label)
                member_id_lookup[label] = m["member_id"]
        except Exception:
            pass

        current_member_label = "None"
        if existing and existing.get("member_id"):
            for lbl, mid in member_id_lookup.items():
                if mid == existing.get("member_id"):
                    current_member_label = lbl
                    break

        member_var = ctk.StringVar(value=current_member_label)
        ctk.CTkOptionMenu(scroll, variable=member_var, values=member_choices, height=34).pack(
            fill="x", padx=20, pady=(3, 0)
        )
        entries["member_var"] = member_var
        entries["member_id_lookup"] = member_id_lookup

        # Additional Notes
        ctk.CTkLabel(
            scroll, text="Additional Notes", anchor="w", font=ctk.CTkFont(size=12, weight="bold")
        ).pack(fill="x", padx=20, pady=(10, 0))

        notes_box = ctk.CTkTextbox(scroll, height=85)
        if existing and existing.get("notes"):
            notes_box.insert("1.0", existing["notes"])
        notes_box.pack(fill="x", padx=20, pady=(3, 6))
        entries["notes"] = notes_box

        def _focus_first():
            try:
                if dialog.winfo_exists() and entries["full_name"].winfo_exists():
                    entries["full_name"].focus_set()
            except Exception:
                pass

        dialog.after(200, _focus_first)
        return entries

    def show_add_stakeholder_dialog(self):
        dialog = self._make_dialog("Add New Stakeholder", "500x610")

        ctk.CTkLabel(
            dialog, text="Register New Stakeholder",
            font=ctk.CTkFont(size=18, weight="bold")
        ).pack(pady=(18, 6))

        entries = self._build_stakeholder_form(dialog, existing=None)

        def save(event=None):
            name = entries["full_name"].get()
            email = entries["email"].get()
            contact = entries["contact_number"].get()
            address = entries["address"].get()
            role = entries["stakeholder_type"].get()
            notes = entries["notes"].get("1.0", "end-1c")
            linked_mid = entries["member_id_lookup"].get(entries["member_var"].get())

            try:
                new_id = StakeholderController.add_stakeholder(
                    full_name=name,
                    email=email,
                    contact_number=contact,
                    address=address,
                    stakeholder_type=role,
                    notes=notes,
                    member_id=linked_mid,
                )
                dialog.destroy()
                self.refresh_all()
                self._show_notification(
                    f"✅ Stakeholder '{name.strip()}' (#{new_id}, {role}) added successfully!"
                )
            except ValueError as e:
                messagebox.showerror("Validation Error", str(e), parent=dialog)
            except Exception as e:
                messagebox.showerror("Error", f"Unexpected error:\n{e}", parent=dialog)

        ctk.CTkButton(
            dialog, text="Save Stakeholder", command=save,
            fg_color="#2fa572", hover_color="#238158",
            height=40, font=ctk.CTkFont(size=14, weight="bold")
        ).pack(pady=(0, 18), padx=30, fill="x")

    def show_edit_stakeholder_dialog(self, stakeholder):
        sid = stakeholder["stakeholder_id"]
        dialog = self._make_dialog(f"Edit Stakeholder (ID: #{sid})", "500x650")

        ctk.CTkLabel(
            dialog, text=f"Edit Stakeholder — {stakeholder.get('full_name', '')}",
            font=ctk.CTkFont(size=16, weight="bold"),
            wraplength=440
        ).pack(pady=(18, 6))

        entries = self._build_stakeholder_form(dialog, existing=stakeholder)

        def save_changes(event=None):
            name = entries["full_name"].get()
            email = entries["email"].get()
            contact = entries["contact_number"].get()
            address = entries["address"].get()
            role = entries["stakeholder_type"].get()
            notes = entries["notes"].get("1.0", "end-1c")
            linked_mid = entries["member_id_lookup"].get(entries["member_var"].get())

            try:
                StakeholderController.update_stakeholder(
                    stakeholder_id=sid,
                    full_name=name,
                    email=email,
                    contact_number=contact,
                    address=address,
                    stakeholder_type=role,
                    notes=notes,
                    member_id=linked_mid,
                )
                dialog.destroy()
                self.refresh_all()
                self._show_notification(
                    f"✅ Stakeholder #{sid} ('{name.strip()}') updated successfully!"
                )
            except ValueError as e:
                messagebox.showerror("Validation Error", str(e), parent=dialog)
            except Exception as e:
                messagebox.showerror("Error", f"Unexpected error:\n{e}", parent=dialog)

        ctk.CTkButton(
            dialog, text="Update Stakeholder", command=save_changes,
            fg_color="#1f538d", hover_color="#14375e",
            height=40, font=ctk.CTkFont(size=14, weight="bold")
        ).pack(pady=(0, 18), padx=30, fill="x")

    def delete_stakeholder(self, stakeholder):
        sid = stakeholder["stakeholder_id"]
        name = stakeholder.get("full_name", f"#{sid}")
        confirm = messagebox.askyesno(
            "Confirm Delete",
            f"Are you sure you want to delete stakeholder '{name}' (ID: #{sid})?\n"
            "This action cannot be undone."
        )
        if confirm:
            try:
                StakeholderController.delete_stakeholder(sid)
                self.refresh_all()
                self._show_notification(f"🗑️ Stakeholder '{name}' (#{sid}) deleted.")
            except ValueError as e:
                messagebox.showerror("Cannot Delete", str(e))
            except Exception as e:
                messagebox.showerror("Error", f"Failed to delete stakeholder:\n{e}")
