import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { PageSummary } from "@/lib/types";

const subjects = [
  ["Engineering & technology", "/courses/engineering-technology/colleges"],
  ["Business & commerce", "/courses/business-commerce/colleges"],
  ["Computer applications", "/courses/computer-application/colleges"],
  ["Law", "/courses/law/colleges"],
];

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
      className="discovery-section container"
      id="your-next-step"
      aria-labelledby="discovery-heading"
    >
      <div className="discovery-intro" data-reveal>
        <span className="edition-label">A GOOD PLACE TO START</span>
        <h2 id="discovery-heading">
          Big decision.
          <br />
          <span>Let’s make it clearer.</span>
        </h2>
        <p>
          Look beyond the brochure. Get to know the courses, compare your
          options, and ask the questions that make a difference.
        </p>
        <Link href="/colleges" className="journal-link">
          Browse the college directory <ArrowUpRight size={20} />
        </Link>
        <div className="directory-note">
          <span>{allColleges.length}</span>
          <p>
            college profiles
            <br />
            to start your research
          </p>
        </div>
      </div>
      <div className="college-selection" data-reveal>
        <div className="list-caption">
          <span>FROM THE DIRECTORY</span>
          <span>01 — 03</span>
        </div>
        {colleges.map((college, index) => (
          <Link className="college-row" key={college.path} href={college.path}>
            <span className="row-index">0{index + 1}</span>
            <div>
              <h3>{college.heading}</h3>
              <span>Courses, eligibility & admission information</span>
            </div>
            <ArrowUpRight size={24} strokeWidth={1.3} />
          </Link>
        ))}
        <div className="subject-index">
          <span className="edition-label">OR START WITH YOUR SUBJECT</span>
          {subjects.map(([title, path]) => (
            <Link href={path} key={path}>
              {title}
              <ArrowUpRight size={14} />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
