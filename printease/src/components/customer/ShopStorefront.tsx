"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Copy,
  Layers,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  UploadCloud,
} from "lucide-react";
import { Header } from "./Header";
import { Footer } from "./Footer";
import { OrderBuilder, ShopServiceItem } from "./OrderBuilder";
import { WhatsAppDemoWidget } from "./WhatsAppDemoWidget";

interface CategoryItem {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
}

interface PricingRuleDisplay {
  id: string;
  name: string;
  unitPrice: number;
  doubleSideRate: number;
  minPages: number;
  maxPages: number | null;
  service: { name: string; code: string };
}

interface ShopInfo {
  id: string;
  slug: string;
  name: string;
  tagline?: string | null;
  description?: string | null;
  address: string;
  city: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  operatingHours: string;
  taxRatePercent: number;
}

interface ShopStorefrontProps {
  shop: ShopInfo;
  categories: CategoryItem[];
  services: ShopServiceItem[];
  pricingRules: PricingRuleDisplay[];
  allShops: Array<{ slug: string; name: string; city: string }>;
  initialSession?: {
    sessionToken: string;
    mobile: string;
    customerName?: string | null;
  } | null;
}

export function ShopStorefront({
  shop,
  categories,
  services,
  pricingRules,
  allShops,
  initialSession,
}: ShopStorefrontProps) {
  const [activeCat, setActiveCat] = useState<string>("ALL");
  const [trackToken, setTrackToken] = useState("");

  const filteredServices =
    activeCat === "ALL" ? services : services.filter((s) => s.categoryId === activeCat);

  const steps = [
    {
      num: "01",
      title: "Message on WhatsApp or Visit",
      desc: "Send 'Hi' to the shop's WhatsApp number to receive a secure personalized ordering link instantly.",
      icon: MessageCircle,
    },
    {
      num: "02",
      title: "Upload Files & Choose Options",
      desc: "Upload PDFs, photos, DOCs, or ZIP folders. Pages are auto-counted and priced transparently.",
      icon: UploadCloud,
    },
    {
      num: "03",
      title: "Pay Securely Online",
      desc: "Pay via UPI, Google Pay, PhonePe, Cards, or Net Banking through Razorpay verified checkout.",
      icon: ShieldCheck,
    },
    {
      num: "04",
      title: "Show Token & Collect",
      desc: "Receive your unique token ID (e.g. PE-2026-000123) and QR code. Skip the line at pickup!",
      icon: QrCode,
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Header shopSlug={shop.slug} shopName={shop.name} />

      {/* Multi-Shop Switcher Bar */}
      {allShops.length > 1 && (
        <div className="border-b border-slate-100 bg-slate-50/80 py-2">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 text-xs sm:px-6 lg:px-8">
            <span className="font-medium text-slate-500">
              Active Studio: <strong className="text-slate-800">{shop.name}</strong> ({shop.city})
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-400">Switch Shop:</span>
              {allShops.map((s) => (
                <Link
                  key={s.slug}
                  href={`/shop/${s.slug}`}
                  className={`rounded-full px-2.5 py-0.5 font-semibold transition-colors ${
                    s.slug === shop.slug
                      ? "bg-blue-600 text-white"
                      : "bg-white text-slate-600 border border-slate-200 hover:border-blue-300"
                  }`}
                >
                  {s.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-blue-50/60 via-white to-white py-14 sm:py-20">
        <div className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-violet-200/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-0 h-80 w-80 rounded-full bg-blue-200/30 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-7"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                <Sparkles className="h-3.5 w-3.5 text-violet-600" />
                Smart Photo Studio & Printing Automation
              </span>
              <h1 className="mt-4 text-4xl font-black tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
                Your Documents, Printed{" "}
                <span className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
                  Without the Waiting.
                </span>
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                {shop.description ||
                  "Upload PDFs, photos, and assignments online or via WhatsApp. Get instant page-counted pricing, pay securely, and pick up with your unique token."}
              </p>

              {/* 3. Upload documents CTA + Track */}
              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <a
                  href="#order-now"
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/20 hover:opacity-95 transition-all"
                >
                  <UploadCloud className="h-5 w-5" />
                  Upload Documents & Order
                </a>
                <Link
                  href="/track"
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-slate-800 shadow-sm hover:bg-slate-50"
                >
                  <Search className="h-4 w-4 text-blue-600" />
                  Track Order Token
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-5 text-xs font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Auto PDF Page Detection
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Private Encrypted Storage
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Instant WhatsApp Token
                </span>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <WhatsAppDemoWidget shopSlug={shop.slug} />
            </motion.div>
          </div>
        </div>
      </section>

      {/* Main Interactive Order Builder */}
      <section id="order-now" className="border-y border-slate-100 bg-slate-50/50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-blue-600">
                Instant Online Order
              </span>
              <h2 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
                Upload, Configure & Pay in 60 Seconds
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              No manual registration required · Guest OTP or WhatsApp session supported
            </p>
          </div>

          <OrderBuilder
            shopSlug={shop.slug}
            shopName={shop.name}
            services={services}
            initialSession={initialSession}
          />
        </div>
      </section>

      {/* 4. Available Services */}
      <section id="services" className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-violet-600">
                Full Studio Catalog
              </span>
              <h2 className="mt-1 text-3xl font-extrabold text-slate-900">
                Printing, Photocopy & Photo Studio Services
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setActiveCat("ALL")}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                  activeCat === "ALL"
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                All ({services.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCat(cat.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                    activeCat === cat.id
                      ? "bg-blue-600 text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredServices.map((svc) => (
              <div
                key={svc.id}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-soft hover:border-blue-300 hover:shadow-card transition-all"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      {svc.code.includes("PHOTO") || svc.code.includes("BG") ? (
                        <Camera className="h-4 w-4" />
                      ) : svc.code.includes("COPY") ? (
                        <Copy className="h-4 w-4" />
                      ) : svc.isAddon ? (
                        <Layers className="h-4 w-4" />
                      ) : (
                        <Printer className="h-4 w-4" />
                      )}
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                      ₹{svc.basePrice} / {svc.pricingUnit.replace("PER_", "").toLowerCase()}
                    </span>
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">{svc.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {svc.description || "Professional shop-grade output."}
                  </p>
                </div>

                <a
                  href="#order-now"
                  className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-violet-600"
                >
                  Order Now <ArrowRight className="h-3.5 w-3.5" />
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. How It Works */}
      <section className="border-y border-slate-100 bg-gradient-to-b from-slate-50 to-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-blue-600">
              Zero-Wait Workflow
            </span>
            <h2 className="mt-1 text-3xl font-extrabold text-slate-900">How PrintEase Works</h2>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.num}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-2xl font-black text-slate-200">{s.num}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{s.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Dynamic Pricing Information */}
      <section id="pricing" className="py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-violet-600">
              Transparent Rate Card
            </span>
            <h2 className="mt-1 text-3xl font-extrabold text-slate-900">
              Live Shop Pricing Rules
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Prices are dynamically managed by {shop.name} and applied automatically during checkout.
            </p>
          </div>

          <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-soft">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Service</th>
                    <th className="px-5 py-3.5">Pricing Rule</th>
                    <th className="px-5 py-3.5">Page Tier</th>
                    <th className="px-5 py-3.5">Unit Rate</th>
                    <th className="px-5 py-3.5">Double-Sided Multiplier</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pricingRules.slice(0, 12).map((rule) => (
                    <tr key={rule.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">{rule.service.name}</td>
                      <td className="px-5 py-3.5 text-slate-600">{rule.name}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {rule.minPages} – {rule.maxPages ?? "∞"} pages
                      </td>
                      <td className="px-5 py-3.5 font-bold text-blue-600">₹{rule.unitPrice.toFixed(2)}</td>
                      <td className="px-5 py-3.5 text-slate-600">{rule.doubleSideRate}× per sheet</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Order Tracking + 8. Contact & Shop Information */}
      <section className="border-t border-slate-100 bg-slate-50/60 py-16">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Live Order Tracking
            </span>
            <h3 className="mt-1 text-2xl font-extrabold text-slate-900">
              Track Your Print Job
            </h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Enter your unique order token (e.g. <code className="font-semibold text-blue-700">PE-2026-000101</code>) to check live printing progress.
            </p>
            <div className="mt-5 flex gap-2.5">
              <input
                type="text"
                value={trackToken}
                onChange={(e) => setTrackToken(e.target.value)}
                placeholder="PE-2026-000101"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold uppercase focus:border-blue-500 focus:outline-none"
              />
              <Link
                href={trackToken ? `/track?token=${encodeURIComponent(trackToken.trim())}` : "/track"}
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white hover:bg-blue-700"
              >
                <Search className="h-4 w-4" /> Track
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-soft sm:p-8">
            <span className="text-xs font-bold uppercase tracking-wider text-violet-600">
              Shop Counter Details
            </span>
            <h3 className="mt-1 text-2xl font-extrabold text-slate-900">{shop.name}</h3>
            <div className="mt-4 space-y-3 text-sm text-slate-600">
              <p className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <span>
                  {shop.address}, {shop.city}
                </span>
              </p>
              <p className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-blue-600" />
                <span>{shop.phone}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <MessageCircle className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>Official WhatsApp Counter: +{shop.whatsappNumber}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-violet-600" />
                <span>{shop.operatingHours}</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <Footer
        shopName={shop.name}
        address={`${shop.address}, ${shop.city}`}
        phone={shop.phone}
        whatsappNumber={shop.whatsappNumber}
        operatingHours={shop.operatingHours}
      />
    </div>
  );
}
