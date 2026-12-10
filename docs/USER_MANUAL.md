# User Manual — LMS Pro SaaS Edition (v2.1)
## Developed for Fundamentals of Total Quality Management (TQM) — Q14 & Industrial SaaS Architecture

LMS Pro provides two synchronized interfaces backed by the same SQLite WAL database (`library.db`):
1. **Sleek Web SaaS Portal** (React + TypeScript + Tailwind CSS v4 served by FastAPI v2.1.0)
2. **Classic + Pro Desktop Client** (CustomTkinter with `OperationsProView` & 1-click Web launcher)

---

## Option A: Launch the Web SaaS Portal (Recommended)
1. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
   *(Frontend static bundle is pre-built in `web/dist/`. If editing frontend files under `web/src/`, rebuild with `npm install --prefix web && npm run build --prefix web`.)*
2. Start the 1-click launcher:
   ```bash
   python run_web_app.py
   ```
   This starts FastAPI on `http://127.0.0.1:8000` (Swagger API docs at `http://127.0.0.1:8000/docs`) and opens your browser automatically.
3. **Demo Accounts:**
   - **SuperAdmin:** `superadmin` / `Admin@123` (Full platform, SaaS plan upgrades, backups & audit logs)
   - **Admin:** `admin` / `Admin@123` (Institution administration, catalog/member governance, waivers)
   - **Librarian:** `librarian` / `Lib@123` (Circulation desk, fines, reservations, catalog, reminders)
   - **Staff:** `staff` / `Staff@123` (Issue/return counter, search, reservations — cannot hard-delete books)
   - **Student (Patron OPAC):** `student` / `Student@123` (Self-service OPAC: active loans, overdue alerts, reservations, personalized recommendations)

### Web SaaS Features & Shortcuts
- **`Ctrl + K` / `Cmd + K` (Global Command Palette):** Instantly search books or members and jump directly to modules.
- **Topbar Controls:** Switch library branch (`Main`, `CS Dept`, etc.), inspect due/overdue alerts via the **Notification Bell** (`Queue Reminders`), toggle **Light / Dark Theme**, or click **OPAC Preview** to test the patron portal.
- **Catalog (`BooksPage`):** Switch between **Table View** and **Shelf Grid View**, use **ISBN Lookup** to auto-fill metadata, **Import CSV (with dry-run preview)** / **Export CSV**, generate **QR Shelf Labels**, or try **AI Smart Search** for typo-tolerant queries.
- **Members (`MembersPage`):** View borrowing limits, tier badges, slide-out **Member History & Recommendations** inspector, and printable **Digital Member QR ID Card**.
- **Circulation Desk (`CirculationDesk`):** Open the **Camera / Hardware QR Scanner**, issue books with live availability & duplicate guards, process **Renewals**, and return books with condition inspection (`Good`, `Damaged`, `Lost`).
- **Fines & Waitlists (`FinesReservationsPage`):** Collect partial/full fine payments, waive fines (Admin+), print official **Fine Receipts** (`RCP-...`), and fulfill or promote **Waitlist Reservations**.
- **Stakeholders & SaaS Admin (`StakeholdersPage`, `SaaSAdminPage`):** Filter stakeholders by role, switch/upgrade SaaS plans (`Starter`, `Standard`, `Institution`, `Enterprise`), add branches, trigger online `.db` backups, and audit live `audit_logs`.

---

## Option B: Launch the Desktop Application
1. Run:
   ```bash
   python main.py
   ```
2. **Sidebar & Controls:**
   - Access all 8 modules: **Dashboard**, **Books**, **Members**, **Issue Book**, **Return Book**, **Reports**, **Stakeholder Management**, and **Fines, Ops & Audit**.
   - Click **☀️ Light Mode / 🌙 Dark Mode** to switch themes, **🔐 User Role** to sign in/switch roles, **⌨️ Shortcuts & Help** for shortcut reference, or **🌐 Open Web SaaS GUI** to launch the browser portal directly from Desktop.
3. **Desktop Keyboard Shortcuts:**
   - `Ctrl + D`: Dashboard (Home)
   - `Ctrl + B`: Books Management
   - `Ctrl + M`: Members Directory
   - `Ctrl + I`: Issue Book Desk
   - `Ctrl + R`: Return Book Desk
   - `Ctrl + P`: Reports & Analytics (Matplotlib charts)
   - `Ctrl + S`: Stakeholder Management
   - `Ctrl + O`: Fines, Reservations & Audit Hub (`OperationsProView`)
   - `Ctrl + F`: Focus Search Bar (Books, Members, Return, Stakeholders)
   - `Ctrl + N`: Open Add Dialog (Books, Members, Stakeholders)
   - `Esc`: Close dialog / return to Dashboard

---

## Option C: Run with Docker
```bash
docker compose up --build
```
Exposes LMS Pro on port `8000` with persistent SQLite volume mounting.
