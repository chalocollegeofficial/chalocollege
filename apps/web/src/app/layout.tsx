import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { siteUrl } from "@/lib/catalog";
import "@/styles/globals.css";
import "@/styles/content-additions.css";
import "@/styles/public-site.css";

const sourceSans = localFont({
  src: "./fonts/source-sans-3.woff2",
  variable: "--font-public",
  display: "swap",
  weight: "200 900",
});
const libreCaslon = localFont({
  src: "./fonts/libre-caslon-display.woff2",
  variable: "--font-editorial",
  display: "swap",
  weight: "400",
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
  themeColor: "#2863ed",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en-IN"
      className={`${sourceSans.variable} ${libreCaslon.variable}`}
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
