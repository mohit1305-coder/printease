"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Power, UserCog } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

interface EmployeeItem {
  id: string;
  employeeCode: string;
  designation: string;
  phone?: string | null;
  isActive: boolean;
  user: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
    role: { name: string };
  };
  _count?: { assignedOrders: number; pickupRecords: number };
}

export default function AdminEmployeesPage() {
  const { toast } = useToast();
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    designation: "Print Operator",
    roleName: "STAFF",
  });

  const loadEmployees = useCallback(async () => {
    const res = await fetch("/api/admin/employees");
    if (res.ok) {
      const json = await res.json();
      setEmployees(json.employees || []);
    }
  }, []);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Could not add employee", description: json.error });
      return;
    }
    toast({ type: "success", title: "Staff account created!" });
    setForm({ name: "", email: "", password: "", phone: "", designation: "Print Operator", roleName: "STAFF" });
    await loadEmployees();
  }

  async function toggleEmployee(emp: EmployeeItem) {
    const res = await fetch("/api/admin/employees", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ employeeId: emp.id, isActive: !emp.isActive }),
    });
    if (res.ok) {
      toast({ type: "info", title: `${emp.user.name} ${emp.isActive ? "deactivated" : "activated"}` });
      await loadEmployees();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900">
          <UserCog className="h-6 w-6 text-blue-600" /> Employee Management
        </h1>
        <p className="text-xs text-slate-500">
          Create restricted Staff accounts for printing queue and pickup token verification.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:grid-cols-6"
      >
        <input
          type="text"
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Full Name"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <input
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          placeholder="Email"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <input
          type="password"
          required
          minLength={6}
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          placeholder="Password (min 6 chars)"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={form.designation}
          onChange={(e) => setForm({ ...form, designation: e.target.value })}
          placeholder="Designation"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <select
          value={form.roleName}
          onChange={(e) => setForm({ ...form, roleName: e.target.value })}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        >
          <option value="STAFF">Staff (Restricted)</option>
          <option value="ADMIN">Admin (Full Access)</option>
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> Add Staff
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Name & Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Designation</th>
                <th className="px-4 py-3">Pickups Handled</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3 font-bold text-slate-700">{e.employeeCode}</td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{e.user.name}</p>
                    <p className="text-slate-500">{e.user.email}</p>
                  </td>
                  <td className="px-4 py-3 font-semibold text-blue-600">{e.user.role.name}</td>
                  <td className="px-4 py-3 text-slate-600">{e.designation}</td>
                  <td className="px-4 py-3 font-bold text-slate-800">{e._count?.pickupRecords ?? 0}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        e.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {e.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => void toggleEmployee(e)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                      title="Activate / Deactivate"
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
