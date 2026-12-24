import nodemailer from "nodemailer";
import { env } from "@/config/env";
import { siteConfig } from "@/config/site";

export async function sendResetEmail(email: string, token: string) {
  if (!env.SMTP_HOST || !env.SMTP_FROM) return false;
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
  });
  const link = `${env.APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
  await transport.sendMail({
    from: env.SMTP_FROM,
    to: email,
    subject: `Reset password ${siteConfig.name}`,
    text: `Gunakan tautan ini untuk mengatur ulang password: ${link}\nTautan berlaku selama 30 menit. Jika bukan Anda, abaikan email ini.`,
  });
  return true;
}
