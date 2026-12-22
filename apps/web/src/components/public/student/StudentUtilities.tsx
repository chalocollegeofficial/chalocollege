import Link from "next/link";
import { ArrowUpRight, Calculator, ClipboardCheck, GitCompareArrows, GraduationCap, MapPin, Newspaper } from "lucide-react";
import { getLiveExamUpdates } from "@/lib/exam-feed";
import { examDateLabel } from "@/lib/exam-updates";
import { ApplicationChecklist } from "./ApplicationChecklist";
import { ContentImage } from "../ContentImage";
import type { PageSummary } from "@/lib/types";
import styles from "./StudentUtilities.module.css";

const tools = [
  { path: "/compare-colleges", title: "Compare colleges", description: "Up to four colleges, with programme and fee-period context.", Icon: GitCompareArrows },
  { path: "/entrance-exam-results", title: "Result notices", description: "Official result, scorecard and merit-list notices from supported feeds.", Icon: GraduationCap },
  { path: "/college-application-forms", title: "Application guidance", description: "A practical form-review and document-readiness checklist.", Icon: ClipboardCheck },
  { path: "/education-loan-emi-calculator", title: "Education-loan EMI", description: "Estimate repayments from your amount, rate and term.", Icon: Calculator },
  { path: "/college-locations", title: "Find your college city", description: "Explore published college profiles across states and cities.", Icon: MapPin },
  { path: "/admission-guides", title: "Admission journal", description: "Read course and college guides before deciding.", Icon: Newspaper },
];

export function CampusPreview({college}:{college?:PageSummary}) {
  if (!college) return null;
  return <section className={styles.campusPreview} aria-label="Campus profile">
    {college.image_url && <ContentImage src={college.image_url} alt={`Photo listed for ${college.heading}`} sizes="(max-width: 767px) 92vw, 45vw"/>}
    <div><span className="eyebrow">KNOW THE CAMPUS BEFORE YOU VISIT</span><h2>{college.heading}</h2><p>{[college.city,college.state].filter(Boolean).join(", ")}</p><Link href={college.path}>Explore courses, fees &amp; campus photos <ArrowUpRight size={17}/></Link><p>Use the location details and official contact below when planning a visit.</p></div>
  </section>;
}

export async function StudentUtilities({ mode }: { mode: string }) {
  const isResults = mode === "/entrance-exam-results";
  const isApplications = mode === "/college-application-forms";
  const feed = isResults || isApplications ? await getLiveExamUpdates() : null;
  const pattern = isResults ? /result|score\s*card|scorecard|merit\s*list|rank\s*card/i : /registration|application|correction|counsell?ing/i;
  const notices = (feed?.notices || []).filter(item => pattern.test(item.headline + " " + item.detail));
  return <div className={styles.utilities}>
    {feed && <section className={styles.noticeSection} aria-labelledby="student-notices-heading">
      <div className={styles.sectionHeading}><div><span className="eyebrow">FROM THE ISSUING AUTHORITIES</span><h2 id="student-notices-heading">{isResults ? "Latest result-related notices" : "Latest application-related notices"}</h2></div><Link href="/entrance-exam-updates">All exam notices <ArrowUpRight size={16}/></Link></div>
      <p>Read the official notice for the examination cycle, candidate group and current status. A mention here does not confirm that a result is released or registration is open.</p>
      {feed.syncedAt && <p className={styles.sourceCheck}>Last successful feed check: <time dateTime={feed.syncedAt}>{new Date(feed.syncedAt).toLocaleString("en-IN", {dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Kolkata"})} IST</time>. This is not an examination or result-release date.</p>}
      {notices.length ? <div className={styles.notices}>{notices.slice(0, 12).map(notice => <article key={notice.id}>
        <span className="eyebrow">{notice.exam}</span><h3><a href={notice.href} target="_blank" rel="noopener noreferrer">{notice.headline}<ArrowUpRight size={17}/></a></h3>
        <p>{notice.detail.slice(0, 260)}</p><small>{notice.source} · {notice.publishedAt ? "Publication" : notice.documentDate ? "Document" : "Source check"}: {examDateLabel(notice.publishedAt || notice.documentDate || notice.checkedAt)}</small>
        {notice.pagePath && <Link href={notice.pagePath}>Read the exam guide <ArrowUpRight size={15}/></Link>}
      </article>)}</div> : <div className={styles.empty}><h3>No matching notices in the current supported feed.</h3><p>Check your examination authority directly. An absent notice does not mean results or applications are unavailable.</p><Link href="/entrance-exams">Find official examination portals <ArrowUpRight size={16}/></Link></div>}
    </section>}
    {isApplications && <ApplicationChecklist/>}
    <section aria-labelledby="student-tools-heading"><span className="eyebrow">MAKE YOUR NEXT STEP COUNT</span><h2 id="student-tools-heading">Useful student tools</h2><div className={styles.tools}>{tools.filter(tool => tool.path !== mode).map(({path,title,description,Icon}) => <Link href={path} key={path}><Icon size={25} aria-hidden="true"/><h3>{title}</h3><p>{description}</p><span>Open tool <ArrowUpRight size={16}/></span></Link>)}</div></section>
  </div>;
}
