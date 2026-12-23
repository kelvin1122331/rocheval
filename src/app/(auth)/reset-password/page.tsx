import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Reset password" };
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="page-loading">Memuat...</div>}>
      <AuthForm mode="reset" />
    </Suspense>
  );
}
