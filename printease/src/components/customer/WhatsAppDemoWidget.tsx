"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MessageCircle, Send, ArrowRight, Sparkles } from "lucide-react";

export function WhatsAppDemoWidget({ shopSlug = "printease-studio" }: { shopSlug?: string }) {
  const [mobile, setMobile] = useState("9876543210");
  const [name, setName] = useState("Aarav");
  const [message, setMessage] = useState("Hi");
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<{ body: string; orderUrl: string } | null>(null);
  const [error, setError] = useState("");

  async function handleSimulate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/webhooks/whatsapp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-printease-simulator": "true",
        },
        body: JSON.stringify({
          shopSlug,
          from: mobile,
          text: message,
          contactName: name,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to trigger WhatsApp automation.");
      } else {
        setReply({
          body: json.outbound?.body || "",
          orderUrl: json.orderUrl || `/shop/${shopSlug}`,
        });
      }
    } catch {
      setError("Network error while contacting WhatsApp webhook.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 via-white to-blue-50/60 p-6 shadow-card">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">WhatsApp Automation Simulator</h3>
            <p className="text-xs text-slate-600">
              Try sending &ldquo;Hi&rdquo; to receive an automated personalized order link
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
          <Sparkles className="h-3 w-3" /> Cloud API Ready
        </span>
      </div>

      <form onSubmit={handleSimulate} className="mt-4 grid gap-3 sm:grid-cols-3">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your Name"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
        <input
          type="tel"
          value={mobile}
          onChange={(e) => setMobile(e.target.value)}
          placeholder="Mobile Number"
          required
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
        />
        <div className="flex gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Message (Hi / Start)"
            required
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Send className="h-4 w-4" />
            {loading ? "..." : "Send"}
          </button>
        </div>
      </form>

      {error && <p className="mt-3 text-xs font-medium text-rose-600">{error}</p>}

      {reply && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-4 shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
            Automated WhatsApp Reply Sent
          </p>
          <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-700">
            {reply.body}
          </pre>
          <Link
            href={reply.orderUrl.replace(/^https?:\/\/[^/]+/, "")}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Open Personalized Order Link <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </div>
  );
}
