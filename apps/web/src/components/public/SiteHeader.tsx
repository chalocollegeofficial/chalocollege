"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, ChevronDown, Menu, Phone } from "lucide-react";
import { Brand } from "./Brand";
import { LeadCapture } from "./LeadCapture";

const navigation = [
  ["/colleges", "Colleges"],
  ["/exams", "Exams"],
  ["/streams", "Courses"],
  ["/blog", "News"],
];
const menus: Record<string, string[][]> = {
  "/colleges": [
    ["/colleges", "All colleges"],
    ["/streams/engineering", "Engineering course guides"],
    ["/streams/management", "Management course guides"],
  ],
  "/exams": [
    ["/exams", "All entrance exams"],
    ["/exams/updates", "Latest exam updates"],
    ["/exams/jee-main", "JEE Main"],
    ["/exams/neet-ug", "NEET UG"],
    ["/exams/cuet-ug", "CUET UG"],
  ],
  "/streams": [
    ["/streams", "All course streams"],
    ["/streams/engineering", "Engineering & technology"],
    ["/streams/management", "Business & management"],
    ["/streams/computer-applications", "Computer applications"],
  ],
  "/blog": [
    ["/blog", "Admission guides & stories"],
    ["/exams/updates", "Official exam updates"],
  ],
  more: [
    ["/scholarships", "Scholarships"],
    ["/services", "How we help"],
    ["/get-pg", "Find a PG"],
    ["/about", "About Aao College"],
  ],
};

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
              <details
                key={href + pathname}
                name="header-navigation"
                className="header-dropdown"
              >
                <summary
                  aria-current={pathname.startsWith(href) ? "page" : undefined}
                >
                  {title}
                  <ChevronDown size={13} />
                </summary>
                <div>
                  {menus[href].map(([url, label]) => (
                    <Link key={url} href={url}>
                      {label}
                      <ArrowUpRight size={13} />
                    </Link>
                  ))}
                </div>
              </details>
            ))}
            <details
              key={pathname}
              name="header-navigation"
              className="header-dropdown"
            >
              <summary>
                More
                <ChevronDown size={13} />
              </summary>
              <div>
                {menus.more.map(([url, label]) => (
                  <Link key={url} href={url}>
                    {label}
                    <ArrowUpRight size={13} />
                  </Link>
                ))}
              </div>
            </details>
          </nav>
          <div className="header-actions">
            <a className="header-phone" href="tel:+917065657041">
              <Phone size={16} />
              +91 70656 57041
            </a>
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
              {menus.more.map(([href, title]) => (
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
