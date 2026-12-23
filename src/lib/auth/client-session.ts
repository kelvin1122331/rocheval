const STORAGE_KEY = "nova_preview_session";
let memoryToken: string | null = null;

export function getPreviewToken() {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) ?? memoryToken;
  } catch {
    return memoryToken;
  }
}

export function setPreviewToken(token?: string) {
  if (!token) return;
  memoryToken = token;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, token);
  } catch {
    // The in-memory token still supports the current tab if storage is unavailable.
  }
}

export function clearPreviewToken() {
  memoryToken = null;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // The in-memory token has already been cleared.
  }
}

export async function sessionFetch(url: string, options?: RequestInit) {
  const headers = new Headers(options?.headers);
  let sameOriginApi = false;
  if (typeof window !== "undefined") {
    const target = new URL(url, window.location.href);
    sameOriginApi = target.origin === window.location.origin && target.pathname.startsWith("/api/");
    if (sameOriginApi) {
      const token = getPreviewToken();
      if (token) {
        if (!headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
        if (!headers.has("X-Nova-Preview-Session")) headers.set("X-Nova-Preview-Session", token);
      }
    }
  }
  const response = await fetch(url, { ...options, headers });
  if (
    sameOriginApi &&
    response.ok &&
    new URL(url, window.location.href).pathname === "/api/auth/logout"
  )
    clearPreviewToken();
  return response;
}
