import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

export function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message ?? "Data tidak valid.", code: "VALIDATION_ERROR" },
      { status: 400 },
    );
  }
  if (error instanceof AppError)
    return NextResponse.json({ error: error.message, code: "APP_ERROR" }, { status: error.status });
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
    return NextResponse.json(
      { error: "Data sudah ada atau sedang diproses.", code: "DUPLICATE" },
      { status: 409 },
    );
  }
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025")
    return NextResponse.json(
      { error: "Data tidak ditemukan.", code: "NOT_FOUND" },
      { status: 404 },
    );
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    String(error.code).startsWith("P1")
  ) {
    return NextResponse.json(
      {
        error: "Database belum tersedia. Periksa konfigurasi DATABASE_URL.",
        code: "DATABASE_UNAVAILABLE",
      },
      { status: 503 },
    );
  }
  console.error("[NOVA STREAM]", error instanceof Error ? error.message : "Unknown error");
  return NextResponse.json(
    { error: "Terjadi kesalahan. Silakan coba lagi.", code: "INTERNAL_ERROR" },
    { status: 500 },
  );
}
