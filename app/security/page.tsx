import type { Metadata } from "next";
import { SecurityView } from "@/components/SecurityView";

export const metadata: Metadata = {
  title: "Security & Access",
  description: "Sessions, API keys, audit trail and access policies.",
};

export default function SecurityPage() {
  return <SecurityView />;
}
