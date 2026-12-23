"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { AdminDashboard } from "./admin-dashboard";

export function AdminAccess() {
  const { user, authReady } = useApp();
  const router = useRouter();
  useEffect(() => {
    if (!authReady && !user) return;
    if (!user) router.replace("/masuk?next=%2Fadmin");
    else if (user.role !== "ADMIN") router.replace("/");
  }, [authReady, router, user]);
  if (user?.role === "ADMIN")
    return <AdminDashboard initialForce={Boolean(user.mustChangePassword)} />;
  return (
    <div className="page-content">
      <p className="muted">Memuat panel admin…</p>
    </div>
  );
}
