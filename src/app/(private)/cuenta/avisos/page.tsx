import type { Metadata } from "next";
import { AlertsPage } from "@/components/account/alerts-page";

export const metadata: Metadata = {
  title: "Avisos",
};

export default function AvisosPage() {
  return <AlertsPage />;
}
