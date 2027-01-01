"use client";

import React, { useState } from "react";
import { QrCode, CheckCircle2, AlertTriangle, PackageCheck, Search } from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/ToastProvider";

interface VerificationResult {
  tokenCode: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerMobile: string;
  status: string;
  totalPages: number;
  totalCopies: number;
  totalAmount: number;
  isPaid: boolean;
  isReady: boolean;
  isAlreadyDelivered: boolean;
  canDeliver: boolean;
  pickupRecord?: {
    deliveredAt: string;
    employee: { user: { name: string } };
  } | null;
  items: Array<{
    id: string;
    serviceName: string;
    fileName?: string | null;
    colorMode: string;
    paperSize: string;
    pages: number;
    copies: number;
  }>;
}

export default function PickupVerificationPage() {
  const { toast } = useToast();
  const [tokenInput, setTokenInput] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<VerificationResult | null>(null);

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/pickup/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tokenInput: tokenInput.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResult(null);
        setError(json.error || "Token verification failed.");
      } else {
        setResult(json.verification);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmDelivery() {
    if (!result) return;
    setLoading(true);
    try {
      const res = await fetch("/api/pickup/deliver", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tokenInput: result.tokenCode,
          verifiedVia: tokenInput.toUpperCase().startsWith("PEQR:") ? "QR_SCAN" : "TOKEN_ENTRY",
          notes: notes.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Delivery blocked", description: json.error });
        return;
      }
      toast({
        type: "success",
        title: `Order ${result.tokenCode} Marked DELIVERED!`,
        description: "Customer WhatsApp confirmation sent and audit log recorded.",
      });
      setResult((prev) =>
        prev
          ? { ...prev, status: "DELIVERED", isAlreadyDelivered: true, canDeliver: false }
          : null
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2.5 text-2xl font-black text-slate-900">
          <QrCode className="h-7 w-7 text-blue-600" />
          Shop Counter Pickup Verification
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Enter customer Token ID (e.g. PE-2026-000101) or paste scanned QR code payload to verify payment and hand over documents.
        </p>
      </div>

      <form
        onSubmit={handleVerify}
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:flex-row"
      >
        <input
          type="text"
          value={tokenInput}
          onChange={(e) => setTokenInput(e.target.value)}
          placeholder="Enter Token ID (PE-2026-000101) or scan QR payload..."
          required
          className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold uppercase focus:border-blue-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-3 text-sm font-bold text-white hover:opacity-95"
        >
          <Search className="h-4 w-4" /> Verify Token
        </button>
      </form>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-bold uppercase text-slate-400">{result.orderNumber}</p>
              <h2 className="text-2xl font-black text-blue-600">{result.tokenCode}</h2>
            </div>
            <StatusBadge status={result.status} />
          </div>

          <div className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-slate-500">Customer Name</p>
              <p className="font-bold text-slate-900">{result.customerName}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Mobile</p>
              <p className="font-bold text-slate-900">{result.customerMobile}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Payment Verification</p>
              <p className={`font-bold ${result.isPaid ? "text-emerald-600" : "text-rose-600"}`}>
                {result.isPaid ? `PAID (₹${result.totalAmount.toFixed(2)})` : "UNPAID"}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-2">
            <p className="text-xs font-bold uppercase text-slate-500">Documents & Print Jobs</p>
            {result.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
              >
                <span className="font-semibold text-slate-800">
                  {item.serviceName} {item.fileName ? `(${item.fileName})` : ""}
                </span>
                <span className="text-slate-600">
                  {item.colorMode} · {item.paperSize} · {item.pages} pg × {item.copies}
                </span>
              </div>
            ))}
          </div>

          {result.isAlreadyDelivered ? (
            <div className="mt-6 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-800">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>
                Token already redeemed! Cannot deliver the same token twice.
                {result.pickupRecord
                  ? ` Handed over by ${result.pickupRecord.employee.user.name} on ${new Date(
                      result.pickupRecord.deliveredAt
                    ).toLocaleString()}.`
                  : ""}
              </span>
            </div>
          ) : !result.canDeliver ? (
            <div className="mt-6 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-800">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>
                Order status must be READY FOR PICKUP and PAID before counter handover (current status: {result.status}).
              </span>
            </div>
          ) : (
            <div className="mt-6 space-y-3 border-t border-slate-100 pt-5">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional handover notes (e.g. Collected with ID verification)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleConfirmDelivery()}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow hover:bg-emerald-700 disabled:opacity-60"
              >
                <PackageCheck className="h-5 w-5" />
                Confirm Document Handover & Mark DELIVERED
              </button>
            </div>
          )}

          {result.status === "DELIVERED" && (
            <div className="mt-4 flex items-center gap-2 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Delivery verified and audit-logged.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
