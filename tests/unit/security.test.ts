import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/security";
import { sessionCookieOptions } from "@/lib/auth/session";

function request(headers: Record<string, string> = {}) {
  return new NextRequest("http://localhost:3000/api/auth/login", { method: "POST", headers });
}

const preview = "https://3000-test-sandbox.e2b.app";

afterEach(() => vi.unstubAllEnvs());

describe("origin permintaan", () => {
  it("menerima origin lokal dan permintaan server tanpa origin", () => {
    expect(() => assertSameOrigin(request())).not.toThrow();
    expect(() => assertSameOrigin(request({ origin: "http://localhost:3000" }))).not.toThrow();
  });

  it("membaca host dan protokol pertama dari proxy berantai", () => {
    expect(() =>
      assertSameOrigin(
        request({
          host: "internal:3000",
          "x-forwarded-host": "3000-test-sandbox.e2b.app, internal:3000",
          "x-forwarded-proto": "https, http",
          origin: preview,
          "sec-fetch-site": "same-origin",
        }),
      ),
    ).not.toThrow();
  });

  it("mengenali origin preview yang tepat meski proxy tidak meneruskan host", () => {
    vi.stubEnv("E2B_SANDBOX", "true");
    vi.stubEnv("E2B_SANDBOX_ID", "test-sandbox");
    vi.stubEnv("PORT", "3000");
    expect(() => assertSameOrigin(request({ origin: preview }))).not.toThrow();
    expect(() =>
      assertSameOrigin(request({ origin: "https://3000-other-sandbox.e2b.app" })),
    ).toThrow("Permintaan ditolak.");
    expect(() =>
      assertSameOrigin(request({ origin: "https://3001-test-sandbox.e2b.app" })),
    ).toThrow("Permintaan ditolak.");
  });

  it("menolak origin asing, opaque, dan permintaan cross-site", () => {
    vi.stubEnv("E2B_SANDBOX", "false");
    for (const origin of ["https://untrusted.example", "null", "invalid", preview]) {
      expect(() => assertSameOrigin(request({ origin }))).toThrow("Permintaan ditolak.");
    }
    expect(() =>
      assertSameOrigin(
        request({ origin: "http://localhost:3000", "sec-fetch-site": "cross-site" }),
      ),
    ).toThrow("Permintaan ditolak.");
  });

  it("tidak menerima header proxy yang mengandung URL atau karakter berbahaya", () => {
    expect(() =>
      assertSameOrigin(
        request({
          "x-forwarded-host": "user@untrusted.example",
          "x-forwarded-proto": "https",
          origin: "https://untrusted.example",
        }),
      ),
    ).toThrow("Permintaan ditolak.");
  });
});

describe("cookie sesi", () => {
  it("memakai Lax di luar sandbox", () => {
    vi.stubEnv("E2B_SANDBOX", "false");
    expect(sessionCookieOptions()).toMatchObject({ httpOnly: true, path: "/", sameSite: "lax" });
    expect(sessionCookieOptions()).not.toHaveProperty("partitioned");
  });

  it("memakai None, Secure, dan Partitioned untuk iframe sandbox", () => {
    vi.stubEnv("E2B_SANDBOX", "true");
    expect(sessionCookieOptions()).toMatchObject({
      httpOnly: true,
      path: "/",
      sameSite: "none",
      secure: true,
      partitioned: true,
    });
  });
});
