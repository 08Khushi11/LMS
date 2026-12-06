import React, { useEffect, useState } from "react";
import { type ColumnDef } from "@tanstack/react-table";
import { Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "../api/client";
import { DataTable } from "../components/DataTable";
import type { Member, Stakeholder } from "../types/lms";

export function StakeholdersPage({ refreshTick }: { refreshTick: number }) {
  const [rows, setRows] = useState<Stakeholder[]>([]);
  const [stats, setStats] = useState<any>({});
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState("All Roles");
  const [q, setQ] = useState("");
  const [modalItem, setModalItem] = useState<Partial<Stakeholder> | null>(null);

  const load = async (r = role, query = q) => {
    setLoading(true);
    try {
      const [list, st, mems] = await Promise.all([
        apiFetch<Stakeholder[]>(`/api/stakeholders?role=${encodeURIComponent(r)}&q=${encodeURIComponent(query)}`),
        apiFetch("/api/stakeholders/stats"),
        apiFetch<Member[]>("/api/members"),
      ]);
      setRows(list);
      setStats(st);
      setMembers(mems || []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [refreshTick]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalItem) return;
    const payload = {
      full_name: modalItem.full_name || "",
      email: modalItem.email || "",
      contact_number: modalItem.contact_number || "",
      address: modalItem.address || "",
      stakeholder_type: modalItem.stakeholder_type || "Student",
      notes: modalItem.notes || "",
      member_id: modalItem.member_id ? Number(modalItem.member_id) : null,
    };
    try {
      if (modalItem.stakeholder_id) {
        await apiFetch(`/api/stakeholders/${modalItem.stakeholder_id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast.success("Stakeholder updated");
      } else {
        await apiFetch("/api/stakeholders", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Stakeholder added");
      }
      setModalItem(null);
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const remove = async (id: number) => {
    try {
      await apiFetch(`/api/stakeholders/${id}`, { method: "DELETE" });
      toast.success("Stakeholder removed");
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const columns: ColumnDef<Stakeholder>[] = [
    { accessorKey: "stakeholder_id", header: "ID", cell: ({ row }) => <span className="font-mono text-xs">#{row.original.stakeholder_id}</span> },
    { accessorKey: "full_name", header: "Name", cell: ({ row }) => <span className="font-semibold">{row.original.full_name}</span> },
    { accessorKey: "stakeholder_type", header: "Role", cell: ({ row }) => <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-600">{row.original.stakeholder_type}</span> },
    { accessorKey: "email", header: "Email", cell: ({ row }) => row.original.email || "-" },
    { accessorKey: "contact_number", header: "Contact", cell: ({ row }) => row.original.contact_number || "-" },
    { accessorKey: "notes", header: "Notes", cell: ({ row }) => <span className="text-xs text-slate-500">{row.original.notes || "-"}</span> },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex gap-1.5">
          <button type="button" onClick={() => setModalItem(row.original)} className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Edit</button>
          <button type="button" onClick={() => remove(row.original.stakeholder_id)} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer">Delete</button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Total Stakeholders", val: stats.total_stakeholders || 0, filter: "All Roles" },
          { label: "Students", val: stats.total_students || 0, filter: "Student" },
          { label: "Faculty", val: stats.total_faculty || 0, filter: "Faculty" },
          { label: "Librarians & Staff", val: stats.total_librarians_staff || 0, filter: "Librarians & Staff" },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => { setRole(card.filter); load(card.filter, q); }}
            className="text-left p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-500 cursor-pointer transition"
          >
            <div className="text-xs font-semibold text-slate-500">{card.label}</div>
            <div className="text-2xl font-bold mt-1 tabular-nums">{card.val}</div>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load(role, q)} placeholder="Search name, email, contact..." className="w-56 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs outline-none" />
          </div>
          <select value={role} onChange={(e) => { setRole(e.target.value); load(e.target.value, q); }} className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs">
            <option>All Roles</option><option>Admin</option><option>Librarian</option><option>Student</option>
            <option>Faculty</option><option>Library Staff</option><option>Supplier</option><option>Other</option><option>Librarians & Staff</option>
          </select>
          <button type="button" onClick={() => load(role, q)} className="px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">Search</button>
        </div>
        <button type="button" onClick={() => setModalItem({ stakeholder_type: "Student" })} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Add Stakeholder
        </button>
      </div>

      <DataTable data={rows} columns={columns} loading={loading} pageSize={8} />

      {modalItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4">
          <form onSubmit={save} className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-2xl">
            <h3 className="font-bold text-base">{modalItem.stakeholder_id ? "Edit Stakeholder" : "Add Stakeholder"}</h3>
            <div><label className="text-xs font-semibold text-slate-500">Full Name *</label><input required value={modalItem.full_name || ""} onChange={(e) => setModalItem({ ...modalItem, full_name: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500">Role *</label>
                <select value={modalItem.stakeholder_type || "Student"} onChange={(e) => setModalItem({ ...modalItem, stakeholder_type: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm">
                  <option className="dark:bg-slate-900">Admin</option><option className="dark:bg-slate-900">Librarian</option><option className="dark:bg-slate-900">Student</option>
                  <option className="dark:bg-slate-900">Faculty</option><option className="dark:bg-slate-900">Library Staff</option><option className="dark:bg-slate-900">Supplier</option><option className="dark:bg-slate-900">Other</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">Linked Member</label>
                <select value={modalItem.member_id ?? ""} onChange={(e) => setModalItem({ ...modalItem, member_id: e.target.value ? Number(e.target.value) : null })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm">
                  <option value="" className="dark:bg-slate-900">None</option>
                  {members.map((m) => <option key={m.member_id} value={m.member_id} className="dark:bg-slate-900">#{m.member_id} - {m.full_name}</option>)}
                </select>
              </div>
            </div>
            <div><label className="text-xs font-semibold text-slate-500">Email</label><input value={modalItem.email || ""} onChange={(e) => setModalItem({ ...modalItem, email: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Contact Number</label><input value={modalItem.contact_number || ""} onChange={(e) => setModalItem({ ...modalItem, contact_number: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Address</label><input value={modalItem.address || ""} onChange={(e) => setModalItem({ ...modalItem, address: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Notes</label><input value={modalItem.notes || ""} onChange={(e) => setModalItem({ ...modalItem, notes: e.target.value })} className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalItem(null)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
