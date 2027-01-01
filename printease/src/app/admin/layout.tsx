"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AdminSidebar, StaffUserInfo } from "@/components/admin/AdminSidebar";
import { AdminUserContext } from "@/components/admin/AdminContext";

const ADMIN_ONLY_PREFIXES = [
  "/admin/customers",
  "/admin/services",
  "/admin/pricing",
  "/admin/payments",
  "/admin/employees",
  "/admin/analytics",
  "/admin/settings",
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<StaffUserInfo | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((json) => {
        if (!json.staff || !["ADMIN", "STAFF", "SUPER_ADMIN"].includes(json.staff.role)) {
          router.replace("/login");
          return;
        }
        const staffUser = json.staff as StaffUserInfo;
        if (
          staffUser.role === "STAFF" &&
          ADMIN_ONLY_PREFIXES.some((prefix) => pathname.startsWith(prefix))
        ) {
          router.replace("/admin/orders");
          return;
        }
        setUser(staffUser);
      })
      .catch(() => router.replace("/login"))
      .finally(() => setChecking(false));
  }, [router, pathname]);

  if (checking || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Verifying shop portal session...
      </div>
    );
  }

  return (
    <AdminUserContext.Provider value={user}>
      <div className="flex min-h-screen flex-col bg-slate-50/70 lg:flex-row">
        <AdminSidebar user={user} />
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </AdminUserContext.Provider>
  );
}
