import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function CampusPerspective() {
  return (
    <section className="campus-perspective" aria-labelledby="campus-heading">
      <div className="container campus-perspective-grid">
        <figure className="campus-portrait" data-reveal-image>
          <div className="campus-portrait-image">
            <Image
              src="/images/students.jpg"
              alt="Indian students comparing notes and working on a laptop outside their college"
              fill
              sizes="(min-width: 900px) 55vw, 100vw"
            />
          </div>
          <figcaption>
            <span>THE LIFE BETWEEN LECTURES</span>
            New ideas. New friendships. Your own way forward.
          </figcaption>
        </figure>
        <div className="campus-perspective-copy" data-reveal>
          <span className="edition-label">LOOK BEYOND THE PROSPECTUS</span>
          <h2 id="campus-heading">
            A place to learn.
            <br />
            <span>Room to become.</span>
          </h2>
          <p>
            Your college years are about more than a course. They are the people
            you meet, the questions you ask, and the independence you build
            along the way.
          </p>
          <p>
            Visit a campus when you can. Ask about classes, student support, the
            daily commute and living costs. Picture an ordinary day there before
            you decide.
          </p>
          <Link href="/admission-counselling" className="journal-link">
            Make an informed choice <ArrowUpRight size={19} />
          </Link>
          <span className="campus-margin-note">
            Your choice. Your next chapter.
          </span>
        </div>
      </div>
    </section>
  );
}
