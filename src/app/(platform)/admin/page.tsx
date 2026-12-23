import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/guards";
import { AdminDashboard } from "@/components/admin/admin-dashboard";

export const dynamic = "force-dynamic";
export default async function AdminPage() {
  const user = await requireAdmin();
  return (
    <Suspense
      fallback={
        <div className="page-content">
          <p className="muted">Memuat panel admin…</p>
        </div>
      }
    >
      <AdminDashboard initialForce={user.mustChangePassword} />
    </Suspense>
  );
}
