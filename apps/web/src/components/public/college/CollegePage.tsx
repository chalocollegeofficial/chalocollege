import Link from "next/link";
import { ArrowUpRight, Building2, Camera, Check, ChevronRight, Info, MapPin } from "lucide-react";
import type { ContentPage, PageSummary } from "@/lib/types";
import { collegeFaqs, collegeFeeNote, collegeLocation } from "@/lib/college-content";
import { FaqSection } from "../FaqSection";
import { LeadForm } from "../LeadForm";
import { SubmissionForm } from "../SubmissionForm";
import { CollegeSections } from "./CollegeSections";
import { CollegeCourses } from "./CollegeCourses";
import { CollegeGallery } from "./CollegeGallery";
import { CollegePhoto } from "./CollegePhoto";
import { ContentImage } from "../ContentImage";
import { ReferenceCourses } from "../directory/ReferenceCourses";
import { ResearchLinks } from "../directory/ResearchLinks";
import styles from "./CollegePage.module.css";

function paragraphs(value: string) {
  const result: string[] = [];
  let current = "";
  for (const sentence of value.split(/(?<=[.!?])\s+(?=[A-Z])/)) {
    if (current && current.length + sentence.length > 550) { result.push(current); current = ""; }
    current += `${current ? " " : ""}${sentence}`;
  }
  if (current) result.push(current);
  return result;
}

export function CollegePage({ page, related, pages = [] }: { page: ContentPage; related: PageSummary[]; pages?: PageSummary[] }) {
  const data = page.college_data;
  const images = data?.images || [];
  const courses = data?.courses || [];
  const reference = data?.directory;
  const hasReferenceCourses = !!reference?.programmes.length;
  const locationSlug = (value: string) => value.normalize("NFKD").toLowerCase().replace(/&/g,"and").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const facilities = (data?.facilities || []).filter(item => !["", "[]", "{}", "n/a", "na"].includes(item.trim().toLowerCase()));
  const about = paragraphs(data?.overview || "");
  const location = collegeLocation(page);
  const aside = (<aside className={styles.aside} aria-labelledby="fee-heading"><span className={styles.eyebrow}>PLAN YOUR QUESTIONS</span><h2 id="fee-heading">Fee snapshot</h2><p className={styles.feeValue}>{hasReferenceCourses ? "Compare by course" : data?.fee_range || "Fee not listed"}</p><p className={styles.feeScope}>{hasReferenceCourses ? `${reference.programmes.length} programme entries with fee-period context` : "College-wide range, as listed"}</p><p className={styles.feeNote}>{hasReferenceCourses ? "Use Courses & fees to check the exact qualification, duration, tuition period and source. Hostel, deposits and other charges may be additional." : collegeFeeNote(data?.fee_range)}</p><a href="#get-guidance" className="button">Ask about this college <ArrowUpRight size={17} aria-hidden="true" /></a><Link className={styles.officialLink} href={`/compare-colleges?selected=${encodeURIComponent(page.path.replace(/^\/(?:colleges\/)?/, ""))}`}>Compare this college <ArrowUpRight size={15}/></Link>{data?.website_url && <a className={styles.officialLink} href={data.website_url} target="_blank" rel="noopener noreferrer">Listed college website <ArrowUpRight size={15} aria-hidden="true" /></a>}<p className={styles.asideNote}><Info size={16} aria-hidden="true" />An enquiry requests guidance. It does not reserve a seat or guarantee admission.</p>{page.reviewed_at && <p className={styles.reviewDate}>Editorial review: <time dateTime={page.reviewed_at}>{new Date(page.reviewed_at).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "UTC" })}</time></p>}</aside>);
  return <div className={styles.page}>
    <section className={styles.masthead}>
      <div className="container">
        <nav className={styles.breadcrumbs} aria-label="Breadcrumb"><Link href="/">Home</Link><ChevronRight size={13} aria-hidden="true" /><Link href="/colleges">Colleges</Link><ChevronRight size={13} aria-hidden="true" /><span aria-current="page">{page.heading}</span></nav>
        <div className={styles.heroGrid}>
          <div>
            <span className={styles.eyebrow}>THE COLLEGE GUIDE</span>
            <h1>{page.heading}</h1>
            {location && <p className={styles.location}><MapPin size={18} aria-hidden="true" />{data?.state && data?.city ? <><Link href={data.city_path || `/colleges/city/${locationSlug(data.state)}/${locationSlug(data.city)}`}>{data.city}</Link>, <Link href={data.state_path || `/colleges/state/${locationSlug(data.state)}`}>{data.state}</Link></> : location}</p>}
            <p className={styles.introduction}>{data?.summary || "Get to know the campus, explore listed courses and prepare the questions that matter before you apply."}</p>
            <div className={styles.heroActions}><a href="#get-guidance" className="button">Get admission guidance <ArrowUpRight size={18} aria-hidden="true" /></a>{!!images.length && <span className={styles.photoLink}><Camera size={17} aria-hidden="true" />{images.length} campus photos</span>}</div>
            <p className={styles.photoLink}><Link href={data?.location_path || `${page.path}/location`}>Campus location &amp; visit planning <ArrowUpRight size={16}/></Link></p><p className={styles.directoryLabel}>An Aao College directory profile. Admission decisions are made by the institution.</p>
          </div>
          {images.length ? <figure className={styles.heroFigure}><CollegePhoto src={images[0]} alt={`Photo listed for ${page.heading}`} sizes="(max-width: 899px) 92vw, 48vw" className={styles.heroPhoto} preload /><figcaption>{page.heading} · {data?.photo_sources?.some(photo=>photo.image_url===images[0]) ? "Photo from the institution website" : reference?.reference_photo_url===images[0] ? "Photo from the linked reference listing" : "Campus photo"}</figcaption></figure> : <div className={styles.heroEmpty}><Building2 size={48} aria-hidden="true" /><span>{page.heading}</span><p>Campus photos are not available in this listing yet.</p></div>}
        </div>
        <dl className={styles.quickFacts}>
          <div><dt>Institution type</dt><dd>{data?.college_type || "Not listed"}</dd></div>
          <div><dt>Listed affiliation / status</dt><dd>{data?.affiliation || "Not listed"}</dd></div>
          <div><dt>{hasReferenceCourses ? "Programme entries" : "Course groups"}</dt><dd>{hasReferenceCourses ? `${reference.programmes.length} listed` : courses.length ? `${courses.length} listed` : "Not listed"}</dd></div>
          <div><dt>Campus photos</dt><dd>{images.length ? `${images.length} available` : "Not added yet"}</dd></div>
        </dl>
      </div>
    </section>
    <div className="container"><CollegeSections aside={aside}>
        <section id="college-overview" className={styles.section} aria-labelledby="overview-heading">
          <span className={styles.eyebrow}>GET TO KNOW THE INSTITUTION</span><h2 id="overview-heading">About {page.heading}</h2>
          {data?.institution_notice&&<aside className={styles.asideNote}><Info size={18}/>{data.institution_notice}</aside>}
          {about.length ? <><p>{about[0]}</p>{about.length > 1 && <details className={styles.readMore}><summary>Read the full college introduction</summary>{about.slice(1).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</details>}</> : <p>{page.heading}{location ? ` is listed in ${location}` : " is part of the Aao College directory"}. Use the course groups, campus photos and admission checklist below to compare your options.</p>}
        </section>
        {hasReferenceCourses ? <ReferenceCourses reference={reference} /> : <CollegeCourses courses={courses} />}
        <section id="college-facilities" className={styles.section} aria-labelledby="facilities-heading"><span className={styles.eyebrow}>LIFE ON CAMPUS</span><h2 id="facilities-heading">Listed facilities</h2>{facilities.length ? <><p>Facilities included in this college profile. Ask about access, availability and any extra charges for your course or hostel.</p><ul className={styles.facilities}>{facilities.map(item => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}</ul></> : <p>Facility details have not been added to this listing. Ask the institution about classrooms, labs, hostels, accessibility and student support.</p>}</section>
        <><CollegeGallery images={images} name={page.heading} />
        {!!data?.photo_sources?.length && <p className={styles.asideNote}>Campus photograph sourced from <a href={data.photo_sources[0].source_page} target="_blank" rel="noopener noreferrer">the institution website</a>. Image rights remain with the original owner.</p>}</>
        <section id="college-admission" className={styles.section} aria-labelledby="admission-heading"><span className={styles.eyebrow}>BEFORE YOU APPLY</span><h2 id="admission-heading">Make these four checks</h2><p>This is an application checklist, rather than the institution&apos;s official admission policy. Course-specific details appear in the course groups where available.</p><ol className={styles.checklist}>
          <li><span>01</span><div><h3>Choose the exact course</h3><p>Confirm the qualification, specialization, campus and mode of study.</p></div></li>
          <li><span>02</span><div><h3>Check eligibility &amp; selection</h3><p>Ask about required subjects, marks, entrance exams and the selection process.</p></div></li>
          <li><span>03</span><div><h3>Get the complete fee schedule</h3><p>Check the fee period, tuition, hostel, deposits, other charges and refund conditions in writing.</p></div></li>
          <li><span>04</span><div><h3>Confirm dates &amp; documents</h3><p>Use the institution&apos;s current application notice for deadlines, documents and seat availability.</p></div></li>
        </ol><details className={styles.readMore}><summary>What placement information should I ask for?</summary><p>Ask for a dated placement report, the exact course and graduating batch, the number of eligible and placed students, and how salary figures were calculated. A sourced report and reporting year are not provided in this listing, so unsupported placement figures and ranking badges are not displayed.</p></details></section>
        <div id="college-faqs" className={styles.faqs}><FaqSection faqs={collegeFaqs(page)} /></div>
    </CollegeSections></div>
    <div className={`container ${styles.lower}`}>
      <ResearchLinks page={page} pages={pages}/>
      {!!page.source_urls.length && <section className={styles.sources}><h2>Information sources</h2>{page.source_urls.map(url => <a key={url} href={url} target="_blank" rel="noopener noreferrer">{url}<ArrowUpRight size={15} aria-hidden="true" /></a>)}</section>}
      <section className={styles.section} aria-labelledby="experiences-heading"><h2 id="experiences-heading">Student experiences</h2>{page.feedback?.length ? <div className={styles.reviews}>{page.feedback.map(item => <article key={item.id}><strong>{item.author_name}</strong>{item.payload.rating && <span> · {item.payload.rating} / 5</span>}<p>{item.payload.message}</p></article>)}</div> : <p>No published student reviews yet. Campus photos and directory details are separate from student reviews.</p>}<details className={styles.reviewForm}><summary>Share your college experience</summary><SubmissionForm kind="review" path={page.path} /></details></section>
      <LeadForm interest={page.heading} sourcePage={page.path} />
      {!!related.length && <section className={styles.related}><span className={styles.eyebrow}>KEEP EXPLORING</span><h2>Other college profiles</h2><div>{related.map(item => <Link key={item.path} href={item.path}>{item.image_url && <ContentImage src={item.image_url} alt={`${item.heading} campus`} sizes="(max-width: 899px) 92vw, 30vw" />}<span>{item.heading}<ArrowUpRight size={18} aria-hidden="true" /></span></Link>)}</div></section>}
    </div>
  </div>;
}
