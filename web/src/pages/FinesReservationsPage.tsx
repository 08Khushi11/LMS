import React, { useEffect, useState } from "react";
import { Mail, Plus, Printer, Receipt } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "../api/client";
import type { Book, FineRecord, Member, ReservationRecord } from "../types/lms";

export function FinesReservationsPage({
  refreshTick,
  initialStatus = "All",
}: {
  refreshTick: number;
  initialStatus?: string;
}) {
  const [fines, setFines] = useState<FineRecord[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [showNewRes, setShowNewRes] = useState(false);
  const [resBookId, setResBookId] = useState("");
  const [resMemberId, setResMemberId] = useState("");
  const [receiptModal, setReceiptModal] = useState<any>(null);

  useEffect(() => { setStatusFilter(initialStatus || "All"); }, [initialStatus]);

  const load = async () => {
    try {
      const [f, fs, r, bRes, mRes] = await Promise.all([
        apiFetch<FineRecord[]>(`/api/fines?status_filter=${encodeURIComponent(statusFilter)}`),
        apiFetch("/api/fines/summary"),
        apiFetch<ReservationRecord[]>("/api/reservations"),
        apiFetch<{ items: Book[] }>("/api/books?page_size=200"),
        apiFetch<Member[]>("/api/members"),
      ]);
      setFines(f);
      setSummary(fs);
      setReservations(r);
      setBooks(bRes.items || []);
      setMembers(mRes || []);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  useEffect(() => { load(); }, [refreshTick, statusFilter]);

  const payFine = async (id: number) => {
    try {
      await apiFetch(`/api/fines/${id}/pay`, { method: "POST", body: JSON.stringify({}) });
      toast.success("Fine payment recorded");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const waiveFine = async (id: number) => {
    try {
      await apiFetch(`/api/fines/${id}/waive`, { method: "POST" });
      toast.success("Fine waived");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const openReceipt = async (id: number) => {
    try {
      setReceiptModal(await apiFetch(`/api/fines/${id}/receipt`));
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const cancelRes = async (id: number) => {
    try {
      await apiFetch(`/api/reservations/${id}/cancel`, { method: "POST" });
      toast.success("Reservation cancelled");
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const createRes = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/reservations", {
        method: "POST",
        body: JSON.stringify({ book_id: Number(resBookId), member_id: Number(resMemberId) }),
      });
      toast.success("Reservation created");
      setShowNewRes(false);
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs font-semibold text-slate-500">Total Fines Assessed</div>
          <div className="text-2xl font-bold mt-1 tabular-nums">₹{Number(summary.total_assessed || 0).toFixed(0)}</div>
        </div>
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs font-semibold text-slate-500">Collected Revenue</div>
          <div className="text-2xl font-bold mt-1 text-emerald-600 tabular-nums">₹{Number(summary.total_collected || 0).toFixed(0)}</div>
        </div>
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs font-semibold text-slate-500">Outstanding Balance</div>
          <div className="text-2xl font-bold mt-1 text-rose-600 tabular-nums">₹{Number(summary.total_outstanding || 0).toFixed(0)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-base">Fines Ledger ({fines.length})</h3>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1 text-xs">
              <option className="dark:bg-slate-900">All</option>
              <option className="dark:bg-slate-900">Unpaid</option>
              <option className="dark:bg-slate-900">Partial</option>
              <option className="dark:bg-slate-900">Paid</option>
              <option className="dark:bg-slate-900">Waived</option>
            </select>
          </div>
          {fines.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">No matching fine records.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {fines.map((f) => (
                <div key={f.fine_id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">{f.member_name} — ₹{f.amount} (Paid ₹{f.paid_amount})</div>
                    <div className="text-xs text-slate-500">{f.book_title} • {f.reason}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {f.member_email && ["Unpaid", "Partial"].includes(f.status) && (
                      <a
                        href={`mailto:${f.member_email}?subject=${encodeURIComponent(`Library Fine Reminder: ${f.book_title}`)}&body=${encodeURIComponent(`Dear ${f.member_name}, please clear your pending library fine of INR ${f.amount - f.paid_amount}.`)}`}
                        title="Send Email Reminder"
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500"
                      >
                        <Mail className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button type="button" onClick={() => openReceipt(f.fine_id)} title="View Receipt" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer">
                      <Receipt className="w-3.5 h-3.5" />
                    </button>
                    {["Unpaid", "Partial"].includes(f.status) ? (
                      <>
                        <button type="button" onClick={() => payFine(f.fine_id)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer">Pay</button>
                        <button type="button" onClick={() => waiveFine(f.fine_id)} className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Waive</button>
                      </>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 text-xs font-semibold">{f.status}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-base">Reservations & Waitlist ({reservations.length})</h3>
            <button type="button" onClick={() => setShowNewRes(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> New Reservation
            </button>
          </div>
          {reservations.length === 0 ? (
            <div className="text-xs text-slate-500 py-6 text-center">No active reservations.</div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {reservations.map((r) => (
                <div key={r.reservation_id} className="py-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">{r.book_title}</div>
                    <div className="text-xs text-slate-500">
                      {r.member_name} •{" "}
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${r.status === "Ready" ? "bg-emerald-500/15 text-emerald-600" : "bg-blue-500/15 text-blue-600"}`}>
                        {r.status}
                      </span>
                    </div>
                  </div>
                  {["Pending", "Ready"].includes(r.status) && (
                    <button type="button" onClick={() => cancelRes(r.reservation_id)} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer">
                      Cancel
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showNewRes && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4">
          <form onSubmit={createRes} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-2xl">
            <h3 className="font-bold text-base">Place Book Reservation</h3>
            <div>
              <label className="text-xs font-semibold text-slate-500">Member *</label>
              <select required value={resMemberId} onChange={(e) => setResMemberId(e.target.value)} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm">
                <option value="" className="dark:bg-slate-900">-- Select Member --</option>
                {members.map((m) => <option key={m.member_id} value={m.member_id} className="dark:bg-slate-900">{m.full_name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Book *</label>
              <select required value={resBookId} onChange={(e) => setResBookId(e.target.value)} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm">
                <option value="" className="dark:bg-slate-900">-- Select Book --</option>
                {books.map((b) => <option key={b.book_id} value={b.book_id} className="dark:bg-slate-900">{b.title} ({b.available_copies} avail)</option>)}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewRes(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">Reserve</button>
            </div>
          </form>
        </div>
      )}

      {receiptModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4" onClick={() => setReceiptModal(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-xs uppercase font-bold text-blue-600">{receiptModal.institution}</div>
            <h4 className="font-bold text-base">Fine Receipt #{receiptModal.receipt_no}</h4>
            <div className="text-xs space-y-1 border-y border-slate-200 dark:border-slate-800 py-3">
              <div><strong>Member:</strong> {receiptModal.fine.member_name}</div>
              <div><strong>Book:</strong> {receiptModal.fine.book_title}</div>
              <div><strong>Reason:</strong> {receiptModal.fine.reason}</div>
              <div><strong>Total Assessed:</strong> ₹{receiptModal.fine.amount}</div>
              <div><strong>Paid:</strong> ₹{receiptModal.fine.paid_amount}</div>
              <div><strong>Status:</strong> {receiptModal.fine.status}</div>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <button type="button" onClick={() => setReceiptModal(null)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
