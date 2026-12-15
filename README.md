# Library Management System — LMS Pro SaaS Edition
## Enterprise & Academic Library Operations Platform

A commercial-ready, multi-tenant Library Management System offering both a **FastAPI + Responsive React/TypeScript/Tailwind v4 Web SaaS Portal** and an upgraded **8-View CustomTkinter Desktop Client**, powered by a 12-table SQLite (WAL mode) database and verified by a `34/34` passing `pytest` suite.

### Features
- **Authentication & RBAC:** Bcrypt password hashing, JWT authentication, account lockout protection, and role permissions (`SuperAdmin`, `Admin`, `Librarian`, `Staff`, `Faculty`, `Student`).
- **Book Catalog & Smart Search:** Add/edit/archive books with rack locations, unique ISBNs, QR shelf labels, bulk CSV import (with dry-run validation) & formula-safe CSV export, and TF-IDF typo-tolerant Smart Search.
- **Member Governance:** Membership tiers (`Student`, `Faculty`, `Staff`, `Public`), borrowing limits, expiry/suspension status, loan history modal, and reading recommendations.
- **Atomic Circulation & Poka-Yoke:** Race-safe `BEGIN IMMEDIATE` issue/return, autocomplete lookup, stockout lock, duplicate loan guard, renewals (blocked if waitlisted), and Lost/Damaged copy handling.
- **Fines, Reservations & Notifications:** Automatic overdue/damage/lost fine assessment, partial/full payment & waiver ledger, waitlist queue with automatic pickup promotion, and due-soon/overdue reminder queuing.
- **Stakeholder Management:** Track Admins, Librarians, Students, Faculty, Library Staff, Suppliers, and Auditors with role filters and member linking.
- **SaaS Multi-Tenancy & Security:** Institutions, subscription plans (`Starter`, `Standard`, `Institution`, `Enterprise`), plan quota enforcement, multi-branch support, immutable `audit_logs`, and online database backup.
- **TQM Q14 & Sleek Industrial UX:** Desktop breadcrumbs, 8-view sidebar, Light/Dark theme toggle, and shortcuts (`Ctrl+D/B/M/I/R/P/S/O/F/N`, `Esc`); Web `Ctrl+K` Command Palette, Branch Switcher, Notification Bell, OPAC Preview, Camera QR Scanner, Drill-down Analytics, and SSE real-time updates.

### How to Run
1. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. **Option A — 1-Click Sleek Web SaaS GUI (Recommended):**
   ```bash
   python run_web_app.py
   ```
   Starts the FastAPI server and automatically opens `http://127.0.0.1:8000` in your browser (API docs at `http://127.0.0.1:8000/docs`).
   - Demo logins: `superadmin` / `Admin@123`, `admin` / `Admin@123`, `librarian` / `Lib@123`, `staff` / `Staff@123`, `student` / `Student@123`.
3. **Option B — Run Desktop Application:**
   ```bash
   python main.py
   ```
   (Includes a **🌐 Open Web SaaS GUI** button in the sidebar.)
4. **Option C — Docker:**
   ```bash
   docker compose up --build
   ```

### Testing
Run the full automated test suite:
```bash
python -m pytest tests/ -v
```

### Documentation & Review 3 & 4 TQM Deliverables (`docs/`)
- [Software Requirements Specification (SRS)](docs/SRS.md)
- [User Manual](docs/USER_MANUAL.md)
- [Test Cases (`TC-01`–`TC-30`)](docs/TEST_CASES.md)
- [TQM Q14 Navigation Quality Report](docs/TQM_Q14_REPORT.md)
- `docs/LMS_TQM_Project_Report_Enhanced_Book_Issue.docx`
- [TQM Project Presentation](docs/LMS_TQM_Presentation.pptx) — 50 slides covering VOC, response flow, SIPOC, SRS/login, HOQ, Pareto, FMEA/RPN and PDCA, followed by appendix pages for all seven worksheets across the three Excel workbooks
- [Stakeholder Register and VOC Traceability](docs/LMS_Stakeholder_Register_and_Traceability.xlsx)
- [FMEA Analysis](docs/LMS_FMEA_Analysis.xlsx) — 17 module/process failure modes with formula-based initial and revised RPNs
- [House of Quality](docs/LMS_House_of_Quality_HOQ.xlsx)
- Presentation source: `docs/build_tqm_presentation.mjs`
- Workbook appendix data export: `docs/export_workbooks_to_json.py`
- Excel workbook generator: `docs/generate_tqm_excel_sheets.py`

