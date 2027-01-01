"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MessageCircle, RefreshCw } from "lucide-react";
import { WhatsAppDemoWidget } from "@/components/customer/WhatsAppDemoWidget";

interface WaMessage {
  id: string;
  direction: "INBOUND" | "OUTBOUND";
  fromNumber: string;
  toNumber: string;
  templateName?: string | null;
  body: string;
  status: string;
  provider: string;
  createdAt: string;
}

export default function AdminWhatsAppPage() {
  const [configured, setConfigured] = useState(false);
  const [shopSlug, setShopSlug] = useState("printease-studio");
  const [messages, setMessages] = useState<WaMessage[]>([]);

  const loadLogs = useCallback(async () => {
    const res = await fetch("/api/admin/whatsapp");
    if (res.ok) {
      const json = await res.json();
      setConfigured(Boolean(json.configured));
      if (json.shop?.slug) setShopSlug(json.shop.slug);
      setMessages(json.messages || []);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900">
            <MessageCircle className="h-6 w-6 text-emerald-600" /> WhatsApp Business Cloud API
          </h1>
          <p className="text-xs text-slate-500">
            Automated greeting links, payment confirmations, owner alerts, and ready-for-pickup notices
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              configured ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
            }`}
          >
            {configured ? "Live Meta Cloud API Active" : "Dev Mock Simulator Mode"}
          </span>
          <button
            type="button"
            onClick={() => void loadLogs()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      <WhatsAppDemoWidget shopSlug={shopSlug} />

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-soft">
        <h2 className="text-sm font-bold text-slate-900">WhatsApp Automation Message Log</h2>
        <div className="mt-4 space-y-3">
          {messages.length === 0 ? (
            <p className="text-xs text-slate-500">No WhatsApp messages logged yet.</p>
          ) : (
            messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  m.direction === "INBOUND"
                    ? "border-slate-200 bg-slate-50"
                    : "border-emerald-200 bg-emerald-50/50"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900">
                    {m.direction} · {m.fromNumber} → {m.toNumber}
                    {m.templateName ? ` (${m.templateName})` : ""}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {m.provider} · {m.status} · {new Date(m.createdAt).toLocaleString()}
                  </span>
                </div>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-slate-700">{m.body}</pre>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
