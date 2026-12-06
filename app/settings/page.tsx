import type { Metadata } from "next";
import { SettingsView } from "@/components/SettingsView";

export const metadata: Metadata = {
  title: "Settings",
  description: "Profile, appearance themes, notifications and workspace preferences for ORBIT.",
};

export default function SettingsPage() {
  return <SettingsView />;
}
