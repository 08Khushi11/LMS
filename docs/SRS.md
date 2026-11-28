# Software Requirements Specification (SRS)
## Library Management System (TQM - Q14)

### 1. Introduction
The Library Management System (LMS) is a desktop application designed to manage books, members, circulation transactions, stakeholders, and operational analytics. This project emphasizes TQM Q14 (Improve Navigation) and Poka-Yoke mistake-proofing across an MVC architecture.

### 2. Functional Requirements
- **FR1 (Book Catalog & Stock):** The system shall allow users to add, view, search, update, and delete books while enforcing unique ISBNs and stock invariants (`0 <= available_copies <= total_copies`).
- **FR2 (Member Management):** The system shall allow users to register, view, search, update, and delete library members with email validation and active-loan deletion guards.
- **FR3 (Book Issue & Return):** The system shall support autocomplete lookup by member name and book title/ISBN, live availability inspection, loan duration presets, automatic due-date calculation, overdue detection, and atomic stock updates on issue/return.
- **FR4 (Dashboard):** The system shall provide a real-time dashboard displaying Total Books, Members, Currently Issued, and Overdue counts with clickable stat and quick-action tiles.
- **FR5 (Reports & Analytics):** The system shall generate real-time Matplotlib bar charts reflecting library operational status without memory leaks.
- **FR6 (Stakeholder Management):** The system shall allow users to add, edit, delete, search, and filter library stakeholders across roles (`Admin`, `Librarian`, `Student`, `Faculty`, `Library Staff`, `Supplier`, `Other`) with role summary cards and optional `member_id` linking.
- **FR7 (Poka-Yoke Error Prevention):** The system shall prevent out-of-stock issues, duplicate active loans of the same book to the same member, invalid email/phone inputs, and deletion of books/members with active loans.

### 3. Non-Functional Requirements (TQM Q14)
- **NFR1 (Breadcrumbs):** Every view shall display its navigation hierarchy via `BreadcrumbHeader`.
- **NFR2 (Global Navigation):** A persistent sidebar shall be available across all 7 screens (`Dashboard`, `Books`, `Members`, `IssueBook`, `ReturnBook`, `Reports`, `Stakeholders`).
- **NFR3 (Shortcuts):** Global keyboard shortcuts (`Ctrl+D`, `Ctrl+B`, `Ctrl+M`, `Ctrl+I`, `Ctrl+R`, `Ctrl+P`, `Ctrl+S`, `Ctrl+F`, `Ctrl+N`, `Esc`) must trigger view changes, search focus, and add dialogs cleanly.
- **NFR4 (Dashboard Tiles):** Clickable dashboard statistics and quick-action tiles shall route users to related views.
- **NFR5 (Home Button & Crash Recovery):** Users shall have one-click access to Home/Dashboard from any screen, and `NavigationController` shall construct new views before destroying old ones with a recovery screen fallback.

### 4. System Architecture
- **Language:** Python 3.13
- **GUI Framework:** CustomTkinter (`>=5.2.0`)
- **Database:** SQLite3 (`books`, `members`, `transactions`, `stakeholders` with `PRAGMA foreign_keys = ON`)
- **Analytics & Testing:** Matplotlib, pytest (`26/26` automated tests)
- **Design Pattern:** MVC (Model-View-Controller)
