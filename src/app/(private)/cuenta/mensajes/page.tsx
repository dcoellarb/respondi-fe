import type { Metadata } from "next";
import { MessagesPage } from "@/components/account/messages-page";

export const metadata: Metadata = {
  title: "Mensajes",
};

export default function MensajesPage() {
  return <MessagesPage />;
}
