import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight,ArrowUpRight,BookOpen,MapPin,Search } from "lucide-react";
import type { ContentPage } from "@/lib/types";
import type { DirectoryChoice,DirectoryPageData } from "@/lib/directory-types";
import { getDirectory } from "@/lib/directory";
import { jsonLd,siteUrl } from "@/lib/catalog";
import { FaqSection } from "../FaqSection";
import { LeadForm } from "../LeadForm";
import { DirectoryCard } from "./DirectoryCard";
import { CompareColleges } from "./CompareColleges";
import styles from "./Directory.module.css";

function ChoiceGrid({items,label}:{items:DirectoryChoice[];label:string}) {
 return <section className={styles.choiceSection}><div className={styles.sectionHeading}><div><span className={styles.eyebrow}>EXPLORE YOUR OPTIONS</span><h2>{label}</h2></div></div><div className={styles.choiceGrid}>{items.map(item=><Link href={item.path} key={item.path}><span>{item.name}{item.state&&<small>{item.state}</small>}</span><strong>{item.count}<small>college profiles</small></strong><ArrowUpRight size={17}/></Link>)}</div></section>;
}

export async function DirectoryPage({page,query}:{page:ContentPage;query:string}) {
 const data=await getDirectory(page.path,query);
 const config=page.discovery_data as DirectoryPageData;
 const view=config?.view||"colleges";
 const params=new URLSearchParams(query);
 const requested=Number(params.get("page")||1);
 if(!Number.isInteger(requested)||requested<1||requested>data.total_pages)notFound();
 const selectedState=data.facets.states.find(item=>item.slug===data.filters.state);
 const contextCities=selectedState?data.facets.cities.filter(item=>item.state_slug===selectedState.slug):data.facets.cities;
 const pagination=(number:number)=>{const next=new URLSearchParams(params);next.set("page",String(number));return `${page.path}?${next}`;};
 const schemaItems=view==="locations"?[...data.facets.states,...data.facets.cities].map(item=>({name:item.name,path:item.path})):view==="courses"?[...data.facets.degrees,...data.facets.streams].filter(item=>item.count>0).map(item=>({name:item.name,path:item.path})):view==="compare"&&!params.get("selected")?[]:data.results.map(item=>({name:item.heading,path:item.path}));
 const schema={"@context":"https://schema.org","@type":"CollectionPage",name:page.heading,url:siteUrl+page.path,description:page.description,mainEntity:{"@type":"ItemList",numberOfItems:["locations","courses","compare"].includes(view)?schemaItems.length:data.count,itemListElement:schemaItems.map((item,index)=>({"@type":"ListItem",position:(data.page-1)*24+index+1,name:item.name,url:siteUrl+item.path}))}};
 const faqs=page.faqs.map((faq,index)=>index===0&&faq.question.startsWith("Which colleges are included")?{...faq,answer:`This collection currently contains ${data.count} matching college profiles${data.results.length?`, including ${data.results.slice(0,3).map(item=>item.heading).join(", ")}`:""}. Counts describe published directory profiles, rather than all recognised institutions or available admission seats.`}:faq);
 return <>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd([schema,{"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"Home",item:siteUrl},{"@type":"ListItem",position:2,name:page.path==="/colleges"?"Colleges":page.heading,item:siteUrl+page.path}]},...(faqs.length?[{"@context":"https://schema.org","@type":"FAQPage",mainEntity:faqs.map(faq=>({"@type":"Question",name:faq.question,acceptedAnswer:{"@type":"Answer",text:faq.answer}}))}]:[])])}}/>
  <section className={styles.hero}><div className={`container ${styles.heroInner}`}><div><nav aria-label="Breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/colleges">Colleges</Link>{page.path!=="/colleges"&&<><span>/</span><span>{page.heading}</span></>}</nav><span className={styles.eyebrow}>RESEARCH WELL. CHOOSE WITH CONFIDENCE.</span><h1>{page.heading}</h1><p>{view==="locations"?"Start with the place you want to study. Explore states and cities, then compare the institutions and programmes actually listed there.":view==="courses"?"Find a subject that fits your interests. Explore programme families, the colleges that list them and the fee details available for each one.":view==="compare"?"Keep the facts side by side. Compare the same programme and fee period, with a clear view of what has and has not been verified.":`Explore ${data.count.toLocaleString("en-IN")} matching college profiles. Compare programmes, location, tuition periods and sources before taking your next step.`}</p><div className={styles.heroLinks}><Link href="/locations"><MapPin size={16}/>Browse locations</Link><Link href="/courses"><BookOpen size={16}/>Explore courses</Link><Link href="/compare">Compare colleges<ArrowUpRight size={16}/></Link></div></div><dl className={styles.heroFacts}><div><dt>College profiles</dt><dd>{data.count.toLocaleString("en-IN")}</dd></div><div><dt>Programme entries</dt><dd>{data.programme_entries.toLocaleString("en-IN")}</dd></div><div><dt>Clarity first</dt><dd>Source. Period. Context.</dd></div></dl></div></section>
  <div className={`container ${styles.content}`}>
   {view==="compare"?<CompareColleges initial={params.get("selected")?data.results:[]} initialDegree={params.get("degree")||""}/>:<>
    {view==="locations"?<><ChoiceGrid items={data.facets.states} label="Every state, a new possibility."/><ChoiceGrid items={data.facets.cities} label="Find colleges in your city."/></>:view==="courses"?<><ChoiceGrid items={data.facets.degrees.filter(item=>item.count>0)} label="Choose a programme family."/><ChoiceGrid items={data.facets.streams.filter(item=>item.count>0)} label="Or start with your subject."/></>:<>
     <form className={styles.filters} action={page.path} method="get" role="search" aria-label="Filter college directory"><label className={styles.search}><Search size={19}/><span className="sr-only">Search colleges</span><input type="search" name="q" defaultValue={data.filters.q} placeholder="College name, city or qualification"/></label>
      <label><span>State / UT</span><select name="state" defaultValue={data.filters.state||""} disabled={!!config?.filters?.state}><option value="">All states</option>{data.facets.states.map(item=><option key={item.slug} value={item.slug}>{item.name} ({item.count})</option>)}</select></label>
      <label><span>City</span><select name="city" defaultValue={data.filters.city||""} disabled={!!config?.filters?.city}><option value="">All cities</option>{contextCities.map(item=><option key={item.path} value={item.slug}>{item.name}{!selectedState?`, ${item.state}`:""}</option>)}</select></label>
      <label><span>Course</span><select name="degree" defaultValue={data.filters.degree||""} disabled={!!config?.filters?.degree}><option value="">All qualifications</option>{data.facets.degrees.filter(item=>item.count>0).map(item=><option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
      <label><span>Stream</span><select name="stream" defaultValue={data.filters.stream||""} disabled={!!config?.filters?.stream}><option value="">All streams</option>{data.facets.streams.filter(item=>item.count>0).map(item=><option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label><label><span>Institution type</span><select name="type" defaultValue={data.filters.type||""}><option value="">All types</option>{data.facets.types.map(item=><option key={item} value={item}>{item}</option>)}</select></label><button className="button" type="submit">Find colleges<ArrowRight size={17}/></button>
     </form>
     <div className={styles.resultsHeading}><p role="status">{data.count?`${(data.page-1)*24+1}–${Math.min(data.page*24,data.count)} of ${data.count.toLocaleString("en-IN")} matching college profiles`:"No colleges match these filters"}</p><Link href={page.path}>Reset search</Link></div>
     {data.count?<div className={styles.grid}>{data.results.map((college,index)=><DirectoryCard college={college} key={college.path} eager={index===data.results.findIndex(item=>!!item.image_url)}/>)}</div>:<div className={styles.empty}><Search size={30}/><h2>Let&apos;s widen the search.</h2><p>Try another city or course. A missing result means a matching published profile is not available here yet.</p><Link href="/colleges">Explore the national directory<ArrowRight size={17}/></Link></div>}
     {data.total_pages>1&&<nav className={styles.pagination} aria-label="College pages">{data.page>1?<Link href={pagination(data.page-1)}>Previous</Link>:<span>Previous</span>}<strong>Page {data.page} of {data.total_pages}</strong>{data.page<data.total_pages?<Link href={pagination(data.page+1)}>Next<ArrowRight size={16}/></Link>:<span>Next</span>}</nav>}
     {view==="state"&&<ChoiceGrid items={contextCities} label={`Explore cities in ${selectedState?.name||"this state"}.`}/>}
    </>}
    <section className={styles.editorial}><div><span className={styles.eyebrow}>MAKE A BETTER SHORTLIST</span><h2>Look beyond a single number.</h2><p>{data.count.toLocaleString("en-IN")} college profiles and {data.programme_entries.toLocaleString("en-IN")} programme entries are available in this collection. A programme count describes listed entries, not seats, accreditation or admission availability.</p>{page.body_html&&<div dangerouslySetInnerHTML={{__html:page.body_html}}/>}<a href="https://dashboard.aishe.gov.in/hedirectory/" target="_blank" rel="noopener noreferrer">Check the official institution directory<ArrowUpRight size={16}/></a></div><ol><li><strong>Start with your exact course.</strong><p>Compare the qualification, specialisation, campus and study mode.</p></li><li><strong>Ask for the complete cost.</strong><p>Separate tuition from hostel, mess, deposits, examinations and other charges. Check the period and academic year.</p></li><li><strong>Confirm the admission route.</strong><p>Use current official requirements, counselling notices and refund rules. A college listing or enquiry is not an admission offer.</p></li></ol></section>
    <FaqSection faqs={faqs}/><LeadForm sourcePage={page.path} interest={page.heading}/>
   </>}
  </div>
 </>;
}
