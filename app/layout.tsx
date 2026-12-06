import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Script from "next/script";
import { Shell } from "@/components/Shell";
import { WorkspaceProvider } from "@/components/Workspace";
import "./globals.css";

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3102");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "ORBIT — Telemetry & Revenue Analytics",
    template: "%s · ORBIT",
  },
  description:
    "Executive analytics workspace for multi-tenant SaaS telemetry: revenue, ingestion pipelines, tenant health, security and billing.",
  applicationName: "ORBIT Analytics",
  keywords: ["analytics dashboard", "telemetry", "SaaS metrics", "Next.js", "data visualization"],
  openGraph: {
    title: "ORBIT — Telemetry & Revenue Analytics",
    description:
      "Executive analytics workspace for multi-tenant SaaS telemetry: revenue, ingestion pipelines, tenant health, security and billing.",
    type: "website",
    siteName: "ORBIT Analytics",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "ORBIT — Telemetry & Revenue Analytics",
    description:
      "Executive analytics workspace for multi-tenant SaaS telemetry: revenue, pipelines, tenant health, security and billing.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#0c1322",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Hanken+Grotesk:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
        />
      </head>
      <body>
        {/* Apply the saved theme before hydration to avoid a colour flash. */}
        <Script
          id="orbit-theme"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('orbit.theme');if(t==='telemetry'||t==='executive'){document.documentElement.dataset.theme=t}}catch(e){}",
          }}
        />
        <WorkspaceProvider>
          <Shell>{children}</Shell>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
