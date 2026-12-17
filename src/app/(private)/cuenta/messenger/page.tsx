import type { Metadata } from "next";
import { MessengerConnectPage } from "@/components/account/messenger-connect-page";

export const metadata: Metadata = {
  title: "Messenger",
};

export default function MessengerPage() {
  return <MessengerConnectPage />;
}
