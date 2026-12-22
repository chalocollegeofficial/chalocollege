import Link from "next/link";
import { ArrowUpRight,Building2,MapPin } from "lucide-react";
import type { DirectoryCollege } from "@/lib/directory-types";
import { ContentImage } from "../ContentImage";
import styles from "./Directory.module.css";

export function DirectoryCard({college,eager=false}:{college:DirectoryCollege;eager?:boolean}) {
 return <article className={styles.card} data-directory-card>
  <Link href={college.path} className={styles.cardImage} tabIndex={-1} aria-hidden="true">{college.image_url?<ContentImage src={college.image_url} alt={`Photo listed for ${college.heading}`} sizes="(min-width: 1500px) 24vw, (min-width: 1000px) 32vw, (min-width: 600px) 48vw, 94vw" preload={eager}/>:<div className={styles.monogram}><Building2 size={34}/><span>{college.heading.split(/\s+/).filter(word=>!['of','and','the'].includes(word.toLowerCase())).slice(0,3).map(word=>word[0]).join("")}</span><small>Institution profile</small></div>}</Link>
  <div className={styles.cardBody}><span className={styles.eyebrow}>{college.college_type||"COLLEGE GUIDE"}</span><h2><Link href={college.path}>{college.heading}</Link></h2>
   {(college.city||college.state)&&<p className={styles.location}><MapPin size={15}/>{[college.city,college.state].filter(Boolean).join(", ")}</p>}
   <div className={styles.cardFacts}><span><strong>{college.programme_count}</strong>Programme entries</span><span><strong>{college.fee_example?"Sourced":"Not listed"}</strong>Fee information</span></div>
   {college.fee_example&&<div className={styles.feeExample}><span>{college.fee_example.course}</span><strong>{college.fee_example.amount}</strong><small>{college.fee_example.period} · {college.fee_example.verified?"Official fee source":"Reference fee"}</small></div>}
   <div className={styles.cardLinks}><Link href={college.path}>Explore college<ArrowUpRight size={17}/></Link><Link href={`/compare-colleges?selected=${encodeURIComponent(college.path.replace(/^\/(?:colleges\/)?/, ""))}`}>Compare</Link></div>
  </div>
 </article>;
}
