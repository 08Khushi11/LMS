"""Generate Review 3 & 4 TQM Excel workbooks backed by live library.db data.

Outputs:
1. docs/LMS_Stakeholder_Register_and_Traceability.xlsx
2. docs/LMS_FMEA_Analysis.xlsx
3. docs/LMS_House_of_Quality_HOQ.xlsx
"""

import os
import sqlite3
import xlsxwriter

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(ROOT_DIR, "library.db")
DOCS_DIR = os.path.join(ROOT_DIR, "docs")


def fetch_live_db_data():
    """Reads live operational, SaaS, and governance records from library.db."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        books = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM books WHERE COALESCE(is_archived, 0) = 0 ORDER BY book_id ASC"
            ).fetchall()
        ]
        members = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM members WHERE COALESCE(is_archived, 0) = 0 ORDER BY member_id ASC"
            ).fetchall()
        ]
        txns = [
            dict(r)
            for r in conn.execute(
                """
                SELECT t.transaction_id, b.title AS book_title, b.isbn,
                       m.full_name AS member_name, t.issue_date, t.due_date,
                       t.return_date, t.status
                FROM transactions t
                JOIN books b ON t.book_id = b.book_id
                JOIN members m ON t.member_id = m.member_id
                ORDER BY t.transaction_id ASC
                """
            ).fetchall()
        ]
        stakeholders = [
            dict(r)
            for r in conn.execute(
                """
                SELECT s.*, m.full_name AS linked_member_name
                FROM stakeholders s
                LEFT JOIN members m ON s.member_id = m.member_id
                ORDER BY s.stakeholder_id ASC
                """
            ).fetchall()
        ]
        fines = [
            dict(r)
            for r in conn.execute(
                """
                SELECT f.fine_id, m.full_name AS member_name, f.amount, f.paid_amount,
                       f.reason, f.status, f.created_at
                FROM fines f
                JOIN members m ON f.member_id = m.member_id
                ORDER BY f.fine_id ASC
                """
            ).fetchall()
        ]
        reservations = [
            dict(r)
            for r in conn.execute(
                """
                SELECT r.reservation_id, b.title AS book_title, m.full_name AS member_name,
                       r.status, r.reserved_at
                FROM reservations r
                JOIN books b ON r.book_id = b.book_id
                JOIN members m ON r.member_id = m.member_id
                ORDER BY r.reservation_id ASC
                """
            ).fetchall()
        ]
        institutions = [
            dict(r)
            for r in conn.execute(
                "SELECT institution_id, name, plan_tier, subscription_status, max_books, max_members, max_branches FROM institutions ORDER BY institution_id ASC"
            ).fetchall()
        ]
        branches = [
            dict(r)
            for r in conn.execute(
                """
                SELECT br.branch_id, i.name AS institution_name, br.name AS branch_name, br.code
                FROM branches br
                JOIN institutions i ON br.institution_id = i.institution_id
                ORDER BY br.branch_id ASC
                """
            ).fetchall()
        ]
        users = [
            dict(r)
            for r in conn.execute(
                "SELECT user_id, username, full_name, role, is_active FROM users ORDER BY user_id ASC"
            ).fetchall()
        ]
        audit_count = conn.execute("SELECT COUNT(*) FROM audit_logs").fetchone()[0]
        notif_count = conn.execute("SELECT COUNT(*) FROM notifications").fetchone()[0]
    finally:
        conn.close()
    return {
        "books": books,
        "members": members,
        "txns": txns,
        "stakeholders": stakeholders,
        "fines": fines,
        "reservations": reservations,
        "institutions": institutions,
        "branches": branches,
        "users": users,
        "audit_count": audit_count,
        "notif_count": notif_count,
    }


def make_formats(wb):
    """Creates reusable professional formatting styles for a workbook."""
    return {
        "title": wb.add_format({
            "bold": True, "font_size": 16, "font_color": "#FFFFFF",
            "bg_color": "#1B4D3E", "align": "left", "valign": "vcenter",
            "font_name": "Calibri",
        }),
        "subtitle": wb.add_format({
            "italic": True, "font_size": 10, "font_color": "#E2E8F0",
            "bg_color": "#2D3748", "align": "left", "valign": "vcenter",
            "font_name": "Calibri",
        }),
        "section": wb.add_format({
            "bold": True, "font_size": 11, "font_color": "#1B4D3E",
            "bg_color": "#D1FAE5", "border": 1, "align": "left", "valign": "vcenter",
            "font_name": "Calibri",
        }),
        "header": wb.add_format({
            "bold": True, "font_size": 10, "font_color": "#FFFFFF",
            "bg_color": "#1F538D", "border": 1, "align": "center", "valign": "vcenter",
            "text_wrap": True, "font_name": "Calibri",
        }),
        "header_green": wb.add_format({
            "bold": True, "font_size": 10, "font_color": "#FFFFFF",
            "bg_color": "#1B4D3E", "border": 1, "align": "center", "valign": "vcenter",
            "text_wrap": True, "font_name": "Calibri",
        }),
        "cell": wb.add_format({
            "font_size": 9.5, "border": 1, "align": "left", "valign": "top",
            "text_wrap": True, "font_name": "Calibri",
        }),
        "cell_alt": wb.add_format({
            "font_size": 9.5, "border": 1, "bg_color": "#F7FAFC",
            "align": "left", "valign": "top", "text_wrap": True, "font_name": "Calibri",
        }),
        "center": wb.add_format({
            "font_size": 9.5, "border": 1, "align": "center", "valign": "vcenter",
            "text_wrap": True, "font_name": "Calibri",
        }),
        "center_alt": wb.add_format({
            "font_size": 9.5, "border": 1, "bg_color": "#F7FAFC",
            "align": "center", "valign": "vcenter", "text_wrap": True, "font_name": "Calibri",
        }),
        "num": wb.add_format({
            "font_size": 10, "border": 1, "align": "center", "valign": "vcenter",
            "num_format": "#,##0", "font_name": "Calibri",
        }),
        "pct": wb.add_format({
            "font_size": 10, "border": 1, "align": "center", "valign": "vcenter",
            "num_format": "0.0%", "font_name": "Calibri",
        }),
        "bold_num": wb.add_format({
            "bold": True, "font_size": 10, "border": 1, "bg_color": "#EDF2F7",
            "align": "center", "valign": "vcenter", "num_format": "#,##0", "font_name": "Calibri",
        }),
        "bold_label": wb.add_format({
            "bold": True, "font_size": 10, "border": 1, "bg_color": "#EDF2F7",
            "align": "left", "valign": "vcenter", "font_name": "Calibri",
        }),
        "crit": wb.add_format({
            "bold": True, "font_size": 9.5, "border": 1, "bg_color": "#FEE2E2",
            "font_color": "#991B1B", "align": "center", "valign": "vcenter", "font_name": "Calibri",
        }),
        "high": wb.add_format({
            "bold": True, "font_size": 9.5, "border": 1, "bg_color": "#FFEDD5",
            "font_color": "#9A3412", "align": "center", "valign": "vcenter", "font_name": "Calibri",
        }),
        "med": wb.add_format({
            "bold": True, "font_size": 9.5, "border": 1, "bg_color": "#FEF9C3",
            "font_color": "#854D0E", "align": "center", "valign": "vcenter", "font_name": "Calibri",
        }),
        "low": wb.add_format({
            "bold": True, "font_size": 9.5, "border": 1, "bg_color": "#DCFCE7",
            "font_color": "#166534", "align": "center", "valign": "vcenter", "font_name": "Calibri",
        }),
    }


# ══════════════════════════════════════════════════════════════════════════════
# 1. STAKEHOLDER EXCEL WORKBOOK
# ══════════════════════════════════════════════════════════════════════════════
def build_stakeholder_workbook(data):
    books = data["books"]
    members = data["members"]
    txns = data["txns"]
    stakeholders = data["stakeholders"]
    fines = data["fines"]
    reservations = data["reservations"]
    institutions = data["institutions"]
    branches = data["branches"]

    out_path = os.path.join(DOCS_DIR, "LMS_Stakeholder_Register_and_Traceability.xlsx")
    wb = xlsxwriter.Workbook(out_path)
    fmt = make_formats(wb)

    # ── Sheet 1: Stakeholder VOC & Module Traceability Matrix ──────────────
    ws = wb.add_worksheet("Stakeholder VOC Matrix")
    ws.freeze_panes(4, 2)

    ws.merge_range("A1:K1", "Library Management System (LMS Pro v2.1) — Stakeholder VOC & TQM Traceability Matrix", fmt["title"])
    ws.set_row(0, 28)
    ws.merge_range(
        "A2:K2",
        f"Stack: FastAPI, React/TS/Tailwind, CustomTkinter, SQLite WAL (12 tables), pytest (34/34 Pass) | Live DB: {len(books)} Books, {len(members)} Members, {len(txns)} Txns, {len(fines)} Fines, {len(reservations)} Waitlist, {len(institutions)} Tenants, {len(branches)} Branches",
        fmt["subtitle"],
    )
    ws.set_row(1, 20)
    ws.set_row(2, 8)

    headers = [
        "No.",
        "Stakeholder / Actor",
        "Voice of Customer (VOC) – Requirements",
        "Business Processes / Activities",
        "Final Module Allocation",
        "Submodules / Functionalities",
        "Software User Role",
        "SRS / Functional Requirements",
        "Key Database Entities",
        "Controls / Poka-Yoke",
        "TQM KPI",
    ]
    col_widths = [5, 18, 30, 26, 26, 32, 18, 28, 22, 32, 24]
    for c, (h, w) in enumerate(zip(headers, col_widths)):
        ws.write(3, c, h, fmt["header_green"])
        ws.set_column(c, c, w)
    ws.set_row(3, 32)

    rows = [
        [
            1, "Student",
            "Find required textbooks and reference books quickly by title, author, category, or ISBN",
            "Catalog search, title lookup, availability enquiry",
            "M01 – Book Catalog & Inventory Management",
            "Book search (title/author/ISBN/category), autocomplete lookup, catalog table view",
            "Student (via Desk / Catalog Explorer)",
            "FR1: Add, view, search, update, and delete books with stock visibility",
            "books (book_id, isbn, title, author, category, publisher, total_copies, available_copies)",
            "Unique ISBN constraint; case-insensitive & partial fuzzy title matching",
            "Search response time (<1s); catalog search accuracy",
        ],
        [
            2, "Student",
            "Know real-time stock availability before requesting a loan so time is not wasted at the counter",
            "Real-time stock check prior to book issue",
            "M03 – Book Issue & Smart Circulation",
            "3-metric Availability Card (Total/Available/Issued), Green/Red Stock Status Banner",
            "Librarian / Library Staff",
            "FR3: Display live available copies and lock issue when out of stock",
            "books, transactions",
            "Poka-Yoke: Auto-disable 'Confirm & Issue Book' button when available_copies = 0; SQL CHECK (available_copies >= 0)",
            "Stockout billing/issue error rate (0%); availability accuracy (100%)",
        ],
        [
            3, "Student",
            "Borrow books quickly without remembering numeric IDs or waiting in slow manual queues",
            "Member identification, book selection, loan duration setting, book issue",
            "M03 – Book Issue & Smart Circulation",
            "Name-based member autocomplete, title-based book autocomplete, 7d/14d/21d/30d presets, live due-date calculator",
            "Librarian / Library Staff",
            "FR3: Issue books by member name or ID with automated due-date calculation",
            "books, members, transactions (issue_date, due_date, status)",
            "Prevent issue to non-existent member/book; prevent duplicate active copy loan to same member",
            "Average issue transaction time; manual ID lookup error rate",
        ],
        [
            4, "Student",
            "Return borrowed books smoothly and verify active loans without tracking transaction numbers",
            "Active loan inspection, in-context return, return search",
            "M04 – Book Return & Overdue Tracking",
            "ReturnBookView search by Member Name/Title/ISBN/Txn ID, Tab 3 In-Context Return, Overdue Loans tab",
            "Librarian / Library Staff",
            "FR3: Return Issued or Overdue books and restore available_copies atomically",
            "transactions (return_date, status), books (available_copies), members",
            "Block duplicate return of already 'Returned' transactions; atomic DB commit on return",
            "Return processing time; inventory reconciliation accuracy",
        ],
        [
            5, "Faculty",
            "Check multiple subject copies, recommend reference books, and manage extended 30-day academic loans",
            "Subject catalog inspection, stakeholder registration, extended loan issue",
            "M01 – Book Catalog & M03 – Book Issue",
            "Category search, 30d loan duration preset, Faculty stakeholder profile linked to member_id",
            "Faculty / Librarian",
            "FR1, FR3, FR6: Support faculty member borrowing and stakeholder role tracking",
            "books, members, transactions, stakeholders (member_id FK)",
            "Validate positive loan duration; prevent deleting book while copies are issued",
            "Faculty book availability rate; catalog coverage across categories",
        ],
        [
            6, "Librarian",
            "Maintain accurate book catalog with zero duplicate ISBNs or negative stock counts",
            "Book addition, catalog editing, copy adjustment, book removal",
            "M01 – Book Catalog & Inventory Management",
            "Add Book dialog (Ctrl+N), Edit Book dialog, Delete Book with active-loan safeguard",
            "Librarian / Admin",
            "FR1, FR7: Full Book CRUD with unique ISBN and copy consistency checks",
            "books (total_copies, available_copies)",
            "Prevent reducing total_copies below issued_copies; block delete when total_copies != available_copies",
            "Inventory accuracy (100%); ISBN duplicate incidents (0)",
        ],
        [
            7, "Librarian",
            "Register and update student/faculty members accurately and prevent orphan loans",
            "Member onboarding, profile editing, member search, safe deletion",
            "M02 – Member Registration & Directory",
            "Register Member (Ctrl+N), Edit Member dialog, active_loans counter, Delete Member guard",
            "Librarian / Library Staff",
            "FR2, FR7: Member CRUD with email format validation and loan deletion guard",
            "members (member_id, full_name, email, phone, address), transactions",
            "Regex email validation; block member deletion while Issued/Overdue loans exist",
            "Member data completeness; orphan transaction count (0)",
        ],
        [
            8, "Librarian",
            "Detect overdue books automatically and follow up with borrowers promptly",
            "Overdue status detection, overdue directory review, phone follow-up",
            "M04 – Book Return & Overdue Tracking",
            "check_overdue_transactions(), Tab 4 Overdue Loans Monitor with phone & due date, Red status badges",
            "Librarian / Library Staff",
            "FR3: Automatically transition past-due 'Issued' transactions to 'Overdue'",
            "transactions (due_date, status), members (phone), books",
            "Standardized '%Y-%m-%d %H:%M:%S' timestamp check on every dashboard/issue/return load",
            "Overdue detection accuracy (100%); overdue recovery rate",
        ],
        [
            9, "Library Staff",
            "Navigate rapidly across desktop & web screens via keyboard shortcuts without blank screens or crashes",
            "Cross-module desk switching, Ctrl+K global search, dialog opening, OPAC preview",
            "M06 – Navigation & Industrial UX (TQM Q14)",
            "Desktop 8-view Sidebar + Ctrl+D/B/M/I/R/P/S/O/F/N; Web Ctrl+K Command Palette & Branch Switcher",
            "Librarian / Library Staff",
            "NFR1–NFR4: Breadcrumbs, persistent sidebar, command palette, keyboard shortcuts, crash recovery",
            "Desktop NavigationController & Web Layout.tsx",
            "Construct new desktop view before destroying old view; SSE real-time tab refresh",
            "Navigation click count (0–2 actions); UI crash / blank screen rate (0%)",
        ],
        [
            10, "Admin",
            "Monitor overall library KPIs, category drill-downs, revenue fines, and PDF analytics at a glance",
            "Daily operational monitoring, drill-down chart filtering, PDF report export",
            "M05 – Dashboard, Drill-Down Charts & PDF Reports",
            "Desktop Stat/Action Tiles + Matplotlib; Web Recharts click-to-filter + fpdf2 PDF generator",
            "Admin / Librarian",
            "FR7: Real-time KPIs, interactive drill-downs, leak-free charts, and downloadable PDFs",
            "books, members, transactions, fines",
            "Agg backend + <Destroy> cleanup on desktop; drill-down filter state in Web App",
            "Dashboard refresh accuracy; PDF export & chart reliability (100%)",
        ],
        [
            11, "Admin",
            "Maintain a centralized registry of all library stakeholders (Admins, Librarians, Students, Faculty, Staff, Suppliers)",
            "Stakeholder onboarding, role categorization, member linking, role filtering",
            "M07 – Stakeholder Management",
            "4 clickable Role Summary Cards, Role Filter dropdown, Add/Edit/Delete Stakeholder dialogs, Toast banner",
            "Admin / Librarian",
            "FR10: CRUD, multi-field search, role filter, live role stats, optional member_id link",
            "stakeholders (stakeholder_id, full_name, email, contact_number, stakeholder_type, member_id FK)",
            "Required name & role; email regex; 7–15 digit phone validation; ON DELETE SET NULL FK integrity",
            "Stakeholder registry coverage (7/7 roles); validation error capture rate",
        ],
        [
            12, "Supplier",
            "Maintain accurate supplier contact records and import/export catalogs safely in bulk",
            "Supplier registration, ISBN lookup, bulk CSV catalog import/export",
            "M07 – Stakeholders & M01 – Bulk CSV / ISBN",
            "Supplier role filter, Open Library ISBN auto-fill, dry-run CSV import & safe CSV export",
            "Admin / Librarian",
            "FR1, FR8, FR10: Store supplier details, ISBN auto-fill, and validate bulk CSV uploads",
            "stakeholders (stakeholder_type='Supplier'), books (publisher, rack_location)",
            "CSV dry-run validation; formula-injection escaping (' prefix for =/+/-/@)",
            "Active supplier contact accuracy; CSV import error capture (100%)",
        ],
        [
            13, "Other (IQAC Quality Auditor)",
            "Verify TQM quality compliance, Poka-Yoke controls, RBAC audit trails, and 34-test verification coverage",
            "Quality audit, FMEA/HOQ verification, audit log review, pytest & backup verification",
            "M08 – Database, Security & Quality Assurance",
            "12-table SQLite WAL schema, immutable audit_logs, online .db backup, 34/34 pytest suite",
            "SuperAdmin / Auditor / Developer",
            "FR6, FR12: Enforce RBAC, soft-archive FK integrity, audit logs, and automated verification",
            "audit_logs, users, system_settings, tests/*",
            "Isolated temp DB fixture (setup_db); bcrypt + JWT + lockout; soft-archive prevents FK crash",
            "Automated test pass rate (34/34 = 100%); zero historical FK IntegrityErrors",
        ],
        [
            14, "Librarian / Finance",
            "Assess overdue, damaged, and lost fines fairly and issue verifiable payment/waiver receipts",
            "Fine calculation on return, partial/full payment, waiver approval, receipt printing",
            "M09 – Fines Ledger & Receipt Engine",
            "FineService calculation, partial pay, Admin waiver, RCP- receipt generation (Desktop Ctrl+O & Web)",
            "Admin / Librarian / Staff",
            "FR3, FR4: Automated fine rules, payment tracking, waivers, and printable receipts",
            "fines, transactions, audit_logs",
            "Role guard on waivers; condition='Damaged'/'Lost' keeps damaged copies out of available stock",
            "Fine collection traceability (100%); receipt generation accuracy",
        ],
        [
            15, "Student / Patron",
            "Reserve unavailable books in a waitlist, inspect personal loans/fines online, and use digital QR ID",
            "Waitlist reservation, pickup alert, self-service OPAC lookup, QR ID & barcode check-in",
            "M10 – Reservations Queue & Student OPAC Portal",
            "Reservation auto-promotion on return, /api/opac/my-summary, Digital QR ID card, Camera QR scanner",
            "Student / Faculty / Patron",
            "FR2, FR5, FR9, FR11: Waitlist priority queue, notification queuing, and Patron OPAC",
            "reservations, notifications, members, books",
            "Block loan renewals while another patron has an active reservation; auto-promote queue FIFO",
            "Queue promotion accuracy (100%); patron self-service turnaround (<5s)",
        ],
        [
            16, "Institution Owner (SaaS)",
            "Operate multiple library branches under tiered commercial SaaS subscriptions with plan quota governance",
            "Institution onboarding, plan tier upgrades, branch filtering, live tenant monitoring",
            "M11 – Multi-Tenant SaaS & Branch Administration",
            "Starter/Standard/Institution/Enterprise plans, quota guards, branch switcher, SaaS Admin Portal",
            "SuperAdmin / Admin",
            "FR12: Multi-tenant quotas, self-serve plan upgrades, and branch-isolated views",
            "institutions, branches, users, system_settings",
            "SaaSService.check_quota() prevents exceeding plan limits; JWT role enforcement (403 on unauthorized)",
            "Plan quota enforcement (100%); multi-branch isolation accuracy",
        ],
    ]

    for idx, row_vals in enumerate(rows):
        r = 4 + idx
        c_fmt = fmt["cell_alt"] if idx % 2 == 1 else fmt["cell"]
        n_fmt = fmt["center_alt"] if idx % 2 == 1 else fmt["center"]
        for c, val in enumerate(row_vals):
            ws.write(r, c, val, n_fmt if c == 0 else c_fmt)
        ws.set_row(r, 56)

    # ── Sheet 2: Live Stakeholder Register (Backed by library.db) ──────────
    ws2 = wb.add_worksheet("Live Stakeholder Register")
    ws2.freeze_panes(4, 2)
    ws2.merge_range("A1:I1", "Live Stakeholder Register — Exported from library.db (stakeholders table)", fmt["title"])
    ws2.set_row(0, 28)
    ws2.merge_range("A2:I2", "All rows below correspond 1-to-1 with real records in library.db and StakeholdersView.", fmt["subtitle"])
    ws2.set_row(1, 20)

    sh_headers = [
        "Stakeholder ID", "Full Name", "Role / Type", "Email",
        "Contact Number", "Address", "Linked Member", "Registration Date", "Notes",
    ]
    sh_widths = [14, 26, 15, 28, 18, 26, 20, 20, 36]
    for c, (h, w) in enumerate(zip(sh_headers, sh_widths)):
        ws2.write(3, c, h, fmt["header"])
        ws2.set_column(c, c, w)
    ws2.set_row(3, 26)

    for idx, st in enumerate(stakeholders):
        r = 4 + idx
        c_fmt = fmt["cell_alt"] if idx % 2 == 1 else fmt["cell"]
        n_fmt = fmt["center_alt"] if idx % 2 == 1 else fmt["center"]
        ws2.write(r, 0, st["stakeholder_id"], n_fmt)
        ws2.write(r, 1, st.get("full_name") or "", c_fmt)
        ws2.write(r, 2, st.get("stakeholder_type") or "", n_fmt)
        ws2.write(r, 3, st.get("email") or "-", c_fmt)
        ws2.write(r, 4, st.get("contact_number") or "-", c_fmt)
        ws2.write(r, 5, st.get("address") or "-", c_fmt)
        linked = f"#{st['member_id']} ({st['linked_member_name']})" if st.get("member_id") else "-"
        ws2.write(r, 6, linked, c_fmt)
        ws2.write(r, 7, str(st.get("registration_date") or "")[:19], n_fmt)
        ws2.write(r, 8, st.get("notes") or "-", c_fmt)
        ws2.set_row(r, 24)

    last_sh_row = 4 + len(stakeholders)
    sum_start = last_sh_row + 2
    ws2.merge_range(sum_start, 0, sum_start, 2, "Role Distribution Summary (Excel Formulas)", fmt["section"])
    ws2.set_row(sum_start, 22)
    ws2.write(sum_start + 1, 0, "Stakeholder Role", fmt["header_green"])
    ws2.write(sum_start + 1, 1, "Count", fmt["header_green"])
    ws2.write(sum_start + 1, 2, "Share (%)", fmt["header_green"])

    roles = ["Admin", "Librarian", "Student", "Faculty", "Library Staff", "Supplier", "Other"]
    total_formula_row = sum_start + 2 + len(roles) + 1
    for i, role in enumerate(roles):
        rr = sum_start + 2 + i
        ws2.write(rr, 0, role, fmt["cell"])
        ws2.write_formula(rr, 1, f'=COUNTIF($C$5:$C${last_sh_row}, A{rr+1})', fmt["num"])
        ws2.write_formula(rr, 2, f'=IF($B${total_formula_row}>0, B{rr+1}/$B${total_formula_row}, 0)', fmt["pct"])
    tr = sum_start + 2 + len(roles)
    ws2.write(tr, 0, "Total Stakeholders", fmt["bold_label"])
    ws2.write_formula(tr, 1, f"=SUM(B{sum_start+3}:B{tr})", fmt["bold_num"])
    ws2.write_formula(tr, 2, f"=SUM(C{sum_start+3}:C{tr})", fmt["pct"])

    # ── Sheet 3: Live Project Data Snapshot (Books, Members, Transactions) ──
    ws3 = wb.add_worksheet("Live Project Data")
    ws3.merge_range("A1:H1", "Live Project Data Snapshot — Exported from library.db", fmt["title"])
    ws3.set_row(0, 28)
    ws3.merge_range("A2:H2", "Real books, members, and circulation transactions backing Dashboard, Reports, Issue/Return, and TQM documents.", fmt["subtitle"])
    ws3.set_row(1, 20)

    # Books table
    ws3.merge_range("A4:H4", "1. Books Catalog & Inventory (table: books)", fmt["section"])
    b_headers = ["Book ID", "ISBN", "Title", "Author", "Category", "Publisher", "Total Copies", "Available Copies"]
    b_widths = [10, 18, 36, 22, 18, 18, 13, 15]
    for c, (h, w) in enumerate(zip(b_headers, b_widths)):
        ws3.write(4, c, h, fmt["header"])
        ws3.set_column(c, c, w)
    for idx, b in enumerate(books):
        r = 5 + idx
        c_fmt = fmt["cell_alt"] if idx % 2 == 1 else fmt["cell"]
        n_fmt = fmt["center_alt"] if idx % 2 == 1 else fmt["center"]
        ws3.write(r, 0, b["book_id"], n_fmt)
        ws3.write(r, 1, b["isbn"], c_fmt)
        ws3.write(r, 2, b["title"], c_fmt)
        ws3.write(r, 3, b["author"], c_fmt)
        ws3.write(r, 4, b.get("category") or "-", c_fmt)
        ws3.write(r, 5, b.get("publisher") or "-", c_fmt)
        ws3.write(r, 6, b["total_copies"], n_fmt)
        ws3.write(r, 7, b["available_copies"], n_fmt)
        ws3.set_row(r, 22)

    b_total_row = 5 + len(books)
    ws3.write(b_total_row, 5, "Totals:", fmt["bold_label"])
    ws3.write_formula(b_total_row, 6, f"=SUM(G6:G{b_total_row})", fmt["bold_num"])
    ws3.write_formula(b_total_row, 7, f"=SUM(H6:H{b_total_row})", fmt["bold_num"])

    # Transactions table
    t_start = b_total_row + 2
    ws3.merge_range(t_start, 0, t_start, 7, "2. Circulation Transactions (table: transactions)", fmt["section"])
    t_headers = ["Txn ID", "Book Title", "ISBN", "Member Name", "Issue Date", "Due Date", "Return Date", "Status"]
    for c, h in enumerate(t_headers):
        ws3.write(t_start + 1, c, h, fmt["header_green"])
    for idx, t in enumerate(txns):
        r = t_start + 2 + idx
        c_fmt = fmt["cell_alt"] if idx % 2 == 1 else fmt["cell"]
        n_fmt = fmt["center_alt"] if idx % 2 == 1 else fmt["center"]
        st = t["status"]
        st_fmt = fmt["crit"] if st == "Overdue" else (fmt["high"] if st == "Issued" else fmt["low"])
        ws3.write(r, 0, t["transaction_id"], n_fmt)
        ws3.write(r, 1, t["book_title"], c_fmt)
        ws3.write(r, 2, t["isbn"], c_fmt)
        ws3.write(r, 3, t["member_name"], c_fmt)
        ws3.write(r, 4, str(t["issue_date"])[:10], n_fmt)
        ws3.write(r, 5, str(t["due_date"])[:10], n_fmt)
        ws3.write(r, 6, str(t["return_date"])[:10] if t.get("return_date") else "-", n_fmt)
        ws3.write(r, 7, st, st_fmt)
        ws3.set_row(r, 22)

    t_first = t_start + 3
    t_last = t_start + 2 + len(txns)
    m_start = t_last + 2
    ws3.merge_range(m_start, 0, m_start, 5, "3. Registered Members (table: members)", fmt["section"])
    m_headers = ["Member ID", "Full Name", "Email", "Phone", "Address", "Registered On"]
    for c, h in enumerate(m_headers):
        ws3.write(m_start + 1, c, h, fmt["header"])
    for idx, m in enumerate(members):
        r = m_start + 2 + idx
        c_fmt = fmt["cell_alt"] if idx % 2 == 1 else fmt["cell"]
        n_fmt = fmt["center_alt"] if idx % 2 == 1 else fmt["center"]
        ws3.write(r, 0, m["member_id"], n_fmt)
        ws3.write(r, 1, m["full_name"], c_fmt)
        ws3.write(r, 2, m.get("email") or "-", c_fmt)
        ws3.write(r, 3, m.get("phone") or "-", c_fmt)
        ws3.write(r, 4, m.get("address") or "-", c_fmt)
        ws3.write(r, 5, str(m.get("registration_date") or "")[:10], n_fmt)
        ws3.set_row(r, 22)

    # Live KPI summary block next to Members
    ws3.merge_range(m_start, 6, m_start, 7, "Live Dashboard KPIs", fmt["section"])
    ws3.write(m_start + 1, 6, "Metric", fmt["header_green"])
    ws3.write(m_start + 1, 7, "Value", fmt["header_green"])
    kpis = [
        ("Total Book Titles", f"=COUNTA(A6:A{b_total_row})"),
        ("Total Physical Copies", f"=G{b_total_row+1}"),
        ("Available Copies", f"=H{b_total_row+1}"),
        ("Currently Issued (Active)", f'=COUNTIF(H{t_first}:H{t_last},"Issued")+COUNTIF(H{t_first}:H{t_last},"Overdue")'),
        ("Overdue Books", f'=COUNTIF(H{t_first}:H{t_last},"Overdue")'),
        ("Returned Transactions", f'=COUNTIF(H{t_first}:H{t_last},"Returned")'),
        ("Registered Members", f"=COUNTA(A{m_start+3}:A{m_start+2+len(members)})"),
    ]
    for i, (label, formula) in enumerate(kpis):
        rr = m_start + 2 + i
        ws3.write(rr, 6, label, fmt["bold_label"])
        ws3.write_formula(rr, 7, formula, fmt["bold_num"])

    # Section 4: Fines Ledger
    f_start = max(m_start + 2 + len(members), m_start + 2 + len(kpis)) + 2
    ws3.merge_range(f_start, 0, f_start, 6, "4. Fines Ledger (table: fines)", fmt["section"])
    f_headers = ["Fine ID", "Member Name", "Amount (INR)", "Paid (INR)", "Reason", "Status", "Created At"]
    for c, h in enumerate(f_headers):
        ws3.write(f_start + 1, c, h, fmt["header"])
    for idx, fn in enumerate(fines):
        r = f_start + 2 + idx
        c_fmt = fmt["cell_alt"] if idx % 2 == 1 else fmt["cell"]
        n_fmt = fmt["center_alt"] if idx % 2 == 1 else fmt["center"]
        ws3.write(r, 0, fn["fine_id"], n_fmt)
        ws3.write(r, 1, fn["member_name"], c_fmt)
        ws3.write(r, 2, fn["amount"], n_fmt)
        ws3.write(r, 3, fn["paid_amount"], n_fmt)
        ws3.write(r, 4, fn.get("reason") or "-", c_fmt)
        ws3.write(r, 5, fn["status"], fmt["low"] if fn["status"] in ("Paid", "Waived") else fmt["high"])
        ws3.write(r, 6, str(fn.get("created_at") or "")[:19], n_fmt)
        ws3.set_row(r, 22)

    # Section 5: Reservations Waitlist
    r_start = f_start + 2 + max(len(fines), 1) + 2
    ws3.merge_range(r_start, 0, r_start, 4, "5. Reservations Waitlist (table: reservations)", fmt["section"])
    r_headers = ["Res ID", "Book Title", "Member Name", "Status", "Reserved At"]
    for c, h in enumerate(r_headers):
        ws3.write(r_start + 1, c, h, fmt["header_green"])
    for idx, rv in enumerate(reservations):
        r = r_start + 2 + idx
        c_fmt = fmt["cell_alt"] if idx % 2 == 1 else fmt["cell"]
        n_fmt = fmt["center_alt"] if idx % 2 == 1 else fmt["center"]
        ws3.write(r, 0, rv["reservation_id"], n_fmt)
        ws3.write(r, 1, rv["book_title"], c_fmt)
        ws3.write(r, 2, rv["member_name"], c_fmt)
        ws3.write(r, 3, rv["status"], fmt["low"] if rv["status"] == "Ready" else fmt["med"])
        ws3.write(r, 4, str(rv.get("reserved_at") or "")[:19], n_fmt)
        ws3.set_row(r, 22)

    # Section 6: Multi-Tenant Institutions & Branches
    s_start = r_start + 2 + max(len(reservations), 1) + 2
    ws3.merge_range(s_start, 0, s_start, 6, "6. SaaS Institutions & Branches (tables: institutions, branches)", fmt["section"])
    inst_headers = ["Inst ID", "Institution Name", "Plan Tier", "Status", "Max Books", "Max Members", "Max Branches"]
    for c, h in enumerate(inst_headers):
        ws3.write(s_start + 1, c, h, fmt["header"])
    for idx, inst in enumerate(institutions):
        r = s_start + 2 + idx
        c_fmt = fmt["cell_alt"] if idx % 2 == 1 else fmt["cell"]
        n_fmt = fmt["center_alt"] if idx % 2 == 1 else fmt["center"]
        ws3.write(r, 0, inst["institution_id"], n_fmt)
        ws3.write(r, 1, inst["name"], c_fmt)
        ws3.write(r, 2, inst["plan_tier"], n_fmt)
        ws3.write(r, 3, inst["subscription_status"], fmt["low"] if inst["subscription_status"] == "Active" else fmt["med"])
        ws3.write(r, 4, inst["max_books"], n_fmt)
        ws3.write(r, 5, inst["max_members"], n_fmt)
        ws3.write(r, 6, inst["max_branches"], n_fmt)
        ws3.set_row(r, 22)

    br_start = s_start + 2 + max(len(institutions), 1) + 2
    ws3.merge_range(br_start, 0, br_start, 3, "7. Active Library Branches (table: branches)", fmt["section"])
    br_headers = ["Branch ID", "Institution", "Branch Name", "Code"]
    for c, h in enumerate(br_headers):
        ws3.write(br_start + 1, c, h, fmt["header_green"])
    for idx, br in enumerate(branches):
        r = br_start + 2 + idx
        c_fmt = fmt["cell_alt"] if idx % 2 == 1 else fmt["cell"]
        n_fmt = fmt["center_alt"] if idx % 2 == 1 else fmt["center"]
        ws3.write(r, 0, br["branch_id"], n_fmt)
        ws3.write(r, 1, br["institution_name"], c_fmt)
        ws3.write(r, 2, br["branch_name"], c_fmt)
        ws3.write(r, 3, br["code"], n_fmt)
        ws3.set_row(r, 22)

    wb.close()
    return out_path


# ══════════════════════════════════════════════════════════════════════════════
# 2. FMEA EXCEL WORKBOOK WITH CALCULATED RPN
# ══════════════════════════════════════════════════════════════════════════════
def build_fmea_workbook(data):
    books = data["books"]
    members = data["members"]
    txns = data["txns"]
    stakeholders = data["stakeholders"]
    fines = data["fines"]
    reservations = data["reservations"]

    out_path = os.path.join(DOCS_DIR, "LMS_FMEA_Analysis.xlsx")
    wb = xlsxwriter.Workbook(out_path)
    fmt = make_formats(wb)

    ws = wb.add_worksheet("FMEA Register")
    ws.freeze_panes(5, 3)

    ws.merge_range("A1:T1", "Library Management System (LMS Pro v2.1) — FMEA Risk Register with Calculated RPN", fmt["title"])
    ws.set_row(0, 28)
    ws.merge_range(
        "A2:T2",
        "Scale: Severity (S), Occurrence (O), Detection (D) rated 1–10 | RPN = S × O × D | Risk Levels: Critical (>=150), High (100–149), Medium (50–99), Low (<50)",
        fmt["subtitle"],
    )
    ws.set_row(1, 20)
    ws.merge_range(
        "A3:T3",
        f"Backed by Codebase & Live DB ({len(books)} Books, {len(members)} Members, {len(txns)} Txns, {len(fines)} Fines, {len(reservations)} Waitlist, {len(stakeholders)} Stakeholders, 34/34 pytest Passing)",
        fmt["section"],
    )
    ws.set_row(2, 20)

    headers = [
        "FMEA ID", "Module ID & Name", "Process / Activity", "Code / DB Component",
        "Potential Failure Mode", "Potential Effect(s) of Failure",
        "S (Sev)", "Potential Cause(s)", "O (Occ)",
        "Current Prevention & Poka-Yoke Controls", "D (Det)",
        "Initial RPN", "Initial Risk Level",
        "Recommended / Implemented Action",
        "Rev S", "Rev O", "Rev D", "Revised RPN", "RPN Reduction %",
        "Verification Evidence",
    ]
    widths = [10, 24, 22, 24, 26, 28, 8, 26, 8, 30, 8, 11, 14, 30, 8, 8, 8, 12, 13, 24]
    for c, (h, w) in enumerate(zip(headers, widths)):
        ws.write(4, c, h, fmt["header"])
        ws.set_column(c, c, w)
    ws.set_row(4, 34)

    # (id, module, process, code, mode, effect, S, cause, O, controls, D, action, revS, revO, revD, evidence)
    fmea_rows = [
        (
            "FMEA-01", "M01 – Book Catalog", "Add / Update Book", "BookController.add_book / schema.sql",
            "Duplicate ISBN entry or mismatched inventory copies",
            "Catalog corruption; inaccurate stock counts across reports and issue desk",
            8, "Manual re-entry of existing ISBN; reducing total_copies below issued copies", 5,
            "SQLite UNIQUE(isbn); controller check total_copies - issued >= 0; CHECK constraints", 3,
            "Enforce ISBN uniqueness and copy-delta validation in BookController & schema.sql",
            8, 2, 2, "Verified in test_add_book_validation & test_update_book",
        ),
        (
            "FMEA-02", "M01 – Book Catalog", "Delete / Archive Book", "BookController.delete_book / soft-archive is_archived",
            "Deleting a book title while copies are loaned or historical transactions reference it",
            "Orphaned transaction foreign keys or SQLite FK IntegrityError on returned books",
            9, "Staff clicks Delete on circulated book; historical transactions reference book_id", 4,
            "Active-loan block (total_copies != available_copies) + soft-archive (is_archived=1) for historical loans", 2,
            "Poka-Yoke deletion guard + soft-archive preserves referential integrity",
            9, 1, 1, "Verified in test_cannot_delete_book_or_member & test_soft_archive_prevents_historical_fk_crash",
        ),
        (
            "FMEA-03", "M02 – Member Management", "Register / Edit Member", "MemberController.add_member / MembersView",
            "Invalid email syntax or blank member full name",
            "Unreachable member for follow-up; inconsistent directory records",
            5, "Typo during fast counter registration; missing required field check", 6,
            "Regex email check ^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$ and non-empty full_name validation", 3,
            "Validation executed in MemberController before DB write with dialog alert",
            5, 2, 2, "Verified in test_member_validation_and_update",
        ),
        (
            "FMEA-04", "M02 – Member Management", "Delete / Archive Member", "MemberController.delete_member / MembersPage",
            "Deleting a member with active loans or historical borrowing history",
            "Lost borrower accountability; foreign key constraint error in SQLite",
            9, "Removing graduating/inactive student before clearing active loans", 4,
            "Active loan SQL check blocks delete; returned history soft-archives cleanly via is_archived=1", 2,
            "Poka-Yoke guard + soft-archive keeps audit & transaction history intact",
            9, 1, 1, "Verified in test_soft_archive_prevents_historical_fk_crash",
        ),
        (
            "FMEA-05", "M03 – Book Issue", "Member & Book Lookup", "IssueBookView / CirculationDesk / QR Scanner",
            "Wrong book or wrong member issued due to manual numeric ID entry",
            "Book recorded against wrong student; inventory & audit mismatch",
            8, "Memorizing/typing numeric IDs or mis-typing barcode strings", 7,
            "Live name/title autocomplete, Selected Member Card, 4-tab Explorer & Web QR/Barcode Scanner", 3,
            "Autocomplete + visual confirmation cards + QR scanner eliminate ID guesswork",
            8, 1, 2, "Verified in test_book_issue.py (7/7) & QrScannerModal",
        ),
        (
            "FMEA-06", "M03 – Book Issue", "Stock Availability & Borrowing Limit", "TransactionController.issue_book / CirculationDesk",
            "Issuing out-of-stock book (avail=0) or exceeding member max_books_allowed limit",
            "Negative inventory count; hoarding beyond tier quota",
            9, "Concurrent issue clicks or ignoring member borrowing limits", 6,
            "BEGIN IMMEDIATE atomic transaction + UI Issue button lock + max_books_allowed & CHECK(available>=0)", 2,
            "Race-safe SQLite locking + stock & quota Poka-Yoke guards",
            9, 1, 1, "Verified in test_prevent_issue_when_out_of_stock & test_borrowing_limit_and_damaged_copy_tracking",
        ),
        (
            "FMEA-07", "M03 – Book Issue", "Duplicate Active Loan Check", "TransactionController.issue_book",
            "Issuing a second copy of the same book to a member who already holds one",
            "Hoarding limited textbook copies; unfair access for other students",
            6, "Librarian unaware of member's existing active loan", 5,
            "SQL pre-check for (book_id, member_id, status IN ('Issued','Overdue')) + Tab 3 Loan Inspector", 3,
            "Reject duplicate active loan with clear ValueError alert and inspect active loans",
            6, 1, 2, "Verified in test_prevent_duplicate_issue_to_same_member",
        ),
        (
            "FMEA-08", "M04 – Book Return", "Overdue / Damaged Return & Status Sync", "TransactionController.return_book / ReturnBookView",
            "Returning Overdue book fails or Damaged copy returns silently to borrowable stock",
            "Book stuck in Overdue state or defective copy lent to next patron",
            8, "Missing Overdue status handling; no return condition check", 5,
            "Allows ('Issued','Overdue'); condition='Damaged'/'Lost' increments damaged_copies without +1 available", 2,
            "Atomic return condition workflow + standardized '%Y-%m-%d %H:%M:%S' timestamps",
            8, 1, 1, "Verified in test_overdue_and_dashboard_stats & test_borrowing_limit_and_damaged_copy_tracking",
        ),
        (
            "FMEA-09", "M04 – Notifications & Alerts", "Overdue Reminder Dispatch", "NotificationService.queue_due_and_overdue_reminders",
            "Overdue or Ready-reservation alerts never generated for borrowers",
            "Delayed book circulation; forgotten waitlist pickups",
            6, "Lack of automated reminder queueing and desk notification visibility", 6,
            "Automated due-soon/overdue queuing + reservation pickup alerts + Web Notification Bell", 3,
            "Implemented NotificationService + one-click Bell Queue button + SSE broadcast",
            6, 2, 2, "Verified in test_bulk_csv_import_export_saas_quotas_and_backup",
        ),
        (
            "FMEA-10", "M05 – Dashboard & Reports", "Chart Rendering & Drill-Down Analytics", "views/reports.py / web DashboardPage",
            "Matplotlib memory leak on desktop or static unactionable reports",
            "Desktop RAM exhaustion or slow manual report cross-filtering",
            7, "Pyplot global state leak on repeated Desktop visits", 5,
            "Desktop Agg Figure() + <Destroy> teardown; Web Recharts interactive click-to-filter + fpdf2 PDF", 2,
            "Leak-free Desktop charts + clickable Web drill-down charts & PDF export",
            7, 1, 1, "Verified via ReportsView instantiation & generate_analytics_pdf()",
        ),
        (
            "FMEA-11", "M06 – Navigation (Q14 + Web UX)", "View Transitions, Shortcuts & Command Palette", "NavigationController / web Layout.tsx",
            "Blank screen on screen switch or high click count across 8+ modules",
            "User blocked from accessing CRUD modules or slowed during rush hour",
            9, "Child .bind_all() TclError; multi-click menu traversal", 6,
            "Desktop root bindings + build-before-destroy + Ctrl+O Ops; Web Ctrl+K Command Palette + SSE live sync", 2,
            "Zero blank screens across 8 desktop views + 0–2 click workflows on Desktop & Web",
            9, 1, 1, "Verified in test_navigation.py (all 8 real views instantiated cleanly)",
        ),
        (
            "FMEA-12", "M07 – Stakeholder Management", "Stakeholder CRUD & Validation", "StakeholderController / StakeholdersPage",
            "Invalid phone/email, broken member_id link, or duplicate record on edit",
            "Corrupted stakeholder directory; inaccurate role statistics",
            6, "Non-numeric contact entry; missing member FK check; insert instead of update", 5,
            "7–15 digit phone check, email regex, member_id existence check, ON DELETE SET NULL FK", 2,
            "Dedicated validation + live Role Summary Cards + toast feedback banner",
            6, 1, 1, "Verified in tests/test_stakeholders.py (7/7 tests pass)",
        ),
        (
            "FMEA-13", "M08 – Database & Reliability", "SQLite Concurrency & Online Backup", "database/db_connection.py / utils/qr_backup.py",
            "Unclosed SQLite connection lock under concurrent API requests or DB loss",
            "Database lock errors or irreversible data loss on host failure",
            8, "Concurrent Web + Desktop access without WAL mode or backup mechanism", 5,
            "SQLite WAL mode + busy_timeout + get_db() rollback/close + online SQLite backup API (.db)", 2,
            "Implemented WAL mode + on-demand verified SQLite backup utility & Admin UI trigger",
            8, 1, 2, "Verified across 34 pytest runs & test_bulk_csv_import_export_saas_quotas_and_backup",
        ),
        (
            "FMEA-14", "M09 – Fines & Reservations", "Renewal Bypass & Fine Reconciliation", "FineService / ReservationService / OperationsProView",
            "Borrower renews a waitlisted book or overdue fine fails to generate/settle receipt",
            "Waitlisted patrons starved indefinitely; revenue discrepancy without receipts",
            7, "Missing reservation check during renew; manual unlogged fine waivers", 5,
            "renew_book blocks when reservation Pending; atomic fine ledger + Admin waiver + RCP- receipts", 2,
            "Waitlist auto-promotion FIFO + partial pay/waiver RBAC + receipt endpoint",
            7, 1, 1, "Verified in test_overdue_fine_assessment_payment_and_waiver & test_student_opac_summary...",
        ),
        (
            "FMEA-15", "M10 – Security & Bulk CSV", "Unauthorized Access, Brute Force & CSV Injection", "AuthService / ImportExportService / api/deps.py",
            "Unauthenticated API use, Staff deleting books, or malicious Excel =formula CSV upload",
            "Unauthorized catalog destruction, account takeover, or spreadsheet RCE",
            9, "Open local scripts without JWT/RBAC; unescaped CSV exports", 5,
            "Bcrypt + PyJWT + 5-attempt lockout + 403 RBAC matrix + CSV dry-run & formula escaping (')", 2,
            "Full RBAC FastAPI dependencies + audit_logs trail + formula-safe ImportExportService",
            9, 1, 1, "Verified in test_auth_lockout_and_rbac_api_flow & test_bulk_csv_import_export...",
        ),
        (
            "FMEA-16", "M11 – Multi-Tenant SaaS & OPAC", "Plan Quota Breach, Cross-Branch Leak & Student Privacy", "SaaSService / api/main.py / OpacPortal",
            "Tenant exceeds subscription book/branch limits or branch filters leak another branch",
            "Unbilled SaaS over-usage; incorrect branch inventory shown at desk",
            8, "Missing plan enforcement or un-scoped SQL catalog queries", 4,
            "SaaSService.check_quota(), branch_id API filtering, email-linked Student OPAC & SSE sync", 2,
            "Enforced Starter/Standard/Institution/Enterprise quotas + branch scoping + OPAC endpoint",
            8, 1, 1, "Verified in test_global_search_branch_scoping_and_member_qr & test_student_opac_summary...",
        ),
        (
            "FMEA-17", "M10 – Authentication & Identity", "Login, Token Validation & Role Authorization", "AuthService / api/main.py / api/deps.py",
            "Valid user is locked out or unauthorized user receives a token / protected access",
            "Patron service denial, account takeover, or exposure of another role's data",
            10, "Weak signing secret, token validation gap, missing route dependency, or lockout misconfiguration", 4,
            "Bcrypt password verification + JWT bearer validation + 5-attempt lockout + six-role RBAC + audit trail", 3,
            "Verify valid/invalid login, lockout boundary, token expiry, unauthorized requests, role matrix, branch scope, and secret rotation",
            10, 1, 2, "Auth lockout / RBAC API coverage is documented; production secret rotation and expiry configuration require deployment review",
        ),
    ]

    for idx, item in enumerate(fmea_rows):
        r = 5 + idx
        c_fmt = fmt["cell_alt"] if idx % 2 == 1 else fmt["cell"]
        n_fmt = fmt["center_alt"] if idx % 2 == 1 else fmt["center"]
        fid, mod, proc, code, mode, eff, s, cause, o, ctrl, d, act, rs, ro, rd, ev = item
        excel_row = r + 1

        ws.write(r, 0, fid, n_fmt)
        ws.write(r, 1, mod, c_fmt)
        ws.write(r, 2, proc, c_fmt)
        ws.write(r, 3, code, c_fmt)
        ws.write(r, 4, mode, c_fmt)
        ws.write(r, 5, eff, c_fmt)
        ws.write(r, 6, s, fmt["num"])
        ws.write(r, 7, cause, c_fmt)
        ws.write(r, 8, o, fmt["num"])
        ws.write(r, 9, ctrl, c_fmt)
        ws.write(r, 10, d, fmt["num"])
        ws.write_formula(r, 11, f"=G{excel_row}*I{excel_row}*K{excel_row}", fmt["bold_num"])
        ws.write_formula(
            r, 12,
            f'=IF(L{excel_row}>=150,"Critical",IF(L{excel_row}>=100,"High",IF(L{excel_row}>=50,"Medium","Low")))',
            n_fmt,
        )
        ws.write(r, 13, act, c_fmt)
        ws.write(r, 14, rs, fmt["num"])
        ws.write(r, 15, ro, fmt["num"])
        ws.write(r, 16, rd, fmt["num"])
        ws.write_formula(r, 17, f"=O{excel_row}*P{excel_row}*Q{excel_row}", fmt["bold_num"])
        ws.write_formula(r, 18, f"=IF(L{excel_row}>0,(L{excel_row}-R{excel_row})/L{excel_row},0)", fmt["pct"])
        ws.write(r, 19, ev, c_fmt)
        ws.set_row(r, 52)

    last_r = 5 + len(fmea_rows)
    # Conditional formatting for Risk Level & RPN
    ws.conditional_format(f"M6:M{last_r}", {"type": "cell", "criteria": "==", "value": '"Critical"', "format": fmt["crit"]})
    ws.conditional_format(f"M6:M{last_r}", {"type": "cell", "criteria": "==", "value": '"High"', "format": fmt["high"]})
    ws.conditional_format(f"M6:M{last_r}", {"type": "cell", "criteria": "==", "value": '"Medium"', "format": fmt["med"]})
    ws.conditional_format(f"M6:M{last_r}", {"type": "cell", "criteria": "==", "value": '"Low"', "format": fmt["low"]})

    # Totals / Averages row
    ws.write(last_r, 0, "SUMMARY", fmt["bold_label"])
    ws.write(last_r, 1, f"{len(fmea_rows)} Failure Modes Analyzed", fmt["bold_label"])
    ws.write(last_r, 10, "Avg RPN:", fmt["bold_label"])
    ws.write_formula(last_r, 11, f"=AVERAGE(L6:L{last_r})", fmt["bold_num"])
    ws.write(last_r, 16, "Avg Rev:", fmt["bold_label"])
    ws.write_formula(last_r, 17, f"=AVERAGE(R6:R{last_r})", fmt["bold_num"])
    ws.write_formula(last_r, 18, f"=(L{last_r+1}-R{last_r+1})/L{last_r+1}", fmt["pct"])
    ws.set_row(last_r, 24)

    # ── Sheet 2: FMEA Summary & RPN Reduction Chart ─────────────────────────
    ws2 = wb.add_worksheet("FMEA Summary & Chart")
    ws2.merge_range("A1:F1", "FMEA Risk Summary & RPN Reduction Analysis", fmt["title"])
    ws2.set_row(0, 28)

    ws2.write(2, 0, "FMEA ID", fmt["header_green"])
    ws2.write(2, 1, "Module", fmt["header_green"])
    ws2.write(2, 2, "Failure Mode", fmt["header_green"])
    ws2.write(2, 3, "Initial RPN", fmt["header_green"])
    ws2.write(2, 4, "Revised RPN", fmt["header_green"])
    ws2.write(2, 5, "Reduction %", fmt["header_green"])
    for c, w in enumerate([12, 24, 34, 14, 14, 14]):
        ws2.set_column(c, c, w)

    for idx in range(len(fmea_rows)):
        sr = 6 + idx
        r = 3 + idx
        ws2.write_formula(r, 0, f"='FMEA Register'!A{sr}", fmt["center"])
        ws2.write_formula(r, 1, f"='FMEA Register'!B{sr}", fmt["cell"])
        ws2.write_formula(r, 2, f"='FMEA Register'!E{sr}", fmt["cell"])
        ws2.write_formula(r, 3, f"='FMEA Register'!L{sr}", fmt["num"])
        ws2.write_formula(r, 4, f"='FMEA Register'!R{sr}", fmt["num"])
        ws2.write_formula(r, 5, f"='FMEA Register'!S{sr}", fmt["pct"])
        ws2.set_row(r, 24)

    chart = wb.add_chart({"type": "column"})
    end_row = 3 + len(fmea_rows)
    chart.add_series({
        "name": "Initial RPN",
        "categories": ["FMEA Summary & Chart", 3, 0, end_row - 1, 0],
        "values": ["FMEA Summary & Chart", 3, 3, end_row - 1, 3],
        "fill": {"color": "#C23B22"},
    })
    chart.add_series({
        "name": "Revised RPN (Post Poka-Yoke)",
        "categories": ["FMEA Summary & Chart", 3, 0, end_row - 1, 0],
        "values": ["FMEA Summary & Chart", 3, 4, end_row - 1, 4],
        "fill": {"color": "#2FA572"},
    })
    chart.set_title({"name": "LMS FMEA: Initial RPN vs Revised RPN After Controls"})
    chart.set_x_axis({"name": "FMEA Item"})
    chart.set_y_axis({"name": "Risk Priority Number (RPN)"})
    chart.set_size({"width": 760, "height": 380})
    ws2.insert_chart(f"A{end_row + 2}", chart)

    wb.close()
    return out_path


# ══════════════════════════════════════════════════════════════════════════════
# 3. HOUSE OF QUALITY (HOQ) EXCEL WORKBOOK
# ══════════════════════════════════════════════════════════════════════════════
def build_hoq_workbook(data):
    books = data["books"]
    members = data["members"]
    txns = data["txns"]
    stakeholders = data["stakeholders"]
    fines = data["fines"]
    reservations = data["reservations"]
    institutions = data["institutions"]
    branches = data["branches"]

    out_path = os.path.join(DOCS_DIR, "LMS_House_of_Quality_HOQ.xlsx")
    wb = xlsxwriter.Workbook(out_path)
    fmt = make_formats(wb)

    ws = wb.add_worksheet("House of Quality (HOQ)")
    ws.freeze_panes(17, 3)

    ws.merge_range("A1:S1", "Library Management System (LMS Pro v2.1) — House of Quality (QFD Matrix)", fmt["title"])
    ws.set_row(0, 28)
    ws.merge_range(
        "A2:S2",
        "Relationship Weights: 9 = Strong (●) | 3 = Moderate (○) | 1 = Weak (△) | Roof Correlations: ++ Strong Positive, + Positive, - Trade-off",
        fmt["subtitle"],
    )
    ws.set_row(1, 20)

    tech_reqs = [
        "12-Table SQLite WAL + Soft Archive",
        "FastAPI v2.1 + JWT/Bcrypt RBAC",
        "React/TS Web UI + Ctrl+K & SSE",
        "Desktop 8-View Nav + Ctrl+O/D/B",
        "TF-IDF Search, ISBN & CSV Import",
        "Atomic Circulation & Condition Check",
        "Fines Ledger, Receipts & Waitlist",
        "Member QR ID & Shelf QR Scanner",
        "Student OPAC & Reading Recs",
        "Multi-Tenant SaaS & Branch Quotas",
        "Drill-Down Charts & PDF Export",
        "34-Test pytest Verification Gate",
    ]

    # Roof correlations (upper triangular pairs among 12 tech_reqs)
    # Row/Col 0..11
    roof_pairs = {
        (0, 1): "++", (0, 5): "++", (0, 6): "++", (0, 9): "++", (0, 11): "++",
        (1, 2): "++", (1, 8): "++", (1, 9): "++", (1, 11): "++",
        (2, 3): "+", (2, 7): "+", (2, 10): "++",
        (4, 5): "+", (4, 8): "+", (4, 11): "+",
        (5, 6): "++", (5, 7): "++", (5, 11): "++",
        (6, 8): "+", (6, 10): "+", (6, 11): "++",
        (7, 8): "+",
        (9, 10): "+", (9, 11): "++",
        (2, 5): "-",  # SSE real-time UI sync vs transaction lock discipline
    }

    # Draw Full 12x12 Roof Correlation Matrix in rows 3..15
    ws.merge_range("A4:B15", "QFD CORRELATION ROOF\n(Technical Requirement Synergies)\n\n++ Strong Positive\n+ Positive\n- Design Trade-off\n■ Self", fmt["section"])
    roof_hdr = wb.add_format({
        "bold": True, "font_size": 8.5, "border": 1, "bg_color": "#E2E8F0",
        "align": "center", "valign": "vcenter", "font_name": "Calibri",
    })
    roof_pos = wb.add_format({
        "bold": True, "font_size": 9, "border": 1, "bg_color": "#DCFCE7",
        "font_color": "#166534", "align": "center", "valign": "vcenter", "font_name": "Calibri",
    })
    roof_neg = wb.add_format({
        "bold": True, "font_size": 9, "border": 1, "bg_color": "#FEE2E2",
        "font_color": "#991B1B", "align": "center", "valign": "vcenter", "font_name": "Calibri",
    })
    ws.merge_range("C3:O3", "Technical Correlation Matrix (HOW vs HOW)", fmt["header_green"])
    ws.write(3, 2, "TR", roof_hdr)
    for c_idx in range(12):
        ws.write(3, 3 + c_idx, f"TR{c_idx+1}", roof_hdr)
    for r_i in range(12):
        ws.write(4 + r_i, 2, f"TR{r_i+1}", roof_hdr)
        ws.set_row(4 + r_i, 16)
        for c_i in range(12):
            key = (min(r_i, c_i), max(r_i, c_i))
            val = roof_pairs.get(key, "")
            if r_i == c_i:
                ws.write(4 + r_i, 3 + c_i, "■", roof_hdr)
            elif c_i < r_i:
                ws.write(4 + r_i, 3 + c_i, "", roof_hdr)
            elif val in ("+", "++"):
                ws.write(4 + r_i, 3 + c_i, val, roof_pos)
            elif val == "-":
                ws.write(4 + r_i, 3 + c_i, val, roof_neg)
            else:
                ws.write(4 + r_i, 3 + c_i, "", roof_hdr)
    ws.merge_range(
        "P3:S15",
        f"Live LMS Pro v2.1 Benchmark\n\nBooks: {len(books)} titles ({sum(b['total_copies'] for b in books)} copies)\nAvailable: {sum(b['available_copies'] for b in books)} copies\nMembers: {len(members)} | Txns: {len(txns)}\nFines: {len(fines)} | Waitlist: {len(reservations)}\nTenants: {len(institutions)} | Branches: {len(branches)}\nStakeholders: {len(stakeholders)}\nAutomated Tests: 34/34 Passed",
        fmt["cell"],
    )

    # Main HOQ Header Row (row index 16 -> Excel row 17)
    hdr_r = 16
    ws.write(hdr_r, 0, "VOC ID", fmt["header"])
    ws.write(hdr_r, 1, "Stakeholder Voice of Customer (WHATs)", fmt["header"])
    ws.write(hdr_r, 2, "Imp (1-5)", fmt["header"])
    for idx, tr in enumerate(tech_reqs):
        ws.write(hdr_r, 3 + idx, f"TR{idx+1}: {tr}", fmt["header_green"])
    ws.write(hdr_r, 15, "Rel Weight %", fmt["header"])
    ws.write(hdr_r, 16, "Baseline LMS (1-5)", fmt["header"])
    ws.write(hdr_r, 17, "LMS Pro v2.1 (1-5)", fmt["header"])
    ws.write(hdr_r, 18, "Improvement Ratio", fmt["header"])
    ws.set_row(hdr_r, 56)

    col_widths = [8, 34, 9] + [11] * 12 + [11, 12, 12, 12]
    for c, w in enumerate(col_widths):
        ws.set_column(c, c, w)

    # VOC Rows (12 real customer requirements across Desktop, Web SaaS & OPAC)
    voc_rows = [
        ("VOC-01", "Search books quickly with typo tolerance, ISBN lookup & CSV import", 5, [3, 3, 9, 1, 9, 0, 0, 3, 3, 0, 0, 9], 2, 5),
        ("VOC-02", "View real-time stock, prevent stockouts & enforce tier borrowing limits", 5, [9, 3, 3, 1, 0, 9, 1, 3, 3, 3, 3, 9], 1, 5),
        ("VOC-03", "Issue & return rapidly via autocomplete, QR/barcodes & condition inspect", 5, [3, 3, 9, 3, 1, 9, 3, 9, 0, 1, 0, 9], 1, 5),
        ("VOC-04", "Prevent duplicate loans & historical FK crashes on soft-archived records", 5, [9, 1, 0, 0, 0, 9, 1, 0, 0, 0, 0, 9], 2, 5),
        ("VOC-05", "Sleek Web SaaS UI (Ctrl+K, SSE) & crash-free Desktop (Ctrl+O, 8 views)", 5, [0, 3, 9, 9, 1, 0, 1, 1, 3, 3, 3, 9], 1, 5),
        ("VOC-06", "Automated overdue/damaged fines, partial payments, waivers & receipts", 4, [9, 3, 3, 3, 0, 9, 9, 0, 3, 0, 3, 9], 1, 5),
        ("VOC-07", "Waitlist reservations blocking renewal with FIFO auto-promotion alerts", 4, [9, 3, 3, 3, 0, 9, 9, 0, 3, 0, 0, 9], 1, 5),
        ("VOC-08", "Interactive drill-down charts, PDF analytics & leak-free Desktop charts", 4, [3, 3, 9, 3, 0, 0, 3, 0, 0, 1, 9, 3], 2, 5),
        ("VOC-09", "Role-based security (Bcrypt/JWT), audit trails & online DB backups", 5, [9, 9, 3, 3, 1, 3, 3, 0, 0, 9, 0, 9], 1, 5),
        ("VOC-10", "Patron OPAC self-service, digital QR ID cards & reading recommendations", 4, [3, 9, 9, 0, 9, 0, 3, 9, 9, 1, 0, 9], 1, 5),
        ("VOC-11", "Multi-tenant SaaS plans, quota enforcement & branch-isolated workspaces", 4, [9, 9, 9, 0, 0, 3, 0, 0, 0, 9, 3, 9], 1, 5),
        ("VOC-12", "Track all library stakeholders (Admins, Faculty, Staff, Suppliers)", 4, [9, 3, 3, 3, 0, 0, 0, 0, 0, 3, 1, 9], 2, 5),
    ]

    first_voc_row_idx = hdr_r + 1
    first_voc_excel = first_voc_row_idx + 1
    last_voc_excel = first_voc_excel + len(voc_rows) - 1

    for idx, (vid, desc, imp, weights, base_sc, enh_sc) in enumerate(voc_rows):
        r = first_voc_row_idx + idx
        er = r + 1
        c_fmt = fmt["cell_alt"] if idx % 2 == 1 else fmt["cell"]
        n_fmt = fmt["center_alt"] if idx % 2 == 1 else fmt["center"]
        ws.write(r, 0, vid, n_fmt)
        ws.write(r, 1, desc, c_fmt)
        ws.write(r, 2, imp, fmt["num"])
        for c_i, w_val in enumerate(weights):
            if w_val > 0:
                ws.write(r, 3 + c_i, w_val, fmt["low"] if w_val == 9 else (fmt["med"] if w_val == 3 else n_fmt))
            else:
                ws.write(r, 3 + c_i, "", n_fmt)
        ws.write_formula(r, 15, f"=C{er}/SUM($C${first_voc_excel}:$C${last_voc_excel})", fmt["pct"])
        ws.write(r, 16, base_sc, fmt["num"])
        ws.write(r, 17, enh_sc, fmt["num"])
        ws.write_formula(r, 18, f"=R{er}/Q{er}", wb.add_format({"border": 1, "align": "center", "valign": "vcenter", "num_format": "0.00", "font_name": "Calibri"}))
        ws.set_row(r, 30)

    # Bottom Technical Assessment Rows
    abs_r = first_voc_row_idx + len(voc_rows)
    rel_r = abs_r + 1
    rank_r = abs_r + 2
    dir_r = abs_r + 3
    tgt_r = abs_r + 4

    ws.write(abs_r, 1, "Technical Absolute Importance", fmt["bold_label"])
    ws.write_formula(abs_r, 2, f"=SUM(C{first_voc_excel}:C{last_voc_excel})", fmt["bold_num"])
    ws.write(rel_r, 1, "Technical Relative Weight (%)", fmt["bold_label"])
    ws.write(rank_r, 1, "Technical Priority Rank", fmt["bold_label"])
    ws.write(dir_r, 1, "Direction of Improvement", fmt["bold_label"])
    ws.write(tgt_r, 1, "Target Specification (Verified)", fmt["bold_label"])

    directions = ["● Target", "▲ Max", "▲ Max", "▲ Max", "▲ Max", "● Target", "▲ Max", "● Target", "▲ Max", "▲ Max", "▲ Max", "▲ Max"]
    targets = [
        "12 tables WAL", "6 RBAC roles", "Ctrl+K & SSE", "8 views + Ctrl+O",
        "TF-IDF & CSV", "0 stockouts", "Waitlist & Fines", "QR ID & Scan",
        "Auto-linked OPAC", "4 SaaS Tiers", "Charts & PDF", "34/34 pass",
    ]

    for c_i in range(12):
        col_let = xlsxwriter.utility.xl_col_to_name(3 + c_i)
        ws.write_formula(abs_r, 3 + c_i, f"=SUMPRODUCT($C${first_voc_excel}:$C${last_voc_excel},{col_let}{first_voc_excel}:{col_let}{last_voc_excel})", fmt["bold_num"])
        ws.write_formula(rel_r, 3 + c_i, f"={col_let}{abs_r+1}/SUM($D${abs_r+1}:$O${abs_r+1})", fmt["pct"])
        ws.write_formula(rank_r, 3 + c_i, f"=RANK({col_let}{abs_r+1},$D${abs_r+1}:$O${abs_r+1})", fmt["num"])
        ws.write(dir_r, 3 + c_i, directions[c_i], fmt["center"])
        ws.write(tgt_r, 3 + c_i, targets[c_i], fmt["center"])

    ws.write_formula(abs_r, 15, f"=SUM(P{first_voc_excel}:P{last_voc_excel})", fmt["pct"])
    ws.write_formula(abs_r, 16, f"=AVERAGE(Q{first_voc_excel}:Q{last_voc_excel})", wb.add_format({"bold": True, "border": 1, "bg_color": "#EDF2F7", "align": "center", "num_format": "0.00", "font_name": "Calibri"}))
    ws.write_formula(abs_r, 17, f"=AVERAGE(R{first_voc_excel}:R{last_voc_excel})", wb.add_format({"bold": True, "border": 1, "bg_color": "#EDF2F7", "align": "center", "num_format": "0.00", "font_name": "Calibri"}))
    ws.write_formula(abs_r, 18, f"=AVERAGE(S{first_voc_excel}:S{last_voc_excel})", wb.add_format({"bold": True, "border": 1, "bg_color": "#EDF2F7", "align": "center", "num_format": "0.00", "font_name": "Calibri"}))

    # ── Sheet 2: QFD Technical Priorities & Chart ──────────────────────────
    ws2 = wb.add_worksheet("HOQ Priorities & Chart")
    ws2.merge_range("A1:F1", "House of Quality — Ranked Technical Priorities & Competitive Comparison", fmt["title"])
    ws2.set_row(0, 28)

    ws2.write(2, 0, "Code", fmt["header_green"])
    ws2.write(2, 1, "Technical Requirement (HOW)", fmt["header_green"])
    ws2.write(2, 2, "Absolute Importance", fmt["header_green"])
    ws2.write(2, 3, "Relative Weight (%)", fmt["header_green"])
    ws2.write(2, 4, "Priority Rank", fmt["header_green"])
    ws2.write(2, 5, "Verified Target", fmt["header_green"])
    for c, w in enumerate([8, 42, 18, 18, 14, 22]):
        ws2.set_column(c, c, w)

    for c_i, tr in enumerate(tech_reqs):
        r = 3 + c_i
        col_let = xlsxwriter.utility.xl_col_to_name(3 + c_i)
        ws2.write(r, 0, f"TR{c_i+1}", fmt["center"])
        ws2.write(r, 1, tr, fmt["cell"])
        ws2.write_formula(r, 2, f"='House of Quality (HOQ)'!{col_let}{abs_r+1}", fmt["num"])
        ws2.write_formula(r, 3, f"='House of Quality (HOQ)'!{col_let}{rel_r+1}", fmt["pct"])
        ws2.write_formula(r, 4, f"='House of Quality (HOQ)'!{col_let}{rank_r+1}", fmt["num"])
        ws2.write_formula(r, 5, f"='House of Quality (HOQ)'!{col_let}{tgt_r+1}", fmt["center"])
        ws2.set_row(r, 22)

    chart = wb.add_chart({"type": "bar"})
    chart.add_series({
        "name": "Technical Importance Score",
        "categories": ["HOQ Priorities & Chart", 3, 1, 3 + len(tech_reqs) - 1, 1],
        "values": ["HOQ Priorities & Chart", 3, 2, 3 + len(tech_reqs) - 1, 2],
        "fill": {"color": "#1F538D"},
    })
    chart.set_title({"name": "House of Quality: Technical Requirement Importance Ranking"})
    chart.set_x_axis({"name": "Absolute Importance (SUMPRODUCT)"})
    chart.set_size({"width": 740, "height": 380})
    ws2.insert_chart("A17", chart)

    wb.close()
    return out_path


def main():
    data = fetch_live_db_data()
    p1 = build_stakeholder_workbook(data)
    p2 = build_fmea_workbook(data)
    p3 = build_hoq_workbook(data)
    print("Generated Excel deliverables:")
    for p in (p1, p2, p3):
        print(" -", p)


if __name__ == "__main__":
    main()
