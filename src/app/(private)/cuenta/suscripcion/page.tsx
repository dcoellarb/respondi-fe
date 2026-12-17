import type { Metadata } from "next";
import { SubscriptionPage } from "@/components/account/subscription-page";

export const metadata: Metadata = { title: "Suscripción" };

export default function SuscripcionPage() {
  return <SubscriptionPage />;
}
