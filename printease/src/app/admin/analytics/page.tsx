"use client";

import React, { useEffect, useState } from "react";
import { BarChart3 } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<{
    kpis: Record<string, number>;
    statusDistribution: Array<{ status: string; count: number }>;
    weeklyChart: Array<{ label: string; revenue: number; orders: number }>;
    popularServices: Array<{ name: string; count: number; revenue: number }>;
  } | null>(null);

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then((r) => r.json())
      .then((json) => setData(json));
  }, []);

  if (!data) {
    return <div className="p-6 text-sm text-slate-500">Loading analytics report...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900">
          <BarChart3 className="h-6 w-6 text-blue-600" /> Reports & Analytics
        </h1>
        <p className="text-xs text-slate-500">Revenue, service popularity, and order lifecycle breakdown</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <p className="text-xs font-semibold text-slate-500">Today&apos;s Revenue</p>
          <p className="mt-1 text-3xl font-black text-blue-600">
            ₹{(data.kpis.todayRevenue ?? 0).toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <p className="text-xs font-semibold text-slate-500">Monthly Revenue</p>
          <p className="mt-1 text-3xl font-black text-violet-600">
            ₹{(data.kpis.monthlyRevenue ?? 0).toFixed(2)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <p className="text-xs font-semibold text-slate-500">All-Time Verified Revenue</p>
          <p className="mt-1 text-3xl font-black text-emerald-600">
            ₹{(data.kpis.totalRevenue ?? 0).toFixed(2)}
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <h2 className="text-sm font-bold text-slate-900">Order Status Distribution</h2>
          <div className="mt-4 space-y-2.5">
            {data.statusDistribution.map((s) => (
              <div key={s.status} className="flex items-center justify-between text-xs">
                <StatusBadge status={s.status} />
                <span className="font-extrabold text-slate-900">{s.count} order(s)</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft">
          <h2 className="text-sm font-bold text-slate-900">Top Revenue Services</h2>
          <div className="mt-4 space-y-2.5 text-xs">
            {data.popularServices.map((s) => (
              <div key={s.name} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
                <span className="font-bold text-slate-800">{s.name}</span>
                <span className="font-extrabold text-blue-600">
                  ₹{s.revenue.toFixed(2)} ({s.count} units)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
