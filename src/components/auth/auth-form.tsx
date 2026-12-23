"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { useApp } from "@/components/providers/app-provider";
import { siteConfig } from "@/config/site";
import { sessionFetch, setPreviewToken } from "@/lib/auth/client-session";
import {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/lib/validations/auth";

type Mode = "login" | "register" | "forgot" | "reset";
export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useApp();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [sessionFallbackUrl, setSessionFallbackUrl] = useState("");
  const isRegister = mode === "register";
  const isForgot = mode === "forgot";
  const isReset = mode === "reset";
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setSessionFallbackUrl("");
    const form = new FormData(event.currentTarget);
    const values = Object.fromEntries(form.entries());
    try {
      if (mode === "register") registerSchema.parse(values);
      if (mode === "login") loginSchema.parse(values);
      if (mode === "forgot") forgotPasswordSchema.parse(values);
      if (mode === "reset")
        resetPasswordSchema.parse({ ...values, token: params.get("token") ?? "" });
    } catch (issue) {
      setError(
        issue instanceof Error && "issues" in issue
          ? ((issue.issues as { message: string }[])[0]?.message ?? "Data tidak valid.")
          : "Data tidak valid.",
      );
      return;
    }
    setLoading(true);
    try {
      const endpoint =
        mode === "forgot" ? "forgot-password" : mode === "reset" ? "reset-password" : mode;
      const response = await sessionFetch(`/api/auth/${endpoint}`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "reset" ? { ...values, token: params.get("token") } : values),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Terjadi kesalahan.");
      if (data.user) {
        if (typeof data.previewToken === "string") setPreviewToken(data.previewToken);
        if (mode === "login") {
          const session = await sessionFetch("/api/auth/me", {
            cache: "no-store",
            credentials: "same-origin",
          });
          if (!session.ok) throw new Error("Sesi belum dapat diverifikasi. Silakan coba lagi.");
          const current = await session.json();
          if (current.user?.id !== data.user.id) {
            if (window.self !== window.top) setSessionFallbackUrl(window.location.href);
            throw new Error(
              "Sesi tidak tersimpan. Izinkan cookie untuk situs ini, lalu coba lagi.",
            );
          }
        }
        setUser(data.user);
        const next = params.get("next");
        router.push(
          data.user.mustChangePassword
            ? "/admin?force=1"
            : data.user.role === "ADMIN"
              ? "/admin"
              : next?.startsWith("/") && !next.startsWith("//")
                ? next
                : "/",
        );
        router.refresh();
      } else {
        setSuccess(data.message);
      }
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Terjadi kesalahan.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="auth-page">
      <div className="auth-art">
        <div className="auth-art-shade" />
        <span className="auth-art-kicker">
          <Icon name="clapperboard" size={17} /> {siteConfig.name}
        </span>
        <div>
          <h2>
            Setiap cerita
            <br />
            punya tempat<span>.</span>
          </h2>
          <p>
            Drama China, film, dan musik.
            <br />
            Satu dunia untuk semua ceritamu.
          </p>
        </div>
      </div>
      <div className="auth-panel">
        <Link href="/" className="back-link">
          <Icon name="arrowLeft" size={17} /> Kembali ke beranda
        </Link>
        <div className="auth-form">
          <span className="eyebrow">
            {isRegister
              ? "MULAI CERITAMU"
              : isForgot || isReset
                ? "PULIHKAN AKUN"
                : "SELAMAT DATANG KEMBALI"}
          </span>
          <h1>
            {isRegister
              ? "Buat akun baru."
              : isForgot
                ? "Lupa password?"
                : isReset
                  ? "Password baru."
                  : `Masuk ke ${siteConfig.name}.`}
          </h1>
          <p>
            {isRegister
              ? "Temukan dan simpan cerita favoritmu di satu tempat."
              : isForgot
                ? "Masukkan email terdaftar untuk menerima tautan reset."
                : isReset
                  ? "Buat password baru yang aman untuk akunmu."
                  : "Cerita favoritmu menunggumu."}
          </p>
          <form onSubmit={submit}>
            {isRegister && (
              <label>
                Nama lengkap
                <input
                  name="displayName"
                  placeholder="Nama kamu"
                  autoComplete="name"
                  minLength={2}
                  maxLength={60}
                  required
                />
              </label>
            )}
            {isRegister && (
              <label>
                Username
                <input
                  name="username"
                  placeholder="nama_kamu"
                  autoComplete="username"
                  minLength={3}
                  maxLength={24}
                  pattern="[a-zA-Z0-9_]+"
                  required
                />
              </label>
            )}
            {(isRegister || isForgot) && (
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  placeholder="nama@email.com"
                  autoComplete="email"
                  required
                />
              </label>
            )}
            {mode === "login" && (
              <label>
                Email atau username
                <input
                  name="identifier"
                  placeholder="Email atau username"
                  autoComplete="username"
                  required
                />
              </label>
            )}
            {!isForgot && (
              <label>
                Password
                <div className="password-field">
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    placeholder={isRegister || isReset ? "Minimal 8 karakter" : "Masukkan password"}
                    autoComplete={isRegister || isReset ? "new-password" : "current-password"}
                    minLength={isRegister || isReset ? 8 : 1}
                    maxLength={128}
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    <Icon name={showPassword ? "eyeOff" : "eye"} size={19} />
                  </button>
                </div>
              </label>
            )}
            {mode === "login" && (
              <Link href="/lupa-password" className="forgot-link">
                Lupa password?
              </Link>
            )}
            {error && (
              <p className="form-error" role="alert">
                <Icon name="info" size={17} />
                {error}
              </p>
            )}
            {sessionFallbackUrl && (
              <p className="auth-switch">
                <a href={sessionFallbackUrl} target="_blank" rel="noopener noreferrer">
                  Buka halaman masuk di tab baru
                </a>
              </p>
            )}
            {success && (
              <p className="form-success" role="status">
                <Icon name="checkCircle" size={18} />
                {success}
              </p>
            )}
            <button className="button button-primary auth-submit" disabled={loading}>
              {loading ? (
                <Icon name="loader" className="spin" size={18} />
              ) : (
                <>
                  {isRegister
                    ? "Buat akun"
                    : isForgot
                      ? "Kirim tautan reset"
                      : isReset
                        ? "Simpan password"
                        : "Masuk"}
                  <Icon name="arrowRight" size={18} />
                </>
              )}
            </button>
          </form>
          {mode === "login" && (
            <p className="auth-switch">
              Belum punya akun? <Link href="/daftar">Daftar sekarang</Link>
            </p>
          )}
          {mode === "register" && (
            <p className="auth-switch">
              Sudah punya akun? <Link href="/masuk">Masuk</Link>
            </p>
          )}
          {(isForgot || isReset) && (
            <p className="auth-switch">
              <Link href="/masuk">Kembali ke halaman masuk</Link>
            </p>
          )}
          <p className="auth-note">
            <Icon name="shield" size={15} /> Password di-hash dan sesi dilindungi dengan cookie
            HttpOnly.
          </p>
        </div>
      </div>
    </div>
  );
}
