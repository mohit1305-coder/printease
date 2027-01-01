"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, Printer, MapPin, Clock, AlertCircle, QrCode } from "lucide-react";
import { Header } from "@/components/customer/Header";
import { Footer } from "@/components/customer/Footer";
import { OrderTimeline } from "@/components/customer/OrderTimeline";
import { StatusBadge } from "@/components/ui/Badge";

interface TrackedOrder {
  id: string;
  orderNumber: string;
  status: string;
  customerName: string;
  totalPages: number;
  totalCopies: number;
  totalAmount: number;
  createdAt: string;
  shop: {
    name: string;
    address: string;
    city: string;
    phone: string;
    operatingHours: string;
  };
  token: {
    tokenCode: string;
    isRedeemed: boolean;
    redeemedAt: string | null;
    qrDataUrl: string;
  };
  items: Array<{
    id: string;
    serviceName: string;
    fileName?: string | null;
    colorMode: string;
    paperSize: string;
    printSide: string;
    pages: number;
    copies: number;
    lineTotal: number;
  }>;
  statusHistory: Array<{
    id: string;
    toStatus: string;
    note?: string | null;
    createdAt: string;
  }>;
}

function TrackContent() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState(searchParams.get("token") || "");
  const [mobile, setMobile] = useState(searchParams.get("mobile") || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);

  async function lookupOrder(t: string, m: string) {
    if (!t.trim()) return;
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ token: t.trim(), ...(m.trim() ? { mobile: m.trim() } : {}) });
      const res = await fetch(`/api/orders/track?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        setOrder(null);
        setError(json.error || "Unable to find order.");
      } else {
        setOrder(json.order);
      }
    } catch {
      setError("Network error while tracking order.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const initialToken = searchParams.get("token");
    if (initialToken) {
      void lookupOrder(initialToken, searchParams.get("mobile") || "");
    }
  }, [searchParams]);

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center">
        <span className="text-xs font-bold uppercase tracking-widest text-blue-600">
          Real-Time Print Queue
        </span>
        <h1 className="mt-1 text-3xl font-black text-slate-900 sm:text-4xl">
          Track Your Print Order
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Enter your unique Token ID and registered mobile number to check live progress.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void lookupOrder(token, mobile);
        }}
        className="mx-auto mt-8 grid max-w-3xl gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:grid-cols-12"
      >
        <input
          type="text"
          value={token}
          onChange={(e) => setToken(e.target.value.toUpperCase())}
          placeholder="Token ID (e.g. PE-2026-000101)"
          required
          className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold uppercase focus:border-blue-500 focus:outline-none sm:col-span-5"
        />
        <input
          type="tel"
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          placeholder="Registered Mobile (e.g. 9900112233)"
          className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none sm:col-span-4"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2.5 text-sm font-bold text-white hover:opacity-95 sm:col-span-3"
        >
          <Search className="h-4 w-4" />
          {loading ? "Checking..." : "Track Now"}
        </button>
      </form>

      <p className="mt-3 text-center text-xs text-slate-400">
        Demo tokens seeded: <code className="text-slate-600">PE-2026-000101</code> (Mobile:{" "}
        <code className="text-slate-600">9900112233</code>) ·{" "}
        <code className="text-slate-600">PE-2026-000102</code> (Mobile:{" "}
        <code className="text-slate-600">9900445566</code>)
      </p>

      {error && (
        <div className="mx-auto mt-6 flex max-w-3xl items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {order && (
        <div className="mt-8 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Order Token
                </p>
                <h2 className="text-2xl font-black text-blue-600">{order.token.tokenCode}</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {order.customerName} · {order.orderNumber} · Placed{" "}
                  {new Date(order.createdAt).toLocaleString()}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={order.status} />
                <Link
                  href={`/receipt/${order.token.tokenCode}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                >
                  <Printer className="h-3.5 w-3.5" /> Receipt
                </Link>
              </div>
            </div>

            <div className="mt-6">
              <OrderTimeline currentStatus={order.status} />
            </div>

            <div className="mt-6 grid gap-6 border-t border-slate-100 pt-6 md:grid-cols-3">
              <div className="space-y-2 md:col-span-2">
                <h3 className="text-sm font-bold text-slate-900">Order Items</h3>
                {order.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-800">{item.serviceName}</p>
                      <p className="text-slate-500">
                        {item.fileName ? `${item.fileName} · ` : ""}
                        {item.colorMode} · {item.paperSize} · {item.printSide} · {item.pages} pg ×{" "}
                        {item.copies}
                      </p>
                    </div>
                    <span className="font-bold text-slate-900">₹{item.lineTotal.toFixed(2)}</span>
                  </div>
                ))}

                <div className="mt-4 rounded-xl border border-slate-100 bg-blue-50/50 p-3.5 text-xs text-slate-700">
                  <p className="flex items-center gap-1.5 font-bold text-slate-900">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" /> Pickup at {order.shop.name}
                  </p>
                  <p className="mt-1">
                    {order.shop.address}, {order.shop.city} · {order.shop.phone}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-slate-500">
                    <Clock className="h-3 w-3" /> {order.shop.operatingHours}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-center">
                <img
                  src={order.token.qrDataUrl}
                  alt={order.token.tokenCode}
                  className="h-36 w-36 rounded-lg bg-white p-1.5 shadow-sm"
                />
                <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                  <QrCode className="h-3.5 w-3.5 text-blue-600" /> Counter Pickup QR
                </span>
                <p className="mt-1 text-xs font-bold text-slate-900">
                  Total Paid: ₹{order.totalAmount.toFixed(2)}
                </p>
              </div>
            </div>

            {order.statusHistory.length > 0 && (
              <div className="mt-6 border-t border-slate-100 pt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Status Activity Log
                </h3>
                <ul className="mt-3 space-y-2 text-xs">
                  {order.statusHistory.map((h) => (
                    <li key={h.id} className="flex items-center justify-between text-slate-600">
                      <span>
                        <strong className="text-slate-800">{h.toStatus.replace(/_/g, " ")}</strong>
                        {h.note ? ` — ${h.note}` : ""}
                      </span>
                      <span className="text-slate-400">
                        {new Date(h.createdAt).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

export default function TrackPage() {
  return (
    <div className="min-h-screen bg-slate-50/40">
      <Header />
      <Suspense fallback={<div className="p-12 text-center text-sm text-slate-500">Loading tracker...</div>}>
        <TrackContent />
      </Suspense>
      <Footer />
    </div>
  );
}
