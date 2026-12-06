import React, { useEffect, useState } from "react";
import { Camera, CheckCircle2, Printer, RefreshCw, Search, ShieldAlert, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "../api/client";
import { QrScannerModal } from "../components/QrScannerModal";
import type { ActiveTransaction, Book, Member } from "../types/lms";

export function CirculationDesk({ branchId, refreshTick }: { branchId: number | null; refreshTick: number }) {
  const [books, setBooks] = useState<Book[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [activeTxns, setActiveTxns] = useState<ActiveTransaction[]>([]);
  const [memberLoans, setMemberLoans] = useState<ActiveTransaction[]>([]);

  const [memberQuery, setMemberQuery] = useState("");
  const [bookQuery, setBookQuery] = useState("");
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);
  const [days, setDays] = useState(14);
  const [statusFilter, setStatusFilter] = useState("All");
  const [scannerMode, setScannerMode] = useState<"book" | "member" | null>(null);

  const [returnModal, setReturnModal] = useState<ActiveTransaction | null>(null);
  const [returnCond, setReturnCond] = useState("Good");
  const [returnNotes, setReturnNotes] = useState("");
  const [slip, setSlip] = useState<any>(null);

  const load = async () => {
    const bParam = branchId ? `&branch_id=${branchId}` : "";
    const tParam = branchId ? `?branch_id=${branchId}` : "";
    try {
      const [bRes, mRes, tRes] = await Promise.all([
        apiFetch<{ items: Book[] }>(`/api/books?page_size=200${bParam}`),
        apiFetch<Member[]>("/api/members"),
        apiFetch<ActiveTransaction[]>(`/api/transactions/active${tParam}`),
      ]);
      setBooks(bRes.items || []);
      setMembers(mRes || []);
      setActiveTxns(tRes || []);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  useEffect(() => { load(); }, [branchId, refreshTick]);

  useEffect(() => {
    if (!selectedMember) {
      setMemberLoans([]);
      return;
    }
    apiFetch<ActiveTransaction[]>(`/api/members/${selectedMember.member_id}/active-loans`)
      .then(setMemberLoans)
      .catch(() => setMemberLoans([]));
  }, [selectedMember, refreshTick]);

  const memberSuggestions = memberQuery.trim()
    ? members.filter((m) =>
        `${m.full_name} ${m.member_code || ""} ${m.email} ${m.member_id}`.toLowerCase().includes(memberQuery.toLowerCase())
      ).slice(0, 6)
    : [];

  const bookSuggestions = bookQuery.trim()
    ? books.filter((b) =>
        `${b.title} ${b.author} ${b.isbn} ${b.rack_location || ""} ${b.book_id}`.toLowerCase().includes(bookQuery.toLowerCase())
      ).slice(0, 6)
    : [];

  const handleQrDecoded = (payload: string) => {
    setScannerMode(null);
    if (payload.startsWith("LMS-BOOK|")) {
      const idMatch = payload.match(/ID:(\d+)/);
      if (idMatch) {
        const found = books.find((b) => b.book_id === Number(idMatch[1]));
        if (found) {
          setSelectedBook(found);
          setBookQuery(found.title);
          toast.success(`Scanned Book: ${found.title}`);
          return;
        }
      }
    }
    if (payload.startsWith("LMS-MEM|")) {
      const idMatch = payload.match(/ID:(\d+)/);
      if (idMatch) {
        const found = members.find((m) => m.member_id === Number(idMatch[1]));
        if (found) {
          setSelectedMember(found);
          setMemberQuery(found.full_name);
          toast.success(`Scanned Member: ${found.full_name}`);
          return;
        }
      }
    }
    // Fallback ISBN / ID match
    const byIsbn = books.find((b) => b.isbn === payload || String(b.book_id) === payload);
    if (byIsbn) {
      setSelectedBook(byIsbn);
      setBookQuery(byIsbn.title);
      toast.success(`Matched Book: ${byIsbn.title}`);
      return;
    }
    toast.error(`No matching book or member found for '${payload}'`);
  };

  const issueBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember || !selectedBook) {
      toast.error("Select both a Member and a Book first.");
      return;
    }
    try {
      const res = await apiFetch("/api/transactions/issue", {
        method: "POST",
        body: JSON.stringify({ book_id: selectedBook.book_id, member_id: selectedMember.member_id, days_to_due: days }),
      });
      toast.success(`Issued '${res.book_title}' to ${res.member_name}`);
      setSlip(res);
      setSelectedBook(null);
      setBookQuery("");
      load();
      apiFetch<ActiveTransaction[]>(`/api/members/${selectedMember.member_id}/active-loans`).then(setMemberLoans);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const confirmReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnModal) return;
    try {
      const res = await apiFetch(`/api/transactions/${returnModal.transaction_id}/return`, {
        method: "POST",
        body: JSON.stringify({ condition: returnCond, notes: returnNotes }),
      });
      toast.success(`Returned '${res.book_title}'${res.fine_amount > 0 ? ` (Fine ₹${res.fine_amount})` : ""}`);
      setReturnModal(null);
      setReturnNotes("");
      setReturnCond("Good");
      load();
      if (selectedMember) {
        apiFetch<ActiveTransaction[]>(`/api/members/${selectedMember.member_id}/active-loans`).then(setMemberLoans);
      }
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const renewLoan = async (tid: number) => {
    try {
      const res = await apiFetch<{ new_due_date: string }>(`/api/transactions/${tid}/renew`, {
        method: "POST",
        body: JSON.stringify({ extra_days: 14 }),
      });
      toast.success(`Renewed until ${res.new_due_date.slice(0, 10)}`);
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const outOfStock = Boolean(selectedBook && selectedBook.available_copies <= 0);
  const duePreview = new Date(Date.now() + days * 86400000).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });
  const shownTxns = activeTxns.filter((t) => statusFilter === "All" || t.status === statusFilter);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
      <form
        onSubmit={issueBook}
        className="xl:col-span-5 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base">Smart Checkout Desk</h3>
          <button
            type="button"
            onClick={() => setScannerMode("book")}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" /> Scan QR / Barcode
          </button>
        </div>

        <div className="space-y-1.5 relative">
          <label className="text-xs font-semibold text-slate-500">1. Member Lookup (Name, Code, Email)</label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={memberQuery}
              onChange={(e) => { setMemberQuery(e.target.value); setSelectedMember(null); }}
              placeholder="Type member name (e.g. Kamlesh)..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-8 py-2 text-sm outline-none focus:border-blue-500"
            />
            {memberQuery && (
              <button
                type="button"
                onClick={() => { setMemberQuery(""); setSelectedMember(null); }}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {!selectedMember && memberSuggestions.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 shadow-lg divide-y divide-slate-100 dark:divide-slate-800">
              {memberSuggestions.map((m) => (
                <button
                  key={m.member_id}
                  type="button"
                  onClick={() => { setSelectedMember(m); setMemberQuery(m.full_name); }}
                  className="w-full px-3 py-2 text-left text-xs hover:bg-blue-50 dark:hover:bg-slate-800 flex justify-between cursor-pointer"
                >
                  <span><strong>{m.full_name}</strong> ({m.member_code || `#${m.member_id}`})</span>
                  <span className="text-slate-500">{m.active_loans}/{m.max_books_allowed} loans</span>
                </button>
              ))}
            </div>
          )}
          {selectedMember && (
            <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 flex items-center justify-between text-xs">
              <div>
                <div className="font-bold">{selectedMember.full_name} ({selectedMember.membership_tier})</div>
                <div className="text-slate-500">{selectedMember.email || selectedMember.phone}</div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-blue-600 text-white font-semibold">
                {selectedMember.active_loans}/{selectedMember.max_books_allowed} Loans
              </span>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-slate-500">2. Book Lookup (Title, Author, ISBN, Rack)</label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={bookQuery}
              onChange={(e) => { setBookQuery(e.target.value); setSelectedBook(null); }}
              placeholder="Type book title or ISBN (e.g. Clean Code)..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-8 py-2 text-sm outline-none focus:border-blue-500"
            />
            {bookQuery && (
              <button
                type="button"
                onClick={() => { setBookQuery(""); setSelectedBook(null); }}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {!selectedBook && bookSuggestions.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 shadow-lg divide-y divide-slate-100 dark:divide-slate-800">
              {bookSuggestions.map((b) => (
                <button
                  key={b.book_id}
                  type="button"
                  onClick={() => { setSelectedBook(b); setBookQuery(b.title); }}
                  className="w-full px-3 py-2 text-left text-xs hover:bg-blue-50 dark:hover:bg-slate-800 flex justify-between gap-2 cursor-pointer"
                >
                  <span className="truncate"><strong>{b.title}</strong> ({b.rack_location || "-"})</span>
                  <span className={b.available_copies > 0 ? "text-emerald-600 font-semibold shrink-0" : "text-rose-600 font-semibold shrink-0"}>
                    {b.available_copies}/{b.total_copies} avail
                  </span>
                </button>
              ))}
            </div>
          )}

          {selectedBook && (
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-2.5">
              <div className="text-xs font-bold">{selectedBook.title}</div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900">
                  <div className="text-base font-bold">{selectedBook.total_copies}</div>
                  <div className="text-[10px] text-slate-500">Total</div>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900">
                  <div className={`text-base font-bold ${outOfStock ? "text-rose-600" : "text-emerald-600"}`}>
                    {selectedBook.available_copies}
                  </div>
                  <div className="text-[10px] text-slate-500">Available</div>
                </div>
                <div className="p-2 rounded-lg bg-white dark:bg-slate-900">
                  <div className="text-base font-bold text-amber-600">
                    {selectedBook.total_copies - selectedBook.available_copies}
                  </div>
                  <div className="text-[10px] text-slate-500">Issued</div>
                </div>
              </div>
              <div
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5 ${
                  outOfStock
                    ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                }`}
              >
                {outOfStock ? <ShieldAlert className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                {outOfStock ? "Out of Stock — Poka-Yoke Lock Active" : "In Stock — Ready for Issue"}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span className="font-semibold text-slate-500">3. Loan Duration</span>
            <span className="font-semibold text-blue-600">Due: {duePreview}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[7, 14, 21, 30].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  days === d ? "bg-blue-600 text-white" : "bg-slate-100 dark:bg-slate-800"
                }`}
              >
                {d}d
              </button>
            ))}
            <input
              type="number"
              min={1}
              value={days}
              onChange={(e) => setDays(Math.max(1, Number(e.target.value)))}
              className="w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1 text-xs"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={outOfStock || !selectedMember || !selectedBook}
          className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition"
        >
          {outOfStock ? "Book Unavailable (0 Copies)" : "Confirm & Issue Book"}
        </button>
      </form>

      <div className="xl:col-span-7 space-y-4">
        {selectedMember && (
          <div className="p-5 rounded-2xl border border-blue-200 dark:border-blue-900 bg-white dark:bg-slate-900 shadow-sm space-y-2.5">
            <h4 className="text-sm font-bold">
              {selectedMember.full_name}&apos;s Current Loans ({memberLoans.length})
            </h4>
            {memberLoans.length === 0 ? (
              <div className="text-xs text-emerald-600">Clean slate — 0 active loans.</div>
            ) : (
              memberLoans.map((l) => (
                <div key={l.transaction_id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                  <span><strong>{l.title}</strong> • Due {String(l.due_date).slice(0, 10)} ({l.status})</span>
                  <button
                    type="button"
                    onClick={() => setReturnModal(l)}
                    className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-semibold cursor-pointer"
                  >
                    Quick Return
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-base">Active & Overdue Circulation ({shownTxns.length})</h3>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-1.5 text-xs font-medium"
            >
              <option value="All" className="dark:bg-slate-900">All Active</option>
              <option value="Issued" className="dark:bg-slate-900">Issued</option>
              <option value="Overdue" className="dark:bg-slate-900">Overdue Only</option>
            </select>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {shownTxns.map((t) => (
              <div key={t.transaction_id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{t.title}</div>
                  <div className="text-xs text-slate-500">
                    #{t.transaction_id} • {t.full_name} • Due {String(t.due_date).slice(0, 10)}{" "}
                    <span
                      className={`ml-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        t.status === "Overdue" ? "bg-rose-500/15 text-rose-600" : "bg-emerald-500/15 text-emerald-600"
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => renewLoan(t.transaction_id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-blue-500 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Renew
                  </button>
                  <button
                    type="button"
                    onClick={() => setReturnModal(t)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                  >
                    Return
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {scannerMode && (
        <QrScannerModal
          title="Scan Book or Member QR / Barcode"
          onScan={handleQrDecoded}
          onClose={() => setScannerMode(null)}
        />
      )}

      {returnModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4">
          <form onSubmit={confirmReturn} className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-2xl">
            <h3 className="font-bold text-base">Return Book — Txn #{returnModal.transaction_id}</h3>
            <p className="text-xs text-slate-500">{returnModal.title} • {returnModal.full_name}</p>
            <div>
              <label className="text-xs font-semibold text-slate-500">Copy Condition</label>
              <select
                value={returnCond}
                onChange={(e) => setReturnCond(e.target.value)}
                className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
              >
                <option className="dark:bg-slate-900">Good</option>
                <option className="dark:bg-slate-900">Fair</option>
                <option className="dark:bg-slate-900">Damaged</option>
                <option className="dark:bg-slate-900">Lost</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Inspection Notes</label>
              <input
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
                placeholder="Optional condition remarks..."
                className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReturnModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                Confirm Return
              </button>
            </div>
          </form>
        </div>
      )}

      {slip && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4" onClick={() => setSlip(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="text-xs uppercase font-bold text-emerald-600">Checkout Receipt</div>
            <h4 className="font-bold text-base">Transaction #{slip.transaction_id}</h4>
            <div className="text-xs space-y-1 text-slate-600 dark:text-slate-300 border-y border-slate-200 dark:border-slate-800 py-3">
              <div><strong>Book:</strong> {slip.book_title}</div>
              <div><strong>Member:</strong> {slip.member_name}</div>
              <div><strong>Issued:</strong> {String(slip.issue_date).slice(0, 16)}</div>
              <div><strong>Due Date:</strong> {String(slip.due_date).slice(0, 10)}</div>
            </div>
            <div className="flex justify-end gap-2 no-print">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print Slip
              </button>
              <button type="button" onClick={() => setSlip(null)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
