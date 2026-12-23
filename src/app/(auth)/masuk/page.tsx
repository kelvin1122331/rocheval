import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";

export const metadata: Metadata = { title: "Masuk" };
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="page-loading">Memuat...</div>}>
      <AuthForm mode="login" />
    </Suspense>
  );
}
