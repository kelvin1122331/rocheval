import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Lupa password" };
export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="page-loading">Memuat...</div>}>
      <AuthForm mode="forgot" />
    </Suspense>
  );
}
