import Link from "next/link";
import { ArrowUpRight,BookOpen,Building2,Compass } from "lucide-react";
import type { ContentPage,PageSummary } from "@/lib/types";
import { recommendations } from "@/lib/recommendations";
import styles from "./Directory.module.css";

export function ResearchLinks({page,pages}:{page:ContentPage;pages:PageSummary[]}){
 const colleges=page.kind==="college"?[]:recommendations(page,pages,["college"],3);
 const relatedGuides=recommendations(page,pages,["directory","course","exam"],4);
 const guides=relatedGuides.length?relatedGuides:pages.filter(row=>["/colleges","/courses","/college-locations","/entrance-exams"].includes(row.path)&&row.path!==page.path);
 const articles=page.kind==="blog"?[]:recommendations(page,pages,["blog"],3);
 const groups=[{name:"Colleges to explore",items:colleges,Icon:Building2},{name:"Continue your research",items:guides,Icon:Compass},{name:"Useful admission guides",items:articles,Icon:BookOpen}].filter(group=>group.items.length);
 return <section className={styles.researchLinks} aria-label="Related research and recommendations"><span className={styles.eyebrow}>CONNECT THE NEXT STEP</span><h2>A clearer picture, one useful link at a time.</h2><div>{groups.map(({name,items,Icon})=><nav key={name} aria-label={name}><h3><Icon size={19}/>{name}</h3><ul>{items.map(item=><li key={item.path}><Link href={item.path}>{item.heading}<ArrowUpRight size={16}/></Link></li>)}</ul></nav>)}</div><nav aria-label="Student planning tools"><h3>Put your research to work</h3><ul><li><Link href="/compare-colleges">Compare colleges<ArrowUpRight size={16}/></Link></li><li><Link href="/entrance-exam-results">Result notices<ArrowUpRight size={16}/></Link></li><li><Link href="/college-application-forms">Application checklist<ArrowUpRight size={16}/></Link></li><li><Link href="/education-loan-emi-calculator">Estimate education-loan EMI<ArrowUpRight size={16}/></Link></li></ul></nav><p>Suggestions follow the subjects and locations on this page. They are research links, rather than admission, accreditation or eligibility recommendations.</p></section>;
}
