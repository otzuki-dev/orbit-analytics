import type { Metadata } from "next";
import { OverviewView } from "@/components/OverviewView";

export const metadata: Metadata = {
  title: "Executive Overview",
  description: "Revenue, telemetry and tenant health across every cluster.",
};

export default function ExecutiveOverviewPage() {
  return <OverviewView />;
}
