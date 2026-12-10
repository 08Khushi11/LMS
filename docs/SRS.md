# Software Requirements Specification (SRS)
## Library Management System — LMS Pro SaaS Edition (v2.1)

### 1. Introduction
**LMS Pro SaaS Edition** is an industrial-grade, multi-tenant Library Management Platform offering both an **Enterprise Responsive Web SaaS Portal** (FastAPI + React/TypeScript/Tailwind CSS v4) and an upgraded **CustomTkinter Desktop Application**. Built on a 12-table SQLite (WAL mode) database with TQM Q14 navigation quality and Poka-Yoke mistake-proofing, the platform serves schools, colleges, universities, public libraries, and multi-branch institutions.

---

### 2. Functional Requirements
- **FR1 (Book Catalog, Inventory & QR Labels):** Add, view, edit, search, and soft-archive books (`is_archived`) across branches with rack locations, unique ISBNs, Open Library / Google Books ISBN auto-fill, stock invariants (`0 <= available_copies <= total_copies`), and downloadable QR shelf labels (`/api/books/{id}/qr`).
- **FR2 (Member Governance & Profiles):** Register, edit, search, and soft-archive members with regex email validation, membership tiers (`Student`, `Faculty`, `Staff`, `Public`), configurable `max_books_allowed` limits, suspension/expiry tracking, borrowing history, and digital member QR ID cards (`/api/members/{id}/card-qr`).
- **FR3 (Atomic Circulation, Renewals & Return Conditions):** Race-safe (`BEGIN IMMEDIATE`) book issue and return with member/book autocomplete, stockout lock (`available_copies == 0`), duplicate active-loan guard, loan duration presets (`7d`/`14d`/`21d`/`30d`), automatic due-date & overdue detection, book renewals (blocked when an active reservation exists), and condition inspection (`Good`, `Damaged`, `Lost`) updating `damaged_copies` without returning defective stock to circulation.
- **FR4 (Fines Ledger & Official Receipts):** Automatically calculate overdue, damaged, and lost-book fines on return; support partial/full payments, administrative waivers, audit tracking, and printable receipt data (`/api/fines/{id}/receipt`).
- **FR5 (Reservation Queue & Auto-Promotion):** Allow members to reserve out-of-stock books (`Pending`), prevent blocking renewals while patrons wait, and automatically promote the next patron in queue to `Ready` with a queued notification when a copy is returned.
- **FR6 (Authentication, RBAC & Account Security):** Enforce bcrypt password hashing, JWT bearer tokens (`/api/auth/login`, `/api/auth/me`), failed-login lockout protection, and 6-tier Role-Based Access Control (`SuperAdmin`, `Admin`, `Librarian`, `Staff`, `Faculty`, `Student`).
- **FR7 (Smart Dashboard, Interactive Analytics & PDF Reports):** Provide animated real-time KPI cards, clickable drill-down Recharts (category/stock/fine filtering), Desktop Matplotlib operational charts (leak-free `Agg` cleanup), and downloadable `fpdf2` PDF operational reports.
- **FR8 (AI Smart Search, Global Search & Bulk CSV):** Provide TF-IDF + cosine-similarity typo-tolerant book search (`/api/books/smart-search`), cross-entity global search (`Ctrl+K` / `/api/search/global`), dry-run-validated bulk CSV import, and formula-injection-safe (`'` prefix escaping) CSV export.
- **FR9 (Student / Patron OPAC Self-Service Portal):** Provide a self-service portal (`/api/opac/my-summary`) where authenticated students/patrons view their active loans, overdue alerts, fine balances, waitlist reservations, borrowing history, and personalized book recommendations (plus Staff OPAC Preview toggle).
- **FR10 (Stakeholder Management):** Track `Admin`, `Librarian`, `Student`, `Faculty`, `Library Staff`, `Supplier`, and `Other` stakeholders with role filters and optional `member_id` linking.
- **FR11 (Notifications & Real-Time SSE Sync):** Queue due-soon/overdue/pickup alerts (`/api/notifications/queue-reminders`) and broadcast live workspace mutations via Server-Sent Events (`/api/events/stream`).
- **FR12 (SaaS Multi-Tenancy, Audit Logs & Backups):** Support multiple institutions, subscription tiers (`Starter`, `Standard`, `Institution`, `Enterprise`), tier quota enforcement (`check_quota`), self-serve plan upgrades, multi-branch isolation, immutable `audit_logs`, and online `.db` backups.

---

### 3. Non-Functional Requirements (TQM Q14 & Enterprise Quality)
- **NFR1 (Breadcrumbs & Persistent Navigation):** Desktop displays `BreadcrumbHeader` and a persistent 8-module sidebar (`Dashboard`, `Books`, `Members`, `IssueBook`, `ReturnBook`, `Reports`, `Stakeholders`, `Operations`); Web UI provides a responsive sidebar/drawer, top branch switcher, notification bell, theme switcher, and `OPAC Preview`.
- **NFR2 (Keyboard Shortcuts & Command Palette):**
  - Desktop shortcuts: `Ctrl+D`, `Ctrl+B`, `Ctrl+M`, `Ctrl+I`, `Ctrl+R`, `Ctrl+P`, `Ctrl+S`, `Ctrl+O`, `Ctrl+F`, `Ctrl+N`, `Esc`.
  - Web shortcuts: `Ctrl+K` / `Cmd+K` Global Command Palette for instant search and cross-module jumping, `Esc` to close overlays.
- **NFR3 (Dashboard Tiles & Drill-Downs):** Clickable KPI and chart segments route directly to filtered views (e.g., category/low-stock books, pending fines).
- **NFR4 (Crash Recovery & Poka-Yoke Integrity):** `NavigationController` constructs new desktop views before destroying previous ones with recovery fallback; backend enforces SQLite WAL concurrency, `PRAGMA foreign_keys = ON`, and soft-archival to eliminate historical FK crashes.

---

### 4. System Architecture
- **Runtime & Backend:** Python 3.13, FastAPI (`>=0.115.0`), Uvicorn (`>=0.30.0`), Pydantic (`>=2.7.0`), PyJWT, bcrypt, scikit-learn (TF-IDF), `qrcode`, `fpdf2`, `xlsxwriter`
- **Web SaaS Frontend (`web/`):** React `19.1.0`, TypeScript, Vite `6.3.5`, Tailwind CSS `v4` (`4.3.5`), TanStack Table v8, Recharts, `html5-qrcode`, Sonner, Lucide Icons
- **Desktop GUI:** CustomTkinter (`>=5.2.0`), Matplotlib (`>=3.7.0`) across 8 views + Light/Dark switcher + 1-click Web SaaS launcher
- **Database:** SQLite3 (WAL mode) with 12 tables (`institutions`, `branches`, `books`, `members`, `users`, `transactions`, `stakeholders`, `fines`, `reservations`, `audit_logs`, `notifications`, `system_settings`)
- **Automated Quality Gate:** `pytest` suite (`34/34` passing across 6 test modules) and Docker Compose deployment (`Dockerfile`, `docker-compose.yml`)
