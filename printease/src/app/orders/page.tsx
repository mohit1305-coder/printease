"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { History, Printer, ShieldCheck, Trash2, ExternalLink } from "lucide-react";
import { Header } from "@/components/customer/Header";
import { Footer } from "@/components/customer/Footer";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/ToastProvider";

interface CustomerOrder {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  totalPages: number;
  createdAt: string;
  shop: { name: string; slug: string };
  token?: { tokenCode: string } | null;
  items: Array<{ id: string; serviceName: string; pages: number; copies: number }>;
}

export default function CustomerOrdersPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);

  // OTP Login state
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function fetchOrders() {
    setLoading(true);
    try {
      const res = await fetch("/api/orders");
      if (res.status === 401) {
        setAuthenticated(false);
      } else if (res.ok) {
        const json = await res.json();
        setAuthenticated(true);
        setOrders(json.orders || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchOrders();
  }, []);

  async function handleSendOtp() {
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopSlug: "printease-studio", mobile }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: json.error || "Failed to send OTP" });
        return;
      }
      setOtpSent(true);
      if (json.devOtp) {
        setOtp(json.devOtp);
        toast({ type: "info", title: `Dev Mode OTP: ${json.devOtp}` });
      } else {
        toast({ type: "success", title: "OTP sent to WhatsApp!" });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopSlug: "printease-studio", mobile, otp }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: json.error || "Invalid OTP" });
        return;
      }
      toast({ type: "success", title: "Signed in to order history!" });
      await fetchOrders();
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelUnpaid(orderId: string) {
    const res = await fetch(`/api/orders/${orderId}`, { method: "DELETE" });
    if (res.ok) {
      toast({ type: "success", title: "Unpaid order cancelled." });
      await fetchOrders();
    } else {
      const json = await res.json();
      toast({ type: "error", title: json.error || "Could not cancel order." });
    }
  }

  return (
    <div className="min-h-screen bg-slate-50/50">
      <Header />
      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2.5 text-3xl font-black text-slate-900">
              <History className="h-7 w-7 text-blue-600" />
              My Print Orders
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              View previous orders, download payment receipts, or cancel eligible unpaid orders.
            </p>
          </div>
          <Link
            href="/#order-now"
            className="rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
          >
            + New Print Order
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Checking session...
          </div>
        ) : !authenticated ? (
          <form
            onSubmit={handleVerifyOtp}
            className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-card"
          >
            <div className="flex items-center gap-2 text-blue-600">
              <ShieldCheck className="h-5 w-5" />
              <h2 className="text-lg font-bold text-slate-900">Verify Mobile Number</h2>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Access your secure order history using OTP verification — no password needed.
            </p>

            <div className="mt-4 space-y-3">
              <div className="flex gap-2">
                <input
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  placeholder="10-digit mobile (e.g. 9900112233)"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => void handleSendOtp()}
                  disabled={busy}
                  className="shrink-0 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-700"
                >
                  {otpSent ? "Resend" : "Send OTP"}
                </button>
              </div>

              {otpSent && (
                <>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="Enter 6-digit OTP"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm tracking-widest"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
                  >
                    Verify & View Orders
                  </button>
                </>
              )}
            </div>
          </form>
        ) : orders.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-base font-bold text-slate-800">No print orders found yet</p>
            <p className="mt-1 text-xs text-slate-500">Upload a document to create your first order.</p>
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            {orders.map((order) => (
              <div
                key={order.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-base font-black text-blue-600">
                      {order.token?.tokenCode || order.orderNumber}
                    </span>
                    <StatusBadge status={order.status} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {order.shop.name} · {order.items.map((i) => i.serviceName).join(", ")} ·{" "}
                    {order.totalPages} pages
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {new Date(order.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-lg font-extrabold text-slate-900">
                    ₹{order.totalAmount.toFixed(2)}
                  </span>
                  {order.token?.tokenCode && (
                    <>
                      <Link
                        href={`/track?token=${order.token.tokenCode}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Track
                      </Link>
                      <Link
                        href={`/receipt/${order.token.tokenCode}`}
                        className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        <Printer className="h-3.5 w-3.5" /> Receipt
                      </Link>
                    </>
                  )}
                  {order.status === "PENDING_PAYMENT" && (
                    <button
                      type="button"
                      onClick={() => void handleCancelUnpaid(order.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
