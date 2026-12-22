"use client";

import { useState } from "react";
import { ArrowUpRight,CheckCircle2,Search } from "lucide-react";
import type { DirectoryReference } from "@/lib/directory-types";
import styles from "./Directory.module.css";

export function ReferenceCourses({ reference }: { reference: DirectoryReference }) {
  const [query,setQuery]=useState("");
  const programmes=reference.programmes.filter(row=>`${row.name} ${row.eligibility}`.toLowerCase().includes(query.trim().toLowerCase()));
  const date=new Date(reference.checked_at);
  return <section id="college-courses" className={styles.reference} aria-labelledby="reference-courses-heading">
    <span className={styles.eyebrow}>PROGRAMME BY PROGRAMME</span>
    <h2 id="reference-courses-heading">Courses &amp; fees, clearly explained.</h2>
    <p>Compare the exact programme and fee period. Tuition, hostel, deposits and other charges are separate unless the source explicitly includes them.</p>
    <div className={styles.sourceNote}><strong>Know what the number means.</strong><p>Reference fees are reported by the linked listing. An official-source label applies only to the named programme and academic year checked against the institution. A source check is separate from an editorial review.</p>{!Number.isNaN(date.getTime())&&<span>Reference checked {date.toLocaleDateString("en-IN",{dateStyle:"medium",timeZone:"Asia/Kolkata"})}</span>}</div>
    <label className={styles.search}><Search size={19} aria-hidden="true"/><span className="sr-only">Find a listed programme</span><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Find a course or specialisation"/></label>
    <p className={styles.count} aria-live="polite">{programmes.length} of {reference.programmes.length} programme entries</p>
    <div className={styles.programmeGrid}>{programmes.map((row,index)=><article className={styles.programme} key={`${row.name}-${index}`}>
      <div className={styles.programmeTop}>{row.official_fee_verified?<span className={styles.verified}><CheckCircle2 size={14}/>Official fee source {row.academic_year}</span>:<span className={styles.referenceBadge}>{row.official_source_url?"Institution source · confirm cohort":"Reference listing"}</span>}{row.duration&&<span>{row.duration}</span>}</div>
      <h3>{row.name}</h3>
      <p className={styles.programmeFee}>{row.fee||"Fee not provided"}</p><p className={styles.period}>{row.period}</p>
      {row.fee_note&&<p>{row.fee_note}</p>}
      {row.eligibility&&<details><summary>Listed eligibility</summary><p>{row.eligibility}</p><small>Confirm the complete current requirements on the source.</small></details>}
      <a href={row.official_source_url||row.source_url||reference.courses_source_url} target="_blank" rel="noopener noreferrer">{row.official_source_url?"Read institution fee source":"Check the reference"}<ArrowUpRight size={15}/></a>
    </article>)}</div>
    {!programmes.length&&<p role="status">No programme matches this search. Try a shorter qualification or subject name.</p>}
  </section>;
}
