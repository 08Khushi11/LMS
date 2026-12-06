import React, { useEffect, useState } from "react";
import { Database, Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "../api/client";
import type { Branch, Institution, User } from "../types/lms";

export function SaaSAdminPage({
  user,
  refreshTick,
  onBranchChange,
}: {
  user: User;
  refreshTick: number;
  onBranchChange: () => void;
}) {
  const [plans, setPlans] = useState<Record<string, any>>({});
  const [currentInst, setCurrentInst] = useState<Institution | null>(null);
  const [overview, setOverview] = useState<any>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [showAddInst, setShowAddInst] = useState(false);
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [showAddUser, setShowAddUser] = useState(false);

  const load = async () => {
    try {
      const [p, b, cur] = await Promise.all([
        apiFetch("/api/saas/plans"),
        apiFetch<Branch[]>("/api/saas/branches"),
        apiFetch<Institution>("/api/saas/current"),
      ]);
      setPlans(p);
      setBranches(b);
      setCurrentInst(cur);
      if (user.role === "SuperAdmin") setOverview(await apiFetch("/api/saas/overview"));
      if (["SuperAdmin", "Admin"].includes(user.role)) {
        const [uList, aLogs] = await Promise.all([apiFetch<User[]>("/api/users"), apiFetch<any[]>("/api/audit-logs")]);
        setUsers(uList);
        setLogs(aLogs);
      }
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  useEffect(() => { load(); }, [refreshTick]);

  const upgradePlan = async (planTier: string) => {
    try {
      await apiFetch("/api/saas/institutions/current/plan", {
        method: "PATCH",
        body: JSON.stringify({ plan_tier: planTier, subscription_status: "Active" }),
      });
      toast.success(`Switched active plan to ${planTier}`);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const toggleUser = async (u: User) => {
    try {
      await apiFetch(`/api/users/${u.user_id}/status?is_active=${u.is_active ? "false" : "true"}`, { method: "PATCH" });
      toast.success(`Updated user '${u.username}' status`);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const backupNow = async () => {
    try {
      const res = await apiFetch<{ backup_path: string }>("/api/system/backup", { method: "POST" });
      toast.success(`Online backup created: ${res.backup_path}`);
      load();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const addInst = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await apiFetch("/api/saas/institutions", {
        method: "POST",
        body: JSON.stringify({ name: f.get("name"), plan_tier: f.get("plan_tier") }),
      });
      toast.success("Tenant onboarded");
      setShowAddInst(false);
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const addBranch = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await apiFetch("/api/saas/branches", {
        method: "POST",
        body: JSON.stringify({ name: f.get("name"), code: f.get("code"), address: f.get("address") }),
      });
      toast.success("Branch added");
      setShowAddBranch(false);
      load();
      onBranchChange();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const addUser = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await apiFetch("/api/users", {
        method: "POST",
        body: JSON.stringify({
          username: f.get("username"),
          full_name: f.get("full_name"),
          password: f.get("password"),
          role: f.get("role"),
          email: f.get("email"),
        }),
      });
      toast.success("Staff user created");
      setShowAddUser(false);
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      {overview && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs font-semibold text-slate-500">Active SaaS Tenants</div>
              <div className="text-2xl font-bold mt-1">{overview.active_tenants}</div>
            </div>
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs font-semibold text-slate-500">Monthly Recurring Revenue (MRR)</div>
              <div className="text-2xl font-bold mt-1 text-emerald-600">₹{overview.mrr_inr.toLocaleString()}</div>
            </div>
            <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs font-semibold text-slate-500">Annualized Run Rate (ARR)</div>
              <div className="text-2xl font-bold mt-1 text-blue-600">₹{overview.arr_inr.toLocaleString()}</div>
            </div>
          </div>

          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Multi-Tenant Institutions ({overview.tenants.length})</h3>
              <button type="button" onClick={() => setShowAddInst(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Onboard Tenant
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2">Institution</th><th>Plan</th><th>Monthly</th><th>Branches</th><th>Books</th><th>Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {overview.tenants.map((t: Institution) => (
                    <tr key={t.institution_id}>
                      <td className="py-2.5"><strong>{t.name}</strong> <span className="text-slate-400">({t.slug})</span></td>
                      <td><span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 font-semibold">{t.plan_tier}</span></td>
                      <td>₹{t.monthly_price_inr.toLocaleString()}</td>
                      <td>{t.branch_count} / {t.max_branches}</td>
                      <td>{t.book_count} / {t.max_books.toLocaleString()}</td>
                      <td><span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 font-semibold">{t.subscription_status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-base">Subscription Plans & Self-Serve Upgrade</h3>
            <p className="text-xs text-slate-500">Current Workspace Plan: <strong>{currentInst?.plan_tier}</strong></p>
          </div>
          <button type="button" onClick={backupNow} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">
            <Database className="w-3.5 h-3.5" /> Create Online DB Backup
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Object.entries(plans).map(([tier, p]) => {
            const active = currentInst?.plan_tier === tier;
            return (
              <div key={tier} className={`p-4 rounded-xl border ${active ? "border-blue-600 bg-blue-50/40 dark:bg-blue-950/20" : "border-slate-200 dark:border-slate-800"} flex flex-col justify-between gap-3`}>
                <div>
                  <div className="font-bold text-sm">{tier}</div>
                  <div className="text-xl font-extrabold mt-1">₹{p.monthly_price_inr.toLocaleString()}<span className="text-xs font-normal text-slate-500">/mo</span></div>
                  <div className="text-[11px] text-slate-500 mt-1">{p.max_books.toLocaleString()} books • {p.max_members.toLocaleString()} members • {p.max_branches} branches</div>
                </div>
                {["SuperAdmin", "Admin"].includes(user.role) && (
                  <button
                    type="button"
                    disabled={active}
                    onClick={() => upgradePlan(tier)}
                    className={`w-full py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${active ? "bg-emerald-600 text-white opacity-80" : "bg-slate-900 dark:bg-slate-800 text-white hover:bg-blue-600"}`}
                  >
                    {active ? "Active Plan" : "Switch Plan"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base">Library Branches ({branches.length})</h3>
            <button type="button" onClick={() => setShowAddBranch(true)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add Branch
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {branches.map((b) => (
              <div key={b.branch_id} className="py-2.5">
                <div className="text-sm font-semibold">{b.name} <span className="ml-1 px-2 py-0.5 rounded bg-blue-500/15 text-blue-600 text-[11px]">{b.code}</span></div>
                <div className="text-xs text-slate-500">{b.address || "Main Campus"}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-blue-600" /> RBAC Users ({users.length})</h3>
            {["SuperAdmin", "Admin"].includes(user.role) && (
              <button type="button" onClick={() => setShowAddUser(true)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Add User
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {users.map((u) => (
              <div key={u.user_id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                <div><strong>{u.full_name}</strong> ({u.username}) • <span className="text-blue-600 font-semibold">{u.role}</span></div>
                <button type="button" onClick={() => toggleUser(u)} className={`px-2.5 py-1 rounded-full font-semibold cursor-pointer ${u.is_active ? "bg-emerald-500/15 text-emerald-600" : "bg-rose-500/15 text-rose-600"}`}>
                  {u.is_active ? "Active" : "Disabled"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <h3 className="font-bold text-base">Immutable Security & Audit Trail ({logs.length})</h3>
        <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {logs.slice(0, 30).map((l) => (
            <div key={l.log_id} className="py-2">
              <span className="text-slate-400 mr-2">{String(l.created_at).slice(0, 19)}</span>
              <strong>{l.username}</strong> • <span className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-600 font-semibold">{l.action}</span> • {l.details}
            </div>
          ))}
        </div>
      </div>

      {showAddInst && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4">
          <form onSubmit={addInst} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-2xl">
            <h3 className="font-bold text-base">Onboard New Institution</h3>
            <div><label className="text-xs font-semibold text-slate-500">Institution Name *</label><input name="name" required className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Plan</label><select name="plan_tier" defaultValue="Standard" className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"><option className="dark:bg-slate-900">Starter</option><option className="dark:bg-slate-900">Standard</option><option className="dark:bg-slate-900">Institution</option><option className="dark:bg-slate-900">Enterprise</option></select></div>
            <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowAddInst(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button><button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer">Create Tenant</button></div>
          </form>
        </div>
      )}

      {showAddBranch && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4">
          <form onSubmit={addBranch} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-2xl">
            <h3 className="font-bold text-base">Add Library Branch</h3>
            <div><label className="text-xs font-semibold text-slate-500">Branch Name *</label><input name="name" required className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Branch Code *</label><input name="code" required placeholder="e.g. SCI-04" className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Address</label><input name="address" className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowAddBranch(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button><button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">Add Branch</button></div>
          </form>
        </div>
      )}

      {showAddUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs grid place-items-center p-4">
          <form onSubmit={addUser} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-3 shadow-2xl">
            <h3 className="font-bold text-base">Create RBAC User</h3>
            <div><label className="text-xs font-semibold text-slate-500">Username *</label><input name="username" required className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Full Name *</label><input name="full_name" required className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Email</label><input name="email" className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Password (min 6 chars) *</label><input name="password" type="password" minLength={6} required className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm" /></div>
            <div><label className="text-xs font-semibold text-slate-500">Role</label><select name="role" defaultValue="Librarian" className="w-full mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"><option className="dark:bg-slate-900">Admin</option><option className="dark:bg-slate-900">Librarian</option><option className="dark:bg-slate-900">Staff</option><option className="dark:bg-slate-900">Faculty</option><option className="dark:bg-slate-900">Student</option></select></div>
            <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setShowAddUser(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">Cancel</button><button type="submit" className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold cursor-pointer">Create User</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
