import type { Metadata } from "next";
import { ProfileContent } from "@/components/account/profile-content";

export const metadata: Metadata = { title: "Profil akun" };
export default function ProfilePage() {
  return <ProfileContent />;
}
