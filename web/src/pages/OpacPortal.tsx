import React, { useEffect, useState } from "react";
import { BookOpen, Clock, RefreshCw, Sparkles, BookmarkPlus, Search, Wallet } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "../api/client";
import type { Book } from "../types/lms";

export function OpacPortal({ refreshTick }: { refreshTick: number }) {
  const [summary, setSummary] = useState<any>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");

  const load = async () => {
    try {
      const [sum, bk] = await Promise.all([
        apiFetch("/api/opac/my-summary"),
        apiFetch<{ items: Book[] }>("/api/books?page_size=200"),
      ]);
      setSummary(sum);
      setBooks(bk.items || []);
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  useEffect(() => { load(); }, [refreshTick]);

  const smartSearch = async () => {
    try {
      if (!query.trim()) {
        const bk = await apiFetch<{ items: Book[] }>("/api/books?page_size=200");
        setBooks(bk.items || []);
      } else {
        const res = await apiFetch<Book[]>(`/api/books/smart-search?q=${encodeURIComponent(query)}`);
        setBooks(res);
      }
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const reserveBook = async (bookId: number) => {
    const mid = summary?.member?.member_id;
    if (!mid) {
      toast.error("No member profile linked to this account.");
      return;
    }
    try {
      const res = await apiFetch("/api/reservations", {
        method: "POST",
        body: JSON.stringify({ book_id: bookId, member_id: mid }),
      });
      toast.success(`Reservation placed (Status: ${res.status})`);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const selfRenew = async (txnId: number) => {
    try {
      const res = await apiFetch<{ new_due_date: string }>(`/api/transactions/${txnId}/renew`, {
        method: "POST",
        body: JSON.stringify({ extra_days: 14 }),
      });
      toast.success(`Loan renewed until ${res.new_due_date.slice(0, 10)}`);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const categories = ["All", ...Array.from(new Set(books.map((b) => b.category).filter(Boolean)))];
  const filteredBooks = books.filter((b) => category === "All" || b.category === category);

  const member = summary?.member;
  const activeLoans = summary?.active_loans || [];
  const recs = summary?.recommendations || [];
  const fines = summary?.fines || [];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-blue-600 to-emerald-600 text-white p-6 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wider opacity-85 font-semibold">Self-Service OPAC Portal</div>
          <h2 className="text-xl md:text-2xl font-bold mt-1">
            Welcome, {member?.full_name || "Library Member"}
          </h2>
          <p className="text-xs md:text-sm opacity-90 mt-1">
            {member
              ? `${member.member_code} • ${member.membership_tier} Tier • Borrowing Limit: ${activeLoans.length}/${member.max_books_allowed}`
              : "Browse catalog, reserve books, and track due dates."}
          </p>
        </div>

        <div className="flex gap-2 w-full md:w-auto">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && smartSearch()}
            placeholder="AI Search books by topic, title, or typo..."
            className="flex-1 md:w-72 rounded-xl bg-white/15 backdrop-blur px-3.5 py-2.5 text-sm text-white placeholder-white/75 outline-none border border-white/25"
          />
          <button
            type="button"
            onClick={smartSearch}
            className="px-4 py-2.5 rounded-xl bg-white text-blue-700 text-xs font-bold hover:bg-slate-100 cursor-pointer inline-flex items-center gap-1.5"
          >
            <Search className="w-4 h-4" /> Find
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-600" /> My Active Loans ({activeLoans.length})
          </h3>
          {activeLoans.length === 0 ? (
            <div className="text-xs text-slate-500 py-4">You have no books currently checked out.</div>
          ) : (
            <div className="space-y-2.5">
              {activeLoans.map((l: any) => {
                const daysLeft = Math.ceil((new Date(l.due_date).getTime() - Date.now()) / 86400000);
                return (
                  <div
                    key={l.transaction_id}
                    className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-sm">{l.title}</div>
                      <div className="text-xs text-slate-500">
                        Due: {String(l.due_date).slice(0, 10)} •{" "}
                        <span className={daysLeft < 0 ? "text-rose-600 font-semibold" : "text-emerald-600 font-semibold"}>
                          {daysLeft < 0 ? `${Math.abs(daysLeft)} day(s) overdue` : `${daysLeft} day(s) remaining`}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => selfRenew(l.transaction_id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Renew (+14d)
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {fines.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-bold flex items-center gap-1.5 mb-2">
                <Wallet className="w-3.5 h-3.5 text-rose-500" /> My Fines
              </div>
              {fines.map((f: any) => (
                <div key={f.fine_id} className="text-xs flex justify-between py-1">
                  <span>{f.book_title} ({f.reason})</span>
                  <span className="font-semibold">₹{f.amount} — {f.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3">
          <h3 className="text-sm font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" /> Recommended For You
          </h3>
          <div className="space-y-2.5">
            {recs.map((r: any) => (
              <div key={r.book_id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 space-y-1">
                <div className="text-xs font-bold">{r.title}</div>
                <div className="text-[11px] text-slate-500">{r.author} • {r.match_reason || r.category}</div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[11px] text-emerald-600 font-semibold">{r.available_copies} avail</span>
                  <button
                    type="button"
                    onClick={() => reserveBook(r.book_id)}
                    className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    Reserve Hold →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
                category === c
                  ? "bg-blue-600 text-white"
                  : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBooks.map((b) => (
            <div
              key={b.book_id}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {b.category || "General"} • Rack {b.rack_location || "-"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      b.available_copies > 0 ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"
                    }`}
                  >
                    {b.available_copies > 0 ? `${b.available_copies} Available` : "Waitlist Only"}
                  </span>
                </div>
                <h4 className="font-bold text-sm mt-2 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-blue-600 shrink-0" /> {b.title}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">{b.author} • ISBN {b.isbn}</p>
              </div>
              <button
                type="button"
                onClick={() => reserveBook(b.book_id)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-blue-600/30 bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-600 hover:text-white transition cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                {b.available_copies > 0 ? "Reserve for Pickup (48h)" : "Join Waitlist Queue"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
