import Link from "next/link";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main-content" className="container not-found">
        <span className="eyebrow">Page not found · 404</span>
        <h1>Let’s find your way back.</h1>
        <p>This page may have moved or is no longer available.</p>
        <Link className="button" href="/colleges">
          Explore colleges
        </Link>
      </main>
      <SiteFooter />
    </>
  );
}
