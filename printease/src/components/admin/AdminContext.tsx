"use client";

import React, { createContext, useContext } from "react";
import type { StaffUserInfo } from "./AdminSidebar";

export const AdminUserContext = createContext<StaffUserInfo | null>(null);

export function useAdminUser() {
  return useContext(AdminUserContext);
}
