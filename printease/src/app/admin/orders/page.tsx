"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Download,
  ExternalLink,
  FileText,
  Printer,
  Search,
  X,
  CheckCircle2,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/ToastProvider";
import { useAdminUser } from "@/components/admin/AdminContext";

interface AdminOrder {
  id: string;
  orderNumber: string;
  status: string;
  customerName: string;
  customerMobile: string;
  totalPages: number;
  totalCopies: number;
  totalAmount: number;
  notes?: string | null;
  createdAt: string;
  token?: { tokenCode: string; isRedeemed: boolean } | null;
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
  files: Array<{
    id: string;
    displayName: string;
    sizeBytes: number;
    detectedPages: number;
    manualPages?: number | null;
    downloadUrl: string;
  }>;
  payments: Array<{ status: string; method?: string | null; razorpayPaymentId?: string | null }>;
}

const STATUS_TABS = [
  { key: "ALL", label: "All Orders" },
  { key: "PAID", label: "New / Paid" },
  { key: "PRINTING", label: "Printing" },
  { key: "READY_FOR_PICKUP", label: "Ready for Pickup" },
  { key: "DELIVERED", label: "Completed" },
  { key: "PENDING_PAYMENT", label: "Unpaid" },
];

function OrdersContent() {
  const user = useAdminUser();
  const isAdmin = user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const tabParam = searchParams.get("tab");
  const initialStatus =
    tabParam === "NEW"
      ? "PAID"
      : tabParam === "QUEUE"
      ? "PRINTING"
      : tabParam === "READY"
      ? "READY_FOR_PICKUP"
      : "ALL";

  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        status: statusFilter,
        q: query,
        page: String(page),
        limit: "15",
      });
      const res = await fetch(`/api/orders?${qs.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setOrders(json.orders || []);
        setTotalPages(json.pagination?.totalPages || 1);
      }
    } finally {
      setLoading(false);
    }
  }, [statusFilter, query, page]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  async function updateStatus(orderId: string, newStatus: string) {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: newStatus }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Update failed", description: json.error });
      return;
    }
    toast({ type: "success", title: `Order updated to ${newStatus.replace(/_/g, " ")}` });
    await loadOrders();
    if (selectedOrder?.id === orderId) {
      setSelectedOrder((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Order Management</h1>
          <p className="text-xs text-slate-500">
            Search by Token ID, customer name, or mobile number. Download/print customer PDFs directly.
          </p>
        </div>
        {isAdmin && (
          <a
            href="/api/admin/orders/export"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4 text-blue-600" /> Export CSV
          </a>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setStatusFilter(t.key);
                setPage(1);
              }}
              className={`rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                statusFilter === t.key
                  ? "bg-blue-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search token, name, mobile..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Token / Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Services & Pages</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No matching orders found.
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-black text-blue-600">{o.token?.tokenCode || "UNPAID"}</p>
                      <p className="text-[11px] text-slate-400">{o.orderNumber}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{o.customerName}</p>
                      <p className="text-slate-500">{o.customerMobile}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">
                        {o.items.map((i) => i.serviceName).join(", ")}
                      </p>
                      <p className="text-slate-500">
                        {o.totalPages} pages · {o.files.length} file(s)
                      </p>
                    </td>
                    <td className="px-4 py-3 font-extrabold text-slate-900">
                      ₹{o.totalAmount.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(o)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Manage
                        </button>
                        {o.token?.tokenCode && (
                          <Link
                            href={`/receipt/${o.token.tokenCode}`}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            title="Print Invoice"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs">
            <span className="text-slate-500">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 px-3 py-1 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <p className="text-xs font-bold uppercase text-slate-400">{selectedOrder.orderNumber}</p>
                <h2 className="text-lg font-black text-blue-600">
                  {selectedOrder.token?.tokenCode || "Awaiting Payment"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5">
                <div>
                  <p className="font-bold text-slate-900">{selectedOrder.customerName}</p>
                  <p className="text-slate-500">{selectedOrder.customerMobile}</p>
                </div>
                <StatusBadge status={selectedOrder.status} />
              </div>

              {selectedOrder.notes && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  <strong>Customer Notes:</strong> {selectedOrder.notes}
                </div>
              )}

              <div>
                <h3 className="font-bold uppercase tracking-wider text-slate-500">
                  Uploaded Customer Files ({selectedOrder.files.length})
                </h3>
                <div className="mt-2 space-y-2">
                  {selectedOrder.files.length === 0 ? (
                    <p className="text-slate-400">No attached files.</p>
                  ) : (
                    selectedOrder.files.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 p-3"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <FileText className="h-4 w-4 shrink-0 text-blue-600" />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900">{f.displayName}</p>
                            <p className="text-slate-500">{f.manualPages ?? f.detectedPages} page(s)</p>
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          <a
                            href={f.downloadUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <ExternalLink className="h-3 w-3" /> Print / View
                          </a>
                          <a
                            href={`${f.downloadUrl}&download=1`}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 font-semibold text-white hover:bg-blue-700"
                          >
                            <Download className="h-3 w-3" /> Save
                          </a>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div>
                <h3 className="font-bold uppercase tracking-wider text-slate-500">Line Items</h3>
                <div className="mt-2 space-y-2">
                  {selectedOrder.items.map((i) => (
                    <div key={i.id} className="flex justify-between rounded-xl bg-slate-50 p-3">
                      <div>
                        <p className="font-bold text-slate-900">{i.serviceName}</p>
                        <p className="text-slate-500">
                          {i.colorMode} · {i.paperSize} · {i.printSide} · {i.pages} pg × {i.copies}
                        </p>
                      </div>
                      <span className="font-bold text-slate-900">₹{i.lineTotal.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {selectedOrder.status !== "PENDING_PAYMENT" && selectedOrder.status !== "DELIVERED" && (
                <div>
                  <h3 className="font-bold uppercase tracking-wider text-slate-500">
                    Update Printing Workflow
                  </h3>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    {[
                      { status: "RECEIVED", label: "Mark Received" },
                      { status: "PRINTING", label: "Start Printing" },
                      { status: "QUALITY_CHECK", label: "Quality Check" },
                      { status: "READY_FOR_PICKUP", label: "Ready for Pickup" },
                    ].map((btn) => (
                      <button
                        key={btn.status}
                        type="button"
                        onClick={() => void updateStatus(selectedOrder.id, btn.status)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 font-bold transition-colors ${
                          selectedOrder.status === btn.status
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading order queue...</div>}>
      <OrdersContent />
    </Suspense>
  );
}
