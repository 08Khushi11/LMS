import React, { useEffect, useState } from "react";
import {
  Bell, Building2, Command, LogOut, Menu, Moon, Sun, X,
  BookOpen, Users, ArrowLeftRight, ShieldCheck, Eye
} from "lucide-react";
import { apiFetch } from "../api/client";
import type { Branch, NotificationItem, User } from "../types/lms";

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface LayoutProps {
  user: User;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onLogout: () => void;
  branches: Branch[];
  selectedBranchId: number | null;
  onSelectBranch: (id: number | null) => void;
  opacPreview: boolean;
  onToggleOpacPreview: () => void;
  notifications: NotificationItem[];
  onQueueReminders: () => void;
  children: React.ReactNode;
}

export function Layout({
  user,
  navItems,
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  onLogout,
  branches,
  selectedBranchId,
  onSelectBranch,
  opacPreview,
  onToggleOpacPreview,
  notifications,
  onQueueReminders,
  children,
}: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setBellOpen(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const isStaffRole = ["SuperAdmin", "Admin", "Librarian", "Staff"].includes(user.role);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {sidebarOpen && (
        <div className="fixed inset-0 bg-slate-950/50 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside
        className={`no-print fixed md:sticky top-0 left-0 z-40 h-screen w-64 shrink-0 bg-slate-900 text-slate-200 border-r border-slate-800 flex flex-col p-4 transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <div className="flex items-center gap-3 px-2 pb-4 mb-4 border-b border-slate-800">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-500 grid place-items-center font-bold text-white shadow">
            L
          </div>
          <div>
            <div className="font-bold text-sm text-white">LMS Pro SaaS</div>
            <div className="text-[11px] text-slate-400">Industrial Library Suite</div>
          </div>
        </div>

        <nav className="space-y-1 flex-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                  active
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="pt-3 border-t border-slate-800 space-y-1">
          {isStaffRole && (
            <button
              type="button"
              onClick={onToggleOpacPreview}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition ${
                opacPreview
                  ? "bg-emerald-600/20 text-emerald-300 border border-emerald-500/40"
                  : "text-slate-300 hover:bg-slate-800"
              }`}
            >
              <Eye className="w-4 h-4" />
              <span>{opacPreview ? "Exit Student OPAC View" : "Preview Student OPAC"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            <span>{theme === "light" ? "Switch to Dark Mode" : "Switch to Light Mode"}</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium text-rose-300 hover:bg-rose-950/50 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out ({user.username})</span>
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 h-16 glass-panel border-b border-slate-200/80 dark:border-slate-800/80 px-4 md:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <h1 className="font-semibold text-sm md:text-base truncate">
              {opacPreview ? "Student & Faculty OPAC Portal" : navItems.find((n) => n.id === activeTab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 md:gap-3">
            {isStaffRole && branches.length > 0 && !opacPreview && (
              <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs">
                <Building2 className="w-3.5 h-3.5 text-slate-500" />
                <select
                  value={selectedBranchId ?? ""}
                  onChange={(e) => onSelectBranch(e.target.value ? Number(e.target.value) : null)}
                  className="bg-transparent outline-none font-medium cursor-pointer"
                >
                  <option value="" className="dark:bg-slate-900">All Branches</option>
                  {branches.map((b) => (
                    <option key={b.branch_id} value={b.branch_id} className="dark:bg-slate-900">
                      {b.code} — {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300 hover:border-blue-500 cursor-pointer"
            >
              <Command className="w-3.5 h-3.5" />
              <span>Search Everything</span>
              <kbd className="px-1.5 py-0.5 text-[10px] rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">Ctrl+K</kbd>
            </button>

            {isStaffRole && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setBellOpen((v) => !v)}
                  className="relative p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {notifications.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white text-[10px] font-bold grid place-items-center">
                      {Math.min(9, notifications.length)}
                    </span>
                  )}
                </button>
                {bellOpen && (
                  <div className="absolute right-0 mt-2 w-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-3 z-50">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                      <span className="text-xs font-bold">Notifications ({notifications.length})</span>
                      <button
                        type="button"
                        onClick={() => { onQueueReminders(); }}
                        className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        Queue Overdue Alerts
                      </button>
                    </div>
                    <div className="max-h-60 overflow-y-auto space-y-2">
                      {notifications.length === 0 ? (
                        <div className="text-xs text-slate-500 py-4 text-center">All caught up!</div>
                      ) : (
                        notifications.slice(0, 6).map((n) => (
                          <div key={n.notification_id} className="text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70">
                            <div className="font-semibold truncate">{n.subject}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">{n.member_name || "Member"} • {n.status}</div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-600 dark:text-blue-400">
              {user.role}
            </span>
          </div>
        </header>

        <main key={activeTab + String(opacPreview)} className="animate-page flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>

      {cmdOpen && (
        <GlobalCommandPalette
          navItems={navItems}
          onNavigate={(id) => {
            onSelectTab(id);
            setCmdOpen(false);
          }}
          onClose={() => setCmdOpen(false)}
        />
      )}
    </div>
  );
}

function GlobalCommandPalette({
  navItems,
  onNavigate,
  onClose,
}: {
  navItems: NavItem[];
  onNavigate: (id: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<any>({ books: [], members: [], transactions: [], stakeholders: [] });

  useEffect(() => {
    const t = setTimeout(() => {
      if (!query.trim()) {
        setResults({ books: [], members: [], transactions: [], stakeholders: [] });
        return;
      }
      apiFetch(`/api/search/global?q=${encodeURIComponent(query)}`)
        .then(setResults)
        .catch(() => {});
    }, 180);
    return () => clearTimeout(t);
  }, [query]);

  const matchingNavs = navItems.filter((n) => n.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-start justify-center pt-20 p-4" onClick={onClose}>
      <div
        className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <Command className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search books, members, loans, stakeholders, or jump to module..."
            className="flex-1 bg-transparent text-sm outline-none"
          />
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-3 text-xs">
          {matchingNavs.length > 0 && (
            <div>
              <div className="px-2 pb-1 font-semibold text-slate-400 uppercase tracking-wider">Modules</div>
              {matchingNavs.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onNavigate(n.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                >
                  <n.icon className="w-4 h-4 text-blue-500" />
                  <span className="font-medium">{n.label}</span>
                </button>
              ))}
            </div>
          )}

          {results.books?.length > 0 && (
            <div>
              <div className="px-2 pb-1 font-semibold text-slate-400 uppercase tracking-wider">Books</div>
              {results.books.map((b: any) => (
                <button
                  key={b.book_id}
                  type="button"
                  onClick={() => onNavigate("books")}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2"><BookOpen className="w-3.5 h-3.5 text-emerald-500" /> <strong>{b.title}</strong> ({b.author})</span>
                  <span className="text-slate-500">{b.available_copies}/{b.total_copies} avail</span>
                </button>
              ))}
            </div>
          )}

          {results.members?.length > 0 && (
            <div>
              <div className="px-2 pb-1 font-semibold text-slate-400 uppercase tracking-wider">Members</div>
              {results.members.map((m: any) => (
                <button
                  key={m.member_id}
                  type="button"
                  onClick={() => onNavigate("members")}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2"><Users className="w-3.5 h-3.5 text-blue-500" /> <strong>{m.full_name}</strong></span>
                  <span className="text-slate-500">{m.membership_tier} • {m.active_loans} loans</span>
                </button>
              ))}
            </div>
          )}

          {results.transactions?.length > 0 && (
            <div>
              <div className="px-2 pb-1 font-semibold text-slate-400 uppercase tracking-wider">Active Loans</div>
              {results.transactions.map((t: any) => (
                <button
                  key={t.transaction_id}
                  type="button"
                  onClick={() => onNavigate("circulation")}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2"><ArrowLeftRight className="w-3.5 h-3.5 text-amber-500" /> #{t.transaction_id} {t.title} → {t.full_name}</span>
                  <span className="text-slate-500">{t.status}</span>
                </button>
              ))}
            </div>
          )}

          {results.stakeholders?.length > 0 && (
            <div>
              <div className="px-2 pb-1 font-semibold text-slate-400 uppercase tracking-wider">Stakeholders</div>
              {results.stakeholders.map((s: any) => (
                <button
                  key={s.stakeholder_id}
                  type="button"
                  onClick={() => onNavigate("stakeholders")}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2"><ShieldCheck className="w-3.5 h-3.5 text-purple-500" /> {s.full_name}</span>
                  <span className="text-slate-500">{s.stakeholder_type}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
