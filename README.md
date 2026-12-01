# Library Management System — LMS Pro SaaS Edition
## Enterprise & Academic Library Operations Platform

A commercial-ready, multi-tenant Library Management System offering both a **FastAPI + Responsive React Web SaaS Portal** and an upgraded **CustomTkinter Desktop Client**, powered by SQLite (WAL mode) / PostgreSQL-ready schema and verified by an automated `pytest` suite.

### Features
- **Authentication & RBAC:** Bcrypt password hashing, JWT authentication, account lockout protection, and role permissions (`SuperAdmin`, `Admin`, `Librarian`, `Staff`, `Faculty`, `Student`).
- **Book Catalog & Smart Search:** Add/edit/archive books with rack locations, unique ISBNs, QR shelf labels, bulk CSV import (with dry-run validation) & formula-safe CSV export, and TF-IDF typo-tolerant Smart Search.
- **Member Governance:** Membership tiers (`Student`, `Faculty`, `Staff`, `Public`), borrowing limits, expiry/suspension status, loan history modal, and reading recommendations.
- **Atomic Circulation & Poka-Yoke:** Race-safe `BEGIN IMMEDIATE` issue/return, autocomplete lookup, stockout lock, duplicate loan guard, renewals (blocked if waitlisted), and Lost/Damaged copy handling.
- **Fines, Reservations & Notifications:** Automatic overdue/damage/lost fine assessment, partial/full payment & waiver ledger, waitlist queue with automatic pickup promotion, and due-soon/overdue reminder queuing.
- **Stakeholder Management:** Track Admins, Librarians, Students, Faculty, Library Staff, Suppliers, and Auditors with role filters and member linking.
- **SaaS Multi-Tenancy & Security:** Institutions, subscription plans (`Starter`, `Standard`, `Institution`, `Enterprise`), plan quota enforcement, multi-branch support, immutable `audit_logs`, and online database backup.
- **TQM Q14 Navigation:** Breadcrumbs, persistent sidebar, Light/Dark theme toggle, dashboard stat/action tiles, and global shortcuts (`Ctrl+D/B/M/I/R/P/S/O/F/N`, `Esc`).

### How to Run
1. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. **Option A — Run Desktop Application:**
   ```bash
   python main.py
   ```
3. **Option B — Run SaaS Web Portal + FastAPI Server:**
   ```bash
   cd web && npm install && npm run build && cd ..
   uvicorn api.main:app --host 0.0.0.0 --port 8000
   ```
   Open `http://localhost:8000` (API docs at `http://localhost:8000/docs`).
   - Demo logins: `superadmin` / `Admin@123`, `admin` / `Admin@123`, `librarian` / `Lib@123`, `staff` / `Staff@123`.
4. **Option C — Docker:**
   ```bash
   docker compose up --build
   ```

### Testing
Run the full automated test suite:
```bash
python -m pytest tests/ -v
```

### Review 3 & 4 TQM Deliverables (`docs/`)
- `docs/LMS_Stakeholder_Register_and_Traceability.xlsx`
- `docs/LMS_FMEA_Analysis.xlsx`
- `docs/LMS_House_of_Quality_HOQ.xlsx`

