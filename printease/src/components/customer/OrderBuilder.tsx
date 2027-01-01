"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  Plus,
  Printer,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
} from "lucide-react";
import { FileUploader, UploadedFileItem } from "./FileUploader";
import { useToast } from "@/components/ui/ToastProvider";

export interface ShopServiceItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  pricingUnit: string;
  basePrice: number;
  supportsColor: boolean;
  supportsPaper: boolean;
  supportsDouble: boolean;
  isAddon: boolean;
  categoryId: string;
}

interface ConfigLine {
  key: string;
  fileId?: string;
  fileName?: string;
  serviceId: string;
  colorMode: "BW" | "COLOR";
  paperSize: "A4" | "A3" | "PHOTO_4X6" | "PASSPORT" | "CUSTOM";
  printSide: "SINGLE" | "DOUBLE";
  pages: number;
  copies: number;
  addonIds: string[];
  notes: string;
}

interface BreakdownResult {
  items: Array<{
    serviceName: string;
    matchedRuleName: string;
    pages: number;
    copies: number;
    unitPrice: number;
    addonAmount: number;
    lineTotal: number;
  }>;
  totalPages: number;
  totalCopies: number;
  subtotalAmount: number;
  taxRatePercent: number;
  taxAmount: number;
  totalAmount: number;
}

interface OrderBuilderProps {
  shopSlug: string;
  shopName: string;
  services: ShopServiceItem[];
  initialSession?: {
    sessionToken: string;
    mobile: string;
    customerName?: string | null;
  } | null;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function OrderBuilder({
  shopSlug,
  shopName,
  services,
  initialSession,
}: OrderBuilderProps) {
  const { toast } = useToast();

  const primaryServices = useMemo(() => services.filter((s) => !s.isAddon), [services]);
  const addonServices = useMemo(() => services.filter((s) => s.isAddon), [services]);
  const defaultServiceId = primaryServices[0]?.id || services[0]?.id || "";

  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [lines, setLines] = useState<ConfigLine[]>(() =>
    defaultServiceId
      ? [
          {
            key: "default-1",
            serviceId: defaultServiceId,
            colorMode: "BW",
            paperSize: "A4",
            printSide: "SINGLE",
            pages: 1,
            copies: 1,
            addonIds: [],
            notes: "",
          },
        ]
      : []
  );

  const [customerName, setCustomerName] = useState(initialSession?.customerName || "");
  const [customerMobile, setCustomerMobile] = useState(initialSession?.mobile || "");
  const [customerEmail, setCustomerEmail] = useState("");
  const [orderNotes, setOrderNotes] = useState("");

  // OTP Verification state
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpVerified, setOtpVerified] = useState(Boolean(initialSession));
  const [otpLoading, setOtpLoading] = useState(false);

  // Price calculation
  const [breakdown, setBreakdown] = useState<BreakdownResult | null>(null);
  const [calcLoading, setCalcLoading] = useState(false);

  // Checkout / Razorpay state
  const [submitting, setSubmitting] = useState(false);
  const [simModal, setSimModal] = useState<{
    orderId: string;
    razorpayOrderId: string;
    amountPaise: number;
  } | null>(null);
  const [simMethod, setSimMethod] = useState<"UPI" | "GPAY" | "PHONEPE" | "CARD" | "NETBANKING">("UPI");

  // Final Confirmed Order Token
  const [confirmed, setConfirmed] = useState<{
    orderId: string;
    tokenCode: string;
    qrDataUrl: string;
    totalAmount: number;
  } | null>(null);

  // Sync uploaded files to configuration lines automatically
  useEffect(() => {
    if (files.length === 0 || !defaultServiceId) return;
    setLines((prev) => {
      const existingFileIds = new Set(prev.map((l) => l.fileId).filter(Boolean));
      const newFileLines: ConfigLine[] = files
        .filter((f) => !existingFileIds.has(f.id))
        .map((f) => ({
          key: `file-${f.id}`,
          fileId: f.id,
          fileName: f.displayName,
          serviceId: defaultServiceId,
          colorMode: "BW",
          paperSize: "A4",
          printSide: "SINGLE",
          pages: f.manualPages ?? f.detectedPages,
          copies: 1,
          addonIds: [],
          notes: "",
        }));

      // Keep updated page counts for files already in lines, drop default empty placeholder once files exist
      const cleanedPrev = prev
        .filter((l) => l.key !== "default-1" || prev.some((x) => x.fileId))
        .filter((l) => !l.fileId || files.some((f) => f.id === l.fileId))
        .map((l) => {
          if (!l.fileId) return l;
          const match = files.find((f) => f.id === l.fileId);
          return match
            ? {
                ...l,
                fileName: match.displayName,
                pages: match.manualPages ?? match.detectedPages,
              }
            : l;
        });

      const merged = [...cleanedPrev, ...newFileLines];
      return merged.length > 0 ? merged : prev;
    });
  }, [files, defaultServiceId]);

  // Live server-side price calculation
  useEffect(() => {
    if (lines.length === 0) return;
    const timer = setTimeout(async () => {
      setCalcLoading(true);
      try {
        const res = await fetch("/api/pricing/calculate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            shopSlug,
            items: lines.map((l) => ({
              serviceId: l.serviceId,
              fileId: l.fileId,
              fileName: l.fileName,
              colorMode: l.colorMode,
              paperSize: l.paperSize,
              printSide: l.printSide,
              pages: Math.max(1, l.pages),
              copies: Math.max(1, l.copies),
              addonIds: l.addonIds,
            })),
          }),
        });
        if (res.ok) {
          const data = await res.json();
          setBreakdown(data.breakdown);
        }
      } finally {
        setCalcLoading(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [lines, shopSlug]);

  function addCustomLine() {
    if (!defaultServiceId) return;
    setLines((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}`,
        serviceId: defaultServiceId,
        colorMode: "BW",
        paperSize: "A4",
        printSide: "SINGLE",
        pages: 1,
        copies: 1,
        addonIds: [],
        notes: "",
      },
    ]);
  }

  function updateLine(key: string, patch: Partial<ConfigLine>) {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function toggleAddon(lineKey: string, addonId: string) {
    setLines((prev) =>
      prev.map((l) => {
        if (l.key !== lineKey) return l;
        const exists = l.addonIds.includes(addonId);
        return {
          ...l,
          addonIds: exists ? l.addonIds.filter((x) => x !== addonId) : [...l.addonIds, addonId],
        };
      })
    );
  }

  async function handleRequestOtp() {
    if (customerMobile.replace(/\D/g, "").length < 10) {
      toast({ type: "error", title: "Enter a valid 10-digit mobile number." });
      return;
    }
    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shopSlug, mobile: customerMobile }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "OTP Error", description: json.error });
        return;
      }
      setOtpRequested(true);
      if (json.devOtp) {
        setOtpCode(json.devOtp);
        toast({
          type: "info",
          title: `Dev Mode OTP: ${json.devOtp}`,
          description: "Auto-filled for local testing (dispatched via mock WhatsApp).",
        });
      } else {
        toast({ type: "success", title: "OTP sent to your WhatsApp number!" });
      }
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleVerifyOtp() {
    if (otpCode.length !== 6) {
      toast({ type: "error", title: "Enter the 6-digit OTP code." });
      return;
    }
    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopSlug,
          mobile: customerMobile,
          otp: otpCode,
          name: customerName || "Customer",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Verification failed", description: json.error });
        return;
      }
      setOtpVerified(true);
      toast({ type: "success", title: "Mobile verified! Ready to checkout." });
    } finally {
      setOtpLoading(false);
    }
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!customerName.trim() || customerMobile.replace(/\D/g, "").length < 10) {
      toast({ type: "error", title: "Please enter your name and valid mobile number." });
      return;
    }
    if (!otpVerified && !initialSession) {
      toast({ type: "error", title: "Please verify your mobile number via OTP first." });
      return;
    }
    if (lines.length === 0) {
      toast({ type: "error", title: "Select at least one printing service." });
      return;
    }

    setSubmitting(true);
    try {
      // 1. Create order on backend
      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shopSlug,
          customerName: customerName.trim(),
          customerMobile: customerMobile.trim(),
          customerEmail: customerEmail.trim() || undefined,
          sessionToken: initialSession?.sessionToken,
          notes: orderNotes.trim() || undefined,
          fileIds: files.map((f) => f.id),
          items: lines.map((l) => ({
            serviceId: l.serviceId,
            fileId: l.fileId,
            fileName: l.fileName,
            colorMode: l.colorMode,
            paperSize: l.paperSize,
            printSide: l.printSide,
            pages: l.pages,
            copies: l.copies,
            addonIds: l.addonIds,
            notes: l.notes || undefined,
          })),
        }),
      });
      const orderJson = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderJson.error || "Order creation failed.");
      }

      const orderId = orderJson.order.id as string;
      const totalAmount = Number(orderJson.order.totalAmount);

      // 2. Create Razorpay Order on backend
      const payRes = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const payJson = await payRes.json();
      if (!payRes.ok) {
        throw new Error(payJson.error || "Payment initialization failed.");
      }

      if (payJson.mode === "TEST_SIMULATOR") {
        setSimModal({
          orderId,
          razorpayOrderId: payJson.razorpayOrderId,
          amountPaise: payJson.amount,
        });
        setSubmitting(false);
        return;
      }

      // Live Razorpay Checkout
      if (!window.Razorpay) {
        throw new Error("Razorpay SDK failed to load. Please refresh and try again.");
      }

      const rzp = new window.Razorpay({
        key: payJson.keyId,
        amount: payJson.amount,
        currency: payJson.currency,
        name: shopName,
        description: `Print Order ${payJson.orderNumber}`,
        order_id: payJson.razorpayOrderId,
        prefill: {
          name: customerName,
          contact: customerMobile,
          email: customerEmail || undefined,
        },
        theme: { color: "#2563eb" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            }),
          });
          const verifyJson = await verifyRes.json();
          if (verifyRes.ok) {
            setConfirmed({
              orderId,
              tokenCode: verifyJson.tokenCode,
              qrDataUrl: verifyJson.qrDataUrl,
              totalAmount,
            });
            toast({ type: "success", title: `Order Confirmed! Token: ${verifyJson.tokenCode}` });
          } else {
            toast({ type: "error", title: "Payment Verification Failed", description: verifyJson.error });
          }
        },
      });
      rzp.open();
    } catch (err) {
      toast({
        type: "error",
        title: "Checkout failed",
        description: err instanceof Error ? err.message : "Something went wrong.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSimulatorPay() {
    if (!simModal) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/payments/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpayOrderId: simModal.razorpayOrderId,
          method: simMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Simulated payment verification failed.");
      }
      setConfirmed({
        orderId: simModal.orderId,
        tokenCode: json.tokenCode,
        qrDataUrl: json.qrDataUrl,
        totalAmount: simModal.amountPaise / 100,
      });
      setSimModal(null);
      toast({
        type: "success",
        title: "Payment Verified & Token Issued!",
        description: `WhatsApp confirmation sent for ${json.tokenCode}`,
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Payment Error",
        description: err instanceof Error ? err.message : "Could not process payment.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-blue-50/70 p-8 text-center shadow-card">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h3 className="mt-4 text-2xl font-extrabold text-slate-900">
          Payment Confirmed! Your Order Token is Ready
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          A WhatsApp confirmation with this token has been sent to you and {shopName}.
        </p>

        <div className="mx-auto mt-6 max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
            Unique Pickup Token ID
          </p>
          <p className="mt-1 text-3xl font-black tracking-wider text-blue-600">
            {confirmed.tokenCode}
          </p>
          <p className="mt-1 text-sm font-semibold text-slate-700">
            Amount Paid: ₹{confirmed.totalAmount.toFixed(2)}
          </p>

          {confirmed.qrDataUrl && (
            <div className="mt-4 flex flex-col items-center">
              <img
                src={confirmed.qrDataUrl}
                alt={`QR Code for ${confirmed.tokenCode}`}
                className="h-44 w-44 rounded-xl border border-slate-100 p-2"
              />
              <span className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500">
                <QrCode className="h-3.5 w-3.5" /> Scan at shop pickup counter
              </span>
            </div>
          )}

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href={`/receipt/${confirmed.tokenCode}`}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" /> Printable Receipt
            </Link>
            <Link
              href={`/track?token=${confirmed.tokenCode}`}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Track Live Status
            </Link>
            <button
              type="button"
              onClick={() => {
                setConfirmed(null);
                setFiles([]);
              }}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              New Order
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleCheckout} className="grid gap-8 lg:grid-cols-12">
      {/* Left 7 cols: File Upload + Service Configuration */}
      <div className="space-y-6 lg:col-span-7">
        {initialSession && (
          <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 text-emerald-700" />
              <span className="font-semibold text-emerald-900">
                WhatsApp Order Session Active ({initialSession.mobile})
              </span>
            </div>
            <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
              Verified
            </span>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Step 1</span>
              <h3 className="text-lg font-bold text-slate-900">Upload Documents or Photos</h3>
            </div>
          </div>
          <FileUploader
            shopSlug={shopSlug}
            sessionToken={initialSession?.sessionToken}
            files={files}
            onFilesChange={setFiles}
          />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600">Step 2</span>
              <h3 className="text-lg font-bold text-slate-900">Configure Print & Studio Options</h3>
            </div>
            <button
              type="button"
              onClick={addCustomLine}
              className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              <Plus className="h-3.5 w-3.5" /> Add Service Item
            </button>
          </div>

          <div className="space-y-4">
            {lines.map((line, index) => {
              const svc = services.find((s) => s.id === line.serviceId);
              return (
                <div
                  key={line.key}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-slate-900">
                      {line.fileName ? `File: ${line.fileName}` : `Print Job #${index + 1}`}
                    </p>
                    {lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((x) => x.key !== line.key))}
                        className="text-rose-500 hover:text-rose-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="text-xs font-semibold text-slate-600">Service</label>
                      <select
                        value={line.serviceId}
                        onChange={(e) => updateLine(line.key, { serviceId: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                      >
                        {primaryServices.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} (from ₹{s.basePrice}/{s.pricingUnit.replace("PER_", "").toLowerCase()})
                          </option>
                        ))}
                      </select>
                    </div>

                    {svc?.supportsColor !== false && (
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Color Mode</label>
                        <select
                          value={line.colorMode}
                          onChange={(e) =>
                            updateLine(line.key, { colorMode: e.target.value as "BW" | "COLOR" })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        >
                          <option value="BW">Black & White</option>
                          <option value="COLOR">Full Color</option>
                        </select>
                      </div>
                    )}

                    {svc?.supportsPaper !== false && (
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Paper Size</label>
                        <select
                          value={line.paperSize}
                          onChange={(e) =>
                            updateLine(line.key, {
                              paperSize: e.target.value as ConfigLine["paperSize"],
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        >
                          <option value="A4">A4 Standard</option>
                          <option value="A3">A3 Large</option>
                          <option value="PHOTO_4X6">4x6 Glossy Photo</option>
                          <option value="PASSPORT">Passport Sheet</option>
                        </select>
                      </div>
                    )}

                    {svc?.supportsDouble !== false && (
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Print Sides</label>
                        <select
                          value={line.printSide}
                          onChange={(e) =>
                            updateLine(line.key, { printSide: e.target.value as "SINGLE" | "DOUBLE" })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        >
                          <option value="SINGLE">Single-Sided</option>
                          <option value="DOUBLE">Double-Sided (Duplex)</option>
                        </select>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Pages</label>
                        <input
                          type="number"
                          min={1}
                          max={5000}
                          value={line.pages}
                          onChange={(e) =>
                            updateLine(line.key, { pages: Math.max(1, Number(e.target.value)) })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-slate-600">Copies / Sets</label>
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={line.copies}
                          onChange={(e) =>
                            updateLine(line.key, { copies: Math.max(1, Number(e.target.value)) })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {addonServices.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-semibold text-slate-600">Optional Add-Ons</p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {addonServices.map((addon) => {
                          const selected = line.addonIds.includes(addon.id);
                          return (
                            <button
                              key={addon.id}
                              type="button"
                              onClick={() => toggleAddon(line.key, addon.id)}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                                selected
                                  ? "border-violet-600 bg-violet-600 text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-violet-300"
                              }`}
                            >
                              {addon.name} (+₹{addon.basePrice})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right 5 cols: Customer Verification + Price Breakdown + Pay */}
      <div className="space-y-6 lg:col-span-5">
        <div className="sticky top-20 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:p-6">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-600">Step 3</span>
            <h3 className="text-lg font-bold text-slate-900">Customer Details & Verification</h3>
            <p className="mt-0.5 text-xs text-slate-500">
              No account registration needed. Verify your mobile via OTP for instant order tracking.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Aarav Mehta"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">WhatsApp / Mobile Number *</label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="tel"
                    required
                    value={customerMobile}
                    onChange={(e) => {
                      setCustomerMobile(e.target.value);
                      if (!initialSession) setOtpVerified(false);
                    }}
                    placeholder="10-digit mobile number"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  {!otpVerified && (
                    <button
                      type="button"
                      onClick={() => void handleRequestOtp()}
                      disabled={otpLoading}
                      className="shrink-0 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
                    >
                      {otpLoading ? "Sending..." : otpRequested ? "Resend OTP" : "Send OTP"}
                    </button>
                  )}
                </div>
              </div>

              {otpRequested && !otpVerified && (
                <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-3">
                  <label className="text-xs font-semibold text-violet-900">Enter 6-digit OTP</label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6-digit OTP"
                      className="w-full rounded-xl border border-violet-300 bg-white px-3 py-2 text-sm tracking-widest focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleVerifyOtp()}
                      disabled={otpLoading}
                      className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Verify
                    </button>
                  </div>
                </div>
              )}

              {otpVerified && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                  <ShieldCheck className="h-4 w-4" /> Mobile verified for pickup & tracking
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-700">Email (Optional for receipt)</label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">Printing Instructions (Optional)</label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="e.g. Print page 1 in color, rest B&W, spiral bind together"
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Live Price Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Price Breakdown</h3>
              {calcLoading && <Loader2 className="h-4 w-4 animate-spin text-blue-600" />}
            </div>

            {breakdown ? (
              <div className="mt-4 space-y-2.5 text-sm">
                {breakdown.items.map((item, idx) => (
                  <div key={idx} className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
                    <div>
                      <p className="font-semibold text-slate-800">{item.serviceName}</p>
                      <p className="text-xs text-slate-500">
                        {item.pages} pg × {item.copies} copy ({item.matchedRuleName})
                        {item.addonAmount > 0 ? ` + ₹${item.addonAmount} add-ons` : ""}
                      </p>
                    </div>
                    <span className="font-semibold text-slate-900">₹{item.lineTotal.toFixed(2)}</span>
                  </div>
                ))}

                <div className="flex justify-between text-xs text-slate-600 pt-1">
                  <span>Total Volume</span>
                  <span>
                    {breakdown.totalPages} pages ({breakdown.totalCopies} copies/sets)
                  </span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Subtotal</span>
                  <span>₹{breakdown.subtotalAmount.toFixed(2)}</span>
                </div>
                {breakdown.taxAmount > 0 && (
                  <div className="flex justify-between text-xs text-slate-600">
                    <span>Tax ({breakdown.taxRatePercent}%)</span>
                    <span>₹{breakdown.taxAmount.toFixed(2)}</span>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-slate-200 pt-3">
                  <span className="text-base font-bold text-slate-900">Total Payable</span>
                  <span className="text-2xl font-black text-blue-600">
                    ₹{breakdown.totalAmount.toFixed(2)}
                  </span>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-slate-500">Calculating dynamic pricing...</p>
            )}

            <button
              type="submit"
              disabled={submitting || !breakdown}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-3.5 text-sm font-bold text-white shadow-md hover:opacity-95 disabled:opacity-60 transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Processing...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" /> Pay ₹{breakdown ? breakdown.totalAmount.toFixed(2) : "0.00"} & Generate Token
                </>
              )}
            </button>

            <p className="mt-3 text-center text-[11px] text-slate-500">
              Secured by Razorpay · Supports UPI, Google Pay, PhonePe, Cards & Net Banking
            </p>
          </div>
        </div>
      </div>

      {/* Razorpay Test Simulator Modal (when live keys aren't configured in dev) */}
      {simModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                  Razorpay Test Simulator
                </span>
                <h4 className="mt-1 text-lg font-bold text-slate-900">{shopName}</h4>
              </div>
              <p className="text-xl font-black text-blue-600">
                ₹{(simModal.amountPaise / 100).toFixed(2)}
              </p>
            </div>

            <p className="mt-3 text-xs text-slate-600">
              Razorpay API keys are not set in `.env`, so PrintEase is running in Test Simulator mode. Payment signatures are still verified via HMAC-SHA256 on the backend.
            </p>

            <div className="mt-4 space-y-2">
              <p className="text-xs font-bold uppercase text-slate-500">Select Payment Method</p>
              {(
                [
                  { id: "UPI", label: "UPI / QR Instant Pay", icon: Smartphone },
                  { id: "GPAY", label: "Google Pay (UPI)", icon: Smartphone },
                  { id: "PHONEPE", label: "PhonePe (UPI)", icon: Smartphone },
                  { id: "CARD", label: "Debit / Credit Card", icon: CreditCard },
                  { id: "NETBANKING", label: "Net Banking", icon: CreditCard },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSimMethod(m.id)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
                      simMethod === m.id
                        ? "border-blue-600 bg-blue-50 text-blue-900"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-blue-600" />
                      {m.label}
                    </span>
                    {simMethod === m.id && <CheckCircle2 className="h-4 w-4 text-blue-600" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => setSimModal(null)}
                className="w-1/3 rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleSimulatorPay()}
                disabled={submitting}
                className="w-2/3 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? "Verifying Signature..." : `Authorize ₹${(simModal.amountPaise / 100).toFixed(2)}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
