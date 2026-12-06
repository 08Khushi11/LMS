export interface User {
  user_id: number;
  username: string;
  full_name: string;
  role: "SuperAdmin" | "Admin" | "Librarian" | "Staff" | "Faculty" | "Student";
  institution_id: number;
  branch_id: number;
  member_id?: number | null;
  email?: string;
  is_active?: number;
  last_login?: string | null;
}

export interface Book {
  book_id: number;
  institution_id: number;
  branch_id: number;
  isbn: string;
  title: string;
  author: string;
  category: string;
  publisher: string;
  rack_location: string;
  edition?: string;
  publication_year?: number | null;
  total_copies: number;
  available_copies: number;
  issued_copies?: number;
  damaged_copies?: number;
  lost_copies?: number;
}

export interface Member {
  member_id: number;
  member_code?: string;
  full_name: string;
  email: string;
  phone: string;
  address: string;
  membership_tier: "Student" | "Faculty" | "Staff" | "Public";
  max_books_allowed: number;
  account_status: "Active" | "Suspended" | "Expired";
  expiry_date?: string | null;
  active_loans: number;
  unpaid_fines: number;
}

export interface ActiveTransaction {
  transaction_id: number;
  book_id: number;
  title: string;
  isbn: string;
  member_id: number;
  full_name: string;
  issue_date: string;
  due_date: string;
  status: "Issued" | "Overdue" | "Returned";
  renewal_count: number;
  max_renewals: number;
  branch_id?: number;
}

export interface FineRecord {
  fine_id: number;
  transaction_id: number;
  member_id: number;
  member_name: string;
  member_email?: string;
  book_title: string;
  days_overdue: number;
  amount: number;
  paid_amount: number;
  reason: string;
  status: "Unpaid" | "Partial" | "Paid" | "Waived";
  created_at: string;
}

export interface ReservationRecord {
  reservation_id: number;
  book_id: number;
  book_title: string;
  isbn: string;
  available_copies: number;
  member_id: number;
  member_name: string;
  member_email?: string;
  reserved_at: string;
  expires_at?: string | null;
  status: "Pending" | "Ready" | "Fulfilled" | "Cancelled" | "Expired";
}

export interface Stakeholder {
  stakeholder_id: number;
  full_name: string;
  email: string;
  contact_number: string;
  address: string;
  stakeholder_type: string;
  notes: string;
  member_id?: number | null;
  registration_date?: string;
}

export interface Branch {
  branch_id: number;
  institution_id: number;
  name: string;
  code: string;
  address: string;
  is_active: number;
}

export interface Institution {
  institution_id: number;
  name: string;
  slug: string;
  plan_tier: "Starter" | "Standard" | "Institution" | "Enterprise";
  subscription_status: string;
  max_books: number;
  max_members: number;
  max_branches: number;
  monthly_price_inr: number;
  branch_count?: number;
  book_count?: number;
  member_count?: number;
}

export interface AnalyticsOverview {
  summary: {
    total_titles: number;
    total_copies: number;
    available_copies: number;
    active_members: number;
    total_members: number;
    currently_issued: number;
    overdue_books: number;
    active_reservations: number;
    total_stakeholders: number;
  };
  monthly_trends: Array<{
    month: string;
    issued_count: number;
    returned_count: number;
    overdue_count: number;
  }>;
  top_books: Array<{
    book_id: number;
    title: string;
    author: string;
    category: string;
    total_copies: number;
    available_copies: number;
    borrow_count: number;
  }>;
  categories: Array<{
    category: string;
    title_count: number;
    total_copies: number;
    available_copies: number;
  }>;
  fines: {
    total_assessed: number;
    total_collected: number;
    total_waived: number;
    total_outstanding: number;
    open_fines_count: number;
  };
}

export interface NotificationItem {
  notification_id: number;
  member_name?: string;
  recipient_email?: string;
  notification_type: string;
  subject: string;
  body: string;
  status: string;
  created_at: string;
}
