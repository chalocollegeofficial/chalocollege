import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Brand } from "./Brand";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div>
          <Link
            href="/"
            className="brand footer-brand"
            aria-label="Aao College home"
          >
            <Brand />
          </Link>
          <p>
            Your ambitions. Your decisions.
            <br />A little guidance along the way.
          </p>
          <a href="mailto:info@aaocollege.com">info@aaocollege.com</a>
        </div>
        <div>
          <h2>Explore</h2>
          <Link href="/colleges">Colleges</Link>
          <Link href="/blog">Admission resources</Link>
          <Link href="/get-pg">Student accommodation</Link>
          <Link href="/emi-calculator">EMI calculator</Link>
        </div>
        <div>
          <h2>How we help</h2>
          <Link href="/services">Admission services</Link>
          <Link href="/mentorship">Mentorship</Link>
          <Link href="/register-pg">List your PG</Link>
          <Link href="/contact">
            Talk to a counselor <ArrowUpRight size={13} />
          </Link>
        </div>
        <div>
          <h2>About our information</h2>
          <Link href="/about">About us</Link>
          <Link href="/editorial-policy">Editorial policy</Link>
          <Link href="/college-data-methodology">Data methodology</Link>
          <Link href="/authors/aao-college-team">Editorial team</Link>
          <Link href="/dashboard">Team sign in</Link>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} Aao College.</span>
        <span>
          Confirm current eligibility, fees, and dates with the official
          institution.
        </span>
      </div>
    </footer>
  );
}
