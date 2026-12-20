import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { siteUrl } from "@/lib/catalog";
import "@/styles/globals.css";
import "@/styles/content-additions.css";
import "@/styles/public-site.css";

const publicSans = localFont({
  src: "./fonts/public-sans.woff2",
  variable: "--font-public",
  display: "swap",
  weight: "100 900",
});
const newsreader = localFont({
  src: "./fonts/newsreader.woff2",
  variable: "--font-editorial",
  display: "swap",
  weight: "200 800",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Aao College | College Discovery & Admission Guidance",
    template: "%s",
  },
  description:
    "Research colleges, explore courses, find student accommodation, and get personal admission guidance from Aao College.",
  applicationName: "Aao College",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/favicon.ico", apple: "/icon-192.png" },
  openGraph: {
    siteName: "Aao College",
    locale: "en_IN",
    type: "website",
    images: [{ url: "/og-banner.jpg", width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#132d4f",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en-IN"
      className={`${publicSans.variable} ${newsreader.variable}`}
      data-scroll-behavior="smooth"
    >
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
