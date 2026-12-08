import React, { useEffect, useMemo, useState } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import {
  BookOpen, Download, LayoutGrid, List, MapPin, Plus, QrCode, Search, Sparkles, Upload, X
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "../api/client";
import { DataTable } from "../components/DataTable";
import type { Book } from "../types/lms";

interface BooksPageProps {
  branchId: number | null;
  refreshTick: number;
  initialCategory?: string;
  initialStock?: string;
}

const COVER_ACCENTS = [
  "from-blue-600 to-indigo-700",
  "from-emerald-600 to-teal-700",
  "from-amber-500 to-orange-600",
  "from-purple-600 to-fuchsia-700",
  "from-rose-600 to-pink-700",
  "from-cyan-600 to-blue-700",
];

export function BooksPage({ branchId, refreshTick, initialCategory = "All", initialStock = "All" }: BooksPageProps) {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState(initialCategory);
  const [stockFilter, setStockFilter] = useState(initialStock);
  const [smartMode, setSmartMode] = useState(false);

  const [inspectedBook, setInspectedBook] = useState<Book | null>(null);
  const [modalBook, setModalBook] = useState<Partial<Book> | null>(null);
  const [isbnLookupLoading, setIsbnLookupLoading] = useState(false);
  const [qrBook, setQrBook] = useState<Book | null>(null);
  const [qrUrl, setQrUrl] = useState("");
  const [rackModal, setRackModal] = useState<string | null>(null);

  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState(
    "isbn,title,author,category,publisher,total_copies,rack_location\n978-0131103627,The C Programming Language,Kernighan & Ritchie,Programming,Prentice Hall,4,CS-A3"
  );
  const [importPreview, setImportPreview] = useState<any>(null);

  useEffect(() => { setCatFilter(initialCategory || "All"); }, [initialCategory]);
  useEffect(() => { setStockFilter(initialStock || "All"); }, [initialStock]);

  const load = async (query = q, smart = smartMode) => {
    setLoading(true);
    try {
      if (smart && query.trim()) {
        const res = await apiFetch<Book[]>(`/api/books/smart-search?q=${encodeURIComponent(query)}`);
        setBooks(res);
      } else {
        const bParam = branchId ? `&branch_id=${branchId}` : "";
        const res = await apiFetch<{ items: Book[] }>(`/api/books?q=${encodeURIComponent(query)}&page_size=200${bParam}`);
        setBooks(res.items || []);
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [branchId, refreshTick]);

  const categories = useMemo(() => ["All", ...Array.from(new Set(books.map((b) => b.category).filter(Boolean)))], [books]);
  const filtered = useMemo(() => books.filter((b) => {
    if (catFilter !== "All" && b.category !== catFilter) return false;
    if (stockFilter === "In Stock" && b.available_copies <= 0) return false;
    if (stockFilter === "Out of Stock" && b.available_copies > 0) return false;
    return true;
  }), [books, catFilter, stockFilter]);

  const lookupIsbn = async () => {
    const isbn = modalBook?.isbn?.trim();
    if (!isbn) { toast.error("Enter an ISBN first."); return; }
    setIsbnLookupLoading(true);
    try {
      const res = await apiFetch<any>(`/api/books/isbn-lookup/${encodeURIComponent(isbn)}`);
      if (res.found) {
        setModalBook((prev) => ({
          ...prev,
          title: res.title || prev?.title,
          author: res.author || prev?.author,
          publisher: res.publisher || prev?.publisher,
          category: res.category || prev?.category,
        }));
        toast.success("Metadata auto-filled from OpenLibrary!");
      } else {
        toast.info("No online metadata matched this ISBN.");
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setIsbnLookupLoading(false);
    }
  };

  const saveBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalBook) return;
    const payload = {
      isbn: modalBook.isbn || "",
      title: modalBook.title || "",
      author: modalBook.author || "",
      category: modalBook.category || "",
      publisher: modalBook.publisher || "",
      rack_location: modalBook.rack_location || "",
      total_copies: Number(modalBook.total_copies ?? 1),
    };
    try {
      if (modalBook.book_id) {
        await apiFetch(`/api/books/${modalBook.book_id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast.success("Book updated");
      } else {
        const bQuery = branchId ? `?branch_id=${branchId}` : "";
        await apiFetch(`/api/books${bQuery}`, { method: "POST", body: JSON.stringify(payload) });
        toast.success("Book added to catalog");
      }
      setModalBook(null);
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const removeBook = async (id: number) => {
    try {
      await apiFetch(`/api/books/${id}`, { method: "DELETE" });
      toast.success("Book removed/archived");
      setInspectedBook(null);
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const openQr = async (b: Book) => {
    try {
      const res = await apiFetch<Response>(`/api/books/${b.book_id}/qr`);
      const blob = await res.blob();
      setQrUrl(URL.createObjectURL(blob));
      setQrBook(b);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const exportCsv = async () => {
    try {
      const res = await apiFetch<Response>("/api/books/export-csv");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "library_books_export.csv";
      a.click();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const runCsvImport = async (dryRun: boolean) => {
    try {
      const res = await apiFetch<any>("/api/books/import-csv", {
        method: "POST",
        body: JSON.stringify({ csv_text: csvText, dry_run: dryRun }),
      });
      setImportPreview(res);
      if (!dryRun) {
        toast.success(`Imported ${res.imported} books (${res.skipped} skipped)`);
        setShowImport(false);
        setImportPreview(null);
        load();
      } else {
        toast.info(`Dry Run: ${res.imported} valid, ${res.skipped} errors`);
      }
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const onDropFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    setCsvText(await file.text());
    toast.success(`Loaded ${file.name}`);
  };

  const columns: ColumnDef<Book>[] = [
    { accessorKey: "book_id", header: "ID", cell: ({ row }) => <span className="font-mono text-xs">#{row.original.book_id}</span> },
    {
      accessorKey: "title",
      header: "Title & ISBN",
      cell: ({ row }) => (
        <button type="button" onClick={() => setInspectedBook(row.original)} className="text-left hover:text-blue-600 cursor-pointer">
          <div className="font-semibold">{row.original.title}</div>
          <div className="text-[11px] text-slate-500">{row.original.isbn}</div>
        </button>
      ),
    },
    { accessorKey: "author", header: "Author" },
    { accessorKey: "category", header: "Category", cell: ({ row }) => row.original.category || "-" },
    {
      accessorKey: "rack_location",
      header: "Rack",
      cell: ({ row }) =>
        row.original.rack_location ? (
          <button
            type="button"
            onClick={() => setRackModal(row.original.rack_location)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-semibold hover:bg-blue-600 hover:text-white cursor-pointer"
          >
            <MapPin className="w-3 h-3" /> {row.original.rack_location}
          </button>
        ) : "-",
    },
    { accessorKey: "available_copies", header: "Stock", cell: ({ row }) => <span className="tabular-nums font-medium">{row.original.available_copies} / {row.original.total_copies}</span> },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${row.original.available_copies > 0 ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}>
          {row.original.available_copies > 0 ? "In Stock" : "Out of Stock"}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => openQr(row.original)} title="QR Label" className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer"><QrCode className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => setModalBook(row.original)} className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Edit</button>
          <button type="button" onClick={() => removeBook(row.original.book_id)} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer">Delete</button>
        </div>
      ),
    },
  ];

  const rackBooks = rackModal ? books.filter((b) => b.rack_location === rackModal) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && load(q, smartMode)}
              placeholder="Search title, author, ISBN, typo..."
              className="w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs outline-none focus:border-blue-500"
            />
          </div>
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs">
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs">
            <option>All</option><option>In Stock</option><option>Out of Stock</option>
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
            <input type="checkbox" checked={smartMode} onChange={(e) => setSmartMode(e.target.checked)} />
            AI Search
          </label>
          <button type="button" onClick={() => load(q, smartMode)} className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer">Search</button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={`p-1.5 rounded-lg cursor-pointer ${viewMode === "grid" ? "bg-blue-600 text-white" : "text-slate-500"}`}
              title="Card Grid View"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`p-1.5 rounded-lg cursor-pointer ${viewMode === "table" ? "bg-blue-600 text-white" : "text-slate-500"}`}
              title="Table View"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>
          <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"><Download className="w-3.5 h-3.5" /> CSV</button>
          <button type="button" onClick={() => setShowImport(true)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer"><Upload className="w-3.5 h-3.5" /> Import</button>
          <button type="button" onClick={() => setModalBook({ total_copies: 1 })} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"><Plus className="w-3.5 h-3.5" /> Add Book</button>
        </div>
      </div>

      {viewMode === "table" ? (
        <DataTable data={filtered} columns={columns} loading={loading} pageSize={8} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((b, idx) => {
            const accent = COVER_ACCENTS[idx % COVER_ACCENTS.length];
            const pct = b.total_copies > 0 ? Math.round((b.available_copies / b.total_copies) * 100) : 0;
            return (
              <div
                key={b.book_id}
                onClick={() => setInspectedBook(b)}
                className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-blue-500 hover:-translate-y-0.5 transition overflow-hidden cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className={`h-24 bg-gradient-to-br ${accent} p-4 text-white flex flex-col justify-between`}>
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider opacity-90">
                      <span>{b.category || "General"}</span>
                      <span className="font-mono">#{b.book_id}</span>
                    </div>
                    <div className="font-bold text-sm leading-snug line-clamp-2">{b.title}</div>
                  </div>
                  <div className="p-4 space-y-2.5">
                    <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">{b.author}</div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="font-mono">{b.isbn}</span>
                      {b.rack_location && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setRackModal(b.rack_location); }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold hover:bg-blue-600 hover:text-white"
                        >
                          <MapPin className="w-3 h-3" /> {b.rack_location}
                        </button>
                      )}
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className={b.available_copies > 0 ? "text-emerald-600" : "text-rose-600"}>
                          {b.available_copies > 0 ? `${b.available_copies} Available` : "Out of Stock"}
                        </span>
                        <span className="text-slate-400">{b.total_copies} total</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${b.available_copies > 0 ? "bg-emerald-500" : "bg-rose-500"}`} style={{ width: `${Math.max(8, pct)}%` }} />
                      </div>
                    </div>
                  </div>
                </div>
                <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/70 dark:bg-slate-800/30">
                  <button type="button" onClick={(e) => { e.stopPropagation(); openQr(b); }} className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer">
                    <QrCode className="w-3.5 h-3.5" /> QR
                  </button>
                  <div className="flex gap-2">
                    <button type="button" onClick={(e) => { e.stopPropagation(); setModalBook(b); }} className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer">Edit</button>
                    <button type="button" onClick={(e) => { e.stopPropagation(); removeBook(b.book_id); }} className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer">Delete</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {inspectedBook && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end" onClick={() => setInspectedBook(null)}>
          <div className="animate-drawer w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between shadow-2xl overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-xs font-bold uppercase text-blue-600">
                  <BookOpen className="w-4 h-4" /> Book Inspector #{inspectedBook.book_id}
                </div>
                <button type="button" onClick={() => setInspectedBook(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <h3 className="text-lg font-bold">{inspectedBook.title}</h3>
              <div className="text-xs space-y-2 border-y border-slate-100 dark:border-slate-800 py-4">
                <div className="flex justify-between"><span className="text-slate-500">Author</span><strong>{inspectedBook.author}</strong></div>
                <div className="flex justify-between"><span className="text-slate-500">ISBN</span><span className="font-mono">{inspectedBook.isbn}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Category</span><span>{inspectedBook.category || "-"}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Publisher</span><span>{inspectedBook.publisher || "-"}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Rack Location</span><span>{inspectedBook.rack_location || "-"}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Availability</span><strong>{inspectedBook.available_copies} / {inspectedBook.total_copies}</strong></div>
              </div>
            </div>
            <div className="flex gap-2 pt-4">
              <button type="button" onClick={() => { openQr(inspectedBook); }} className="flex-1 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">QR Label</button>
              <button type="button" onClick={() => { setModalBook(inspectedBook); setInspectedBook(null); }} className="flex-1 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">Edit Book</button>
            </div>
          </div>
        </div>
      )}

      {modalBook && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4">
          <form onSubmit={saveBook} className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3 shadow-2xl">
            <h3 className="font-bold text-base">{modalBook.book_id ? "Edit Book" : "Add New Book"}</h3>
            <div>
              <label className="text-xs font-semibold text-slate-500">ISBN *</label>
              <div className="flex gap-2 mt-1">
                <input required value={modalBook.isbn || ""} onChange={(e) => setModalBook({ ...modalBook, isbn: e.target.value })} className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
                <button type="button" onClick={lookupIsbn} disabled={isbnLookupLoading} className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer">
                  <Sparkles className="w-3.5 h-3.5" /> {isbnLookupLoading ? "Fetching..." : "Auto-Fill ISBN"}
                </button>
              </div>
            </div>
            <div><label className="text-xs font-semibold text-slate-500">Title *</label><input required value={modalBook.title || ""} onChange={(e) => setModalBook({ ...modalBook, title: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Author *</label><input required value={modalBook.author || ""} onChange={(e) => setModalBook({ ...modalBook, author: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-xs font-semibold text-slate-500">Category</label><input value={modalBook.category || ""} onChange={(e) => setModalBook({ ...modalBook, category: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
              <div><label className="text-xs font-semibold text-slate-500">Rack Location</label><input value={modalBook.rack_location || ""} onChange={(e) => setModalBook({ ...modalBook, rack_location: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="text-xs font-semibold text-slate-500">Publisher</label><input value={modalBook.publisher || ""} onChange={(e) => setModalBook({ ...modalBook, publisher: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
              <div><label className="text-xs font-semibold text-slate-500">Total Copies *</label><input required type="number" min={0} value={modalBook.total_copies ?? 1} onChange={(e) => setModalBook({ ...modalBook, total_copies: Number(e.target.value) })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalBook(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">Save Book</button>
            </div>
          </form>
        </div>
      )}

      {qrBook && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4" onClick={() => setQrBook(null)}>
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-base">QR Shelf Label — #{qrBook.book_id}</h3>
            <p className="text-xs text-slate-500">{qrBook.title} (Rack {qrBook.rack_location || "General"})</p>
            <img src={qrUrl} alt="Book QR" className="w-48 h-48 mx-auto rounded-xl border border-slate-200" />
            <div className="flex justify-center gap-2 pt-2">
              <a href={qrUrl} download={`qr_book_${qrBook.book_id}.png`} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold">Download PNG</a>
              <button type="button" onClick={() => setQrBook(null)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}

      {rackModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4" onClick={() => setRackModal(null)}>
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-base flex items-center gap-2"><MapPin className="w-4 h-4 text-blue-600" /> Shelf / Rack Locator: {rackModal}</h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {rackBooks.map((rb) => (
                <div key={rb.book_id} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex justify-between text-xs">
                  <span><strong>{rb.title}</strong> ({rb.author})</span>
                  <span className="font-semibold text-emerald-600">{rb.available_copies}/{rb.total_copies}</span>
                </div>
              ))}
            </div>
            <div className="text-right">
              <button type="button" onClick={() => setRackModal(null)} className="px-4 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer">Close</button>
            </div>
          </div>
        </div>
      )}

      {showImport && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xl">
            <h3 className="font-bold text-base">Drag-and-Drop Bulk CSV Book Import</h3>
            <div onDragOver={(e) => e.preventDefault()} onDrop={onDropFile} className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 text-center text-xs text-slate-500">
              Drag &amp; drop a <code>.csv</code> file here or edit CSV rows below:
            </div>
            <textarea rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-xs font-mono" />
            {importPreview && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1 max-h-36 overflow-y-auto">
                <div className="font-bold">Validation Preview: {importPreview.imported} valid, {importPreview.skipped} skipped</div>
                {importPreview.errors?.map((err: string, idx: number) => <div key={idx} className="text-rose-500">• {err}</div>)}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => { setShowImport(false); setImportPreview(null); }} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="button" onClick={() => runCsvImport(true)} className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer">Validate (Dry Run)</button>
              <button type="button" onClick={() => runCsvImport(false)} className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer">Commit Import</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
