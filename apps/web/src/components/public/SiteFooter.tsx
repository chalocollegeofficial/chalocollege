import Link from "next/link";
import { ArrowUpRight, Mail } from "lucide-react";
import { Brand } from "./Brand";
import styles from "./SiteFooter.module.css";

const linkGroups = [
  {
    title: "Explore",
    links: [
      { href: "/colleges", label: "Colleges" },
      { href: "/courses", label: "Courses & fees" },
      { href: "/locations", label: "College locations" },
      { href: "/compare-colleges", label: "Compare colleges" },
      { href: "/best-colleges", label: "Find your best college" },
      { href: "/blog", label: "Admission resources" },
      { href: "/get-pg", label: "Student accommodation" },
      { href: "/emi-calculator", label: "EMI calculator" },
    ],
  },
  {
    title: "How we help",
    links: [
      { href: "/services", label: "Admission services" },
      { href: "/student-tools", label: "Student tools" },
      { href: "/results", label: "Result notices" },
      { href: "/application-forms", label: "Application checklist" },
      { href: "/mentorship", label: "Mentorship" },
      { href: "/register-pg", label: "List your PG" },
      { href: "/contact", label: "Contact the team" },
    ],
  },
  {
    title: "About Aao College",
    links: [
      { href: "/about", label: "About us" },
      { href: "/editorial-policy", label: "Editorial policy" },
      { href: "/college-data-methodology", label: "Data methodology" },
      { href: "/authors/aao-college-team", label: "Editorial team" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className="container">
        <div className={styles.invitation}>
          <div>
            <span className={styles.eyebrow}>YOUR NEXT CHAPTER</span>
            <h2>
              A little guidance.
              <br />
              <span>A clearer next step.</span>
            </h2>
          </div>
          <div className={styles.invitationAction}>
            <p>
              Explore your options with someone who can help you make sense of
              them.
            </p>
            <Link href="/contact" className={styles.primaryLink}>
              Talk to a counselor <ArrowUpRight size={20} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className={styles.directory}>
          <div className={styles.identity}>
            <Link href="/" className={styles.brand} aria-label="Aao College home">
              <Brand />
            </Link>
            <p>
              Your ambitions. Your decisions.
              <br />A little guidance along the way.
            </p>
            <a href="mailto:info@aaocollege.com" className={styles.email}>
              <Mail size={17} aria-hidden="true" /> info@aaocollege.com
            </a>
          </div>
          {linkGroups.map(({ title, links }) => (
            <nav
              key={title}
              aria-label={`Footer: ${title}`}
              className={styles.linkGroup}
            >
              <h3>{title}</h3>
              <ul>
                {links.map(({ href, label }) => (
                  <li key={href}>
                    <Link href={href}>{label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className={styles.bottom}>
          <span>&copy; {new Date().getFullYear()} Aao College.</span>
          <span className={styles.credit}>
            Designed &amp; Developed by{" "}
            <a
              href="https://dipanshudev.com"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="dipanshudev.com (opens in a new tab)"
            >
              dipanshudev.com <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
