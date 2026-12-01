-- Library Management System - Enterprise Multi-Tenant & SaaS Schema
-- Compatible with SQLite3 (WAL mode, Foreign Keys enforced)

CREATE TABLE IF NOT EXISTS institutions (
    institution_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    plan_tier TEXT NOT NULL DEFAULT 'Standard' CHECK (plan_tier IN ('Starter', 'Standard', 'Institution', 'Enterprise')),
    subscription_status TEXT NOT NULL DEFAULT 'Active' CHECK (subscription_status IN ('Trial', 'Active', 'PastDue', 'Suspended')),
    max_books INTEGER NOT NULL DEFAULT 15000,
    max_members INTEGER NOT NULL DEFAULT 2000,
    max_branches INTEGER NOT NULL DEFAULT 3,
    monthly_price_inr INTEGER NOT NULL DEFAULT 1999,
    trial_ends_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS branches (
    branch_id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_id INTEGER NOT NULL DEFAULT 1,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    address TEXT DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(institution_id, code),
    FOREIGN KEY (institution_id) REFERENCES institutions(institution_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS books (
    book_id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_id INTEGER NOT NULL DEFAULT 1,
    branch_id INTEGER NOT NULL DEFAULT 1,
    isbn TEXT UNIQUE,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    category TEXT,
    publisher TEXT,
    rack_location TEXT DEFAULT '',
    edition TEXT DEFAULT '',
    publication_year INTEGER,
    total_copies INTEGER NOT NULL CHECK (total_copies >= 0),
    available_copies INTEGER NOT NULL CHECK (available_copies >= 0 AND available_copies <= total_copies),
    damaged_copies INTEGER NOT NULL DEFAULT 0 CHECK (damaged_copies >= 0),
    lost_copies INTEGER NOT NULL DEFAULT 0 CHECK (lost_copies >= 0),
    is_archived INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS members (
    member_id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_id INTEGER NOT NULL DEFAULT 1,
    branch_id INTEGER NOT NULL DEFAULT 1,
    member_code TEXT,
    full_name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    address TEXT,
    membership_tier TEXT NOT NULL DEFAULT 'Student' CHECK (membership_tier IN ('Student', 'Faculty', 'Staff', 'Public')),
    max_books_allowed INTEGER NOT NULL DEFAULT 5 CHECK (max_books_allowed >= 1),
    expiry_date TIMESTAMP,
    account_status TEXT NOT NULL DEFAULT 'Active' CHECK (account_status IN ('Active', 'Suspended', 'Expired')),
    is_archived INTEGER NOT NULL DEFAULT 0,
    registration_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_id INTEGER NOT NULL DEFAULT 1,
    branch_id INTEGER NOT NULL DEFAULT 1,
    username TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    email TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('SuperAdmin', 'Admin', 'Librarian', 'Staff', 'Faculty', 'Student')),
    member_id INTEGER,
    is_active INTEGER NOT NULL DEFAULT 1,
    failed_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMP,
    last_login TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (institution_id) REFERENCES institutions(institution_id) ON DELETE CASCADE,
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id) ON DELETE CASCADE,
    FOREIGN KEY (member_id) REFERENCES members(member_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS transactions (
    transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_id INTEGER NOT NULL DEFAULT 1,
    branch_id INTEGER NOT NULL DEFAULT 1,
    book_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,
    issued_by_user_id INTEGER,
    returned_to_user_id INTEGER,
    issue_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    due_date TIMESTAMP NOT NULL,
    return_date TIMESTAMP,
    renewal_count INTEGER NOT NULL DEFAULT 0,
    max_renewals INTEGER NOT NULL DEFAULT 2,
    condition_on_return TEXT DEFAULT 'Good' CHECK (condition_on_return IN ('Good', 'Fair', 'Damaged', 'Lost')),
    notes TEXT DEFAULT '',
    status TEXT NOT NULL CHECK (status IN ('Issued', 'Returned', 'Overdue')),
    FOREIGN KEY (book_id) REFERENCES books(book_id),
    FOREIGN KEY (member_id) REFERENCES members(member_id)
);

CREATE TABLE IF NOT EXISTS stakeholders (
    stakeholder_id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_id INTEGER NOT NULL DEFAULT 1,
    full_name TEXT NOT NULL,
    email TEXT,
    contact_number TEXT,
    address TEXT,
    stakeholder_type TEXT NOT NULL,
    registration_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    member_id INTEGER,
    FOREIGN KEY (member_id) REFERENCES members(member_id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS fines (
    fine_id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_id INTEGER NOT NULL DEFAULT 1,
    transaction_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,
    days_overdue INTEGER NOT NULL DEFAULT 0,
    fine_rate_per_day REAL NOT NULL DEFAULT 5.0,
    amount REAL NOT NULL DEFAULT 0.0 CHECK (amount >= 0),
    paid_amount REAL NOT NULL DEFAULT 0.0 CHECK (paid_amount >= 0),
    reason TEXT NOT NULL DEFAULT 'Overdue Return',
    status TEXT NOT NULL DEFAULT 'Unpaid' CHECK (status IN ('Unpaid', 'Partial', 'Paid', 'Waived')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    settled_at TIMESTAMP,
    settled_by_user_id INTEGER,
    FOREIGN KEY (transaction_id) REFERENCES transactions(transaction_id) ON DELETE CASCADE,
    FOREIGN KEY (member_id) REFERENCES members(member_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reservations (
    reservation_id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_id INTEGER NOT NULL DEFAULT 1,
    branch_id INTEGER NOT NULL DEFAULT 1,
    book_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,
    reserved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP,
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Ready', 'Fulfilled', 'Cancelled', 'Expired')),
    FOREIGN KEY (book_id) REFERENCES books(book_id) ON DELETE CASCADE,
    FOREIGN KEY (member_id) REFERENCES members(member_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS audit_logs (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_id INTEGER NOT NULL DEFAULT 1,
    user_id INTEGER,
    username TEXT DEFAULT 'system',
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details TEXT DEFAULT '',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
    notification_id INTEGER PRIMARY KEY AUTOINCREMENT,
    institution_id INTEGER NOT NULL DEFAULT 1,
    member_id INTEGER,
    recipient_email TEXT,
    notification_type TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Queued' CHECK (status IN ('Queued', 'Sent', 'Failed')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    sent_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_settings (
    setting_key TEXT PRIMARY KEY,
    setting_value TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
