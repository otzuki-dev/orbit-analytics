import type { Metadata } from "next";
import { PipelinesView } from "@/components/PipelinesView";

export const metadata: Metadata = {
  title: "Ingestion Pipelines",
  description: "Throughput, latency and error budgets for every ingestion path.",
};

export default function PipelinesPage() {
  return <PipelinesView />;
}
