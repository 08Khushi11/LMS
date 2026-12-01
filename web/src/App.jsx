import React, { useEffect, useState } from "react";
import {
  BookOpen, Users, ArrowLeftRight, BarChart3, ShieldCheck,
  Building2, Wallet, Sun, Moon, LogOut, Menu, Plus, Search,
  Download, Upload, QrCode, RefreshCw, Bell, Database
} from "lucide-react";
import { apiFetch, getToken, setToken } from "./api";

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [tab, setTab] = useState("dashboard");
  const [theme, setTheme] = useState(() => localStorage.getItem("lms_theme") || "light");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("lms_theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!getToken()) {
      setAuthLoading(false);
      return;
    }
    apiFetch("/api/auth/me")
      .then((u) => setUser(u))
      .catch(() => setToken(""))
      .finally(() => setAuthLoading(false));
  }, []);

  const notify = (msg, isErr = false) => {
    setToast({ msg, isErr });
    setTimeout(() => setToast(null), 4000);
  };

  const logout = () => {
    setToken("");
    setUser(null);
  };

  if (authLoading) return <div className="login-page"><div className="card">Loading LMS Pro...</div></div>;
  if (!user) return <LoginView onLogin={(u) => setUser(u)} notify={notify} toast={toast} />;

  const navItems = [
    { id: "dashboard", label: "Dashboard & Analytics", icon: BarChart3 },
    { id: "books", label: "Books & Smart Search", icon: BookOpen },
    { id: "members", label: "Members & History", icon: Users },
    { id: "circulation", label: "Issue, Return & Renew", icon: ArrowLeftRight },
    { id: "fines", label: "Fines & Reservations", icon: Wallet },
    { id: "stakeholders", label: "Stakeholders", icon: ShieldCheck },
    { id: "saas", label: "SaaS, Branches & Audit", icon: Building2 },
  ];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-badge">L</div>
          <div>
            <div className="brand-title">LMS Pro SaaS</div>
            <div className="brand-sub">Enterprise Library Platform</div>
          </div>
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`nav-item ${tab === item.id ? "active" : ""}`}
              onClick={() => { setTab(item.id); setSidebarOpen(false); }}
            >
              <Icon size={17} />
              <span>{item.label}</span>
            </button>
          );
        })}

        <div className="sidebar-footer">
          <button
            className="nav-item"
            onClick={() => setTheme(theme === "light" ? "dark" : "light")}
          >
            {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
            <span>{theme === "light" ? "Dark Mode" : "Light Mode"}</span>
          </button>
          <button className="nav-item" onClick={logout}>
            <LogOut size={16} />
            <span>Sign Out ({user.username})</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu-btn" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <Menu size={18} />
            </button>
            <strong>{navItems.find((n) => n.id === tab)?.label}</strong>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="badge badge-blue">{user.role}</span>
            <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Tenant #{user.institution_id}</span>
          </div>
        </header>

        <main className="content">
          {tab === "dashboard" && <DashboardPanel notify={notify} />}
          {tab === "books" && <BooksPanel notify={notify} />}
          {tab === "members" && <MembersPanel notify={notify} />}
          {tab === "circulation" && <CirculationPanel notify={notify} />}
          {tab === "fines" && <FinesReservationsPanel notify={notify} />}
          {tab === "stakeholders" && <StakeholdersPanel notify={notify} />}
          {tab === "saas" && <SaaSAdminPanel user={user} notify={notify} />}
        </main>
      </div>

      {toast && <div className={`toast ${toast.isErr ? "err" : "ok"}`}>{toast.msg}</div>}
    </div>
  );
}

function LoginView({ onLogin, notify, toast }) {
  const [username, setUsername] = useState("superadmin");
  const [password, setPassword] = useState("Admin@123");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setToken(res.access_token);
      onLogin(res.user);
    } catch (err) {
      notify(err.message, true);
    } finally {
      setBusy(false);
    }
  };

  const quickFill = (u, p) => { setUsername(u); setPassword(p); };

  return (
    <div className="login-page">
      <form className="card login-card" onSubmit={submit}>
        <div className="brand" style={{ borderColor: "var(--border)", paddingBottom: 14 }}>
          <div className="brand-badge">L</div>
          <div>
            <div className="brand-title">LMS Pro SaaS</div>
            <div className="brand-sub">Sign in to your library workspace</div>
          </div>
        </div>

        <div className="field">
          <label>Username</label>
          <input className="input" value={username} onChange={(e) => setUsername(e.target.value)} required />
        </div>
        <div className="field">
          <label>Password</label>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>

        <button className="btn btn-primary" style={{ width: "100%", justifyContent: "center", marginTop: 6 }} disabled={busy}>
          {busy ? "Signing in..." : "Sign In"}
        </button>

        <div style={{ marginTop: 16, fontSize: 12, color: "var(--text-muted)" }}>
          <div style={{ marginBottom: 6, fontWeight: 600 }}>Demo Role Accounts:</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            <button type="button" className="btn btn-ghost" style={{ padding: "4px 8px", fontSize: 11.5 }} onClick={() => quickFill("superadmin", "Admin@123")}>SuperAdmin</button>
            <button type="button" className="btn btn-ghost" style={{ padding: "4px 8px", fontSize: 11.5 }} onClick={() => quickFill("admin", "Admin@123")}>Admin</button>
            <button type="button" className="btn btn-ghost" style={{ padding: "4px 8px", fontSize: 11.5 }} onClick={() => quickFill("librarian", "Lib@123")}>Librarian</button>
            <button type="button" className="btn btn-ghost" style={{ padding: "4px 8px", fontSize: 11.5 }} onClick={() => quickFill("staff", "Staff@123")}>Staff</button>
          </div>
        </div>
      </form>
      {toast && <div className={`toast ${toast.isErr ? "err" : "ok"}`}>{toast.msg}</div>}
    </div>
  );
}

function DashboardPanel({ notify }) {
  const [data, setData] = useState(null);
  const [insights, setInsights] = useState([]);

  const load = async () => {
    try {
      const [ov, ins] = await Promise.all([
        apiFetch("/api/analytics/overview"),
        apiFetch("/api/analytics/insights"),
      ]);
      setData(ov);
      setInsights(ins);
    } catch (e) {
      notify(e.message, true);
    }
  };

  useEffect(() => { load(); }, []);

  const queueAlerts = async () => {
    try {
      const res = await apiFetch("/api/notifications/queue-reminders", { method: "POST" });
      notify(`Queued ${res.queued_count} reminder notifications`);
    } catch (e) { notify(e.message, true); }
  };

  const downloadPdf = async () => {
    try {
      const res = await apiFetch("/api/analytics/export-pdf");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "lms_analytics_report.pdf"; a.click();
    } catch (e) { notify(e.message, true); }
  };

  if (!data) return <div className="card">Loading analytics...</div>;
  const s = data.summary;
  const f = data.fines;

  return (
    <div>
      <div className="toolbar">
        <div style={{ color: "var(--text-muted)", fontSize: 13 }}>Real-time operational intelligence & inventory health</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-ghost" onClick={queueAlerts}><Bell size={15} /> Queue Reminders</button>
          <button className="btn btn-primary" onClick={downloadPdf}><Download size={15} /> Export PDF Report</button>
        </div>
      </div>

      <div className="grid-4">
        <div className="card">
          <div className="kpi-label">Catalog Titles & Copies</div>
          <div className="kpi-value">{s.total_titles} <span style={{ fontSize: 15, color: "var(--text-muted)" }}>/ {s.total_copies}</span></div>
          <div className="kpi-sub">{s.available_copies} copies currently available</div>
        </div>
        <div className="card">
          <div className="kpi-label">Active Circulation</div>
          <div className="kpi-value">{s.currently_issued}</div>
          <div className="kpi-sub" style={{ color: s.overdue_books > 0 ? "var(--danger)" : "var(--success)" }}>{s.overdue_books} overdue loans</div>
        </div>
        <div className="card">
          <div className="kpi-label">Registered Members</div>
          <div className="kpi-value">{s.total_members}</div>
          <div className="kpi-sub">{s.active_members} active • {s.active_reservations} reservations</div>
        </div>
        <div className="card">
          <div className="kpi-label">Fine Revenue</div>
          <div className="kpi-value">₹{Number(f.total_collected || 0).toFixed(0)}</div>
          <div className="kpi-sub">₹{Number(f.total_outstanding || 0).toFixed(0)} outstanding ({f.open_fines_count} open)</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: 15 }}>Category Inventory Distribution</h3>
          {data.categories.map((c) => {
            const pct = c.total_copies > 0 ? Math.round(((c.total_copies - c.available_copies) / c.total_copies) * 100) : 0;
            return (
              <div key={c.category} className="bar-row">
                <div style={{ width: 130, fontWeight: 600 }}>{c.category}</div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(8, 100 - pct)}%` }} /></div>
                <div style={{ width: 90, textAlign: "right", color: "var(--text-muted)" }}>{c.available_copies}/{c.total_copies} avail</div>
              </div>
            );
          })}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: 15 }}>Smart Reorder & Stockout Alerts</h3>
          {insights.length === 0 ? (
            <div style={{ color: "var(--text-muted)", fontSize: 13 }}>All catalog titles have healthy buffer stock.</div>
          ) : (
            insights.map((ins) => (
              <div key={ins.book_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>{ins.title}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{ins.available_copies}/{ins.total_copies} avail • {ins.utilization_pct}% utilized</div>
                </div>
                <span className={`badge ${ins.available_copies === 0 ? "badge-red" : "badge-amber"}`}>{ins.recommendation}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function BooksPanel({ notify }) {
  const [books, setBooks] = useState([]);
  const [q, setQ] = useState("");
  const [smartMode, setSmartMode] = useState(false);
  const [modalBook, setModalBook] = useState(null);
  const [qrBook, setQrBook] = useState(null);
  const [qrUrl, setQrUrl] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState("isbn,title,author,category,publisher,total_copies,rack_location\n978-0131103627,The C Programming Language,Kernighan & Ritchie,Programming,Prentice Hall,4,CS-A3");

  const load = async (query = q, smart = smartMode) => {
    try {
      if (smart && query.trim()) {
        const res = await apiFetch(`/api/books/smart-search?q=${encodeURIComponent(query)}`);
        setBooks(res);
      } else {
        const res = await apiFetch(`/api/books?q=${encodeURIComponent(query)}`);
        setBooks(res.items || []);
      }
    } catch (e) { notify(e.message, true); }
  };

  useEffect(() => { load(); }, []);

  const saveBook = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const payload = {
      isbn: form.get("isbn"),
      title: form.get("title"),
      author: form.get("author"),
      category: form.get("category"),
      publisher: form.get("publisher"),
      rack_location: form.get("rack_location"),
      total_copies: Number(form.get("total_copies")),
    };
    try {
      if (modalBook.book_id) {
        await apiFetch(`/api/books/${modalBook.book_id}`, { method: "PUT", body: JSON.stringify(payload) });
        notify("Book updated successfully");
      } else {
        await apiFetch("/api/books", { method: "POST", body: JSON.stringify(payload) });
        notify("Book added to catalog");
      }
      setModalBook(null);
      load();
    } catch (err) { notify(err.message, true); }
  };

  const removeBook = async (id) => {
    try {
      await apiFetch(`/api/books/${id}`, { method: "DELETE" });
      notify("Book removed/archived");
      load();
    } catch (err) { notify(err.message, true); }
  };

  const openQr = async (b) => {
    try {
      const res = await apiFetch(`/api/books/${b.book_id}/qr`);
      const blob = await res.blob();
      setQrUrl(URL.createObjectURL(blob));
      setQrBook(b);
    } catch (err) { notify(err.message, true); }
  };

  const exportCsv = async () => {
    try {
      const res = await apiFetch("/api/books/export-csv");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "library_books_export.csv"; a.click();
    } catch (err) { notify(err.message, true); }
  };

  const runCsvImport = async (dryRun) => {
    try {
      const res = await apiFetch("/api/books/import-csv", {
        method: "POST",
        body: JSON.stringify({ csv_text: csvText, dry_run: dryRun }),
      });
      notify(`${dryRun ? "Dry Run" : "Imported"}: ${res.imported} valid, ${res.skipped} skipped`);
      if (!dryRun) { setShowImport(false); load(); }
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div>
      <div className="toolbar">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <input className="input" style={{ width: 270 }} placeholder="Search title, author, ISBN, or typo..." value={q} onChange={(e) => setQ(e.target.value)} />
          <label style={{ fontSize: 12.5, display: "flex", alignItems: "center", gap: 5 }}>
            <input type="checkbox" checked={smartMode} onChange={(e) => setSmartMode(e.target.checked)} />
            AI Smart Search
          </label>
          <button className="btn btn-primary" onClick={() => load(q, smartMode)}><Search size={15} /> Search</button>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button className="btn btn-ghost" onClick={exportCsv}><Download size={15} /> CSV</button>
          <button className="btn btn-ghost" onClick={() => setShowImport(true)}><Upload size={15} /> Bulk Import</button>
          <button className="btn btn-success" onClick={() => setModalBook({})}><Plus size={15} /> Add Book</button>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>ID</th><th>Title</th><th>Author</th><th>Category</th><th>Rack</th><th>Stock</th><th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {books.map((b) => (
              <tr key={b.book_id}>
                <td>#{b.book_id}</td>
                <td><strong>{b.title}</strong><div style={{ fontSize: 11, color: "var(--text-muted)" }}>{b.isbn}</div></td>
                <td>{b.author}</td>
                <td>{b.category || "-"}</td>
                <td>{b.rack_location || "-"}</td>
                <td>{b.available_copies} / {b.total_copies}</td>
                <td>
                  <span className={`badge ${b.available_copies > 0 ? "badge-green" : "badge-red"}`}>
                    {b.available_copies > 0 ? "In Stock" : "Out of Stock"}
                  </span>
                </td>
                <td style={{ display: "flex", gap: 6 }}>
                  <button className="btn btn-ghost" style={{ padding: "5px 8px" }} onClick={() => openQr(b)} title="QR Label"><QrCode size={14} /></button>
                  <button className="btn btn-ghost" style={{ padding: "5px 10px" }} onClick={() => setModalBook(b)}>Edit</button>
                  <button className="btn btn-danger" style={{ padding: "5px 10px" }} onClick={() => removeBook(b.book_id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalBook && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={saveBook}>
            <h3 style={{ marginTop: 0 }}>{modalBook.book_id ? "Edit Book" : "Add New Book"}</h3>
            <div className="field"><label>ISBN *</label><input name="isbn" className="input" defaultValue={modalBook.isbn || ""} required /></div>
            <div className="field"><label>Title *</label><input name="title" className="input" defaultValue={modalBook.title || ""} required /></div>
            <div className="field"><label>Author *</label><input name="author" className="input" defaultValue={modalBook.author || ""} required /></div>
            <div className="grid-2" style={{ marginBottom: 0 }}>
              <div className="field"><label>Category</label><input name="category" className="input" defaultValue={modalBook.category || ""} /></div>
              <div className="field"><label>Rack Location</label><input name="rack_location" className="input" defaultValue={modalBook.rack_location || ""} /></div>
            </div>
            <div className="grid-2" style={{ marginBottom: 0 }}>
              <div className="field"><label>Publisher</label><input name="publisher" className="input" defaultValue={modalBook.publisher || ""} /></div>
              <div className="field"><label>Total Copies *</label><input name="total_copies" type="number" min="0" className="input" defaultValue={modalBook.total_copies ?? 1} required /></div>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 12 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setModalBook(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </div>
      )}

      {qrBook && (
        <div className="modal-backdrop" onClick={() => setQrBook(null)}>
          <div className="modal" style={{ textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>QR Shelf Label — #{qrBook.book_id}</h3>
            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>{qrBook.title}</p>
            <img src={qrUrl} alt="Book QR Code" style={{ width: 200, height: 200, borderRadius: 8 }} />
            <div style={{ marginTop: 14 }}>
              <button className="btn btn-primary" onClick={() => setQrBook(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {showImport && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3 style={{ marginTop: 0 }}>Bulk Book CSV Import</h3>
            <textarea className="textarea" rows={6} style={{ width: "100%" }} value={csvText} onChange={(e) => setCsvText(e.target.value)} />
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 12 }}>
              <button className="btn btn-ghost" onClick={() => setShowImport(false)}>Cancel</button>
              <button className="btn btn-ghost" onClick={() => runCsvImport(true)}>Validate (Dry Run)</button>
              <button className="btn btn-success" onClick={() => runCsvImport(false)}>Import Books</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MembersPanel({ notify }) {
  const [members, setMembers] = useState([]);
  const [modalMember, setModalMember] = useState(null);
  const [historyData, setHistoryData] = useState(null);

  const load = async () => {
    try { setMembers(await apiFetch("/api/members")); } catch (e) { notify(e.message, true); }
  };
  useEffect(() => { load(); }, []);

  const saveMember = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const payload = {
      full_name: form.get("full_name"),
      email: form.get("email"),
      phone: form.get("phone"),
      address: form.get("address"),
      membership_tier: form.get("membership_tier"),
      account_status: form.get("account_status") || "Active",
    };
    try {
      if (modalMember.member_id) {
        await apiFetch(`/api/members/${modalMember.member_id}`, { method: "PUT", body: JSON.stringify(payload) });
        notify("Member updated");
      } else {
        await apiFetch("/api/members", { method: "POST", body: JSON.stringify(payload) });
        notify("Member registered");
      }
      setModalMember(null);
      load();
    } catch (err) { notify(err.message, true); }
  };

  const viewHistory = async (m) => {
    try {
      const [hist, recs] = await Promise.all([
        apiFetch(`/api/members/${m.member_id}/history`),
        apiFetch(`/api/members/${m.member_id}/recommendations`),
      ]);
      setHistoryData({ member: m, hist, recs });
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div>
      <div className="toolbar">
        <div style={{ fontSize: 13, color: "var(--text-muted)" }}>Tiered borrowing limits, suspension controls & reading recommendations</div>
        <button className="btn btn-success" onClick={() => setModalMember({})}><Plus size={15} /> Register Member</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Code</th><th>Name</th><th>Tier</th><th>Status</th><th>Active Loans</th><th>Unpaid Fines</th><th>Actions</th></tr></thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.member_id}>
                <td>{m.member_code || `#${m.member_id}`}</td>
                <td><strong>{m.full_name}</strong><div style={{ fontSize: 11, color: "var(--text-muted)" }}>{m.email || m.phone || "-"}</div></td>
                <td>{m.membership_tier || "Student"}</td>
                <td><span className={`badge ${m.account_status === "Active" ? "badge-green" : "badge-red"}`}>{m.account_status || "Active"}</span></td>
                <td>{m.active_loans} / {m.max_books_allowed || 5}</td>
                <td>₹{Number(m.unpaid_fines || 0).toFixed(0)}</td>
                <td style={{ display: "flex", gap: 6 }}>
                  <button className="btn btn-ghost" style={{ padding: "5px 10px" }} onClick={() => viewHistory(m)}>History</button>
                  <button className="btn btn-ghost" style={{ padding: "5px 10px" }} onClick={() => setModalMember(m)}>Edit</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalMember && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={saveMember}>
            <h3 style={{ marginTop: 0 }}>{modalMember.member_id ? "Edit Member" : "Register Member"}</h3>
            <div className="field"><label>Full Name *</label><input name="full_name" className="input" defaultValue={modalMember.full_name || ""} required /></div>
            <div className="field"><label>Email</label><input name="email" className="input" defaultValue={modalMember.email || ""} /></div>
            <div className="field"><label>Phone</label><input name="phone" className="input" defaultValue={modalMember.phone || ""} /></div>
            <div className="field"><label>Address</label><input name="address" className="input" defaultValue={modalMember.address || ""} /></div>
            <div className="grid-2">
              <div className="field">
                <label>Tier</label>
                <select name="membership_tier" className="select" defaultValue={modalMember.membership_tier || "Student"}>
                  <option>Student</option><option>Faculty</option><option>Staff</option><option>Public</option>
                </select>
              </div>
              <div className="field">
                <label>Account Status</label>
                <select name="account_status" className="select" defaultValue={modalMember.account_status || "Active"}>
                  <option>Active</option><option>Suspended</option><option>Expired</option>
                </select>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setModalMember(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </div>
      )}

      {historyData && (
        <div className="modal-backdrop" onClick={() => setHistoryData(null)}>
          <div className="modal" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>History & Recommendations — {historyData.member.full_name}</h3>
            <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Loan History</div>
            {historyData.hist.map((h) => (
              <div key={h.transaction_id} style={{ padding: "6px 0", borderBottom: "1px solid var(--border)", fontSize: 12.5 }}>
                #{h.transaction_id} • <strong>{h.title}</strong> • Due {String(h.due_date).slice(0, 10)} • <span className="badge badge-blue">{h.status}</span>
              </div>
            ))}
            <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 14, marginBottom: 6 }}>Recommended Next Reads</div>
            {historyData.recs.map((r) => (
              <div key={r.book_id} style={{ fontSize: 12.5, padding: "4px 0" }}>
                • <strong>{r.title}</strong> ({r.category}) — <span style={{ color: "var(--text-muted)" }}>{r.match_reason}</span>
              </div>
            ))}
            <div style={{ marginTop: 14, textAlign: "right" }}><button className="btn btn-primary" onClick={() => setHistoryData(null)}>Close</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

function CirculationPanel({ notify }) {
  const [books, setBooks] = useState([]);
  const [members, setMembers] = useState([]);
  const [activeTxns, setActiveTxns] = useState([]);
  const [bookId, setBookId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [days, setDays] = useState(14);

  const load = async () => {
    try {
      const [bRes, mRes, tRes] = await Promise.all([
        apiFetch("/api/books?page_size=200"),
        apiFetch("/api/members"),
        apiFetch("/api/transactions/active"),
      ]);
      setBooks(bRes.items || []);
      setMembers(mRes || []);
      setActiveTxns(tRes || []);
    } catch (e) { notify(e.message, true); }
  };

  useEffect(() => { load(); }, []);

  const issue = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch("/api/transactions/issue", {
        method: "POST",
        body: JSON.stringify({ book_id: Number(bookId), member_id: Number(memberId), days_to_due: Number(days) }),
      });
      notify(`Issued '${res.book_title}' to ${res.member_name}`);
      load();
    } catch (err) { notify(err.message, true); }
  };

  const ret = async (tid, condition = "Good") => {
    try {
      const res = await apiFetch(`/api/transactions/${tid}/return`, {
        method: "POST",
        body: JSON.stringify({ condition }),
      });
      notify(`Returned '${res.book_title}'${res.fine_amount > 0 ? ` (Fine assessed: ₹${res.fine_amount})` : ""}`);
      load();
    } catch (err) { notify(err.message, true); }
  };

  const renew = async (tid) => {
    try {
      const res = await apiFetch(`/api/transactions/${tid}/renew`, {
        method: "POST",
        body: JSON.stringify({ extra_days: 14 }),
      });
      notify(`Renewed until ${res.new_due_date.slice(0, 10)}`);
      load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div className="grid-2" style={{ alignItems: "start" }}>
      <form className="card" onSubmit={issue}>
        <h3 style={{ marginTop: 0 }}>Issue Book (Poka-Yoke Desk)</h3>
        <div className="field">
          <label>Select Member</label>
          <select className="select" value={memberId} onChange={(e) => setMemberId(e.target.value)} required>
            <option value="">-- Choose Member --</option>
            {members.map((m) => <option key={m.member_id} value={m.member_id}>#{m.member_id} - {m.full_name} ({m.active_loans}/{m.max_books_allowed})</option>)}
          </select>
        </div>
        <div className="field">
          <label>Select Book</label>
          <select className="select" value={bookId} onChange={(e) => setBookId(e.target.value)} required>
            <option value="">-- Choose Book --</option>
            {books.map((b) => <option key={b.book_id} value={b.book_id}>#{b.book_id} - {b.title} ({b.available_copies}/{b.total_copies} avail)</option>)}
          </select>
        </div>
        <div className="field">
          <label>Loan Duration (Days)</label>
          <div style={{ display: "flex", gap: 6 }}>
            {[7, 14, 21, 30].map((d) => (
              <button key={d} type="button" className={`btn ${days === d ? "btn-primary" : "btn-ghost"}`} onClick={() => setDays(d)}>{d}d</button>
            ))}
            <input type="number" min="1" className="input" style={{ width: 80 }} value={days} onChange={(e) => setDays(Number(e.target.value))} />
          </div>
        </div>
        <button className="btn btn-success" style={{ width: "100%", justifyContent: "center" }}>Confirm & Issue Book</button>
      </form>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Active & Overdue Loans ({activeTxns.length})</h3>
        {activeTxns.map((t) => (
          <div key={t.transaction_id} style={{ padding: "10px 0", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>{t.title}</div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                #{t.transaction_id} • {t.full_name} • Due {String(t.due_date).slice(0, 10)}{" "}
                <span className={`badge ${t.status === "Overdue" ? "badge-red" : "badge-green"}`}>{t.status}</span>
              </div>
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              <button className="btn btn-ghost" style={{ padding: "5px 9px" }} onClick={() => renew(t.transaction_id)}><RefreshCw size={13} /> Renew</button>
              <button className="btn btn-primary" style={{ padding: "5px 9px" }} onClick={() => ret(t.transaction_id, "Good")}>Return</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function FinesReservationsPanel({ notify }) {
  const [fines, setFines] = useState([]);
  const [reservations, setReservations] = useState([]);

  const load = async () => {
    try {
      const [f, r] = await Promise.all([apiFetch("/api/fines"), apiFetch("/api/reservations")]);
      setFines(f); setReservations(r);
    } catch (e) { notify(e.message, true); }
  };
  useEffect(() => { load(); }, []);

  const payFine = async (id) => {
    try { await apiFetch(`/api/fines/${id}/pay`, { method: "POST", body: JSON.stringify({}) }); notify("Fine collected"); load(); }
    catch (e) { notify(e.message, true); }
  };

  return (
    <div className="grid-2">
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Fines Ledger</h3>
        {fines.length === 0 ? <div style={{ color: "var(--text-muted)", fontSize: 13 }}>No fines recorded.</div> : fines.map((f) => (
          <div key={f.fine_id} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>{f.member_name} — ₹{f.amount}</div>
              <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{f.book_title} • {f.reason}</div>
            </div>
            {f.status === "Unpaid" ? <button className="btn btn-success" onClick={() => payFine(f.fine_id)}>Collect</button> : <span className="badge badge-green">{f.status}</span>}
          </div>
        ))}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Book Reservations & Waitlist</h3>
        {reservations.length === 0 ? <div style={{ color: "var(--text-muted)", fontSize: 13 }}>No active reservations.</div> : reservations.map((r) => (
          <div key={r.reservation_id} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>{r.book_title}</div>
              <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{r.member_name}</div>
            </div>
            <span className="badge badge-blue">{r.status}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StakeholdersPanel({ notify }) {
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({});
  const [role, setRole] = useState("All Roles");

  const load = async (r = role) => {
    try {
      const [list, st] = await Promise.all([
        apiFetch(`/api/stakeholders?role=${encodeURIComponent(r)}`),
        apiFetch("/api/stakeholders/stats"),
      ]);
      setRows(list); setStats(st);
    } catch (e) { notify(e.message, true); }
  };
  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="grid-4">
        <div className="card"><div className="kpi-label">Total Stakeholders</div><div className="kpi-value">{stats.total_stakeholders || 0}</div></div>
        <div className="card"><div className="kpi-label">Students</div><div className="kpi-value">{stats.total_students || 0}</div></div>
        <div className="card"><div className="kpi-label">Faculty</div><div className="kpi-value">{stats.total_faculty || 0}</div></div>
        <div className="card"><div className="kpi-label">Librarians & Staff</div><div className="kpi-value">{stats.total_librarians_staff || 0}</div></div>
      </div>

      <div className="toolbar">
        <select className="select" value={role} onChange={(e) => { setRole(e.target.value); load(e.target.value); }}>
          <option>All Roles</option><option>Admin</option><option>Librarian</option><option>Student</option>
          <option>Faculty</option><option>Library Staff</option><option>Supplier</option><option>Other</option>
        </select>
      </div>

      <div className="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Name</th><th>Role</th><th>Email</th><th>Contact</th><th>Notes</th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.stakeholder_id}>
                <td>#{s.stakeholder_id}</td>
                <td><strong>{s.full_name}</strong></td>
                <td><span className="badge badge-blue">{s.stakeholder_type}</span></td>
                <td>{s.email || "-"}</td>
                <td>{s.contact_number || "-"}</td>
                <td>{s.notes || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SaaSAdminPanel({ user, notify }) {
  const [plans, setPlans] = useState({});
  const [overview, setOverview] = useState(null);
  const [branches, setBranches] = useState([]);
  const [logs, setLogs] = useState([]);

  const load = async () => {
    try {
      const [p, b] = await Promise.all([apiFetch("/api/saas/plans"), apiFetch("/api/saas/branches")]);
      setPlans(p); setBranches(b);
      if (user.role === "SuperAdmin") {
        setOverview(await apiFetch("/api/saas/overview"));
      }
      if (["SuperAdmin", "Admin"].includes(user.role)) {
        setLogs(await apiFetch("/api/audit-logs"));
      }
    } catch (e) { notify(e.message, true); }
  };
  useEffect(() => { load(); }, []);

  const backupNow = async () => {
    try {
      const res = await apiFetch("/api/system/backup", { method: "POST" });
      notify(`Backup saved: ${res.backup_path}`);
      load();
    } catch (e) { notify(e.message, true); }
  };

  return (
    <div>
      {overview && (
        <div className="grid-3">
          <div className="card"><div className="kpi-label">Active SaaS Tenants</div><div className="kpi-value">{overview.active_tenants}</div></div>
          <div className="card"><div className="kpi-label">Monthly Recurring Revenue (MRR)</div><div className="kpi-value">₹{overview.mrr_inr.toLocaleString()}</div></div>
          <div className="card"><div className="kpi-label">Annualized Run Rate (ARR)</div><div className="kpi-value">₹{overview.arr_inr.toLocaleString()}</div></div>
        </div>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="toolbar" style={{ marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>SaaS Subscription Tiers</h3>
          <button className="btn btn-primary" onClick={backupNow}><Database size={15} /> Create Online DB Backup</button>
        </div>
        <div className="grid-4" style={{ marginBottom: 0 }}>
          {Object.entries(plans).map(([key, p]) => (
            <div key={key} className="card" style={{ background: "var(--surface-alt)" }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{key}</div>
              <div style={{ fontSize: 22, fontWeight: 800, margin: "6px 0" }}>₹{p.monthly_price_inr}<span style={{ fontSize: 12, fontWeight: 400 }}>/mo</span></div>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{p.max_books.toLocaleString()} books • {p.max_members.toLocaleString()} members • {p.max_branches} branch(es)</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Library Branches ({branches.length})</h3>
          {branches.map((b) => (
            <div key={b.branch_id} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
              <strong>{b.name}</strong> <span className="badge badge-blue">{b.code}</span>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{b.address || "Main Campus"}</div>
            </div>
          ))}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Security & Audit Trail</h3>
          <div style={{ maxHeight: 260, overflowY: "auto" }}>
            {logs.slice(0, 20).map((l) => (
              <div key={l.log_id} style={{ fontSize: 12, padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
                <strong>{l.username}</strong> • <span className="badge badge-blue">{l.action}</span> • {l.details}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
