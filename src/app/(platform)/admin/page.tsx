import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/guards";
import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { AdminAccess } from "@/components/admin/admin-access";

export const dynamic = "force-dynamic";
export default async function AdminPage() {
  if (process.env.E2B_SANDBOX === "true")
    return (
      <Suspense
        fallback={
          <div className="page-content">
            <p className="muted">Memuat panel admin…</p>
          </div>
        }
      >
        <AdminAccess />
      </Suspense>
    );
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
