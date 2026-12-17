import type { Metadata } from "next";
import { ConnectionsPage } from "@/components/account/connections-page";

export const metadata: Metadata = {
  title: "Conexiones",
};

export default function ConexionesPage() {
  return <ConnectionsPage />;
}
