"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, Search } from "lucide-react";
import type { CollegeCourse } from "@/lib/types";
import styles from "./CollegePage.module.css";

const levelNames: Record<string, string> = { UG: "Undergraduate", PG: "Postgraduate", PHD: "Doctoral", DIPLOMA: "Diploma", CERTIFICATE: "Certificate", INTEGRATED: "Integrated" };
const levelLabel = (level: string) => levelNames[level.toUpperCase()] || level;

export function CollegeCourses({ courses }: { courses: CollegeCourse[] }) {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const levels = [...new Set(courses.map(course => course.level).filter(Boolean))];
  const filtered = courses.filter(course => (!level || course.level === level) && `${course.name} ${course.subcategories.map(item => item.name).join(" ")}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <section id="college-courses" className={styles.section} aria-labelledby="courses-heading">
      <span className={styles.eyebrow}>FIND YOUR SUBJECT</span>
      <h2 id="courses-heading">Courses &amp; fee details</h2>
      <p>Open a course group to compare specializations. Fees and durations are shown exactly where the listing provides them; &ldquo;Not listed&rdquo; means the information is missing.</p>
      {!!courses.length && <div className={styles.courseFilters}>
        <label><span>Find a course</span><span className={styles.searchField}><Search size={17} aria-hidden="true" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Course or specialization" /></span></label>
        {levels.length > 1 && <label><span>Study level</span><select value={level} onChange={event => setLevel(event.target.value)}><option value="">All listed levels</option>{levels.map(item => <option key={item} value={item}>{levelLabel(item)}</option>)}</select></label>}
      </div>}
      <p className={styles.resultCount} aria-live="polite">{filtered.length} of {courses.length} course groups</p>
      {filtered.length ? <div className={styles.courseList}>
        {filtered.map((course, index) => (
          <details key={`${course.name}-${course.level}-${index}`} className={styles.course} open={index === 0 && !query && !level}>
            <summary>
              <div>{course.level && <span className={styles.courseLevel}>{levelLabel(course.level)}</span>}<h3>{course.name}</h3><span className={styles.courseCount}>{course.subcategories.length} specializations listed</span></div>
              <ChevronDown size={20} aria-hidden="true" />
            </summary>
            <div className={styles.courseBody}>
              {course.level_note && <p className={styles.dataNote}>{course.level_note}</p>}
              {course.description && <p>{course.description}</p>}
              {course.subcategories.length ? <ul className={styles.specializations}>
                {course.subcategories.map((item, itemIndex) => <li key={`${item.name}-${itemIndex}`}>
                  <h4>{item.name}</h4>
                  <dl><div><dt>Listed fee</dt><dd>{item.fee || "Not listed"}</dd></div><div><dt>Duration</dt><dd>{item.duration || "Not listed"}</dd></div></dl>
                </li>)}
              </ul> : <p className={styles.dataNote}>Specialization details have not been added to this course group.</p>}
              {(course.eligibility || course.entrance_exams.length || course.admission_process || course.intake) ? <dl className={styles.courseFacts}>
                {course.eligibility && <div><dt>Listed eligibility</dt><dd>{course.eligibility}</dd></div>}
                {!!course.entrance_exams.length && <div><dt>Listed entrance exams</dt><dd>{course.entrance_exams.join(", ")}</dd></div>}
                {course.admission_process && <div><dt>Listed admission process</dt><dd>{course.admission_process}</dd></div>}
                {course.intake && <div><dt>Listed intake</dt><dd>{course.intake}</dd></div>}
              </dl> : <p className={styles.courseCheck}>Confirm eligibility, accepted entrance exams and application dates with the institution for this exact course.</p>}
              <div className={styles.courseLinks}>
                {course.path && <Link href={course.path}>Course guide <ArrowUpRight size={15} aria-hidden="true" /></Link>}
                {course.official_url && <a href={course.official_url} target="_blank" rel="noopener noreferrer">Course website <ArrowUpRight size={15} aria-hidden="true" /></a>}
                {course.brochure_url && <a href={course.brochure_url} target="_blank" rel="noopener noreferrer">View brochure <ArrowUpRight size={15} aria-hidden="true" /></a>}
              </div>
            </div>
          </details>
        ))}
      </div> : <div className={styles.emptyState}><p>{courses.length ? "No course groups match these filters." : "Course details have not been added for this college yet."}</p>{!!courses.length && <button type="button" onClick={() => { setQuery(""); setLevel(""); }}>Clear course filters</button>}</div>}
    </section>
  );
}
