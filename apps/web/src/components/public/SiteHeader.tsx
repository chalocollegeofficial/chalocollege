"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu } from "lucide-react";
import { Brand } from "./Brand";

const navigation = [
  ["/colleges", "Colleges"],
  ["/services", "How we help"],
  ["/get-pg", "Find a PG"],
  ["/blog", "Admission guides"],
];

export function SiteHeader() {
  const pathname = usePathname();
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
            <Link href="/contact" className="button button-small">
              Get guidance <ArrowUpRight size={16} />
            </Link>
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
              <Link href="/contact">Talk to a counselor</Link>
            </nav>
          </details>
        </div>
      </header>
    </>
  );
}
