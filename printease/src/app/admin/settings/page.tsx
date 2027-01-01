"use client";

import React, { useEffect, useState } from "react";
import { Save, Settings } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [integrations, setIntegrations] = useState({
    razorpayConfigured: false,
    whatsappConfigured: false,
  });

  const [form, setForm] = useState({
    name: "",
    tagline: "",
    address: "",
    city: "",
    phone: "",
    whatsappNumber: "",
    ownerWhatsappNumber: "",
    email: "",
    gstNumber: "",
    taxRatePercent: "0",
    operatingHours: "",
    whatsappWelcomeText: "",
  });

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.json())
      .then((json) => {
        if (json.shop) {
          setForm({
            name: json.shop.name || "",
            tagline: json.shop.tagline || "",
            address: json.shop.address || "",
            city: json.shop.city || "",
            phone: json.shop.phone || "",
            whatsappNumber: json.shop.whatsappNumber || "",
            ownerWhatsappNumber: json.shop.ownerWhatsappNumber || "",
            email: json.shop.email || "",
            gstNumber: json.shop.gstNumber || "",
            taxRatePercent: String(json.shop.taxRatePercent ?? 0),
            operatingHours: json.shop.operatingHours || "",
            whatsappWelcomeText: json.shop.whatsappWelcomeText || "",
          });
        }
        if (json.integrations) setIntegrations(json.integrations);
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          gstNumber: form.gstNumber || null,
          taxRatePercent: Number(form.taxRatePercent),
          whatsappWelcomeText: form.whatsappWelcomeText || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast({ type: "error", title: "Failed to save settings", description: json.error });
        return;
      }
      toast({ type: "success", title: "Shop settings saved!" });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="p-6 text-sm text-slate-500">Loading shop settings...</div>;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900">
          <Settings className="h-6 w-6 text-blue-600" /> Shop Settings & Integrations
        </h1>
        <p className="text-xs text-slate-500">
          Manage shop details, tax rate, WhatsApp numbers, and automated welcome messages.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-soft">
          <p className="font-bold text-slate-900">Razorpay Gateway Status</p>
          <p className="mt-1 text-slate-600">
            {integrations.razorpayConfigured
              ? "Live/Test Razorpay API keys configured via environment variables."
              : "Running in built-in Razorpay Test Simulator mode. Add RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in .env to enable live checkout."}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-soft">
          <p className="font-bold text-slate-900">WhatsApp Cloud API Status</p>
          <p className="mt-1 text-slate-600">
            {integrations.whatsappConfigured
              ? "Official Meta Graph API credentials active."
              : "Running in Dev Mock Simulator mode. Add WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID in .env to send live WhatsApp messages."}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-soft sm:grid-cols-2"
      >
        <div>
          <label className="text-xs font-semibold text-slate-700">Shop Name</label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">Tagline</label>
          <input
            type="text"
            value={form.tagline}
            onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">Address</label>
          <input
            type="text"
            required
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">City</label>
          <input
            type="text"
            required
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">Phone</label>
          <input
            type="text"
            required
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">Email</label>
          <input
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">Shop WhatsApp Business Number</label>
          <input
            type="text"
            required
            value={form.whatsappNumber}
            onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">Owner Alert WhatsApp Number</label>
          <input
            type="text"
            required
            value={form.ownerWhatsappNumber}
            onChange={(e) => setForm({ ...form, ownerWhatsappNumber: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">GST Number</label>
          <input
            type="text"
            value={form.gstNumber}
            onChange={(e) => setForm({ ...form, gstNumber: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-700">Tax / GST Rate (%)</label>
          <input
            type="number"
            step="0.5"
            min="0"
            max="28"
            value={form.taxRatePercent}
            onChange={(e) => setForm({ ...form, taxRatePercent: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-slate-700">Operating Hours</label>
          <input
            type="text"
            value={form.operatingHours}
            onChange={(e) => setForm({ ...form, operatingHours: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-slate-700">
            Automated WhatsApp Welcome Message
          </label>
          <textarea
            rows={3}
            value={form.whatsappWelcomeText}
            onChange={(e) => setForm({ ...form, whatsappWelcomeText: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        <div className="sm:col-span-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Shop Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
