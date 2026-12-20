import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const checks = [
  {
    title: "Recognition & eligibility",
    text: "Check the institution and your specific course with the relevant regulator. Read the official entrance requirements before paying an application fee.",
  },
  {
    title: "The complete cost",
    text: "Compare tuition, hostel or PG rent, deposits, travel and other charges. Read scholarship conditions and the written refund policy.",
  },
  {
    title: "Dates & documents",
    text: "Confirm the current intake on the official admissions website. Keep a checklist of entrance tests, application deadlines and required documents.",
  },
  {
    title: "Your everyday life",
    text: "Ask current students about classes and support. Check accommodation, the commute, safety arrangements and what is included in the rent.",
  },
];

export function ApplicationChecklist() {
  return (
    <section
      className="application-checklist container"
      aria-labelledby="checklist-heading"
    >
      <div className="checklist-intro" data-reveal>
        <span className="edition-label">BEFORE YOU APPLY</span>
        <h2 id="checklist-heading">
          A little clarity.
          <br />
          <span>A better decision.</span>
        </h2>
        <p>
          Four things to check for every college on your shortlist. Fees,
          eligibility and deadlines can change, so confirm them directly with
          the institution.
        </p>
        <Link href="/college-data-methodology" className="journal-link">
          How to use our college information <ArrowUpRight size={19} />
        </Link>
      </div>
      <ol className="checklist-items">
        {checks.map((check, index) => (
          <li key={check.title} data-reveal>
            <span className="checklist-number" aria-hidden="true">
              0{index + 1}
            </span>
            <div>
              <h3>{check.title}</h3>
              <p>{check.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
