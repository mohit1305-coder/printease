"use client";

import React from "react";
import { Check, Clock, Printer, ShieldCheck, PackageCheck, CreditCard } from "lucide-react";

const LIFECYCLE = [
  { key: "PENDING_PAYMENT", label: "Order Created", icon: Clock },
  { key: "PAID", label: "Payment Verified", icon: CreditCard },
  { key: "RECEIVED", label: "Queued at Shop", icon: ShieldCheck },
  { key: "PRINTING", label: "Printing", icon: Printer },
  { key: "QUALITY_CHECK", label: "Quality Check", icon: ShieldCheck },
  { key: "READY_FOR_PICKUP", label: "Ready for Pickup", icon: PackageCheck },
  { key: "DELIVERED", label: "Delivered", icon: Check },
];

export function OrderTimeline({ currentStatus }: { currentStatus: string }) {
  const currentIdx = LIFECYCLE.findIndex((s) => s.key === currentStatus);
  const isTerminalAlt = ["CANCELLED", "REFUND_PENDING", "REFUNDED", "FAILED"].includes(currentStatus);

  if (isTerminalAlt) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-700">
        Order Status: {currentStatus.replace(/_/g, " ")}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
      {LIFECYCLE.map((step, idx) => {
        const Icon = step.icon;
        const done = currentIdx >= idx;
        const active = currentIdx === idx;
        return (
          <div
            key={step.key}
            className={`relative flex flex-col items-center rounded-xl border p-3 text-center transition-all ${
              active
                ? "border-blue-600 bg-blue-50/80 shadow-sm"
                : done
                ? "border-emerald-200 bg-emerald-50/60"
                : "border-slate-200 bg-white opacity-60"
            }`}
          >
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-full ${
                active
                  ? "bg-blue-600 text-white"
                  : done
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-400"
              }`}
            >
              <Icon className="h-4 w-4" />
            </div>
            <span className="mt-2 text-xs font-semibold text-slate-800">{step.label}</span>
          </div>
        );
      })}
    </div>
  );
}
