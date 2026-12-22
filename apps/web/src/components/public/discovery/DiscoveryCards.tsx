import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  BriefcaseBusiness,
  Code2,
  FlaskConical,
  GraduationCap,
  HeartPulse,
  Landmark,
  Scale,
  CalendarDays,
  Building2,
  IndianRupee,
} from "lucide-react";
import type { DiscoveryCatalog } from "@/lib/discovery";
import { featuredExams } from "@/lib/discovery";
import type { PageSummary } from "@/lib/types";
import styles from "./Discovery.module.css";

export function InstitutionStrip({ pages }: { pages: PageSummary[] }) {
  const colleges = pages
    .filter((page) => page.kind === "college" && page.image_url)
    .slice(0, 8);
  if (!colleges.length) return null;
  return (
    <section
      className={styles.institutions}
      aria-label="Institutions in the Aao College directory"
    >
      <div className="container">
        <p>EXPLORE INSTITUTIONS IN OUR DIRECTORY</p>
        <div>
          {colleges.map((college) => (
            <Link key={college.path} href={college.path}>
              <Image src={college.image_url!} alt="" width={48} height={48} />
              <span>{college.heading}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function SectionHeading({
  label,
  title,
  description,
  href,
  action,
}: {
  label: string;
  title: string;
  description: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className={styles.sectionHeading}>
      <div>
        <span className={styles.eyebrow}>{label}</span>
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      {href && (
        <Link href={href}>
          {action}
          <ArrowUpRight size={18} />
        </Link>
      )}
    </div>
  );
}

export function StreamCards({
  streams,
  compact = false,
}: {
  streams: DiscoveryCatalog["streams"];
  compact?: boolean;
}) {
  const icons: Record<string, typeof BookOpen> = {
    engineering: Landmark,
    business: BriefcaseBusiness,
    code: Code2,
    commerce: Landmark,
    law: Scale,
    science: FlaskConical,
    arts: BookOpen,
    health: HeartPulse,
  };
  if (!streams.length) return null;
  return (
    <section className={`${styles.section} ${styles.streamSection}`}>
      <div className="container">
        <SectionHeading
          label="EXPLORE"
          title="Find your field."
          description="Explore courses and colleges in the subjects that interest you."
          href={compact ? "/course-streams" : undefined}
          action="All streams"
        />
        <div className={styles.streams}>
          {(compact ? streams.slice(0, 6) : streams).map((stream) => {
            const Icon = icons[stream.code] || GraduationCap;
            return (
              <Link href={stream.path} key={stream.path}>
                <span className={styles.streamIcon}>
                  <Icon size={25} strokeWidth={1.6} />
                </span>
                <h3>{stream.heading}</h3>
                <p>
                  {stream.count} course{" "}
                  {stream.count === 1 ? "guide" : "guides"}
                </p>
                <ArrowUpRight size={17} className={styles.cardArrow} />
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function ScholarshipCards({
  scholarships,
  compact = false,
}: {
  scholarships: DiscoveryCatalog["scholarships"];
  compact?: boolean;
}) {
  if (!scholarships.length) return null;
  return (
    <section className={`${styles.section} ${styles.scholarshipSection}`}>
      <div className="container">
        <SectionHeading
          label="OPPORTUNITIES"
          title="Support for your next chapter."
          description="Scholarships to explore, with official eligibility and application links."
          href={compact ? "/scholarships" : undefined}
          action="All scholarships"
        />
        <div className={styles.scholarships}>
          {scholarships.map((item) => (
            <article key={item.path}>
              <div className={styles.tags}>
                <span>{item.category}</span>
                <span>{item.audience}</span>
              </div>
              <h3>
                <Link href={item.path}>{item.heading}</Link>
              </h3>
              <p className={styles.provider}>
                <Building2 size={17} />
                {item.provider}
              </p>
              <div className={styles.scholarshipFacts}>
                <span>
                  <IndianRupee size={18} />
                  {item.amount}
                </span>
                <span>
                  <CalendarDays size={18} />
                  {item.deadline
                    ? new Date(
                        item.deadline + "T00:00:00+05:30",
                      ).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        timeZone: "Asia/Kolkata",
                      })
                    : "Verify current deadline"}
                </span>
              </div>
              <Link className={styles.detailLink} href={item.path}>
                Eligibility & details
                <ArrowUpRight size={16} />
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function ExamCards({
  exams,
  compact = false,
}: {
  exams: DiscoveryCatalog["exams"];
  compact?: boolean;
}) {
  const items = featuredExams(exams);
  if (!items.length) return null;
  return (
    <section className={styles.section}>
      <div className="container">
        <SectionHeading
          label="EXAMS & NEXT STEPS"
          title="Keep your plans on track."
          description="Official updates, eligibility checks and a clearer path to applying."
          href={compact ? "/entrance-exams" : undefined}
          action="All exams"
        />
        <div className={styles.exams}>
          {(compact ? items.slice(0, 6) : items).map((item) => (
            <Link href={item.path} key={item.path}>
              <span className={styles.examCode}>{item.code}</span>
              <div>
                <span className={styles.category}>{item.category}</span>
                <h3>{item.heading}</h3>
                <p>Updates, dates & eligibility</p>
              </div>
              <ArrowUpRight size={20} />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
