# Library Management System
## Developed for Fundamentals of Total Quality Management (TQM) - Q14: Improve Navigation

A robust, modern desktop Library Management System built with Python, CustomTkinter, and SQLite.

### Features
- **Book Management:** Add, edit, search, and delete books with stock tracking (`total_copies` / `available_copies`).
- **Member Registration:** Register, edit, and manage library members with active-loan deletion safeguards.
- **Enhanced Book Issue & Return:** Real-time autocomplete by member name or book title/ISBN, 3-metric live availability card, duration presets (`7d`/`14d`/`21d`/`30d`), 4-tab explorer (Catalog, Directory, Member Active Loans, Overdue Loans), and Poka-Yoke validation.
- **Stakeholder Management:** Dedicated directory for Admins, Librarians, Students, Faculty, Library Staff, Suppliers, and Other stakeholders with role filtering, summary cards, and optional member linking.
- **Dashboard & Analytics:** Real-time statistics tiles and embedded Matplotlib visual analytics (`ReportsView`).
- **Q14 Navigation Features:**
  1. Breadcrumbs for contextual navigation (`BreadcrumbHeader`).
  2. Persistent Sidebar Navigation with active-state highlighting across 7 modules.
  3. Global Keyboard Shortcuts (`Ctrl+D`, `Ctrl+B`, `Ctrl+M`, `Ctrl+I`, `Ctrl+R`, `Ctrl+P`, `Ctrl+S`, `Ctrl+F`, `Ctrl+N`, `Esc`).
  4. Interactive Dashboard Quick Action and Stat Tiles.
  5. One-click Home navigation from anywhere in the application.

### Review 3 & 4 TQM Deliverables (`docs/`)
- `docs/LMS_Stakeholder_Register_and_Traceability.xlsx`: Stakeholder VOC, module allocation, SRS mapping, DB entities, Poka-Yoke controls, TQM KPIs, and live project data.
- `docs/LMS_FMEA_Analysis.xlsx`: Module- and process-wise Failure Mode and Effects Analysis with calculated RPN (`S × O × D`) before and after Poka-Yoke controls.
- `docs/LMS_House_of_Quality_HOQ.xlsx`: QFD House of Quality matrix linking Stakeholder VOC to technical engineering requirements.

### How to Run
1. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Run the application:
   ```bash
   python main.py
   ```
   (The database will be automatically initialized on first run.)

### Testing
Run the test suite using pytest:
```bash
python -m pytest tests/
```

