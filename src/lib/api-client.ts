import { sessionFetch, setPreviewToken } from "@/lib/auth/client-session";

export async function api<T = Record<string, unknown>>(
  url: string,
  options?: RequestInit,
): Promise<T> {
  const response = await sessionFetch(url, options);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Terjadi kesalahan. Silakan coba lagi.");
  if (typeof data.previewToken === "string") setPreviewToken(data.previewToken);
  return data as T;
}

export function json(method: string, body?: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  };
}
