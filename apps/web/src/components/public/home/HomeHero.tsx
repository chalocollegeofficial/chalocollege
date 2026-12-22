import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight } from "lucide-react";

export function HomeHero() {
  return (
    <>
      <section className="cinema-hero" aria-labelledby="home-heading">
        <div className="cinema-image">
          <Image
            src="/images/iit-roorkee-campus.webp"
            alt="The domed James Thomason Building and green lawns at IIT Roorkee in Uttarakhand, India"
            fill
            sizes="100vw"
            preload
            aria-describedby="hero-campus-caption"
          />
        </div>
        <div className="cinema-shade" />
        <div className="container cinema-content">
          <div className="cinema-overline" aria-hidden="true">
            <span>A WORLD OF POSSIBILITY</span>
            <span>YOUR NEXT CHAPTER / INDIA</span>
          </div>
          <div className="cinema-copy">
            <span className="edition-label">
              COLLEGES. COURSES. A CLEARER WAY FORWARD.
            </span>
            <h1 id="home-heading">
              <span className="cinema-title-line">Find your college.</span>
              <span className="cinema-title-line cinema-title-serif">
                Shape your future.
              </span>
            </h1>
            <p>
              Discover colleges across India. Compare your options.
              <br className="desktop-break" /> Take the next step with someone
              in your corner.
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
            <span className="cinema-location" id="hero-campus-caption">
              <span>ON CAMPUS</span>
              IIT Roorkee, Uttarakhand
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
          <Link href="/admission-counselling/course-counseling">
            Choose a course <ArrowUpRight size={18} />
          </Link>
          <Link href="/student-accommodation">
            Find your next home <ArrowUpRight size={18} />
          </Link>
        </div>
      </nav>
    </>
  );
}
