import type { Metadata } from "next";
import { PlansContent } from "@/components/subscriptions/plans-content";

export const metadata: Metadata = { title: "Langganan" };
export default function SubscriptionPage() {
  return <PlansContent />;
}
