import os
import docx
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml, OxmlElement
from docx.oxml.ns import nsdecls, qn

def set_cell_background(cell, fill_hex):
    """Sets background color of a table cell."""
    tcPr = cell._tc.get_or_add_tcPr()
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    tcPr.append(shd)

def set_cell_margins(cell, top=100, bottom=100, left=150, right=150):
    """Sets cell padding (in dxa: 20 dxa = 1 pt)."""
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = parse_xml(
        f'<w:tcMar {nsdecls("w")}>'
        f'<w:top w:w="{top}" w:type="dxa"/>'
        f'<w:bottom w:w="{bottom}" w:type="dxa"/>'
        f'<w:left w:w="{left}" w:type="dxa"/>'
        f'<w:right w:w="{right}" w:type="dxa"/>'
        f'</w:tcMar>'
    )
    tcPr.append(tcMar)

def add_callout(doc, text, title="TQM QUALITY INSIGHT / POKA-YOKE PRINCIPLE", border_color="2FA572", bg_color="F0FDF4"):
    """Adds a stylish left-bordered callout box."""
    table = doc.add_table(rows=1, cols=1)
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    
    cell = table.cell(0, 0)
    cell.width = Inches(6.5)
    set_cell_background(cell, bg_color)
    set_cell_margins(cell, top=140, bottom=140, left=200, right=200)
    
    # Left border only
    tcPr = cell._tc.get_or_add_tcPr()
    borders = parse_xml(
        f'<w:tcBorders {nsdecls("w")}>'
        f'<w:left w:val="single" w:sz="36" w:space="0" w:color="{border_color}"/>'
        f'<w:top w:val="none"/>'
        f'<w:right w:val="none"/>'
        f'<w:bottom w:val="none"/>'
        f'</w:tcBorders>'
    )
    tcPr.append(borders)
    
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(2)
    run_title = p.add_run(f"📌 {title}\n")
    run_title.bold = True
    run_title.font.name = "Calibri"
    run_title.font.size = Pt(10.5)
    run_title.font.color.rgb = RGBColor(0x1B, 0x4D, 0x3E)
    
    run_text = p.add_run(text)
    run_text.font.name = "Calibri"
    run_text.font.size = Pt(10)
    run_text.font.color.rgb = RGBColor(0x2D, 0x37, 0x48)
    
    p_after = doc.add_paragraph()
    p_after.paragraph_format.space_before = Pt(0)
    p_after.paragraph_format.space_after = Pt(4)

def format_table(table, col_widths, headers, data, header_bg="1B4D3E"):
    """Formats a full data table with styled headers, alternating rows, and proper padding."""
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    table.autofit = False
    
    # Header row
    hdr_cells = table.rows[0].cells
    for i, title in enumerate(headers):
        hdr_cells[i].text = title
        hdr_cells[i].width = Inches(col_widths[i])
        set_cell_background(hdr_cells[i], header_bg)
        set_cell_margins(hdr_cells[i], top=120, bottom=120, left=120, right=120)
        p = hdr_cells[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        for run in p.runs:
            run.font.name = "Calibri"
            run.font.size = Pt(10)
            run.font.bold = True
            run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
            
    # Data rows
    for r_idx, row_data in enumerate(data):
        row_cells = table.add_row().cells
        bg = "F7FAFC" if r_idx % 2 == 1 else "FFFFFF"
        for c_idx, cell_value in enumerate(row_data):
            row_cells[c_idx].text = str(cell_value)
            row_cells[c_idx].width = Inches(col_widths[c_idx])
            set_cell_background(row_cells[c_idx], bg)
            set_cell_margins(row_cells[c_idx], top=80, bottom=80, left=120, right=120)
            p = row_cells[c_idx].paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            for run in p.runs:
                run.font.name = "Calibri"
                run.font.size = Pt(9.5)
                run.font.color.rgb = RGBColor(0x2D, 0x37, 0x48)

def build_docx_documentation(output_path):
    doc = Document()
    
    # ── Page Setup ──
    for section in doc.sections:
        section.top_margin = Inches(1.0)
        section.bottom_margin = Inches(1.0)
        section.left_margin = Inches(1.0)
        section.right_margin = Inches(1.0)
        section.page_width = Inches(8.5)
        section.page_height = Inches(11.0)

    # ── Document Title & Subtitle ──
    title_p = doc.add_paragraph()
    title_p.paragraph_format.space_before = Pt(0)
    title_p.paragraph_format.space_after = Pt(4)
    run_title = title_p.add_run("Library Management System — LMS Pro v2.1")
    run_title.font.name = "Calibri"
    run_title.font.size = Pt(24)
    run_title.font.bold = True
    run_title.font.color.rgb = RGBColor(0x1B, 0x4D, 0x3E) # Deep Forest Green

    sub_p = doc.add_paragraph()
    sub_p.paragraph_format.space_before = Pt(0)
    sub_p.paragraph_format.space_after = Pt(16)
    run_sub = sub_p.add_run("Enterprise Web SaaS Portal, Enhanced Book Issue, Poka-Yoke Circulation & TQM Q14 Navigation\nFundamentals of Total Quality Management (BBAT104) Project Report")
    run_sub.font.name = "Calibri"
    run_sub.font.size = Pt(13)
    run_sub.font.color.rgb = RGBColor(0x4A, 0x55, 0x68)

    # ── Metadata Banner Table ──
    meta_table = doc.add_table(rows=4, cols=2)
    meta_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    meta_widths = [2.2, 4.3]
    meta_headers = ["Project Attribute", "Specification Details"]
    meta_data = [
        ["Course / Session", "BBAT104: Fundamentals of Total Quality Management (2026–27)"],
        ["Product Edition", "LMS Pro SaaS v2.1 (Web Portal + Upgraded Desktop Client)"],
        ["Assigned Quality Goal", "Q14: Improve Navigation + Q07: Data Accuracy + Poka-Yoke + RBAC"],
        ["Development Stack", "Python 3.13, FastAPI, React 19 + TS + Tailwind v4, CustomTkinter, SQLite WAL (12 Tables), pytest (34/34)"]
    ]
    format_table(meta_table, meta_widths, meta_headers, meta_data, header_bg="2D3748")
    doc.add_paragraph().paragraph_format.space_after = Pt(10)

    def add_h1(text):
        h = doc.add_paragraph()
        h.paragraph_format.space_before = Pt(18)
        h.paragraph_format.space_after = Pt(6)
        h.paragraph_format.keep_with_next = True
        run = h.add_run(text)
        run.font.name = "Calibri"
        run.font.size = Pt(16)
        run.font.bold = True
        run.font.color.rgb = RGBColor(0x1B, 0x4D, 0x3E)
        return h

    def add_h2(text):
        h = doc.add_paragraph()
        h.paragraph_format.space_before = Pt(12)
        h.paragraph_format.space_after = Pt(4)
        h.paragraph_format.keep_with_next = True
        run = h.add_run(text)
        run.font.name = "Calibri"
        run.font.size = Pt(13)
        run.font.bold = True
        run.font.color.rgb = RGBColor(0x2B, 0x6C, 0xB0)
        return h

    def add_p(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(6)
        p.paragraph_format.line_spacing = 1.15
        run = p.add_run(text)
        run.font.name = "Calibri"
        run.font.size = Pt(10.5)
        run.font.color.rgb = RGBColor(0x2D, 0x37, 0x48)
        return p

    def add_bullet(bold_prefix, text):
        p = doc.add_paragraph(style='List Bullet')
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.15
        r_bold = p.add_run(bold_prefix + ": ")
        r_bold.font.name = "Calibri"
        r_bold.font.size = Pt(10.5)
        r_bold.font.bold = True
        r_bold.font.color.rgb = RGBColor(0x1B, 0x4D, 0x3E)
        r_text = p.add_run(text)
        r_text.font.name = "Calibri"
        r_text.font.size = Pt(10.5)
        r_text.font.color.rgb = RGBColor(0x2D, 0x37, 0x48)
        return p

    # ══════════════════════════════════════════════════════════════════
    # 1. Project Title & Introduction
    # ══════════════════════════════════════════════════════════════════
    add_h1("1. Project Title and Introduction")
    add_p(
        "The Library Management System (LMS) is a desktop enterprise application developed under the curriculum of "
        "BBAT104: Fundamentals of Total Quality Management (Academic Session 2026–27). In modern academic and institutional libraries, "
        "operational delays, manual errors, out-of-stock discrepancies, and cumbersome multi-step entry workflows directly compromise "
        "service quality and user satisfaction. This project implements a high-reliability, error-proofed (Poka-Yoke) Library Management "
        "System specifically optimized for seamless navigation, instant catalog retrieval, and an intuitive, smart Book Issue interface."
    )
    add_p(
        "By synthesizing Total Quality Management principles—including Customer Focus, Mistake-Proofing (Poka-Yoke), Process Centricity "
        "(SIPOC), and Continuous Improvement (PDCA)—with a modern Model-View-Controller (MVC) Python desktop architecture, the system "
        "eliminates common operational failure modes such as issuing unavailable inventory, duplicate loan assignments, and manual ID "
        "lookup errors."
    )

    # ══════════════════════════════════════════════════════════════════
    # 2. Project Objectives
    # ══════════════════════════════════════════════════════════════════
    add_h1("2. Project Objectives & TQM Quality Alignment")
    add_p(
        "The project was designed to satisfy both core software engineering functional requirements and strict TQM course objectives:"
    )
    add_bullet("Assigned Baseline Goal", "Optimize issue/return flow, catalog search speed, and eliminate stock discrepancies.")
    add_bullet("Quality Goal Q14 (Improve Navigation)", "Deliver a 5-pillar navigation architecture featuring Breadcrumb Trails, Top/Sidebar Navigation Bar, Global Keyboard Shortcuts, Interactive Dashboard Tiles, and a One-Click Home Button.")
    add_bullet("Poka-Yoke (Mistake-Proofing)", "Prevent human entry errors at the source by eliminating the need to memorize or manually input numeric Book IDs and Member IDs, providing real-time autocomplete suggestions and automatic database verification.")
    add_bullet("Inventory Transparency", "Maintain mathematical consistency across Book records such that Total Copies = Available Copies + Issued Copies at all times, with visual In-Stock and Out-of-Stock indicators.")
    add_bullet("Accountability & Traceability", "Provide complete visibility into each member's currently borrowed books, loan durations, and overdue status right from the loan issue desk.")

    add_callout(
        doc,
        "Total Quality Management (TQM) emphasizes that quality is built into the process rather than inspected afterwards. "
        "The enhanced Book Issue module embodies Poka-Yoke by making it physically impossible for a librarian to issue a book to a non-existent member, "
        "issue an out-of-stock title, or generate duplicate active loans.",
        title="TQM PROCESS DESIGN: POKA-YOKE EMBEDDING"
    )

    # ══════════════════════════════════════════════════════════════════
    # 3. Technologies and Tools Used
    # ══════════════════════════════════════════════════════════════════
    add_h1("3. Technologies and Development Stack")
    add_p("The project adheres strictly to the sanctioned technology stack, using only reliable, maintainable libraries:")

    tech_table = doc.add_table(rows=1, cols=3)
    tech_widths = [1.8, 1.8, 2.9]
    tech_headers = ["Layer / Domain", "Technology Used", "Role in System Architecture"]
    tech_data = [
        ["Backend & API", "Python 3.13, FastAPI, Uvicorn", "REST v2.1 API, SSE real-time events, Pydantic validation, service controllers."],
        ["Web SaaS Frontend", "React 19, TypeScript, Tailwind v4", "Responsive SaaS UI, TanStack Table, Recharts drill-downs, html5-qrcode, Sonner."],
        ["Desktop GUI", "CustomTkinter & Matplotlib", "High-DPI Light/Dark 8-view desktop client + leak-free operational charts."],
        ["Database Engine", "SQLite3 (WAL Mode, 12 Tables)", "ACID transactions, BEGIN IMMEDIATE locking, soft-archival & online backups."],
        ["Security, AI & Export", "bcrypt, PyJWT, scikit-learn, fpdf2", "6-tier RBAC, lockout protection, TF-IDF smart search, QR codes, PDF & CSV safety."],
        ["Automated Testing", "pytest (34/34 Tests)", "Isolated temp-DB fixtures covering UI, API, circulation, RBAC, fines & SaaS."],
        ["Deployment & Docs", "Docker Compose, xlsxwriter, python-docx", "Containerized deployment plus automated TQM Excel (VOC/FMEA/HOQ) & DOCX reports."]
    ]
    format_table(tech_table, tech_widths, tech_headers, tech_data)

    # ══════════════════════════════════════════════════════════════════
    # 4. Existing Project Architecture & Implemented Modules
    # ══════════════════════════════════════════════════════════════════
    add_h1("4. System Architecture & Dual-Interface Modules")
    add_p(
        "The application follows a decoupled MVC + Service-Oriented Architecture sharing one transactional SQLite WAL database across "
        "both the FastAPI Web SaaS backend (api/main.py) and the upgraded CustomTkinter desktop app (main.py):"
    )
    add_bullet("Database Layer (database/)", "Defines the 12-table enterprise schema (schema.sql), WAL concurrency, PRAGMA foreign_keys = ON, and idempotent sample seed data.")
    add_bullet("Controllers & Services (controllers/, services/)", "Book, Member, Transaction, Stakeholder, Auth (RBAC/JWT), Fine, Reservation, Analytics (TF-IDF), Notification, SaaS Multi-Tenant, Import/Export (CSV/PDF), and Audit services.")
    add_bullet("Desktop Client (main.py, views/)", "8 views (Dashboard, Books, Members, IssueBook, ReturnBook, Reports, Stakeholders, OperationsProView), Light/Dark toggle, role switcher, shortcuts (Ctrl+D/B/M/I/R/P/S/O/F/N, Esc), and 1-click Web launcher.")
    add_bullet("Responsive Web SaaS Portal (web/src/)", "Ctrl+K Command Palette, Branch Switcher, Notification Bell, OPAC Preview, SSE real-time sync, Drill-down Analytics, Books Shelf/Table, Member QR ID & Inspector, Circulation QR Desk, Fines & Waitlist, Stakeholders, and SaaS Admin.")

    # ══════════════════════════════════════════════════════════════════
    # 5. Limitations of Existing Book Issue Module
    # ══════════════════════════════════════════════════════════════════
    add_h1("5. Existing Book Issue Module and Its Limitations")
    add_p(
        "Before the implementation of this enhancement, an audit of the baseline Book Issue module revealed several operational bottlenecks "
        "and quality vulnerabilities:"
    )
    add_bullet("Manual Numeric ID Dependency", "Librarians were forced to manually remember and type numeric Book IDs (e.g., 2) and Member IDs (e.g., 1). In a busy academic library with thousands of members, manual numeric entry is error-prone and slow.")
    add_bullet("Lack of Name-Based Searching", "There was no autocomplete or live name search. A librarian had to leave the issue form, open the Member view, search for the user, memorize their ID, return to the Issue form, and type it in.")
    add_bullet("Zero Availability Visibility on Form", "The issue form did not display whether the book had 5 copies, 1 copy, or 0 copies available. If a book had 0 copies, the error only appeared after submitting the entire form.")
    add_bullet("Invisible Member Loan History", "The librarian had no immediate insight into how many books the student had already borrowed or whether they had overdue loans waiting to be returned.")
    add_bullet("No Loan Duration Presets", "Loan duration was a static text box without quick duration shortcuts or live due date calculation.")

    # ══════════════════════════════════════════════════════════════════
    # 6. New Features & Enhancements Implemented
    # ══════════════════════════════════════════════════════════════════
    add_h1("6. Enhanced Book Issue Module: New Features & Upgrades")
    add_p(
        "To resolve the limitations identified above and fulfill the TQM Quality Goal, the Book Issue and Return subsystem was completely re-architected:"
    )
    add_bullet("1. Real-Time Autocomplete by Member Name", "Implemented live keypress search for members. Typing any part of a member's full name, email, phone, or ID immediately displays matching results in a floating suggestion box. Selecting a member automatically binds their record.")
    add_bullet("2. Real-Time Autocomplete by Book Title", "Implemented live keypress search for books. Typing any part of a title, author, category, or ISBN instantly filters matching catalog items and previews availability.")
    add_bullet("3. Dynamic Selected Member Information Card", "Displays an avatar icon, member's full name, Member ID badge (#ID), email, phone, and an active loan counter badge.")
    add_bullet("4. Comprehensive 3-Metric Book Availability Card", "Displays Book ID, title, author, category, ISBN, and three distinct real-time counters: (a) Total Copies in inventory, (b) Available Copies ready for loan, and (c) Currently Issued Copies.")
    add_bullet("5. Live Stock Status Banner", "Displays a prominent Green Banner ('In Stock — X Copies Available') when books can be issued, and an alert Red Banner ('Out of Stock — 0 Available') when depleted, automatically disabling the issue button to prevent impossible loans.")
    add_bullet("6. Smart Due Date Calculator & Duration Presets", "Added 1-click duration preset buttons (7d, 14d, 21d, 30d) alongside custom day input, computing and displaying the exact calendar due date and day of the week in real time.")
    add_bullet("7. Multi-Tab Right Explorer Pane", "Organized the right section into a 4-tab interactive workspace: (a) Book Catalog & Stock Explorer, (b) Member Directory Explorer, (c) Selected Member's Active Loans Inspector, and (d) Library Overdue Loans Monitor.")
    add_bullet("8. In-Context One-Click Returns", "Tab 3 displays the selected member's currently loaned books and provides a direct 'Return' button on each row, allowing the librarian to accept returns and issue new books in a single unified workflow.")
    add_bullet("9. Searchable Return Book Interface", "Enhanced ReturnBookView with real-time filtering across Member Name, Book Title, ISBN, or Transaction ID, plus Return Condition checks (Good, Damaged, Lost).")
    add_bullet("10. QR Scanning, ISBN Lookup & CSV Bulk Operations", "Camera/hardware QR scanner modal, downloadable book/member QR codes, ISBN metadata lookup, dry-run validated CSV import, and formula-safe CSV export.")
    add_bullet("11. Fines Ledger, Receipts & Waitlist Auto-Promotion", "Automated overdue/damaged fine assessment, partial pay & Admin waiver, printable RCP- receipts, renewal blocking when waitlisted, and FIFO pickup promotion.")
    add_bullet("12. Patron OPAC & Multi-Tenant SaaS Plans", "Student self-service OPAC (/api/opac/my-summary) with personalized recommendations, multi-branch isolation, 4 SaaS subscription tiers, and immutable audit_logs.")

    # ══════════════════════════════════════════════════════════════════
    # 7. Database Structure and Relevant Tables
    # ══════════════════════════════════════════════════════════════════
    add_h1("7. Database Structure and Relational Integrity (12 Tables)")
    add_p(
        "The SQLite database runs in WAL mode with PRAGMA foreign_keys = ON, BEGIN IMMEDIATE atomic locking on circulation writes, "
        "and soft-archival (is_archived = 1) to protect historical loan and fine records:"
    )

    db_table = doc.add_table(rows=1, cols=4)
    db_widths = [1.3, 1.3, 1.4, 2.5]
    db_headers = ["Table Name", "Primary Key", "Key Relations", "Integrity Constraints & Purpose"]
    db_data = [
        ["books", "book_id (PK)", "branch_id -> branches", "CHECK (total_copies >= 0, available_copies >= 0 AND <= total_copies); unique ISBN; rack_location; soft-archive is_archived."],
        ["members", "member_id (PK)", "branch_id -> branches", "Membership tiers, max_books_allowed, suspension status, email regex validation, soft-archive is_archived."],
        ["transactions", "transaction_id (PK)", "book_id, member_id", "CHECK (status IN ('Issued','Returned','Overdue')); renewal counter; return condition ('Good','Damaged','Lost')."],
        ["fines & reservations", "fine_id / reservation_id", "transaction_id, book_id, member_id", "Automated fine ledger (Unpaid/Partial/Paid/Waived) and FIFO waitlist queue (Pending/Ready/Fulfilled/Cancelled)."],
        ["stakeholders", "stakeholder_id (PK)", "member_id -> members", "Tracks 7 stakeholder roles with ON DELETE SET NULL FK linking and contact/email validation."],
        ["institutions & branches", "institution_id / branch_id", "branch -> institution", "Multi-tenant SaaS plan limits (Starter/Standard/Institution/Enterprise) and multi-branch catalog isolation."],
        ["users, audit_logs, notifications, system_settings", "Respective PKs", "actor / member / branch", "Bcrypt users with 6 RBAC roles & lockout, immutable audit trail, due/overdue alert queue, configurable system defaults."]
    ]
    format_table(db_table, db_widths, db_headers, db_data)

    add_p(
        "Inventory Consistency Formula: In all controllers and SQL statements, available_copies is decremented by 1 upon issue and "
        "incremented by 1 upon return within an atomic SQLite transaction block, ensuring issued_copies = total_copies - available_copies."
    )

    # ══════════════════════════════════════════════════════════════════
    # 8. Working of Enhanced Module
    # ══════════════════════════════════════════════════════════════════
    add_h1("8. Operational Workflow of the Enhanced Module")
    add_p("The enhanced Book Issue workflow follows a standardized 5-step interactive sequence:")
    add_bullet("Step 1: Member Identification", "The librarian types the student's name into the Member Search box. A suggestion dropdown appears immediately. Clicking the student populates the Selected Member Card and automatically triggers Tab 3 to display all books that student currently has on loan.")
    add_bullet("Step 2: Book Catalog Selection", "The librarian types the title (e.g., 'Clean Code') or ISBN into the Book Search box (or clicks 'Select' in Tab 1). The Selected Book Card instantly updates with author, category, total copies, available copies, and issued copies.")
    add_bullet("Step 3: Availability Verification", "If available copies > 0, the system displays a green badge and enables the issue button. If copies = 0, the system displays a red warning badge and locks the issue button.")
    add_bullet("Step 4: Duration Selection", "The librarian selects a loan duration preset (default 14 days) or enters custom days. The due date preview dynamically computes the return deadline.")
    add_bullet("Step 5: Transaction Execution", "Clicking 'Confirm & Issue Book' validates all fields, inserts a new record into transactions with status 'Issued', decrements available_copies in books, refreshes all catalog tables and dashboard metrics, and displays a detailed confirmation modal.")

    # ══════════════════════════════════════════════════════════════════
    # 9. Validation Rules & Poka-Yoke Error Prevention
    # ══════════════════════════════════════════════════════════════════
    add_h1("9. Validation Rules and Poka-Yoke (Mistake-Proofing)")
    add_p(
        "Poka-Yoke is a Japanese TQM concept introduced by Shigeo Shingo meaning 'mistake-proofing'. Its objective is to design "
        "processes so that mistakes are impossible to make, or immediately detected and corrected before causing a defect:"
    )

    poka_table = doc.add_table(rows=1, cols=3)
    poka_widths = [1.8, 2.2, 2.5]
    poka_headers = ["Potential Failure Mode", "Poka-Yoke Mechanism Applied", "System Action & User Feedback"]
    poka_data = [
        ["Typing invalid or non-existent Member Name", "Autocomplete lookup against database with regex and ID verification", "Prevents submission; displays alert: 'No registered member found matching query'."],
        ["Typing invalid or non-existent Book Title", "Catalog lookup against active titles with fuzzy title search fallback", "Prevents submission; displays alert: 'No book found in catalog matching query'."],
        ["Attempting to issue out-of-stock book", "Real-time available_copies check + Button auto-disabling", "Disables Issue button; displays Red Banner: 'Out of Stock - 0 Available'."],
        ["Issuing duplicate active copy to same student", "Pre-issue SQL query checking for existing active/overdue loan", "Rejects transaction; displays alert: 'Member already has an active copy on loan'."],
        ["Entering negative or zero loan duration", "Input validation enforcing positive integer days", "Blocks issue; defaults to 14 days and notifies user."],
        ["Negative inventory stock counts", "SQLite CHECK constraint: available_copies >= 0", "Database level rollback and error logging if violation attempted."],
        ["Deleting book while copies are loaned out", "Referential integrity query before delete in BookController", "Blocks delete; alerts: 'Cannot delete book while copies are currently issued'."]
    ]
    format_table(poka_table, poka_widths, poka_headers, poka_data)

    # ══════════════════════════════════════════════════════════════════
    # 10. Bugs Identified and Solutions
    # ══════════════════════════════════════════════════════════════════
    add_h1("10. Bugs Identified, Root Causes & Technical Solutions")
    add_p("During the comprehensive inspection of the existing codebase, several critical bugs were uncovered and resolved:")

    bug_table = doc.add_table(rows=1, cols=3)
    bug_widths = [1.8, 2.3, 2.4]
    bug_headers = ["Identified Bug / Symptom", "Underlying Root Cause", "Technical Solution Implemented"]
    bug_data = [
        ["Blank screen when clicking Books or Members", "CustomTkinter 6+ raises AttributeError if .bind_all() is called on CTk widgets. Uncaught error aborted view construction.", "Removed all .bind_all() calls from BooksView/MembersView; bound global shortcuts centrally to root window in NavigationController."],
        ["ReportsView canvas crash on render", "ReportsView assigned self._canvas = FigureCanvasTkAgg, overwriting CTkFrame's internal canvas widget reference.", "Renamed canvas reference to self.figure_canvas; added clean teardown on <Destroy> event to prevent Matplotlib leaks."],
        ["Unsafe view transition blank screen risk", "NavigationController destroyed old view before constructing new view. If new view threw an error, window stayed blank.", "Re-architected NavigationController to construct new view first; added fallback error recovery screen with Return to Dashboard button."],
        ["Test database path contamination", "test_core.py altered DB_PATH globally without restoring it, breaking subsequent navigation tests.", "Wrapped DB_PATH in setup_db fixture with proper teardown and restoration of original database path."]
    ]
    format_table(bug_table, bug_widths, bug_headers, bug_data)

    # ══════════════════════════════════════════════════════════════════
    # 11. Testing Performed and Expected Results
    # ══════════════════════════════════════════════════════════════════
    add_h1("11. Testing Performed and Verification Results")
    add_p(
        "Testing was carried out across two rigorous layers: automated unit/integration tests using pytest and structured manual "
        "usability test cases simulating real-world library operations."
    )
    add_h2("Automated Test Suite Execution (pytest)")
    add_p("The automated test suite in the tests/ directory was executed using the command: python -m pytest tests/")

    test_table = doc.add_table(rows=1, cols=4)
    test_widths = [1.9, 2.5, 1.1, 1.0]
    test_headers = ["Test Module", "Coverage Scope", "Test Count", "Status"]
    test_data = [
        ["tests/test_book_issue.py", "Autocomplete search, availability math, stockout block, duplicate loan block, member loans", "7 tests", "PASS"],
        ["tests/test_core.py", "Book CRUD, member CRUD, issue/return flow, overdue status detection, active-loan delete guards", "10 tests", "PASS"],
        ["tests/test_enterprise_saas.py", "Soft-archive FK safety, fines/waivers, reservation waitlist block/promotion, damaged return, RBAC, CSV/SaaS/backup", "6 tests", "PASS"],
        ["tests/test_industrial_api.py", "Global search (Ctrl+K), member QR ID PNG, branch scoping, fine RCP- receipt, Student OPAC, SSE & SaaS plan upgrade", "2 tests", "PASS"],
        ["tests/test_navigation.py", "TQM Q14 NavigationController routing + clean instantiation of all 8 real Desktop views", "2 tests", "PASS"],
        ["tests/test_stakeholders.py", "Stakeholder CRUD, member linking, role summary filters & email/phone input validation", "7 tests", "PASS"]
    ]
    format_table(test_table, test_widths, test_headers, test_data)

    add_p("Result: 34 out of 34 automated tests pass cleanly across all 6 suites.")

    add_h2("Manual Usability & Operational Checklist")
    add_bullet("Scenario 1 (Search by Name)", "Librarian types 'Kamlesh' in Member Search. System immediately shows suggestion, populates ID #1, and lists currently borrowed books. Expected: PASS. Actual: PASS.")
    add_bullet("Scenario 2 (Search by Book Title)", "Librarian types 'Clean Code' in Book Search. System immediately shows suggestion, populates Book ID #1, and displays inventory breakdown. Expected: PASS. Actual: PASS.")
    add_bullet("Scenario 3 (Out-of-Stock Guard)", "Librarian attempts to issue a book with available_copies = 0. System shows Red Banner and disables Issue button. Expected: PASS. Actual: PASS.")
    add_bullet("Scenario 4 (Duplicate Loan Prevention)", "Librarian attempts to issue a second copy of an already borrowed title to the same member. System displays restriction alert. Expected: PASS. Actual: PASS.")
    add_bullet("Scenario 5 (Search in Return View & Web OPAC)", "Librarian searches Return View cleanly, processes fines/waivers with receipt, and Patron OPAC reflects real-time status over SSE. Expected: PASS. Actual: PASS.")

    # ══════════════════════════════════════════════════════════════════
    # 12. Conclusion & Future Scope
    # ══════════════════════════════════════════════════════════════════
    add_h1("12. Conclusion and Future Scope")
    add_p(
        "LMS Pro v2.1 fulfills both the BBAT104 Fundamentals of TQM objectives and commercial SaaS readiness. With Poka-Yoke circulation, "
        "QR barcode scanning, automated fines ledger & receipts, waitlist auto-promotion, 6-tier RBAC security, Student OPAC, responsive React SaaS UI, "
        "and 34/34 automated test verification, the platform eliminates stock discrepancies and delivers 0–2 click workflows across desktop and web."
    )
    add_h2("Implemented Since Baseline & Next-Horizon Cloud Roadmap:")
    add_bullet("Completed in v2.1", "Camera/Hardware QR scanning, fine calculation & RCP receipts, due/overdue reminder queuing, 6-role RBAC/JWT security, TF-IDF smart search, Student OPAC, and multi-tenant SaaS plans.")
    add_bullet("Next-Horizon Cloud Scale", "Migrate SQLite to managed PostgreSQL read-replicas, wire live Stripe/Razorpay payment webhooks, connect production SMTP/WhatsApp gateways, and deploy auto-scaling Kubernetes clusters.")

    # Save Document
    doc.save(output_path)
    print(f"Documentation successfully created at: {output_path}")

if __name__ == "__main__":
    out_dir = os.path.dirname(os.path.abspath(__file__))
    out_file = os.path.join(out_dir, "LMS_TQM_Project_Report_Enhanced_Book_Issue.docx")
    build_docx_documentation(out_file)
