import React, { useEffect, useState } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { CreditCard, History, Plus, Printer } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "../api/client";
import { DataTable } from "../components/DataTable";
import type { Member } from "../types/lms";

export function MembersPage({ refreshTick }: { refreshTick: number }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [tierFilter, setTierFilter] = useState("All");
  const [modalMember, setModalMember] = useState<Partial<Member> | null>(null);
  const [historyData, setHistoryData] = useState<{ member: Member; hist: any[]; recs: any[] } | null>(null);
  const [idCard, setIdCard] = useState<{ member: Member; qrUrl: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setMembers(await apiFetch<Member[]>("/api/members"));
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [refreshTick]);

  const filtered = members.filter((m) => tierFilter === "All" || m.membership_tier === tierFilter);

  const saveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalMember) return;
    const payload = {
      full_name: modalMember.full_name || "",
      email: modalMember.email || "",
      phone: modalMember.phone || "",
      address: modalMember.address || "",
      membership_tier: modalMember.membership_tier || "Student",
      account_status: modalMember.account_status || "Active",
    };
    try {
      if (modalMember.member_id) {
        await apiFetch(`/api/members/${modalMember.member_id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast.success("Member updated");
      } else {
        await apiFetch("/api/members", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Member registered");
      }
      setModalMember(null);
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const viewHistory = async (m: Member) => {
    try {
      const [hist, recs] = await Promise.all([
        apiFetch<any[]>(`/api/members/${m.member_id}/history`),
        apiFetch<any[]>(`/api/members/${m.member_id}/recommendations`),
      ]);
      setHistoryData({ member: m, hist, recs });
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const openIdCard = async (m: Member) => {
    try {
      const res = await apiFetch<Response>(`/api/members/${m.member_id}/card-qr`);
      const blob = await res.blob();
      setIdCard({ member: m, qrUrl: URL.createObjectURL(blob) });
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const columns: ColumnDef<Member>[] = [
    { accessorKey: "member_code", header: "Code", cell: ({ row }) => <span className="font-mono text-xs">{row.original.member_code || `#${row.original.member_id}`}</span> },
    {
      accessorKey: "full_name",
      header: "Member",
      cell: ({ row }) => (
        <div>
          <div className="font-semibold">{row.original.full_name}</div>
          <div className="text-[11px] text-slate-500">{row.original.email || row.original.phone || "-"}</div>
        </div>
      ),
    },
    { accessorKey: "membership_tier", header: "Tier", cell: ({ row }) => <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-600">{row.original.membership_tier}</span> },
    {
      accessorKey: "account_status",
      header: "Status",
      cell: ({ row }) => (
        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${row.original.account_status === "Active" ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}>
          {row.original.account_status}
        </span>
      ),
    },
    { accessorKey: "active_loans", header: "Loans", cell: ({ row }) => <span className="tabular-nums">{row.original.active_loans} / {row.original.max_books_allowed}</span> },
    { accessorKey: "unpaid_fines", header: "Unpaid Fines", cell: ({ row }) => <span className="tabular-nums font-medium">₹{Number(row.original.unpaid_fines || 0).toFixed(0)}</span> },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex gap-1.5">
          <button type="button" onClick={() => openIdCard(row.original)} title="Digital ID Card" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer">
            <CreditCard className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => viewHistory(row.original)} title="Loan History" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer">
            <History className="w-3.5 h-3.5" />
          </button>
          <button type="button" onClick={() => setModalMember(row.original)} className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-blue-500 cursor-pointer">
            Edit
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <select value={tierFilter} onChange={(e) => setTierFilter(e.target.value)} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs">
            <option>All</option><option>Student</option><option>Faculty</option><option>Staff</option><option>Public</option>
          </select>
          <span className="text-xs text-slate-500">{filtered.length} members</span>
        </div>
        <button type="button" onClick={() => setModalMember({ membership_tier: "Student", account_status: "Active" })} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Register Member
        </button>
      </div>

      <DataTable data={filtered} columns={columns} loading={loading} pageSize={8} />

      {modalMember && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4">
          <form onSubmit={saveMember} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-2xl">
            <h3 className="font-bold text-base">{modalMember.member_id ? "Edit Member" : "Register Member"}</h3>
            <div><label className="text-xs font-semibold text-slate-500">Full Name *</label><input required value={modalMember.full_name || ""} onChange={(e) => setModalMember({ ...modalMember, full_name: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Email</label><input value={modalMember.email || ""} onChange={(e) => setModalMember({ ...modalMember, email: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Phone</label><input value={modalMember.phone || ""} onChange={(e) => setModalMember({ ...modalMember, phone: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Address</label><input value={modalMember.address || ""} onChange={(e) => setModalMember({ ...modalMember, address: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500">Tier</label>
                <select value={modalMember.membership_tier || "Student"} onChange={(e) => setModalMember({ ...modalMember, membership_tier: e.target.value as any })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm">
                  <option className="dark:bg-slate-900">Student</option><option className="dark:bg-slate-900">Faculty</option><option className="dark:bg-slate-900">Staff</option><option className="dark:bg-slate-900">Public</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">Status</label>
                <select value={modalMember.account_status || "Active"} onChange={(e) => setModalMember({ ...modalMember, account_status: e.target.value as any })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm">
                  <option className="dark:bg-slate-900">Active</option><option className="dark:bg-slate-900">Suspended</option><option className="dark:bg-slate-900">Expired</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalMember(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">Save</button>
            </div>
          </form>
        </div>
      )}

      {idCard && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4" onClick={() => setIdCard(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="rounded-xl bg-gradient-to-br from-slate-900 to-blue-900 text-white p-5 space-y-3">
              <div className="flex justify-between items-center text-[10px] uppercase tracking-wider text-blue-200">
                <span>LMS Pro Digital Library Card</span>
                <span>{idCard.member.membership_tier}</span>
              </div>
              <div className="flex items-center gap-4">
                <img src={idCard.qrUrl} alt="Member QR" className="w-20 h-20 rounded-lg bg-white p-1" />
                <div>
                  <div className="font-bold text-base">{idCard.member.full_name}</div>
                  <div className="text-xs text-blue-200 font-mono">{idCard.member.member_code}</div>
                  <div className="text-[11px] text-slate-300 mt-1">Limit: {idCard.member.max_books_allowed} Books</div>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print Card
              </button>
              <button type="button" onClick={() => setIdCard(null)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}

      {historyData && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4" onClick={() => setHistoryData(null)}>
          <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-base">History & AI Recommendations — {historyData.member.full_name}</h3>
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-500 uppercase">Loan History</div>
              {historyData.hist.length === 0 ? (
                <div className="text-xs text-slate-500">No circulation records yet.</div>
              ) : (
                historyData.hist.map((h) => (
                  <div key={h.transaction_id} className="text-xs py-2 border-b border-slate-100 dark:border-slate-800 flex justify-between">
                    <span>#{h.transaction_id} • <strong>{h.title}</strong></span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 font-semibold">{h.status}</span>
                  </div>
                ))
              )}
            </div>
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-500 uppercase">Recommended Reads</div>
              {historyData.recs.map((r) => (
                <div key={r.book_id} className="text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                  <strong>{r.title}</strong> ({r.category}) — <span className="text-slate-500">{r.match_reason}</span>
                </div>
              ))}
            </div>
            <div className="text-right">
              <button type="button" onClick={() => setHistoryData(null)} className="px-4 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
