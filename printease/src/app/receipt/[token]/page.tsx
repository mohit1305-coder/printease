"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Printer, ArrowLeft, CheckCircle2 } from "lucide-react";

interface ReceiptData {
  shopName: string;
  shopAddress: string;
  shopPhone: string;
  gstNumber?: string | null;
  customerName: string;
  tokenCode: string;
  orderNumber: string;
  orderDate: string;
  status: string;
  subtotalAmount: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  paymentStatus: string;
  transactionId?: string | null;
  paymentMethod: string;
  qrDataUrl: string;
  collectionInstructions: string;
  items: Array<{
    serviceName: string;
    fileName?: string | null;
    colorMode: string;
    paperSize: string;
    printSide: string;
    pages: number;
    copies: number;
    lineTotal: number;
  }>;
}

export default function ReceiptPage() {
  const params = useParams<{ token: string }>();
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/orders/${encodeURIComponent(params.token)}/receipt`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || "Receipt not found");
        setReceipt(json.receipt);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load receipt."));
  }, [params.token]);

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <p className="text-lg font-bold text-rose-600">{error}</p>
        <Link href="/track" className="mt-4 text-sm font-semibold text-blue-600 hover:underline">
          Back to Order Tracker
        </Link>
      </div>
    );
  }

  if (!receipt) {
    return <div className="p-12 text-center text-sm text-slate-500">Generating receipt...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-100 py-8 px-4">
      <div className="no-print mx-auto mb-4 flex max-w-2xl items-center justify-between">
        <Link
          href={`/track?token=${receipt.tokenCode}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Tracking
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white shadow hover:bg-blue-700"
        >
          <Printer className="h-4 w-4" /> Print / Save PDF
        </button>
      </div>

      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-2xl font-black text-slate-900">{receipt.shopName}</h1>
            <p className="mt-1 text-xs text-slate-500">{receipt.shopAddress}</p>
            <p className="text-xs text-slate-500">Phone: {receipt.shopPhone}</p>
            {receipt.gstNumber && (
              <p className="text-xs text-slate-500">GSTIN: {receipt.gstNumber}</p>
            )}
          </div>
          <div className="text-right">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> {receipt.paymentStatus}
            </span>
            <p className="mt-2 text-xs text-slate-500">Order Token</p>
            <p className="text-2xl font-black text-blue-600">{receipt.tokenCode}</p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 text-xs sm:grid-cols-2">
          <div>
            <p className="font-bold uppercase text-slate-400">Customer</p>
            <p className="mt-0.5 text-sm font-bold text-slate-900">{receipt.customerName}</p>
            <p className="text-slate-500">Order Ref: {receipt.orderNumber}</p>
          </div>
          <div className="sm:text-right">
            <p className="font-bold uppercase text-slate-400">Order Date & Payment</p>
            <p className="mt-0.5 text-slate-700">
              {new Date(receipt.orderDate).toLocaleString()}
            </p>
            <p className="text-slate-500">
              Method: {receipt.paymentMethod} {receipt.transactionId ? `(${receipt.transactionId})` : ""}
            </p>
          </div>
        </div>

        <table className="mt-6 w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-y border-slate-200 bg-slate-50 text-slate-500">
              <th className="py-2.5 px-2">Service & File</th>
              <th className="py-2.5 px-2">Specs</th>
              <th className="py-2.5 px-2 text-right">Qty</th>
              <th className="py-2.5 px-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {receipt.items.map((item, i) => (
              <tr key={i}>
                <td className="py-3 px-2">
                  <p className="font-bold text-slate-900">{item.serviceName}</p>
                  {item.fileName && <p className="text-slate-500">{item.fileName}</p>}
                </td>
                <td className="py-3 px-2 text-slate-600">
                  {item.colorMode} · {item.paperSize} · {item.printSide}
                </td>
                <td className="py-3 px-2 text-right text-slate-700">
                  {item.pages} pg × {item.copies}
                </td>
                <td className="py-3 px-2 text-right font-bold text-slate-900">
                  ₹{item.lineTotal.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-6 flex flex-col justify-between gap-6 border-t border-slate-200 pt-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <img
              src={receipt.qrDataUrl}
              alt={receipt.tokenCode}
              className="h-28 w-28 rounded-xl border border-slate-200 p-1"
            />
            <div className="max-w-xs text-xs text-slate-600">
              <p className="font-bold text-slate-900">Collection Instructions</p>
              <p className="mt-1">{receipt.collectionInstructions}</p>
            </div>
          </div>

          <div className="min-w-[180px] space-y-1.5 text-sm">
            <div className="flex justify-between text-xs text-slate-600">
              <span>Subtotal</span>
              <span>₹{receipt.subtotalAmount.toFixed(2)}</span>
            </div>
            {receipt.taxAmount > 0 && (
              <div className="flex justify-between text-xs text-slate-600">
                <span>Tax</span>
                <span>₹{receipt.taxAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-black text-slate-900">
              <span>Total Paid</span>
              <span className="text-blue-600">₹{receipt.totalAmount.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
