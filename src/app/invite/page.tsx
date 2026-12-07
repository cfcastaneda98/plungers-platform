import type { Metadata } from "next";
import InviteClient from "./InviteClient";

// The invitation token travels in the URL fragment. These settings keep the page out of search
// results and stop the browser from sending this address on to other sites as a referrer.
export const metadata: Metadata = {
  title: "Join a business team",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function InvitePage() {
  return <InviteClient />;
}
