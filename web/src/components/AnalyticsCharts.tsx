import React from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import type { AnalyticsOverview } from "../types/lms";

export function CirculationRechart({ trends }: { trends: AnalyticsOverview["monthly_trends"] }) {
  if (!trends || trends.length === 0) {
    return <div className="py-12 text-center text-sm text-slate-500">No circulation trends available yet.</div>;
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={trends} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748b" }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
          <Tooltip
            contentStyle={{
              backgroundColor: "#0f172a",
              borderColor: "#334155",
              borderRadius: "10px",
              color: "#f8fafc",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar dataKey="issued_count" name="Issued" fill="#3b82f6" radius={[5, 5, 0, 0]} />
          <Bar dataKey="returned_count" name="Returned" fill="#10b981" radius={[5, 5, 0, 0]} />
          <Bar dataKey="overdue_count" name="Overdue" fill="#ef4444" radius={[5, 5, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function FineDonutRechart({
  fines,
  onSelectStatus,
}: {
  fines: AnalyticsOverview["fines"];
  onSelectStatus?: (status: string) => void;
}) {
  const pieData = [
    { name: "Collected", status: "Paid", value: Math.max(0, Number(fines.total_collected || 0)), color: "#16a34a" },
    { name: "Outstanding", status: "Unpaid", value: Math.max(0, Number(fines.total_outstanding || 0)), color: "#ef4444" },
    { name: "Waived", status: "Waived", value: Math.max(0, Number(fines.total_waived || 0)), color: "#64748b" },
  ].filter((d) => d.value > 0);

  if (pieData.length === 0) {
    return <div className="py-10 text-center text-sm text-slate-500">No fine activity recorded yet.</div>;
  }

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="name"
              innerRadius={45}
              outerRadius={70}
              paddingAngle={3}
              onClick={(entry: any) => onSelectStatus?.(entry.status)}
              style={{ cursor: onSelectStatus ? "pointer" : "default" }}
            >
              {pieData.map((d) => (
                <Cell key={d.name} fill={d.color} />
              ))}
            </Pie>
            <Tooltip
              formatter={(v: any) => `₹${Number(v).toFixed(0)}`}
              contentStyle={{ backgroundColor: "#0f172a", borderRadius: "8px", border: "none", color: "#fff", fontSize: "12px" }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="space-y-2 text-xs w-full">
        {pieData.map((d) => (
          <button
            key={d.name}
            type="button"
            onClick={() => onSelectStatus?.(d.status)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 font-medium">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
              {d.name}
            </span>
            <span className="font-bold tabular-nums">₹{d.value.toFixed(0)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
