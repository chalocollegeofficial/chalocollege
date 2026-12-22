"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowUpRight, ChevronDown, Menu, Phone } from "lucide-react";
import { Brand } from "./Brand";
import { LeadCapture } from "./LeadCapture";
import { CollegeMegaMenu } from "./directory/CollegeMegaMenu";
import megaStyles from "./directory/CollegeMegaMenu.module.css";
import type { DirectoryResult } from "@/lib/directory-types";

const navigation = [
  ["/colleges", "Colleges"],
  ["/entrance-exams", "Exams"],
  ["/courses", "Courses"],
  ["/admission-guides", "News"],
];
const menus: Record<string, string[][]> = {
  "/colleges": [
    ["/colleges", "All colleges"],
    ["/course-streams/engineering", "Engineering course guides"],
    ["/course-streams/management", "Management course guides"],
  ],
  "/entrance-exams": [
    ["/entrance-exams", "All entrance exams"],
    ["/entrance-exam-updates", "Latest exam updates"],
    ["/entrance-exam-results", "Results & scorecards"],
    ["/college-application-forms", "Application forms & guidance"],
    ["/entrance-exams/jee-main", "JEE Main"],
    ["/entrance-exams/neet-ug", "NEET UG"],
    ["/entrance-exams/cuet-ug", "CUET UG"],
  ],
  "/courses": [
    ["/courses", "All course families"],
    ["/courses/btech", "B.Tech & engineering"],
    ["/courses/mba", "MBA & management"],
    ["/courses/bca", "Computer applications"],
    ["/course-streams", "More course guides"],
  ],
  "/admission-guides": [
    ["/admission-guides", "Admission guides & stories"],
    ["/entrance-exam-updates", "Official exam updates"],
  ],
  more: [
    ["/student-tools", "Student tools"],
    ["/education-loan-emi-calculator", "Education-loan EMI"],
    ["/college-locations", "College locations"],
    ["/compare-colleges", "Compare colleges"],
    ["/scholarships", "Scholarships"],
    ["/admission-counselling", "How we help"],
    ["/student-accommodation", "Find a PG"],
    ["/about-us", "About Aao College"],
  ],
};

export function SiteHeader({directory}:{directory?:DirectoryResult["facets"]}) {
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
                className={`header-dropdown${href==="/colleges"&&directory?` college-mega ${megaStyles.menu}`:""}`}
                onKeyDown={event=>{if(event.key==="Escape"){event.currentTarget.open=false;event.currentTarget.querySelector("summary")?.focus();}}}
              >
                <summary
                  aria-current={pathname.startsWith(href) ? "page" : undefined}
                >
                  {title}
                  <ChevronDown size={13} />
                </summary>
                {href==="/colleges"&&directory?<CollegeMegaMenu facets={directory}/>:<div>
                  {menus[href].map(([url, label]) => (
                    <Link key={url} href={url}>
                      {label}
                      <ArrowUpRight size={13} />
                    </Link>
                  ))}
                </div>}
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
              <Link href="/contact-us">Contact our team</Link>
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
                <Link href="/contact-us">Contact our team</Link>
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
