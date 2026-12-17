import type { Metadata } from "next";
import { InstagramConnectPage } from "@/components/account/instagram-connect-page";

export const metadata: Metadata = {
  title: "Instagram DMs",
};

export default function InstagramPage() {
  return <InstagramConnectPage />;
}
