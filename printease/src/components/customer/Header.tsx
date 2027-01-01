"use client";

import React from "react";
import Link from "next/link";
import { Printer, Search, History, ShieldCheck, Store } from "lucide-react";

interface HeaderProps {
  shopSlug?: string;
  shopName?: string;
}

export function Header({ shopSlug = "printease-studio", shopName = "PrintEase" }: HeaderProps) {
  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white shadow-sm">
            <Printer className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Print<span className="text-blue-600">Ease</span>
            </span>
            <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
              {shopName}
            </p>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
          <a href={`/shop/${shopSlug}#order-now`} className="hover:text-blue-600 transition-colors">
            Upload & Print
          </a>
          <a href={`/shop/${shopSlug}#services`} className="hover:text-blue-600 transition-colors">
            Services
          </a>
          <a href={`/shop/${shopSlug}#pricing`} className="hover:text-blue-600 transition-colors">
            Pricing
          </a>
          <Link href="/track" className="inline-flex items-center gap-1.5 hover:text-blue-600 transition-colors">
            <Search className="h-4 w-4" />
            Track Order
          </Link>
          <Link href="/orders" className="inline-flex items-center gap-1.5 hover:text-blue-600 transition-colors">
            <History className="h-4 w-4" />
            My Orders
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          <Link
            href="/shop/abc-studio"
            className="hidden items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
            title="Switch to second demo shop"
          >
            <Store className="h-3.5 w-3.5 text-violet-600" />
            Multi-Shop
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Staff / Admin
          </Link>
        </div>
      </div>
    </header>
  );
}
