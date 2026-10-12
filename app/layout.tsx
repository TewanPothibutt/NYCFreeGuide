import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Chrome";
import Footer from "@/components/Footer";
import SiteAnalytics from "@/components/SiteAnalytics";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Free Museums in NYC: Map of Always Free & Pay What You Wish | NYCFreeGuide", template: `%s | ${SITE_NAME}` },
  description:
    "Every always-free and pay-what-you-wish museum in New York City on one map. Filter by borough, open now and who gets in free, with hours and subway lines.",
  openGraph: { siteName: SITE_NAME, type: "website", images: [{ url: "/og.png", width: 1200, height: 630, alt: "NYCFreeGuide: free museums in every borough" }] },
  twitter: { card: "summary_large_image", images: ["/og.png"] },
  icons: { icon: "/favicon.svg" },
};

export const viewport: Viewport = { themeColor: "#fccc0a", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <SiteAnalytics />
      </body>
    </html>
  );
}
