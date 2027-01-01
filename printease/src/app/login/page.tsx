"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, Printer, ArrowLeft, ShieldCheck } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Invalid credentials.");
        return;
      }
      toast({ type: "success", title: `Welcome back, ${json.user.name}` });
      if (json.user.role === "STAFF") {
        router.push("/admin/orders");
      } else {
        router.push("/admin");
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-br from-blue-50 via-white to-violet-50 px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Customer Storefront
        </Link>

        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-card">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 text-white">
              <Printer className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900">PrintEase Portal</h1>
              <p className="text-xs text-slate-500">Shop Owner (Admin) & Staff Login</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="text-xs font-semibold text-slate-700">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@printease.in"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 py-3 text-sm font-bold text-white shadow hover:opacity-95 disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              {loading ? "Signing In..." : "Sign In to Dashboard"}
            </button>
          </form>

          <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50 p-4 text-xs">
            <p className="flex items-center gap-1.5 font-bold text-slate-700">
              <ShieldCheck className="h-4 w-4 text-blue-600" /> Demo Credentials
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail("admin@printease.in");
                  setPassword("Admin@123");
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left hover:border-blue-300"
              >
                <span className="block font-bold text-slate-900">Shop Admin</span>
                <span className="text-[11px] text-slate-500">admin@printease.in</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail("staff@printease.in");
                  setPassword("Staff@123");
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left hover:border-violet-300"
              >
                <span className="block font-bold text-slate-900">Shop Staff</span>
                <span className="text-[11px] text-slate-500">staff@printease.in</span>
              </button>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-slate-500">
            Are you a customer?{" "}
            <Link href="/orders" className="font-bold text-blue-600 hover:underline">
              Check Order History via OTP
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
