# Test Cases — LMS Pro SaaS Edition (v2.1)

Automated verification is implemented in `tests/` (`34/34` passing via `python -m pytest tests/ -v`).

## 1. Desktop UI & TQM Q14 Navigation Tests (`test_navigation.py`)
| Test ID | Test Case | Expected Result |
|---|---|---|
| TC-01 | Click "Dashboard" in sidebar | Dashboard view loads, sidebar button highlighted |
| TC-02 | Click "Books" breadcrumb from "Add Book" | Navigates back to Books View |
| TC-03 | Press `Ctrl + M` / `Ctrl + S` / `Ctrl + O` | Members / Stakeholders / Operations Pro view loads |
| TC-04 | Press `Ctrl + F` in Books, Members, Return, or Stakeholders View | Search bar gains focus |
| TC-05 | Click "Total Books" tile on Dashboard | Navigates to Books View |
| TC-05B | Press `Ctrl + N` in Books, Members, or Stakeholders View | Opens the Add modal dialog |
| TC-05C | Instantiate all 8 desktop views via `NavigationController` | All 8 views (`Dashboard` through `Operations`) mount cleanly without blank screens |

## 2. Core Library Logic, Circulation & Stakeholders (`test_core.py`, `test_book_issue.py`, `test_stakeholders.py`)
| Test ID | Test Case | Expected Result |
|---|---|---|
| TC-06 | Add a Book | Book appears in DB (`books`) and UI catalog |
| TC-07 | Register a Member | Member appears in DB (`members`) and directory |
| TC-08 | Issue a Book with 0 available copies | Displays error: "No available copies to issue" and locks issue button |
| TC-09 | Return an issued book | `available_copies` increases by 1 atomically |
| TC-10 | Issue a book already issued to the same member | Displays error: "already has an active copy" |
| TC-11 | Update an existing book's details | Book updates in database and table reflects new values |
| TC-12 | Update an existing member's details | Member information updates cleanly |
| TC-13 | Attempt to delete book with issued copies | Displays error: "Cannot delete book while copies are currently issued" |
| TC-14 | Attempt to delete member with active loans | Displays error: "Cannot delete member with currently issued or overdue books" |
| TC-15 | Overdue book detection and return | Active loan marked `Overdue`, returns cleanly |
| TC-16 | Autocomplete search by member name & book title | Live suggestions populate and select exact DB records |
| TC-17 | Stakeholder CRUD & role filter (`Admin`..`Supplier`) | Stakeholder saved/updated cleanly; role summary cards & filters update live |
| TC-18 | Stakeholder input validation | Rejects empty name/role, invalid email format, or phone outside 7–15 digits |

## 3. Enterprise SaaS, Security & Fine/Reservation Workflows (`test_enterprise_saas.py`)
| Test ID | Test Case | Expected Result |
|---|---|---|
| TC-19 | Delete book/member with returned loan history | Soft-archives (`is_archived = 1`) cleanly without historical Foreign Key `IntegrityError` |
| TC-20 | Overdue fine calculation, partial payment & waiver | Overdue return creates fine record; `pay_fine` sets `Partial`; `waive_fine` marks `Waived` |
| TC-21 | Reservation waitlist blocks renewal & promotes on return | `renew_book` raises `ValueError` while reservation is `Pending`; return promotes patron to `Ready` |
| TC-22 | Borrowing limit enforcement & Damaged return condition | Exceeding `max_books_allowed` fails; returning as `Damaged` increments `damaged_copies` without restoring `available_copies` |
| TC-23 | Auth RBAC enforcement, QR label & TF-IDF smart search | Unauthenticated `/api/books` returns `401`; `Staff` `DELETE /api/books/{id}` returns `403`; `/qr` returns PNG; typo query `fastap` matches `FastAPI Mastery` |
| TC-24 | CSV dry-run import, formula injection escaping, SaaS quotas, notifications, PDF & backup | Dry-run previews 2 rows; live export escapes `=EvilFormulaTitle` as `'=EvilFormulaTitle`; starter tenant has `max_books = 500`; alerts queue, PDF starts with `%PDF`, PNG starts with `\x89PNG`, backup file created |

## 4. Industrial Web API, OPAC & Real-Time SSE (`test_industrial_api.py`)
| Test ID | Test Case | Expected Result |
|---|---|---|
| TC-25 | Cross-entity global search (`/api/search/global?q=`) | Returns matching books and members for `Ctrl+K` Command Palette |
| TC-26 | Digital member ID QR card (`/api/members/{id}/card-qr`) | Returns valid PNG barcode/QR payload |
| TC-27 | Multi-branch catalog scoping (`/api/books?branch_id=`) | Filters catalog accurately by active branch ID |
| TC-28 | Fine receipt endpoint (`/api/fines/{id}/receipt`) | Generates structured receipt payload with `RCP-` receipt number |
| TC-29 | Student OPAC summary (`/api/opac/my-summary`) & SSE (`/api/events/stream?once=true`) | Auto-links signed-in student account by email and emits `CONNECTED` SSE frame |
| TC-30 | Self-serve SaaS plan upgrade (`PATCH /api/saas/institutions/current/plan`) | Upgrades tenant to `Enterprise` (`max_branches = 100`) cleanly |
