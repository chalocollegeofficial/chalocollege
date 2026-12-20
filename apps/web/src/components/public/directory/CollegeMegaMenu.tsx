"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight,BookOpen,ChartNoAxesColumn,GraduationCap,MapPin,ShieldCheck } from "lucide-react";
import type { DirectoryResult } from "@/lib/directory-types";
import styles from "./CollegeMegaMenu.module.css";

const tabs=[{id:"streams",title:"Streams",Icon:GraduationCap},{id:"locations",title:"Top locations",Icon:MapPin},{id:"recognition",title:"Rankings & recognition",Icon:ShieldCheck},{id:"plan",title:"Compare & plan",Icon:ChartNoAxesColumn}];

export function CollegeMegaMenu({facets}:{facets:DirectoryResult["facets"]}){
 const [active,setActive]=useState("streams");
 return <div className={styles.panel}>
  <div className={styles.sidebar}><h2>Colleges</h2><p>Explore by subject and location. Keep your next decision informed.</p><div role="tablist" aria-label="Explore colleges">{tabs.map(({id,title,Icon},index)=><button id={`college-menu-tab-${id}`} type="button" key={id} role="tab" aria-selected={active===id} aria-controls="college-menu-content" tabIndex={active===id?0:-1} onClick={()=>setActive(id)} onKeyDown={event=>{if(!["ArrowDown","ArrowUp","Home","End"].includes(event.key))return;event.preventDefault();const next=event.key==="Home"?0:event.key==="End"?tabs.length-1:(index+(event.key==="ArrowDown"?1:-1)+tabs.length)%tabs.length;setActive(tabs[next].id);document.getElementById(`college-menu-tab-${tabs[next].id}`)?.focus();}}><Icon size={18}/>{title}</button>)}</div><Link href="/colleges">Explore all colleges<ArrowRight size={16}/></Link></div>
  <div className={styles.main}><section id="college-menu-content" role="tabpanel" aria-labelledby={`college-menu-tab-${active}`}>
   <h3>{tabs.find(tab=>tab.id===active)?.title}</h3>
   <div className={styles.links}>
    {active==="streams"&&facets.streams.filter(item=>item.count>0).map(item=><Link href={item.path} key={item.path}><GraduationCap size={19}/><span>{item.name}<small>{item.count} college profiles</small></span></Link>)}
    {active==="locations"&&facets.cities.slice(0,12).map(item=><Link href={item.path} key={item.path}><MapPin size={19}/><span>{item.name}<small>{item.state} · {item.count} profiles</small></span></Link>)}
    {active==="recognition"&&<><a href="https://www.ugc.gov.in/" target="_blank" rel="noopener noreferrer"><ShieldCheck size={19}/><span>Institution recognition<small>University Grants Commission</small></span></a><a href="https://www.aicte-india.org/" target="_blank" rel="noopener noreferrer"><ShieldCheck size={19}/><span>Technical programme approvals<small>Check the exact institution and year</small></span></a>{["Engineering","Management","Medical","Law","Pharmacy"].map(name=><a key={name} href={`https://www.nirfindia.org/Rankings/2025/${name}Ranking.html`} target="_blank" rel="noopener noreferrer"><ChartNoAxesColumn size={19}/><span>{name} rankings<small>NIRF 2025 official list</small></span></a>)}</>}
    {active==="plan"&&[{path:"/compare",name:"Compare colleges",detail:"Up to four profiles side by side"},{path:"/courses",name:"Find your qualification",detail:"Course families and listed fees"},{path:"/scholarships",name:"Scholarships",detail:"Read the issuing authority's rules"},{path:"/emi-calculator",name:"Education loan calculator",detail:"Explore repayment scenarios"},{path:"/locations",name:"Plan your location",detail:"State and city college collections"}].map(item=><Link href={item.path} key={item.path}><BookOpen size={19}/><span>{item.name}<small>{item.detail}</small></span></Link>)}
   </div>
   {active==="locations"&&<Link className={styles.allLocations} href="/locations">Browse all states and cities<ArrowRight size={15}/></Link>}
  </section><div className={styles.help}><div><strong>Need a clearer starting point?</strong><p>Talk through your course, budget and preferred city.</p></div><Link href="/contact">Get guidance<ArrowRight size={16}/></Link></div><noscript><Link href="/locations">Browse locations</Link> · <Link href="/courses">Browse courses</Link> · <Link href="/compare">Compare colleges</Link></noscript></div>
 </div>;
}
