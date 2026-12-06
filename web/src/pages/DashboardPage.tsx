import React, { useEffect, useState } from "react";
import { Bell, Download, AlertTriangle, BookOpen, Users, ArrowLeftRight, Wallet } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "../api/client";
import { CirculationRechart, FineDonutRechart } from "../components/AnalyticsCharts";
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

  useEffect(() => {
    const q = branchId ? `?branch_id=${branchId}` : "";
    Promise.all([
      apiFetch<AnalyticsOverview>(`/api/analytics/overview${q}`),
      apiFetch<any[]>("/api/analytics/insights"),
    ])
      .then(([ov, ins]) => {
        setData(ov);
        setInsights(ins);
      })
      .catch((e) => toast.error(e.message));
  }, [branchId, refreshTick]);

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

  if (!data) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        ))}
      </div>
    );
  }

  const s = data.summary;
  const f = data.fines;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400">
          Click any KPI tile, category bar, or fine slice to drill straight into filtered records.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={queueAlerts}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:border-blue-500 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 text-amber-500" /> Queue Due Reminders
          </button>
          <button
            type="button"
            onClick={downloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export PDF Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onDrillToBooks()}
          className="text-left p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-blue-500 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Catalog Titles & Copies</span>
            <BookOpen className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">
            {s.total_titles} <span className="text-sm font-normal text-slate-400">/ {s.total_copies} copies</span>
          </div>
          <div className="mt-1 text-xs text-emerald-600 font-medium">{s.available_copies} available to borrow</div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("circulation")}
          className="text-left p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-blue-500 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Active Circulation</span>
            <ArrowLeftRight className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{s.currently_issued}</div>
          <div className={`mt-1 text-xs font-medium ${s.overdue_books > 0 ? "text-rose-600" : "text-emerald-600"}`}>
            {s.overdue_books} overdue requiring return
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("members")}
          className="text-left p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-blue-500 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Registered Members</span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">{s.total_members}</div>
          <div className="mt-1 text-xs text-slate-500">{s.active_members} active • {s.active_reservations} reservations</div>
        </button>

        <button
          type="button"
          onClick={() => onDrillToFines("Unpaid")}
          className="text-left p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-blue-500 transition cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Fine Revenue</span>
            <Wallet className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-2 text-2xl font-bold tabular-nums">₹{Number(f.total_collected || 0).toFixed(0)}</div>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <h3 className="text-sm font-bold mb-3">Category Inventory (Click to Filter Catalog)</h3>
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
                  <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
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
              <AlertTriangle className="w-4 h-4 text-amber-500" /> Smart Reorder & Demand Insights
            </h3>
            <button
              type="button"
              onClick={() => onDrillToBooks(undefined, "Out of Stock")}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              View Stockouts
            </button>
          </div>
          {insights.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">All titles have healthy buffer stock.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {insights.map((ins) => (
                <div key={ins.book_id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{ins.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {ins.available_copies}/{ins.total_copies} avail • {ins.utilization_pct}% utilized • {ins.waitlist_count} waiting
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      ins.available_copies === 0
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                    }`}
                  >
                    {ins.recommendation}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
