"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

interface PricingRuleItem {
  id: string;
  name: string;
  colorMode: string | null;
  paperSize: string | null;
  minPages: number;
  maxPages: number | null;
  unitPrice: number;
  doubleSideRate: number;
  isActive: boolean;
  service: { id: string; name: string; code: string };
}

interface ServiceOpt {
  id: string;
  name: string;
}

export default function AdminPricingPage() {
  const { toast } = useToast();
  const [rules, setRules] = useState<PricingRuleItem[]>([]);
  const [services, setServices] = useState<ServiceOpt[]>([]);
  const [form, setForm] = useState({
    serviceId: "",
    name: "",
    colorMode: "",
    paperSize: "",
    minPages: "1",
    maxPages: "",
    unitPrice: "2",
    doubleSideRate: "1.8",
  });

  const loadData = useCallback(async () => {
    const meRes = await fetch("/api/auth/me");
    const meJson = await meRes.json();
    const slug = meJson.staff?.shopSlug || "printease-studio";

    const [rRes, sRes] = await Promise.all([
      fetch(`/api/pricing?shopSlug=${slug}`),
      fetch(`/api/services?shopSlug=${slug}`),
    ]);
    if (rRes.ok) {
      const rJson = await rRes.json();
      setRules(rJson.rules || []);
    }
    if (sRes.ok) {
      const sJson = await sRes.json();
      setServices(sJson.services || []);
      if (sJson.services?.length && !form.serviceId) {
        setForm((f) => ({ ...f, serviceId: sJson.services[0].id }));
      }
    }
  }, [form.serviceId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/pricing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        serviceId: form.serviceId,
        name: form.name,
        colorMode: form.colorMode || null,
        paperSize: form.paperSize || null,
        minPages: Number(form.minPages),
        maxPages: form.maxPages ? Number(form.maxPages) : null,
        unitPrice: Number(form.unitPrice),
        doubleSideRate: Number(form.doubleSideRate),
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Failed to add pricing rule", description: json.error });
      return;
    }
    toast({ type: "success", title: "Pricing rule added!" });
    setForm((f) => ({ ...f, name: "" }));
    await loadData();
  }

  async function handleUpdate(id: string, unitPrice: number, doubleSideRate: number) {
    const res = await fetch("/api/pricing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, unitPrice, doubleSideRate }),
    });
    if (res.ok) {
      toast({ type: "success", title: "Pricing rule updated!" });
      await loadData();
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/pricing?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ type: "info", title: "Pricing rule deleted." });
      await loadData();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">Pricing Management</h1>
        <p className="text-xs text-slate-500">
          Configure per-page rates, color/paper overrides, bulk page tiers, and double-sided multipliers.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:grid-cols-4"
      >
        <select
          value={form.serviceId}
          onChange={(e) => setForm({ ...form, serviceId: e.target.value })}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          required
        >
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Rule Name (e.g. Bulk A4 100+)"
          required
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <select
          value={form.colorMode}
          onChange={(e) => setForm({ ...form, colorMode: e.target.value })}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        >
          <option value="">Any Color Mode</option>
          <option value="BW">Black & White</option>
          <option value="COLOR">Color</option>
        </select>
        <select
          value={form.paperSize}
          onChange={(e) => setForm({ ...form, paperSize: e.target.value })}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        >
          <option value="">Any Paper Size</option>
          <option value="A4">A4</option>
          <option value="A3">A3</option>
          <option value="PASSPORT">Passport</option>
        </select>
        <input
          type="number"
          min="1"
          value={form.minPages}
          onChange={(e) => setForm({ ...form, minPages: e.target.value })}
          placeholder="Min Pages"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <input
          type="number"
          step="0.5"
          min="0"
          value={form.unitPrice}
          onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
          placeholder="Unit Price ₹"
          required
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <input
          type="number"
          step="0.05"
          min="1"
          max="2"
          value={form.doubleSideRate}
          onChange={(e) => setForm({ ...form, doubleSideRate: e.target.value })}
          placeholder="Double-side x"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> Add Rule
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Rule</th>
                <th className="px-4 py-3">Criteria</th>
                <th className="px-4 py-3">Unit Rate (₹)</th>
                <th className="px-4 py-3">Double-Side ×</th>
                <th className="px-4 py-3">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rules.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-bold text-slate-900">{r.service.name}</td>
                  <td className="px-4 py-3 text-slate-700">{r.name}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {r.colorMode || "Any"} · {r.paperSize || "Any"} · {r.minPages}–{r.maxPages ?? "∞"} pg
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      step="0.5"
                      defaultValue={r.unitPrice}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val !== r.unitPrice) void handleUpdate(r.id, val, r.doubleSideRate);
                      }}
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1 font-bold text-blue-600"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      step="0.05"
                      defaultValue={r.doubleSideRate}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val !== r.doubleSideRate) void handleUpdate(r.id, r.unitPrice, val);
                      }}
                      className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-slate-700"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => void handleDelete(r.id)}
                      className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
