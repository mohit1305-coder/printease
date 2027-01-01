"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CreditCard, RotateCcw } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/ToastProvider";

interface PaymentRow {
  id: string;
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId?: string | null;
  amount: number;
  method?: string | null;
  status: string;
  createdAt: string;
  order: {
    orderNumber: string;
    customerName: string;
    customerMobile: string;
    status: string;
    token?: { tokenCode: string } | null;
  };
}

interface RefundRow {
  id: string;
  razorpayRefundId?: string | null;
  amount: number;
  reason: string;
  status: string;
  createdAt: string;
  order: {
    orderNumber: string;
    customerName: string;
    token?: { tokenCode: string } | null;
  };
}

export default function AdminPaymentsPage() {
  const { toast } = useToast();
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [refunds, setRefunds] = useState<RefundRow[]>([]);

  const loadData = useCallback(async () => {
    const res = await fetch("/api/admin/payments");
    if (res.ok) {
      const json = await res.json();
      setPayments(json.payments || []);
      setRefunds(json.refunds || []);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleRefund(orderId: string, amount: number) {
    const reason = window.prompt("Enter refund reason:", "Customer requested cancellation");
    if (!reason) return;
    const res = await fetch("/api/payments/refund", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, amount, reason }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Refund failed", description: json.error });
      return;
    }
    toast({ type: "success", title: "Refund processed successfully!" });
    await loadData();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900">
          <CreditCard className="h-6 w-6 text-blue-600" /> Payments & Refunds
        </h1>
        <p className="text-xs text-slate-500">
          Razorpay verified transactions, payment methods, and refund management
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Token / Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Razorpay Payment ID</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Refund</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3">
                    <p className="font-black text-blue-600">
                      {p.order.token?.tokenCode || p.order.orderNumber}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(p.createdAt).toLocaleString()}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{p.order.customerName}</p>
                    <p className="text-slate-500">{p.order.customerMobile}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                    {p.razorpayPaymentId || p.razorpayOrderId}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-700">{p.method || "ONLINE"}</td>
                  <td className="px-4 py-3 font-extrabold text-slate-900">₹{p.amount.toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-4 py-3">
                    {p.status === "CAPTURED" && (
                      <button
                        type="button"
                        onClick={() => void handleRefund(p.orderId, p.amount)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50"
                      >
                        <RotateCcw className="h-3 w-3" /> Refund
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {refunds.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
          <h2 className="text-sm font-bold text-slate-900">Refund History</h2>
          <div className="mt-3 space-y-2 text-xs">
            {refunds.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                <div>
                  <p className="font-bold text-slate-900">
                    {r.order.token?.tokenCode || r.order.orderNumber} · {r.order.customerName}
                  </p>
                  <p className="text-slate-500">
                    {r.reason} · Ref: {r.razorpayRefundId}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-rose-600">-₹{r.amount.toFixed(2)}</p>
                  <p className="text-[11px] text-slate-500">{r.status}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
