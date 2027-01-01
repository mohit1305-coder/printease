"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  IndianRupee,
  PackageCheck,
  Printer,
  QrCode,
  TrendingUp,
  Users,
} from "lucide-react";
import { useAdminUser } from "@/components/admin/AdminContext";
import { Skeleton } from "@/components/ui/Skeleton";

interface AnalyticsData {
  kpis: {
    totalOrders: number;
    todayOrders: number;
    pendingOrders: number;
    paidOrders: number;
    printingOrders: number;
    readyForPickup: number;
    deliveredOrders: number;
    totalCustomers: number;
    todayRevenue?: number;
    monthlyRevenue?: number;
    totalRevenue?: number;
  };
  statusDistribution: Array<{ status: string; count: number }>;
  weeklyChart: Array<{ label: string; revenue: number; orders: number }>;
  popularServices: Array<{ name: string; count: number; revenue: number }>;
}

export default function AdminDashboardPage() {
  const user = useAdminUser();
  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    fetch("/api/admin/analytics")
      .then((r) => r.json())
      .then((json) => setData(json));
  }, []);

  if (!data) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      </div>
    );
  }

  const maxWeekly = Math.max(1, ...data.weeklyChart.map((w) => (isAdmin ? w.revenue : w.orders)));

  const cards = [
    { label: "Total Orders", value: data.kpis.totalOrders, sub: `${data.kpis.todayOrders} today`, icon: ClipboardList, color: "text-blue-600 bg-blue-50" },
    { label: "Paid / New Orders", value: data.kpis.paidOrders, sub: `${data.kpis.pendingOrders} awaiting payment`, icon: Clock, color: "text-amber-600 bg-amber-50" },
    { label: "Printing in Progress", value: data.kpis.printingOrders, sub: "Active print queue", icon: Printer, color: "text-violet-600 bg-violet-50" },
    { label: "Ready for Pickup", value: data.kpis.readyForPickup, sub: `${data.kpis.deliveredOrders} delivered`, icon: PackageCheck, color: "text-emerald-600 bg-emerald-50" },
    ...(isAdmin
      ? [
          { label: "Daily Revenue", value: `₹${(data.kpis.todayRevenue || 0).toFixed(0)}`, sub: "Today's verified intake", icon: IndianRupee, color: "text-blue-600 bg-blue-50" },
          { label: "Monthly Revenue", value: `₹${(data.kpis.monthlyRevenue || 0).toFixed(0)}`, sub: `Total ₹${(data.kpis.totalRevenue || 0).toFixed(0)}`, icon: TrendingUp, color: "text-violet-600 bg-violet-50" },
          { label: "Total Customers", value: data.kpis.totalCustomers, sub: "Unique mobile numbers", icon: Users, color: "text-indigo-600 bg-indigo-50" },
          { label: "Completed Orders", value: data.kpis.deliveredOrders, sub: "Verified at counter", icon: CheckCircle2, color: "text-emerald-600 bg-emerald-50" },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900">
            {isAdmin ? "Shop Owner Dashboard" : "Staff Operations Overview"}
          </h1>
          <p className="text-xs text-slate-500">
            Real-time queue metrics, pickup readiness, and shop activity
          </p>
        </div>
        <div className="flex gap-2.5">
          <Link
            href="/admin/pickup"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm"
          >
            <QrCode className="h-4 w-4" /> Verify Pickup Token
          </Link>
          <Link
            href="/admin/orders"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            Open Order Queue
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{card.label}</span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.color}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-2 text-2xl font-black text-slate-900">{card.value}</p>
              <p className="mt-0.5 text-xs text-slate-500">{card.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft lg:col-span-7">
          <h2 className="text-sm font-bold text-slate-900">
            {isAdmin ? "7-Day Revenue & Order Volume" : "7-Day Order Volume"}
          </h2>
          <div className="mt-6 flex h-48 items-end gap-3">
            {data.weeklyChart.map((d) => {
              const metric = isAdmin ? d.revenue : d.orders;
              const pct = Math.max(8, Math.round((metric / maxWeekly) * 100));
              return (
                <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
                  <span className="text-[11px] font-bold text-slate-700">
                    {isAdmin ? `₹${d.revenue}` : d.orders}
                  </span>
                  <div className="flex h-32 w-full items-end rounded-lg bg-slate-100 p-1">
                    <div
                      className="w-full rounded-md bg-gradient-to-t from-blue-600 to-violet-500 transition-all"
                      style={{ height: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft lg:col-span-5">
          <h2 className="text-sm font-bold text-slate-900">Most Popular Services</h2>
          <div className="mt-4 space-y-3">
            {data.popularServices.length === 0 ? (
              <p className="text-xs text-slate-500">No service volume recorded yet.</p>
            ) : (
              data.popularServices.map((s) => (
                <div key={s.name} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                  <div>
                    <p className="font-bold text-slate-800">{s.name}</p>
                    <p className="text-slate-500">{s.count} copies/sets</p>
                  </div>
                  {isAdmin && (
                    <span className="font-extrabold text-blue-600">₹{s.revenue.toFixed(0)}</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
