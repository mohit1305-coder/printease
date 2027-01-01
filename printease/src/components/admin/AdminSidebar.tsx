"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  PackageCheck,
  Printer,
  QrCode,
  Settings,
  Sliders,
  Users,
  UserCog,
  Layers,
  ExternalLink,
} from "lucide-react";

export interface StaffUserInfo {
  sub: string;
  name: string;
  email: string;
  role: "ADMIN" | "STAFF" | "SUPER_ADMIN" | "CUSTOMER";
  shopId: string;
  shopSlug?: string;
  shopName?: string;
}

export function AdminSidebar({ user }: { user: StaffUserInfo }) {
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";

  const navItems = [
    { href: "/admin", label: "Dashboard", icon: LayoutDashboard, adminOnly: false },
    { href: "/admin/orders", label: "All Orders", icon: ClipboardList, adminOnly: false },
    { href: "/admin/orders?tab=NEW", label: "New Orders", icon: Printer, adminOnly: false },
    { href: "/admin/orders?tab=QUEUE", label: "Printing Queue", icon: Layers, adminOnly: false },
    { href: "/admin/orders?tab=READY", label: "Ready for Pickup", icon: PackageCheck, adminOnly: false },
    { href: "/admin/pickup", label: "Pickup Verification", icon: QrCode, adminOnly: false },
    { href: "/admin/customers", label: "Customers", icon: Users, adminOnly: true },
    { href: "/admin/services", label: "Services", icon: Layers, adminOnly: true },
    { href: "/admin/pricing", label: "Pricing Management", icon: Sliders, adminOnly: true },
    { href: "/admin/payments", label: "Payments & Refunds", icon: CreditCard, adminOnly: true },
    { href: "/admin/employees", label: "Employees", icon: UserCog, adminOnly: true },
    { href: "/admin/whatsapp", label: "WhatsApp Automation", icon: MessageCircle, adminOnly: false },
    { href: "/admin/analytics", label: "Reports & Analytics", icon: BarChart3, adminOnly: true },
    { href: "/admin/settings", label: "Shop Settings", icon: Settings, adminOnly: true },
  ].filter((item) => !item.adminOnly || isAdmin);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-white lg:w-64 lg:border-b-0 lg:border-r">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <Link href="/admin" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white">
            <Printer className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-black text-slate-900">PrintEase</p>
            <p className="text-[11px] font-semibold text-blue-600">{user.role} PORTAL</p>
          </div>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {navItems.map((item) => {
            const Icon = item.icon;
            const baseHref = item.href.split("?")[0];
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname === baseHref && !item.href.includes("?");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-100 p-4">
        <div className="mb-3 rounded-xl bg-slate-50 p-3">
          <p className="truncate text-xs font-bold text-slate-900">{user.name}</p>
          <p className="truncate text-[11px] text-slate-500">{user.shopName || "PrintEase Studio"}</p>
        </div>
        <div className="flex gap-2">
          <Link
            href={user.shopSlug ? `/shop/${user.shopSlug}` : "/"}
            className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Storefront
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex items-center justify-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
