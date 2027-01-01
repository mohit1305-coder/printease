"use client";

import React, { useEffect, useState } from "react";
import { Search, Users } from "lucide-react";

interface CustomerRow {
  id: string;
  name: string;
  mobile: string;
  email?: string | null;
  isVerified: boolean;
  orderCount: number;
  totalSpent: number;
  lastOrderAt?: string | null;
}

export default function AdminCustomersPage() {
  const [q, setQ] = useState("");
  const [customers, setCustomers] = useState<CustomerRow[]>([]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      const res = await fetch(`/api/admin/customers?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const json = await res.json();
        setCustomers(json.customers || []);
      }
    }, 200);
    return () => clearTimeout(timer);
  }, [q]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900">
            <Users className="h-6 w-6 text-blue-600" /> Customers
          </h1>
          <p className="text-xs text-slate-500">Customer directory, verification status, and lifetime spend</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, mobile, email..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Verified</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3">Total Spent</th>
                <th className="px-4 py-3">Last Order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{c.name}</p>
                    {c.email && <p className="text-slate-500">{c.email}</p>}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-700">{c.mobile}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        c.isVerified ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {c.isVerified ? "Verified" : "Guest"}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-800">{c.orderCount}</td>
                  <td className="px-4 py-3 font-bold text-blue-600">₹{c.totalSpent.toFixed(2)}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {c.lastOrderAt ? new Date(c.lastOrderAt).toLocaleDateString() : "—"}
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
