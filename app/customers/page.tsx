import type { Metadata } from "next";
import { CustomersView } from "@/components/CustomersView";

export const metadata: Metadata = {
  title: "Customers & Accounts",
  description: "Enterprise accounts, telemetry volume and service health.",
};

export default function CustomersPage() {
  return <CustomersView />;
}
