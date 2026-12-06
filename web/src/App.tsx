import React, { useEffect, useState } from "react";
import { Toaster, toast } from "sonner";
import {
  ArrowLeftRight, BarChart3, BookOpen, Building2, ShieldCheck, Users, Wallet, Sparkles
} from "lucide-react";
import { apiFetch, getToken, setToken, useLiveEvents } from "./api/client";
import { Layout, type NavItem } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { BooksPage } from "./pages/BooksPage";
import { MembersPage } from "./pages/MembersPage";
import { CirculationDesk } from "./pages/CirculationDesk";
import { FinesReservationsPage } from "./pages/FinesReservationsPage";
import { StakeholdersPage } from "./pages/StakeholdersPage";
import { SaaSAdminPage } from "./pages/SaaSAdminPage";
import { OpacPortal } from "./pages/OpacPortal";
import type { Branch, NotificationItem, User } from "./types/lms";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [tab, setTab] = useState("dashboard");
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    (localStorage.getItem("lms_theme") as "light" | "dark") || "light"
  );
  const [branches, setBranches] = useState<Branch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [opacPreview, setOpacPreview] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  // Drill-down filters passed from Dashboard charts
  const [booksFilterCat, setBooksFilterCat] = useState("All");
  const [booksFilterStock, setBooksFilterStock] = useState("All");
  const [finesFilterStatus, setFinesFilterStatus] = useState("All");

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    localStorage.setItem("lms_theme", theme);
  }, [theme]);

  useEffect(() => {
    if (!getToken()) {
      setAuthLoading(false);
      return;
    }
    apiFetch<User>("/api/auth/me")
      .then((u) => setUser(u))
      .catch(() => setToken(""))
      .finally(() => setAuthLoading(false));
  }, []);

  const loadMeta = async () => {
    if (!user) return;
    try {
      const br = await apiFetch<Branch[]>("/api/saas/branches");
      setBranches(br || []);
      if (["SuperAdmin", "Admin", "Librarian", "Staff"].includes(user.role)) {
        const notifs = await apiFetch<NotificationItem[]>("/api/notifications");
        setNotifications(notifs || []);
      }
    } catch (_) {}
  };

  useEffect(() => { loadMeta(); }, [user, refreshTick]);

  // Real-time Server-Sent Events live sync across tabs
  useLiveEvents(Boolean(user), (ev) => {
    toast.info(ev.detail || ev.type);
    setRefreshTick((t) => t + 1);
  });

  const logout = () => {
    setToken("");
    setUser(null);
    setOpacPreview(false);
  };

  const queueReminders = async () => {
    try {
      const res = await apiFetch<{ queued_count: number }>("/api/notifications/queue-reminders", { method: "POST" });
      toast.success(`Queued ${res.queued_count} alert(s)`);
      setRefreshTick((t) => t + 1);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-50 dark:bg-slate-950">
        <div className="px-6 py-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow text-sm font-semibold">
          Loading LMS Pro...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Toaster position="bottom-right" richColors />
        <LoginScreen onLogin={(u) => setUser(u)} />
      </>
    );
  }

  const isMemberOnly = user.role === "Student" || user.role === "Faculty";
  const showOpac = isMemberOnly || opacPreview;

  const staffNav: NavItem[] = [
    { id: "dashboard", label: "Dashboard & Analytics", icon: BarChart3 },
    { id: "books", label: "Books & Shelf Map", icon: BookOpen },
    { id: "members", label: "Members & ID Cards", icon: Users },
    { id: "circulation", label: "Issue, Return & Scan", icon: ArrowLeftRight },
    { id: "fines", label: "Fines & Reservations", icon: Wallet },
    { id: "stakeholders", label: "Stakeholders", icon: ShieldCheck },
    { id: "saas", label: "SaaS, Branches & Audit", icon: Building2 },
  ];

  const memberNav: NavItem[] = [
    { id: "opac", label: "Library OPAC Portal", icon: Sparkles },
  ];

  return (
    <>
      <Toaster position="bottom-right" richColors />
      <Layout
        user={user}
        navItems={showOpac ? memberNav : staffNav}
        activeTab={showOpac ? "opac" : tab}
        onSelectTab={(id) => {
          if (id === "books") {
            setBooksFilterCat("All");
            setBooksFilterStock("All");
          }
          if (id === "fines") setFinesFilterStatus("All");
          setTab(id);
        }}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        onLogout={logout}
        branches={branches}
        selectedBranchId={selectedBranchId}
        onSelectBranch={setSelectedBranchId}
        opacPreview={opacPreview}
        onToggleOpacPreview={() => setOpacPreview((v) => !v)}
        notifications={notifications}
        onQueueReminders={queueReminders}
      >
        {showOpac ? (
          <OpacPortal refreshTick={refreshTick} />
        ) : (
          <>
            {tab === "dashboard" && (
              <DashboardPage
                branchId={selectedBranchId}
                refreshTick={refreshTick}
                onNavigate={setTab}
                onDrillToBooks={(cat, stock) => {
                  setBooksFilterCat(cat || "All");
                  setBooksFilterStock(stock || "All");
                  setTab("books");
                }}
                onDrillToFines={(st) => {
                  setFinesFilterStatus(st || "All");
                  setTab("fines");
                }}
              />
            )}
            {tab === "books" && (
              <BooksPage
                branchId={selectedBranchId}
                refreshTick={refreshTick}
                initialCategory={booksFilterCat}
                initialStock={booksFilterStock}
              />
            )}
            {tab === "members" && <MembersPage refreshTick={refreshTick} />}
            {tab === "circulation" && <CirculationDesk branchId={selectedBranchId} refreshTick={refreshTick} />}
            {tab === "fines" && <FinesReservationsPage refreshTick={refreshTick} initialStatus={finesFilterStatus} />}
            {tab === "stakeholders" && <StakeholdersPage refreshTick={refreshTick} />}
            {tab === "saas" && <SaaSAdminPage user={user} refreshTick={refreshTick} onBranchChange={loadMeta} />}
          </>
        )}
      </Layout>
    </>
  );
}

function LoginScreen({ onLogin }: { onLogin: (u: User) => void }) {
  const [username, setUsername] = useState("superadmin");
  const [password, setPassword] = useState("Admin@123");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiFetch<{ access_token: string; user: User }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      setToken(res.access_token);
      onLogin(res.user);
      toast.success(`Signed in as ${res.user.full_name} (${res.user.role})`);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center p-4 bg-gradient-to-br from-slate-100 via-blue-50 to-emerald-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 shadow-2xl space-y-5"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-500 grid place-items-center font-extrabold text-white shadow">
            L
          </div>
          <div>
            <h1 className="font-bold text-lg">LMS Pro SaaS</h1>
            <p className="text-xs text-slate-500">Industrial Library Operations & OPAC Platform</p>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-slate-500">Username</label>
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-500">Password</label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 disabled:opacity-50 cursor-pointer transition"
        >
          {busy ? "Authenticating..." : "Sign In"}
        </button>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="text-[11px] font-semibold text-slate-500 uppercase">Quick Role Switch (Demo Accounts)</div>
          <div className="flex flex-wrap gap-1.5">
            {[
              ["SuperAdmin", "superadmin", "Admin@123"],
              ["Admin", "admin", "Admin@123"],
              ["Librarian", "librarian", "Lib@123"],
              ["Staff", "staff", "Staff@123"],
              ["Student OPAC", "student", "Student@123"],
            ].map(([label, u, p]) => (
              <button
                key={label}
                type="button"
                onClick={() => { setUsername(u); setPassword(p); }}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-600 hover:text-white text-[11px] font-semibold cursor-pointer transition"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}
