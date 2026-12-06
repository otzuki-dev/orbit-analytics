import type { Metadata } from "next";
import { AnalyticsView } from "@/components/AnalyticsView";

export const metadata: Metadata = {
  title: "Analytics & Events",
  description: "Event stream volume, activation funnel and payload inspection.",
};

export default function AnalyticsPage() {
  return <AnalyticsView />;
}
