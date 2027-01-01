"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Power, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

interface Category {
  id: string;
  name: string;
  slug: string;
}

interface ServiceItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  pricingUnit: "PER_PAGE" | "PER_SET" | "PER_FILE" | "FLAT";
  basePrice: number;
  isAddon: boolean;
  isActive: boolean;
  category: { id: string; name: string };
}

export default function AdminServicesPage() {
  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    categoryId: "",
    code: "",
    name: "",
    description: "",
    pricingUnit: "PER_PAGE" as ServiceItem["pricingUnit"],
    basePrice: "5",
    isAddon: false,
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await fetch("/api/auth/me");
      const meJson = await meRes.json();
      const slug = meJson.staff?.shopSlug || "printease-studio";

      const res = await fetch(`/api/services?shopSlug=${slug}&includeInactive=true`);
      if (res.ok) {
        const json = await res.json();
        setCategories(json.categories || []);
        setServices(json.services || []);
        if (json.categories?.length && !form.categoryId) {
          setForm((f) => ({ ...f, categoryId: json.categories[0].id }));
        }
      }
    } finally {
      setLoading(false);
    }
  }, [form.categoryId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/services", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId: form.categoryId,
        code: form.code.toUpperCase().replace(/\s+/g, "_"),
        name: form.name,
        description: form.description || undefined,
        pricingUnit: form.pricingUnit,
        basePrice: Number(form.basePrice),
        isAddon: form.isAddon,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Could not add service", description: json.error });
      return;
    }
    toast({ type: "success", title: "Service added to shop catalog!" });
    setForm((f) => ({ ...f, code: "", name: "", description: "" }));
    await loadData();
  }

  async function toggleActive(svc: ServiceItem) {
    const res = await fetch(`/api/services/${svc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !svc.isActive }),
    });
    if (res.ok) {
      toast({ type: "info", title: `${svc.name} ${svc.isActive ? "disabled" : "enabled"}` });
      await loadData();
    }
  }

  async function updatePrice(svc: ServiceItem, newPrice: number) {
    const res = await fetch(`/api/services/${svc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ basePrice: newPrice }),
    });
    if (res.ok) {
      toast({ type: "success", title: `Updated ${svc.name} base price to ₹${newPrice}` });
      await loadData();
    }
  }

  async function deleteService(id: string) {
    const res = await fetch(`/api/services/${id}`, { method: "DELETE" });
    if (res.ok) {
      toast({ type: "info", title: "Service removed or archived." });
      await loadData();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">Dynamic Service Management</h1>
        <p className="text-xs text-slate-500">
          Add, edit, disable, or remove printing, photocopy, photo studio, and add-on services.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-soft sm:grid-cols-6"
      >
        <select
          value={form.categoryId}
          onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2"
          required
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={form.code}
          onChange={(e) => setForm({ ...form, code: e.target.value })}
          placeholder="Code (e.g. GLOSSY_A4)"
          required
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase"
        />
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Service Name"
          required
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-2"
        />
        <input
          type="number"
          step="0.5"
          min="0"
          value={form.basePrice}
          onChange={(e) => setForm({ ...form, basePrice: e.target.value })}
          placeholder="Base ₹"
          required
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        />
        <select
          value={form.pricingUnit}
          onChange={(e) =>
            setForm({ ...form, pricingUnit: e.target.value as ServiceItem["pricingUnit"] })
          }
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
        >
          <option value="PER_PAGE">Per Page</option>
          <option value="PER_SET">Per Set</option>
          <option value="PER_FILE">Per File</option>
          <option value="FLAT">Flat</option>
        </select>
        <input
          type="text"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Short description"
          className="rounded-xl border border-slate-200 px-3 py-2 text-xs sm:col-span-3"
        />
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={form.isAddon}
            onChange={(e) => setForm({ ...form, isAddon: e.target.checked })}
          />
          Optional Add-on
        </label>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> Add Service
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 font-bold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Unit</th>
                <th className="px-4 py-3">Base Price (₹)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    Loading services...
                  </td>
                </tr>
              ) : (
                services.map((svc) => (
                  <tr key={svc.id} className={!svc.isActive ? "opacity-50" : ""}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{svc.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {svc.code} {svc.isAddon ? "· ADD-ON" : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{svc.category.name}</td>
                    <td className="px-4 py-3 text-slate-600">{svc.pricingUnit}</td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        step="0.5"
                        defaultValue={svc.basePrice}
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (val !== svc.basePrice) void updatePrice(svc, val);
                        }}
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1 font-bold text-blue-600"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          svc.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {svc.isActive ? "Active" : "Disabled"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void toggleActive(svc)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                          title="Enable / Disable"
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteService(svc.id)}
                          className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Delete / Archive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
