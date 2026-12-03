import React, { useEffect, useMemo, useState } from "react";
import {
  BookOpen, Users, ArrowLeftRight, BarChart3, ShieldCheck,
  Building2, Wallet, Sun, Moon, LogOut, Menu, Plus, Search,
  Download, Upload, QrCode, RefreshCw, Bell, Database, Command, X
} from "lucide-react";
import { apiFetch, getToken, setToken } from "./api";
import { CirculationTrendChart, FineDonutChart } from "./components/Charts";

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [tab, setTab] = useState("dashboard");
  const [theme, setTheme] = useState(() => localStorage.getItem("lms_theme") || "light");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("lms_theme", theme);
  }, [theme]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
      <div className={`sidebar-backdrop ${sidebarOpen ? "open" : ""}`} onClick={() => setSidebarOpen(false)} />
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
          <button className="nav-item" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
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
            <button className="cmd-trigger" onClick={() => setCmdOpen(true)}>
              <Command size={14} /> Quick Jump <kbd>Ctrl+K</kbd>
            </button>
            <span className="badge badge-blue">{user.role}</span>
            <span style={{ fontSize: 12.5, color: "var(--text-muted)" }}>Tenant #{user.institution_id}</span>
          </div>
        </header>

        <main className="content">
          {tab === "dashboard" && <DashboardPanel notify={notify} onNavigate={setTab} />}
          {tab === "books" && <BooksPanel notify={notify} />}
          {tab === "members" && <MembersPanel notify={notify} />}
          {tab === "circulation" && <CirculationPanel notify={notify} />}
          {tab === "fines" && <FinesReservationsPanel notify={notify} />}
          {tab === "stakeholders" && <StakeholdersPanel notify={notify} />}
          {tab === "saas" && <SaaSAdminPanel user={user} notify={notify} />}
        </main>
      </div>

      {cmdOpen && (
        <CommandPalette
          navItems={navItems}
          onSelect={(id) => { setTab(id); setCmdOpen(false); }}
          onClose={() => setCmdOpen(false)}
        />
      )}
      {toast && <div className={`toast ${toast.isErr ? "err" : "ok"}`}>{toast.msg}</div>}
    </div>
  );
}

function CommandPalette({ navItems, onSelect, onClose }) {
  const [query, setQuery] = useState("");
  const filtered = navItems.filter((n) => n.label.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <strong>Quick Navigation (Ctrl+K)</strong>
          <button className="btn btn-ghost" style={{ padding: 4 }} onClick={onClose}><X size={15} /></button>
        </div>
        <input
          autoFocus
          className="input"
          style={{ width: "100%", marginBottom: 12 }}
          placeholder="Type module name (e.g. Fines, Books, SaaS)..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {filtered.map((n) => (
          <button
            key={n.id}
            className="btn btn-ghost"
            style={{ width: "100%", justifyContent: "flex-start", marginBottom: 6 }}
            onClick={() => onSelect(n.id)}
          >
            <n.icon size={15} /> {n.label}
          </button>
        ))}
      </div>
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

function DashboardPanel({ notify, onNavigate }) {
  const [data, setData] = useState(null);
  const [insights, setInsights] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const load = async () => {
    try {
      const [ov, ins, notifs] = await Promise.all([
        apiFetch("/api/analytics/overview"),
        apiFetch("/api/analytics/insights"),
        apiFetch("/api/notifications"),
      ]);
      setData(ov);
      setInsights(ins);
      setNotifications(notifs || []);
    } catch (e) { notify(e.message, true); }
  };

  useEffect(() => { load(); }, []);

  const queueAlerts = async () => {
    try {
      const res = await apiFetch("/api/notifications/queue-reminders", { method: "POST" });
      notify(`Queued ${res.queued_count} reminder notifications`);
      load();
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
        <div className="card card-hover" onClick={() => onNavigate("books")}>
          <div className="kpi-label">Catalog Titles & Copies</div>
          <div className="kpi-value">{s.total_titles} <span style={{ fontSize: 15, color: "var(--text-muted)" }}>/ {s.total_copies}</span></div>
          <div className="kpi-sub">{s.available_copies} copies currently available</div>
        </div>
        <div className="card card-hover" onClick={() => onNavigate("circulation")}>
          <div className="kpi-label">Active Circulation</div>
          <div className="kpi-value">{s.currently_issued}</div>
          <div className="kpi-sub" style={{ color: s.overdue_books > 0 ? "var(--danger)" : "var(--success)" }}>{s.overdue_books} overdue loans</div>
        </div>
        <div className="card card-hover" onClick={() => onNavigate("members")}>
          <div className="kpi-label">Registered Members</div>
          <div className="kpi-value">{s.total_members}</div>
          <div className="kpi-sub">{s.active_members} active • {s.active_reservations} reservations</div>
        </div>
        <div className="card card-hover" onClick={() => onNavigate("fines")}>
          <div className="kpi-label">Fine Revenue</div>
          <div className="kpi-value">₹{Number(f.total_collected || 0).toFixed(0)}</div>
          <div className="kpi-sub">₹{Number(f.total_outstanding || 0).toFixed(0)} outstanding ({f.open_fines_count} open)</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: 15 }}>Monthly Circulation Trend</h3>
          <CirculationTrendChart trends={data.monthly_trends} />
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: 15 }}>Fine Revenue Breakdown</h3>
          <FineDonutChart fines={f} />
          <div style={{ marginTop: 14, fontSize: 12.5, fontWeight: 700 }}>Top Circulated Books</div>
          {data.top_books.slice(0, 4).map((b) => (
            <div key={b.book_id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, padding: "4px 0", borderBottom: "1px solid var(--border)" }}>
              <span>{b.title}</span>
              <span className="badge badge-blue">{b.borrow_count} loans</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: 15 }}>Category Inventory Distribution</h3>
          {data.categories.map((c) => {
            const pct = c.total_copies > 0 ? Math.round(((c.total_copies - c.available_copies) / c.total_copies) * 100) : 0;
            return (
              <div key={c.category} className="bar-row">
                <div style={{ width: 140, fontWeight: 600 }}>{c.category}</div>
                <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(8, 100 - pct)}%` }} /></div>
                <div style={{ width: 90, textAlign: "right", color: "var(--text-muted)" }}>{c.available_copies}/{c.total_copies} avail</div>
              </div>
            );
          })}
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0, fontSize: 15 }}>Reorder Alerts & Queued Notifications</h3>
          {insights.map((ins) => (
            <div key={ins.book_id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: "1px solid var(--border)" }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{ins.title}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{ins.available_copies}/{ins.total_copies} avail • {ins.utilization_pct}% utilized</div>
              </div>
              <span className={`badge ${ins.available_copies === 0 ? "badge-red" : "badge-amber"}`}>{ins.recommendation}</span>
            </div>
          ))}
          <div style={{ marginTop: 12, fontSize: 12.5, fontWeight: 700 }}>Recent Alerts ({notifications.length})</div>
          {notifications.slice(0, 3).map((n) => (
            <div key={n.notification_id} style={{ fontSize: 12, padding: "5px 0", color: "var(--text-muted)" }}>
              <span className="badge badge-amber" style={{ marginRight: 6 }}>{n.status}</span>{n.subject}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BooksPanel({ notify }) {
  const [books, setBooks] = useState([]);
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [stockFilter, setStockFilter] = useState("All");
  const [smartMode, setSmartMode] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 8;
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
        const res = await apiFetch(`/api/books?q=${encodeURIComponent(query)}&page_size=200`);
        setBooks(res.items || []);
      }
      setPage(1);
    } catch (e) { notify(e.message, true); }
  };

  useEffect(() => { load(); }, []);

  const categories = useMemo(() => ["All", ...new Set(books.map((b) => b.category).filter(Boolean))], [books]);
  const filtered = useMemo(() => books.filter((b) => {
    if (catFilter !== "All" && b.category !== catFilter) return false;
    if (stockFilter === "In Stock" && b.available_copies <= 0) return false;
    if (stockFilter === "Out of Stock" && b.available_copies > 0) return false;
    return true;
  }), [books, catFilter, stockFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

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
          <input className="input" style={{ width: 230 }} placeholder="Search title, author, ISBN, typo..." value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="select" value={catFilter} onChange={(e) => { setCatFilter(e.target.value); setPage(1); }}>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="select" value={stockFilter} onChange={(e) => { setStockFilter(e.target.value); setPage(1); }}>
            <option>All</option><option>In Stock</option><option>Out of Stock</option>
          </select>
          <label style={{ fontSize: 12.5, display: "flex", alignItems: "center", gap: 5 }}>
            <input type="checkbox" checked={smartMode} onChange={(e) => setSmartMode(e.target.checked)} />
            AI Search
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
            <tr><th>ID</th><th>Title</th><th>Author</th><th>Category</th><th>Rack</th><th>Stock</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {paged.map((b) => (
              <tr key={b.book_id}>
                <td>#{b.book_id}</td>
                <td><strong>{b.title}</strong><div style={{ fontSize: 11, color: "var(--text-muted)" }}>{b.isbn}</div></td>
                <td>{b.author}</td>
                <td>{b.category || "-"}</td>
                <td><span className="badge badge-slate">{b.rack_location || "-"}</span></td>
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

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 12, fontSize: 12.5, color: "var(--text-muted)" }}>
        <span>Showing {paged.length} of {filtered.length} books</span>
        <div style={{ display: "flex", gap: 6 }}>
          <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
          <span style={{ padding: "8px 10px" }}>Page {page} / {totalPages}</span>
          <button className="btn btn-ghost" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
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
            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>{qrBook.title} ({qrBook.rack_location || "General"})</p>
            <img src={qrUrl} alt="Book QR Code" style={{ width: 200, height: 200, borderRadius: 8 }} />
            <div style={{ marginTop: 14, display: "flex", gap: 8, justifyContent: "center" }}>
              <a className="btn btn-success" href={qrUrl} download={`qr_book_${qrBook.book_id}.png`}><Download size={14} /> Download PNG</a>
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
  const [tierFilter, setTierFilter] = useState("All");
  const [modalMember, setModalMember] = useState(null);
  const [historyData, setHistoryData] = useState(null);

  const load = async () => {
    try { setMembers(await apiFetch("/api/members")); } catch (e) { notify(e.message, true); }
  };
  useEffect(() => { load(); }, []);

  const filtered = members.filter((m) => tierFilter === "All" || (m.membership_tier || "Student") === tierFilter);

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
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <select className="select" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
            <option>All</option><option>Student</option><option>Faculty</option><option>Staff</option><option>Public</option>
          </select>
          <span style={{ fontSize: 13, color: "var(--text-muted)" }}>{filtered.length} members</span>
        </div>
        <button className="btn btn-success" onClick={() => setModalMember({})}><Plus size={15} /> Register Member</button>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Code</th><th>Name</th><th>Tier</th><th>Status</th><th>Active Loans</th><th>Unpaid Fines</th><th>Actions</th></tr></thead>
          <tbody>
            {filtered.map((m) => (
              <tr key={m.member_id}>
                <td>{m.member_code || `#${m.member_id}`}</td>
                <td><strong>{m.full_name}</strong><div style={{ fontSize: 11, color: "var(--text-muted)" }}>{m.email || m.phone || "-"}</div></td>
                <td><span className="badge badge-blue">{m.membership_tier || "Student"}</span></td>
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
            {historyData.hist.length === 0 ? <div style={{ fontSize: 12.5, color: "var(--text-muted)" }}>No loan history yet.</div> : historyData.hist.map((h) => (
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
  const [statusFilter, setStatusFilter] = useState("All");
  const [bookId, setBookId] = useState("");
  const [memberId, setMemberId] = useState("");
  const [days, setDays] = useState(14);
  const [returnModal, setReturnModal] = useState(null);
  const [returnCond, setReturnCond] = useState("Good");
  const [returnNotes, setReturnNotes] = useState("");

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

  const selectedBook = books.find((b) => String(b.book_id) === String(bookId));
  const outOfStock = selectedBook && selectedBook.available_copies <= 0;
  const shownTxns = activeTxns.filter((t) => statusFilter === "All" || t.status === statusFilter);

  const issue = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch("/api/transactions/issue", {
        method: "POST",
        body: JSON.stringify({ book_id: Number(bookId), member_id: Number(memberId), days_to_due: Number(days) }),
      });
      notify(`Issued '${res.book_title}' to ${res.member_name}`);
      setBookId("");
      load();
    } catch (err) { notify(err.message, true); }
  };

  const confirmReturn = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch(`/api/transactions/${returnModal.transaction_id}/return`, {
        method: "POST",
        body: JSON.stringify({ condition: returnCond, notes: returnNotes }),
      });
      notify(`Returned '${res.book_title}'${res.fine_amount > 0 ? ` (Fine: ₹${res.fine_amount})` : ""}`);
      setReturnModal(null);
      setReturnNotes("");
      setReturnCond("Good");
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
        {selectedBook && (
          <div className="stock-preview">
            <div style={{ fontWeight: 700, fontSize: 13 }}>{selectedBook.title}</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
              Total: {selectedBook.total_copies} • Available: {selectedBook.available_copies} • Rack: {selectedBook.rack_location || "-"}
            </div>
            <div style={{ marginTop: 6 }}>
              <span className={`badge ${outOfStock ? "badge-red" : "badge-green"}`}>
                {outOfStock ? "Out of Stock — Issue Locked (Poka-Yoke)" : "In Stock — Ready to Issue"}
              </span>
            </div>
          </div>
        )}
        <div className="field">
          <label>Loan Duration (Days)</label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {[7, 14, 21, 30].map((d) => (
              <button key={d} type="button" className={`btn ${days === d ? "btn-primary" : "btn-ghost"}`} onClick={() => setDays(d)}>{d}d</button>
            ))}
            <input type="number" min="1" className="input" style={{ width: 80 }} value={days} onChange={(e) => setDays(Number(e.target.value))} />
          </div>
        </div>
        <button className="btn btn-success" style={{ width: "100%", justifyContent: "center" }} disabled={outOfStock}>
          {outOfStock ? "Unavailable (0 Copies)" : "Confirm & Issue Book"}
        </button>
      </form>

      <div className="card">
        <div className="toolbar" style={{ marginBottom: 10 }}>
          <h3 style={{ margin: 0 }}>Active & Overdue Loans ({shownTxns.length})</h3>
          <select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option>All</option><option>Issued</option><option>Overdue</option>
          </select>
        </div>
        {shownTxns.map((t) => (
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
              <button className="btn btn-primary" style={{ padding: "5px 9px" }} onClick={() => setReturnModal(t)}>Return</button>
            </div>
          </div>
        ))}
      </div>

      {returnModal && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={confirmReturn}>
            <h3 style={{ marginTop: 0 }}>Return Book — Txn #{returnModal.transaction_id}</h3>
            <p style={{ fontSize: 13, color: "var(--text-muted)" }}>{returnModal.title} • {returnModal.full_name}</p>
            <div className="field">
              <label>Condition on Return</label>
              <select className="select" value={returnCond} onChange={(e) => setReturnCond(e.target.value)}>
                <option>Good</option><option>Fair</option><option>Damaged</option><option>Lost</option>
              </select>
            </div>
            <div className="field">
              <label>Notes (Optional)</label>
              <input className="input" value={returnNotes} onChange={(e) => setReturnNotes(e.target.value)} placeholder="e.g. Spine intact" />
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setReturnModal(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Confirm Return</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function FinesReservationsPanel({ notify }) {
  const [fines, setFines] = useState([]);
  const [summary, setSummary] = useState({});
  const [reservations, setReservations] = useState([]);
  const [books, setBooks] = useState([]);
  const [members, setMembers] = useState([]);
  const [showNewRes, setShowNewRes] = useState(false);

  const load = async () => {
    try {
      const [f, fs, r, bRes, mRes] = await Promise.all([
        apiFetch("/api/fines"),
        apiFetch("/api/fines/summary"),
        apiFetch("/api/reservations"),
        apiFetch("/api/books?page_size=200"),
        apiFetch("/api/members"),
      ]);
      setFines(f); setSummary(fs); setReservations(r);
      setBooks(bRes.items || []); setMembers(mRes || []);
    } catch (e) { notify(e.message, true); }
  };
  useEffect(() => { load(); }, []);

  const payFine = async (id) => {
    try { await apiFetch(`/api/fines/${id}/pay`, { method: "POST", body: JSON.stringify({}) }); notify("Fine settled"); load(); }
    catch (e) { notify(e.message, true); }
  };

  const waiveFine = async (id) => {
    try { await apiFetch(`/api/fines/${id}/waive`, { method: "POST" }); notify("Fine waived"); load(); }
    catch (e) { notify(e.message, true); }
  };

  const cancelRes = async (id) => {
    try { await apiFetch(`/api/reservations/${id}/cancel`, { method: "POST" }); notify("Reservation cancelled"); load(); }
    catch (e) { notify(e.message, true); }
  };

  const createRes = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    try {
      await apiFetch("/api/reservations", {
        method: "POST",
        body: JSON.stringify({ book_id: Number(form.get("book_id")), member_id: Number(form.get("member_id")) }),
      });
      notify("Reservation created");
      setShowNewRes(false);
      load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div>
      <div className="grid-3">
        <div className="card"><div className="kpi-label">Total Fines Assessed</div><div className="kpi-value">₹{Number(summary.total_assessed || 0).toFixed(0)}</div></div>
        <div className="card"><div className="kpi-label">Collected Revenue</div><div className="kpi-value" style={{ color: "var(--success)" }}>₹{Number(summary.total_collected || 0).toFixed(0)}</div></div>
        <div className="card"><div className="kpi-label">Outstanding Balance</div><div className="kpi-value" style={{ color: "var(--danger)" }}>₹{Number(summary.total_outstanding || 0).toFixed(0)}</div></div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Fines Ledger ({fines.length})</h3>
          {fines.length === 0 ? <div style={{ color: "var(--text-muted)", fontSize: 13 }}>No fines recorded.</div> : fines.map((f) => (
            <div key={f.fine_id} style={{ padding: "10px 0", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{f.member_name} — ₹{f.amount} (Paid ₹{f.paid_amount})</div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{f.book_title} • {f.reason}</div>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                {["Unpaid", "Partial"].includes(f.status) ? (
                  <>
                    <button className="btn btn-success" style={{ padding: "5px 10px" }} onClick={() => payFine(f.fine_id)}>Pay Balance</button>
                    <button className="btn btn-ghost" style={{ padding: "5px 10px" }} onClick={() => waiveFine(f.fine_id)}>Waive</button>
                  </>
                ) : (
                  <span className="badge badge-green">{f.status}</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="card">
          <div className="toolbar" style={{ marginBottom: 10 }}>
            <h3 style={{ margin: 0 }}>Reservations & Waitlist ({reservations.length})</h3>
            <button className="btn btn-primary" onClick={() => setShowNewRes(true)}><Plus size={14} /> New Reservation</button>
          </div>
          {reservations.length === 0 ? <div style={{ color: "var(--text-muted)", fontSize: 13 }}>No reservations.</div> : reservations.map((r) => (
            <div key={r.reservation_id} style={{ padding: "10px 0", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{r.book_title}</div>
                <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{r.member_name} • <span className={`badge ${r.status === "Ready" ? "badge-green" : "badge-blue"}`}>{r.status}</span></div>
              </div>
              {["Pending", "Ready"].includes(r.status) && (
                <button className="btn btn-danger" style={{ padding: "5px 10px" }} onClick={() => cancelRes(r.reservation_id)}>Cancel</button>
              )}
            </div>
          ))}
        </div>
      </div>

      {showNewRes && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={createRes}>
            <h3 style={{ marginTop: 0 }}>Create Book Reservation</h3>
            <div className="field">
              <label>Member</label>
              <select name="member_id" className="select" required>
                {members.map((m) => <option key={m.member_id} value={m.member_id}>{m.full_name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Book</label>
              <select name="book_id" className="select" required>
                {books.map((b) => <option key={b.book_id} value={b.book_id}>{b.title} ({b.available_copies} avail)</option>)}
              </select>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setShowNewRes(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Reserve</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function StakeholdersPanel({ notify }) {
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState({});
  const [members, setMembers] = useState([]);
  const [role, setRole] = useState("All Roles");
  const [q, setQ] = useState("");
  const [modalItem, setModalItem] = useState(null);

  const load = async (r = role, query = q) => {
    try {
      const [list, st, mems] = await Promise.all([
        apiFetch(`/api/stakeholders?role=${encodeURIComponent(r)}&q=${encodeURIComponent(query)}`),
        apiFetch("/api/stakeholders/stats"),
        apiFetch("/api/members"),
      ]);
      setRows(list); setStats(st); setMembers(mems || []);
    } catch (e) { notify(e.message, true); }
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    const mid = form.get("member_id");
    const payload = {
      full_name: form.get("full_name"),
      email: form.get("email"),
      contact_number: form.get("contact_number"),
      address: form.get("address"),
      stakeholder_type: form.get("stakeholder_type"),
      notes: form.get("notes"),
      member_id: mid ? Number(mid) : null,
    };
    try {
      if (modalItem.stakeholder_id) {
        await apiFetch(`/api/stakeholders/${modalItem.stakeholder_id}`, { method: "PUT", body: JSON.stringify(payload) });
        notify("Stakeholder updated");
      } else {
        await apiFetch("/api/stakeholders", { method: "POST", body: JSON.stringify(payload) });
        notify("Stakeholder added");
      }
      setModalItem(null);
      load();
    } catch (err) { notify(err.message, true); }
  };

  const remove = async (id) => {
    try { await apiFetch(`/api/stakeholders/${id}`, { method: "DELETE" }); notify("Stakeholder deleted"); load(); }
    catch (err) { notify(err.message, true); }
  };

  return (
    <div>
      <div className="grid-4">
        <div className="card card-hover" onClick={() => { setRole("All Roles"); load("All Roles", q); }}><div className="kpi-label">Total Stakeholders</div><div className="kpi-value">{stats.total_stakeholders || 0}</div></div>
        <div className="card card-hover" onClick={() => { setRole("Student"); load("Student", q); }}><div className="kpi-label">Students</div><div className="kpi-value">{stats.total_students || 0}</div></div>
        <div className="card card-hover" onClick={() => { setRole("Faculty"); load("Faculty", q); }}><div className="kpi-label">Faculty</div><div className="kpi-value">{stats.total_faculty || 0}</div></div>
        <div className="card card-hover" onClick={() => { setRole("Librarians & Staff"); load("Librarians & Staff", q); }}><div className="kpi-label">Librarians & Staff</div><div className="kpi-value">{stats.total_librarians_staff || 0}</div></div>
      </div>

      <div className="toolbar">
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input className="input" placeholder="Search name, email, contact..." value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="select" value={role} onChange={(e) => { setRole(e.target.value); load(e.target.value, q); }}>
            <option>All Roles</option><option>Admin</option><option>Librarian</option><option>Student</option>
            <option>Faculty</option><option>Library Staff</option><option>Supplier</option><option>Other</option><option>Librarians & Staff</option>
          </select>
          <button className="btn btn-primary" onClick={() => load(role, q)}><Search size={14} /> Search</button>
        </div>
        <button className="btn btn-success" onClick={() => setModalItem({})}><Plus size={15} /> Add Stakeholder</button>
      </div>

      <div className="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>Name</th><th>Role</th><th>Email</th><th>Contact</th><th>Notes</th><th>Actions</th></tr></thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.stakeholder_id}>
                <td>#{s.stakeholder_id}</td>
                <td><strong>{s.full_name}</strong></td>
                <td><span className="badge badge-blue">{s.stakeholder_type}</span></td>
                <td>{s.email || "-"}</td>
                <td>{s.contact_number || "-"}</td>
                <td>{s.notes || "-"}</td>
                <td style={{ display: "flex", gap: 6 }}>
                  <button className="btn btn-ghost" style={{ padding: "5px 10px" }} onClick={() => setModalItem(s)}>Edit</button>
                  <button className="btn btn-danger" style={{ padding: "5px 10px" }} onClick={() => remove(s.stakeholder_id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalItem && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={save}>
            <h3 style={{ marginTop: 0 }}>{modalItem.stakeholder_id ? "Edit Stakeholder" : "Add Stakeholder"}</h3>
            <div className="field"><label>Full Name *</label><input name="full_name" className="input" defaultValue={modalItem.full_name || ""} required /></div>
            <div className="grid-2" style={{ marginBottom: 0 }}>
              <div className="field">
                <label>Role *</label>
                <select name="stakeholder_type" className="select" defaultValue={modalItem.stakeholder_type || "Student"}>
                  <option>Admin</option><option>Librarian</option><option>Student</option><option>Faculty</option><option>Library Staff</option><option>Supplier</option><option>Other</option>
                </select>
              </div>
              <div className="field">
                <label>Linked Member</label>
                <select name="member_id" className="select" defaultValue={modalItem.member_id || ""}>
                  <option value="">None</option>
                  {members.map((m) => <option key={m.member_id} value={m.member_id}>#{m.member_id} - {m.full_name}</option>)}
                </select>
              </div>
            </div>
            <div className="field"><label>Email</label><input name="email" className="input" defaultValue={modalItem.email || ""} /></div>
            <div className="field"><label>Contact Number</label><input name="contact_number" className="input" defaultValue={modalItem.contact_number || ""} /></div>
            <div className="field"><label>Address</label><input name="address" className="input" defaultValue={modalItem.address || ""} /></div>
            <div className="field"><label>Notes</label><input name="notes" className="input" defaultValue={modalItem.notes || ""} /></div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setModalItem(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function SaaSAdminPanel({ user, notify }) {
  const [plans, setPlans] = useState({});
  const [overview, setOverview] = useState(null);
  const [branches, setBranches] = useState([]);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [showAddInst, setShowAddInst] = useState(false);
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);

  const load = async () => {
    try {
      const [p, b] = await Promise.all([apiFetch("/api/saas/plans"), apiFetch("/api/saas/branches")]);
      setPlans(p); setBranches(b);
      if (user.role === "SuperAdmin") setOverview(await apiFetch("/api/saas/overview"));
      if (["SuperAdmin", "Admin"].includes(user.role)) {
        const [uList, aLogs] = await Promise.all([apiFetch("/api/users"), apiFetch("/api/audit-logs")]);
        setUsers(uList); setLogs(aLogs);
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

  const addInst = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await apiFetch("/api/saas/institutions", { method: "POST", body: JSON.stringify({ name: f.get("name"), plan_tier: f.get("plan_tier") }) });
      notify("Tenant onboarded"); setShowAddInst(false); load();
    } catch (err) { notify(err.message, true); }
  };

  const addBranch = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await apiFetch("/api/saas/branches", { method: "POST", body: JSON.stringify({ name: f.get("name"), code: f.get("code"), address: f.get("address") }) });
      notify("Branch added"); setShowAddBranch(false); load();
    } catch (err) { notify(err.message, true); }
  };

  const addUser = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    try {
      await apiFetch("/api/users", {
        method: "POST",
        body: JSON.stringify({ username: f.get("username"), full_name: f.get("full_name"), password: f.get("password"), role: f.get("role"), email: f.get("email") }),
      });
      notify("User account created"); setShowAddUser(false); load();
    } catch (err) { notify(err.message, true); }
  };

  return (
    <div>
      {overview && (
        <>
          <div className="grid-3">
            <div className="card"><div className="kpi-label">Active SaaS Tenants</div><div className="kpi-value">{overview.active_tenants}</div></div>
            <div className="card"><div className="kpi-label">Monthly Recurring Revenue (MRR)</div><div className="kpi-value">₹{overview.mrr_inr.toLocaleString()}</div></div>
            <div className="card"><div className="kpi-label">Annualized Run Rate (ARR)</div><div className="kpi-value">₹{overview.arr_inr.toLocaleString()}</div></div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <div className="toolbar" style={{ marginBottom: 10 }}>
              <h3 style={{ margin: 0 }}>Onboarded Institutions ({overview.tenants.length})</h3>
              <button className="btn btn-success" onClick={() => setShowAddInst(true)}><Plus size={14} /> Onboard Tenant</button>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>ID</th><th>Institution</th><th>Plan</th><th>Monthly</th><th>Branches</th><th>Books</th><th>Status</th></tr></thead>
                <tbody>
                  {overview.tenants.map((t) => (
                    <tr key={t.institution_id}>
                      <td>#{t.institution_id}</td>
                      <td><strong>{t.name}</strong><div style={{ fontSize: 11, color: "var(--text-muted)" }}>{t.slug}</div></td>
                      <td><span className="badge badge-blue">{t.plan_tier}</span></td>
                      <td>₹{t.monthly_price_inr.toLocaleString()}</td>
                      <td>{t.branch_count} / {t.max_branches}</td>
                      <td>{t.book_count} / {t.max_books.toLocaleString()}</td>
                      <td><span className="badge badge-green">{t.subscription_status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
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
          <div className="toolbar" style={{ marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>Library Branches ({branches.length})</h3>
            <button className="btn btn-ghost" onClick={() => setShowAddBranch(true)}><Plus size={14} /> Add Branch</button>
          </div>
          {branches.map((b) => (
            <div key={b.branch_id} style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}>
              <strong>{b.name}</strong> <span className="badge badge-blue">{b.code}</span>
              <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{b.address || "Main Campus"}</div>
            </div>
          ))}
        </div>

        <div className="card">
          <div className="toolbar" style={{ marginBottom: 8 }}>
            <h3 style={{ margin: 0 }}>RBAC Users ({users.length})</h3>
            {["SuperAdmin", "Admin"].includes(user.role) && (
              <button className="btn btn-ghost" onClick={() => setShowAddUser(true)}><Plus size={14} /> Add Staff User</button>
            )}
          </div>
          {users.map((u) => (
            <div key={u.user_id} style={{ padding: "7px 0", borderBottom: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div><strong>{u.full_name}</strong> <span style={{ fontSize: 12, color: "var(--text-muted)" }}>({u.username})</span></div>
              <span className="badge badge-blue">{u.role}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Security & Audit Trail ({logs.length})</h3>
        <div style={{ maxHeight: 260, overflowY: "auto" }}>
          {logs.slice(0, 30).map((l) => (
            <div key={l.log_id} style={{ fontSize: 12, padding: "6px 0", borderBottom: "1px solid var(--border)" }}>
              <span style={{ color: "var(--text-muted)", marginRight: 6 }}>{String(l.created_at).slice(0, 19)}</span>
              <strong>{l.username}</strong> • <span className="badge badge-blue">{l.action}</span> • {l.details}
            </div>
          ))}
        </div>
      </div>

      {showAddInst && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={addInst}>
            <h3 style={{ marginTop: 0 }}>Onboard New Institution</h3>
            <div className="field"><label>Institution Name *</label><input name="name" className="input" required /></div>
            <div className="field">
              <label>Subscription Plan</label>
              <select name="plan_tier" className="select" defaultValue="Standard">
                <option>Starter</option><option>Standard</option><option>Institution</option><option>Enterprise</option>
              </select>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setShowAddInst(false)}>Cancel</button>
              <button type="submit" className="btn btn-success">Create Tenant</button>
            </div>
          </form>
        </div>
      )}

      {showAddBranch && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={addBranch}>
            <h3 style={{ marginTop: 0 }}>Add Library Branch</h3>
            <div className="field"><label>Branch Name *</label><input name="name" className="input" required /></div>
            <div className="field"><label>Code *</label><input name="code" className="input" placeholder="e.g. SCI-04" required /></div>
            <div className="field"><label>Address</label><input name="address" className="input" /></div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setShowAddBranch(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Create Branch</button>
            </div>
          </form>
        </div>
      )}

      {showAddUser && (
        <div className="modal-backdrop">
          <form className="modal" onSubmit={addUser}>
            <h3 style={{ marginTop: 0 }}>Create RBAC User</h3>
            <div className="field"><label>Username *</label><input name="username" className="input" required /></div>
            <div className="field"><label>Full Name *</label><input name="full_name" className="input" required /></div>
            <div className="field"><label>Email</label><input name="email" className="input" /></div>
            <div className="field"><label>Password (min 6 chars) *</label><input name="password" type="password" minLength={6} className="input" required /></div>
            <div className="field">
              <label>Role</label>
              <select name="role" className="select" defaultValue="Librarian">
                <option>Admin</option><option>Librarian</option><option>Staff</option><option>Faculty</option><option>Student</option>
              </select>
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-ghost" onClick={() => setShowAddUser(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Create User</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
