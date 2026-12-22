import Link from "next/link";
import { ArrowRight,BookOpen,CalendarDays,Compass,GraduationCap } from "lucide-react";
import type { ContentPage,PageSummary } from "@/lib/types";
import { CatalogBrowser } from "../CatalogBrowser";
import { FaqSection } from "../FaqSection";
import styles from "./JournalLanding.module.css";

export function JournalLanding({page,pages}:{page:ContentPage;pages:PageSummary[]}){
 const articles=pages.filter(item=>item.kind==="blog");
 return <><header className={styles.hero}><div className={`container ${styles.heroInner}`}><div><nav aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><span>Journal</span></nav><span className={styles.eyebrow}>THE AAO COLLEGE JOURNAL</span><h1>Admission guides &amp; stories</h1><p>For the questions that come before a big decision. Explore courses, understand admissions and get to know college life.</p><div className={styles.byline}><BookOpen size={16}/>{articles.length} stories &amp; guides<span>Explore by topic below</span></div></div><aside className={styles.paths}><span>WHAT ARE YOU PLANNING?</span><Link href="/colleges"><GraduationCap size={22}/><span>Find the right college<small>Compare courses, fees & campus profiles</small></span><ArrowRight size={17}/></Link><Link href="/entrance-exam-updates"><CalendarDays size={22}/><span>Keep up with exam notices<small>Read updates from official sources</small></span><ArrowRight size={17}/></Link><Link href="/courses"><Compass size={22}/><span>Explore a new direction<small>Discover qualifications & study options</small></span><ArrowRight size={17}/></Link></aside></div></header><div className={`container ${styles.content}`}><CatalogBrowser pages={articles} kind="blog"/><FaqSection faqs={page.faqs}/></div></>;
}
