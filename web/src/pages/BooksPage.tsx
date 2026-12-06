import React, { useEffect, useMemo, useState } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { Download, MapPin, Plus, QrCode, Search, Sparkles, Upload } from "lucide-react";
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

export function BooksPage({ branchId, refreshTick, initialCategory = "All", initialStock = "All" }: BooksPageProps) {
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState(initialCategory);
  const [stockFilter, setStockFilter] = useState(initialStock);
  const [smartMode, setSmartMode] = useState(false);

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
    if (!isbn) {
      toast.error("Enter an ISBN first.");
      return;
    }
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
        toast.info("No online metadata matched this ISBN (you can enter details manually).");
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
    const text = await file.text();
    setCsvText(text);
    toast.success(`Loaded ${file.name}`);
  };

  const columns: ColumnDef<Book>[] = [
    { accessorKey: "book_id", header: "ID", cell: ({ row }) => <span className="font-mono text-xs">#{row.original.book_id}</span> },
    {
      accessorKey: "title",
      header: "Title & ISBN",
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-slate-100">{row.original.title}</div>
          <div className="text-[11px] text-slate-500">{row.original.isbn}</div>
        </div>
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
        ) : (
          "-"
        ),
    },
    {
      accessorKey: "available_copies",
      header: "Stock",
      cell: ({ row }) => (
        <span className="tabular-nums font-medium">
          {row.original.available_copies} / {row.original.total_copies}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <span
          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
            row.original.available_copies > 0
              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
              : "bg-rose-500/15 text-rose-600 dark:text-rose-400"
          }`}
        >
          {row.original.available_copies > 0 ? "In Stock" : "Out of Stock"}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openQr(row.original)}
            title="QR Label"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setModalBook(row.original)}
            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-blue-500 cursor-pointer"
          >
            Edit
          </button>
          <button
            type="button"
            onClick={() => removeBook(row.original.book_id)}
            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
          >
            Delete
          </button>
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
              className="w-60 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs outline-none focus:border-blue-500"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          >
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
          >
            <option>All</option><option>In Stock</option><option>Out of Stock</option>
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer">
            <input type="checkbox" checked={smartMode} onChange={(e) => setSmartMode(e.target.checked)} />
            AI Search
          </label>
          <button
            type="button"
            onClick={() => load(q, smartMode)}
            className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
          >
            Search
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer">
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button type="button" onClick={() => setShowImport(true)} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Bulk Import
          </button>
          <button type="button" onClick={() => setModalBook({ total_copies: 1 })} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Book
          </button>
        </div>
      </div>

      <DataTable data={filtered} columns={columns} loading={loading} pageSize={8} />

      {modalBook && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4">
          <form onSubmit={saveBook} className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3 shadow-2xl">
            <h3 className="font-bold text-base">{modalBook.book_id ? "Edit Book" : "Add New Book"}</h3>
            <div>
              <label className="text-xs font-semibold text-slate-500">ISBN *</label>
              <div className="flex gap-2 mt-1">
                <input
                  required
                  value={modalBook.isbn || ""}
                  onChange={(e) => setModalBook({ ...modalBook, isbn: e.target.value })}
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={lookupIsbn}
                  disabled={isbnLookupLoading}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> {isbnLookupLoading ? "Fetching..." : "Auto-Fill ISBN"}
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Title *</label>
              <input required value={modalBook.title || ""} onChange={(e) => setModalBook({ ...modalBook, title: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500">Author *</label>
              <input required value={modalBook.author || ""} onChange={(e) => setModalBook({ ...modalBook, author: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500">Category</label>
                <input value={modalBook.category || ""} onChange={(e) => setModalBook({ ...modalBook, category: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">Rack Location</label>
                <input value={modalBook.rack_location || ""} onChange={(e) => setModalBook({ ...modalBook, rack_location: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500">Publisher</label>
                <input value={modalBook.publisher || ""} onChange={(e) => setModalBook({ ...modalBook, publisher: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">Total Copies *</label>
                <input required type="number" min={0} value={modalBook.total_copies ?? 1} onChange={(e) => setModalBook({ ...modalBook, total_copies: Number(e.target.value) })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" />
              </div>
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
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={onDropFile}
              className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-4 text-center text-xs text-slate-500"
            >
              Drag & drop a <code>.csv</code> file here or edit CSV rows below:
            </div>
            <textarea rows={5} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3 text-xs font-mono" />
            {importPreview && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1 max-h-36 overflow-y-auto">
                <div className="font-bold">Validation Preview: {importPreview.imported} valid, {importPreview.skipped} skipped</div>
                {importPreview.errors?.map((err: string, idx: number) => (
                  <div key={idx} className="text-rose-500">• {err}</div>
                ))}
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
