"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Menu, Phone } from "lucide-react";
import { Brand } from "./Brand";

const navigation = [
  ["/colleges", "Colleges"],
  ["/services", "How we help"],
  ["/get-pg", "Find a PG"],
  ["/blog", "Journal"],
];

export function SiteHeader() {
  const pathname = usePathname();
  return (
    <>
      <div className="utility-bar">
        <div className="container utility-inner">
          <span>College admissions. A more personal approach.</span>
          <a href="tel:+917065657041">
            <Phone size={12} aria-hidden="true" /> +91 70656 57041
          </a>
        </div>
      </div>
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
            <Link className="text-link workspace-link" href="/dashboard">
              Team login <ArrowUpRight size={14} />
            </Link>
            <Link href="/contact" className="button button-small">
              Let’s talk <ArrowUpRight size={16} />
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
              <Link href="/dashboard">Team workspace</Link>
            </nav>
          </details>
        </div>
      </header>
    </>
  );
}
