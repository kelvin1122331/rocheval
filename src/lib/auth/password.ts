import bcrypt from "bcryptjs";

export function hashPassword(password: string) {
  if (Buffer.byteLength(password, "utf8") > 72) throw new Error("Password maksimal 72 byte.");
  return bcrypt.hash(password, 12);
}
export function verifyPassword(password: string, hash: string) {
  if (Buffer.byteLength(password, "utf8") > 72) return Promise.resolve(false);
  return bcrypt.compare(password, hash);
}
