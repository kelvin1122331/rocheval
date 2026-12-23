import { describe, expect, it } from "vitest";
import { registerSchema, loginSchema, resetPasswordSchema } from "@/lib/validations/auth";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { hashToken } from "@/lib/auth/session";

const valid = {
  username: "nova_user",
  email: "User@Example.com",
  displayName: "Nova User",
  password: "password-aman",
};

describe("validasi akun", () => {
  it("menerima data valid dan menormalkan email", () => {
    expect(registerSchema.parse(valid).email).toBe("user@example.com");
  });
  it("menolak username tidak valid", () => {
    expect(registerSchema.safeParse({ ...valid, username: "nama saya" }).success).toBe(false);
  });
  it("melindungi username merek KoiStream", () => {
    for (const username of ["koi", "koistream", "koistream_admin", "koi_admin"]) {
      expect(registerSchema.safeParse({ ...valid, username }).success).toBe(false);
    }
  });
  it("menolak password pendek", () => {
    expect(registerSchema.safeParse({ ...valid, password: "123" }).success).toBe(false);
  });
  it("menolak email tidak valid", () => {
    expect(registerSchema.safeParse({ ...valid, email: "invalid" }).success).toBe(false);
  });
  it("menolak login kosong", () => {
    expect(loginSchema.safeParse({ identifier: "", password: "" }).success).toBe(false);
  });
  it("menolak token reset kosong", () => {
    expect(resetPasswordSchema.safeParse({ token: "", password: "password-aman" }).success).toBe(
      false,
    );
  });
});

describe("keamanan password dan token", () => {
  it("hash password tidak menyimpan plaintext dan dapat diverifikasi", async () => {
    const hash = await hashPassword(valid.password);
    expect(hash).not.toBe(valid.password);
    expect(await verifyPassword(valid.password, hash)).toBe(true);
    expect(await verifyPassword("salah", hash)).toBe(false);
  });
  it("hash token deterministik dan berbeda dari token asli", () => {
    expect(hashToken("token")).toBe(hashToken("token"));
    expect(hashToken("token")).not.toBe("token");
  });
});
