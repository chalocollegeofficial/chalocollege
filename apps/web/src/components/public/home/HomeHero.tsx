import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";

export function HomeHero() {
  return (
    <>
      <section className="cinema-hero" aria-labelledby="home-heading">
        <div className="cinema-image">
          <Image
            src="/images/campus.jpg"
            alt="Students spending time together on the UPES campus in Dehradun"
            fill
            sizes="100vw"
            preload
          />
        </div>
        <div className="cinema-shade" />
        <div className="container cinema-content">
          <div className="cinema-copy">
            <span className="edition-label">
              COLLEGE DISCOVERY & ADMISSION GUIDANCE
            </span>
            <h1 id="home-heading">
              Find your place.
              <br />
              <span>Build your future.</span>
            </h1>
            <p>
              A course that excites you. A college that feels right.
              <br className="desktop-break" /> Let’s work out how to get you
              there.
            </p>
            <div className="cinema-actions">
              <Link href="/colleges" className="button">
                Find your college <ArrowUpRight size={19} />
              </Link>
              <Link href="#get-guidance" className="cinema-text-link">
                Talk it through with us <ArrowUpRight size={17} />
              </Link>
            </div>
          </div>
          <div className="cinema-baseline">
            <a href="#your-next-step" className="scroll-cue">
              <ArrowDown size={17} /> Scroll to explore
            </a>
            <span>
              Campus life, Dehradun <span aria-hidden="true">↗</span>
            </span>
          </div>
        </div>
      </section>
      <nav className="home-shortcuts" aria-label="Start your college journey">
        <div className="container">
          <span>WHERE WOULD YOU LIKE TO START?</span>
          <Link href="/colleges">
            Explore colleges <ArrowUpRight size={18} />
          </Link>
          <Link href="/services/course-counseling">
            Choose a course <ArrowUpRight size={18} />
          </Link>
          <Link href="/get-pg">
            Find your next home <ArrowUpRight size={18} />
          </Link>
        </div>
      </nav>
    </>
  );
}
