"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, Menu } from "lucide-react";
import { Brand } from "./Brand";
import { LeadCapture } from "./LeadCapture";

const navigation = [
  ["/colleges", "Colleges"],
  ["/services", "How we help"],
  ["/get-pg", "Find a PG"],
  ["/blog", "Admission guides"],
];

export function SiteHeader() {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const openGuidance = () => setOpenPath(pathname);
  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Link href="/" className="brand" aria-label="Aao College home">
            <Brand />
          </Link>
          <nav className="desktop-navigation" aria-label="Main navigation">
            {navigation.map(([href, title]) => (
              <Link
                key={href}
                href={href}
                aria-current={pathname.startsWith(href) ? "page" : undefined}
              >
                {title}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <button
              type="button"
              className="button button-small"
              onClick={openGuidance}
              aria-haspopup="dialog"
            >
              Get guidance <ArrowUpRight size={16} />
            </button>
            <noscript>
              <Link href="/contact">Contact our team</Link>
            </noscript>
          </div>
          <details key={pathname} className="mobile-navigation">
            <summary aria-label="Open navigation">
              <Menu size={22} />
              <span className="sr-only">Menu</span>
            </summary>
            <nav aria-label="Mobile navigation">
              {navigation.map(([href, title]) => (
                <Link key={href} href={href}>
                  {title}
                </Link>
              ))}
              <button
                type="button"
                onClick={(event) => {
                  event.currentTarget
                    .closest("details")
                    ?.removeAttribute("open");
                  openGuidance();
                }}
                aria-haspopup="dialog"
              >
                Talk to a counselor <ArrowUpRight size={16} />
              </button>
              <noscript>
                <Link href="/contact">Contact our team</Link>
              </noscript>
            </nav>
          </details>
        </div>
      </header>
      <LeadCapture
        key={pathname}
        sourcePage={pathname}
        open={openPath === pathname}
        onOpen={openGuidance}
        onClose={() => setOpenPath(null)}
      />
    </>
  );
}
