import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Briefcase, Code2, Scale } from "lucide-react";
import type { PageSummary } from "@/lib/types";
import styles from "./CollegeDiscovery.module.css";

const subjects = [
  { title: "Engineering & technology", path: "/courses/engineering-technology/colleges", Icon: BookOpen },
  { title: "Business & commerce", path: "/courses/business-commerce/colleges", Icon: Briefcase },
  { title: "Computer applications", path: "/courses/computer-application/colleges", Icon: Code2 },
  { title: "Law", path: "/courses/law/colleges", Icon: Scale },
];

function campusPhoto(path: string) {
  if (path.includes("bennett-university-")) return "/images/bennett-university-campus.jpg";
  if (path.includes("sharda-university-")) return "/images/sharda-university-campus.jpeg";
  return null;
}

export function CollegeDiscovery({ pages }: { pages: PageSummary[] }) {
  const allColleges = pages.filter((item) => item.kind === "college");
  const selected = [
    "bennett-university-",
    "sharda-university-",
    "galgotias-university-",
  ]
    .map((slug) => allColleges.find((college) => college.path.includes(slug)))
    .filter((college): college is PageSummary => !!college);
  const colleges = selected.length ? selected : allColleges.slice(0, 3);
  return (
    <section
      className={styles.section}
      id="your-next-step"
      aria-labelledby="discovery-heading"
    >
      <div className="container">
        <div className={styles.heading} data-reveal>
          <div>
            <span className={`edition-label ${styles.eyebrow}`}>A GOOD PLACE TO START</span>
            <h2 id="discovery-heading">
              Big decision.
              <br />
              <span>Let&apos;s make it clearer.</span>
            </h2>
          </div>
          <div className={styles.introduction}>
            <p>
              Look beyond the brochure. Explore the places, compare your
              options, and find a college that fits the future you have in mind.
            </p>
            <Link href="/colleges" className="journal-link">
              Browse the college directory <ArrowUpRight size={20} />
            </Link>
          </div>
        </div>
        <div className={styles.gallery} data-reveal>
          {colleges.map((college, index) => {
            const photo = college.image_url || campusPhoto(college.path);
            return (
              <Link
                className={`${styles.college} ${index === 0 ? styles.featured : ""} ${photo ? styles.photographed : styles.solid}`}
                key={college.path}
                href={college.path}
              >
                {photo && <Image src={photo} alt={`${college.heading} campus`} fill sizes={index === 0 ? "(min-width: 900px) 56vw, 100vw" : "(min-width: 900px) 40vw, 100vw"} />}
                <div className={styles.cardTop}>
                  <span>0{index + 1} / EXPLORE</span>
                  <span className={styles.cardArrow}><ArrowUpRight size={22} aria-hidden="true" /></span>
                </div>
                <div className={styles.cardCopy}>
                  <span className={styles.cardLabel}>{photo ? "A CLOSER LOOK AT CAMPUS" : "MORE POSSIBILITIES AHEAD"}</span>
                  <h3>{college.heading}</h3>
                  <p>Courses, eligibility & admission information</p>
                  <span className={styles.cardAction}>Explore the university <ArrowUpRight size={16} aria-hidden="true" /></span>
                </div>
              </Link>
            );
          })}
        </div>
        <div className={styles.bottom} data-reveal>
          <div className={styles.total}>
            <strong>{allColleges.length}</strong>
            <span>college profiles.<br />One place to start.</span>
          </div>
          <nav className={styles.subjects} aria-label="Explore colleges by subject">
            <span className={`edition-label ${styles.subjectLabel}`}>OR START WITH YOUR SUBJECT</span>
            <div>
              {subjects.map(({title, path, Icon}) => (
                <Link href={path} key={path}>
                  <Icon size={18} aria-hidden="true" />
                  <span>{title}</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              ))}
            </div>
          </nav>
        </div>
      </div>
    </section>
  );
}
