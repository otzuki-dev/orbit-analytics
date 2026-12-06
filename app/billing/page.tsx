import type { Metadata } from "next";
import { BillingView } from "@/components/BillingView";

export const metadata: Metadata = {
  title: "Billing & Invoices",
  description: "Recurring revenue, committed usage and the invoice registry.",
};

export default function BillingPage() {
  return <BillingView />;
}
