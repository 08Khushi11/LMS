import React, { useEffect, useState } from "react";
import {
  Bell, Download, AlertTriangle, BookOpen, Users, ArrowLeftRight,
  Wallet, PlusCircle, Activity, Sparkles
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "../api/client";
import { CirculationRechart, FineDonutRechart } from "../components/AnalyticsCharts";
import { useCountUp } from "../hooks/useCountUp";
import type { AnalyticsOverview } from "../types/lms";

interface DashboardPageProps {
  branchId: number | null;
  refreshTick: number;
  onDrillToBooks: (category?: string, stock?: string) => void;
  onDrillToFines: (status?: string) => void;
  onNavigate: (tab: string) => void;
}

export function DashboardPage({
  branchId,
  refreshTick,
  onDrillToBooks,
  onDrillToFines,
  onNavigate,
}: DashboardPageProps) {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [insights, setInsights] = useState<any[]>([]);
  const [activity, setActivity] = useState<any[]>([]);

  useEffect(() => {
    const q = branchId ? `?branch_id=${branchId}` : "";
    Promise.all([
      apiFetch<AnalyticsOverview>(`/api/analytics/overview${q}`),
      apiFetch<any[]>("/api/analytics/insights"),
      apiFetch<any[]>("/api/audit-logs").catch(() => []),
    ])
      .then(([ov, ins, logs]) => {
        setData(ov);
        setInsights(ins);
        setActivity(Array.isArray(logs) ? logs.slice(0, 6) : []);
      })
      .catch((e) => toast.error(e.message));
  }, [branchId, refreshTick]);

  const s = data?.summary;
  const f = data?.fines;

  const animTitles = useCountUp(s?.total_titles || 0);
  const animIssued = useCountUp(s?.currently_issued || 0);
  const animMembers = useCountUp(s?.total_members || 0);
  const animFines = useCountUp(Math.round(Number(f?.total_collected || 0)));

  const queueAlerts = async () => {
    try {
      const res = await apiFetch<{ queued_count: number }>("/api/notifications/queue-reminders", { method: "POST" });
      toast.success(`Queued ${res.queued_count} reminder notifications`);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const downloadPdf = async () => {
    try {
      const res = await apiFetch<Response>("/api/analytics/export-pdf");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "lms_analytics_report.pdf";
      a.click();
      toast.success("Analytics PDF downloaded");
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  if (!data || !s || !f) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900 text-white p-5 md:p-6 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-blue-300">
            <Sparkles className="w-3.5 h-3.5" /> Executive Control Center
          </div>
          <h2 className="text-lg md:text-xl font-bold mt-1">Real-Time Library Intelligence & Quick Operations</h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Click any KPI tile, category progress bar, or fine slice to drill straight into filtered records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate("circulation")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold cursor-pointer transition"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" /> Checkout / Return
          </button>
          <button
            type="button"
            onClick={() => onNavigate("books")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer transition"
          >
            <PlusCircle className="w-3.5 h-3.5" /> Catalog
          </button>
          <button
            type="button"
            onClick={queueAlerts}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer transition"
          >
            <Bell className="w-3.5 h-3.5 text-amber-300" /> Queue Reminders
          </button>
          <button
            type="button"
            onClick={downloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer transition"
          >
            <Download className="w-3.5 h-3.5" /> PDF Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onDrillToBooks()}
          className="text-left p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-blue-500 hover:-translate-y-0.5 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Catalog Titles & Copies</span>
            <span className="p-2 rounded-xl bg-blue-500/10 text-blue-600"><BookOpen className="w-4 h-4" /></span>
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums">
            {animTitles} <span className="text-sm font-normal text-slate-400">/ {s.total_copies} copies</span>
          </div>
          <div className="mt-1 text-xs text-emerald-600 font-medium">{s.available_copies} available to borrow</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("circulation")}
          className="text-left p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-blue-500 hover:-translate-y-0.5 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Active Circulation</span>
            <span className="p-2 rounded-xl bg-amber-500/10 text-amber-600"><ArrowLeftRight className="w-4 h-4" /></span>
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums">{animIssued}</div>
          <div className={`mt-1 text-xs font-medium ${s.overdue_books > 0 ? "text-rose-600" : "text-emerald-600"}`}>
            {s.overdue_books} overdue requiring return
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("members")}
          className="text-left p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-blue-500 hover:-translate-y-0.5 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Registered Members</span>
            <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600"><Users className="w-4 h-4" /></span>
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums">{animMembers}</div>
          <div className="mt-1 text-xs text-slate-500">{s.active_members} active • {s.active_reservations} reservations</div>
        </button>

        <button
          type="button"
          onClick={() => onDrillToFines("Unpaid")}
          className="text-left p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-blue-500 hover:-translate-y-0.5 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Fine Revenue</span>
            <span className="p-2 rounded-xl bg-purple-500/10 text-purple-600"><Wallet className="w-4 h-4" /></span>
          </div>
          <div className="mt-2 text-2xl font-extrabold tabular-nums">₹{animFines}</div>
          <div className="mt-1 text-xs text-rose-500 font-medium">
            ₹{Number(f.total_outstanding || 0).toFixed(0)} outstanding ({f.open_fines_count} open)
          </div>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <h3 className="text-sm font-bold mb-3">Monthly Circulation Trends</h3>
          <CirculationRechart trends={data.monthly_trends} />
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4">
          <h3 className="text-sm font-bold">Fine Collection Breakdown</h3>
          <FineDonutRechart fines={f} onSelectStatus={(status) => onDrillToFines(status)} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <h3 className="text-sm font-bold mb-3">Category Inventory (Click to Filter)</h3>
          <div className="space-y-2.5">
            {data.categories.map((c) => {
              const availPct = c.total_copies > 0 ? Math.round((c.available_copies / c.total_copies) * 100) : 0;
              return (
                <button
                  key={c.category}
                  type="button"
                  onClick={() => onDrillToBooks(c.category)}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold group-hover:text-blue-600">{c.category}</span>
                    <span className="text-slate-500 tabular-nums">{c.available_copies}/{c.total_copies} avail</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all"
                      style={{ width: `${Math.max(6, availPct)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-500" /> Reorder Alerts
            </h3>
            <button
              type="button"
              onClick={() => onDrillToBooks(undefined, "Out of Stock")}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              Stockouts →
            </button>
          </div>
          {insights.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">All titles have healthy buffer stock.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {insights.map((ins) => (
                <div key={ins.book_id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{ins.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {ins.available_copies}/{ins.total_copies} avail • {ins.waitlist_count} waiting
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      ins.available_copies === 0
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {ins.available_copies === 0 ? "Stockout" : "Watch"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-blue-600" /> Live Activity Feed
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("saas")}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              Audit Log →
            </button>
          </div>
          {activity.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">Recent activity appears here.</div>
          ) : (
            <div className="space-y-2.5">
              {activity.map((a) => (
                <div key={a.log_id} className="text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-blue-600">{a.action}</span>
                    <span className="text-[10px] text-slate-400">{String(a.created_at).slice(11, 16)}</span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 mt-0.5 truncate">{a.details}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
