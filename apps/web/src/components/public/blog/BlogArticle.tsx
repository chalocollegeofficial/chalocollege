import Link from "next/link";
import { ArrowUpRight, BookOpen, ChevronRight, Clock3 } from "lucide-react";
import type { ContentPage, PageSummary } from "@/lib/types";
import { ContentImage } from "../ContentImage";
import { CatalogCard, publicationDate } from "../catalog/CatalogCard";
import catalogStyles from "../catalog/Catalog.module.css";
import { FaqSection } from "../FaqSection";
import { LeadForm } from "../LeadForm";
import { SubmissionForm } from "../SubmissionForm";
import { ResearchLinks } from "../directory/ResearchLinks";
import styles from "./BlogArticle.module.css";

export function BlogArticle({ page, related, pages = [] }: { page: ContentPage; related: PageSummary[]; pages?: PageSummary[] }) {
  const data = page.blog_profile;
  const date = publicationDate(data?.published_at);
  return <div className={styles.articlePage}>
    <header className={`container ${styles.masthead}`}>
      <nav className={styles.breadcrumbs} aria-label="Breadcrumb"><Link href="/">Home</Link><ChevronRight size={13} aria-hidden="true" /><Link href="/admission-guides">Journal</Link><ChevronRight size={13} aria-hidden="true" /><span>Story</span></nav>
      <div className={styles.storyHeading}><div className={styles.storyIntro}><span className={styles.category}>{data?.category || "Student guides"}</span>
      <h1>{page.heading}</h1>
      <p className={styles.dek}>{page.description}</p>
      <div className={styles.byline}><Link href="/authors/aao-college-team">By {data?.author || page.author || "Aao College editorial team"}</Link>{date && <span>Published <time dateTime={data?.published_at}>{date}</time></span>}<span><Clock3 size={15} aria-hidden="true" />{data?.reading_minutes || 1} min read</span></div>
      </div>{data?.image_url && <ContentImage src={data.image_url} alt={data.image_alt || `Cover image for ${page.heading}`} sizes="(min-width: 700px) 44vw, 92vw" preload className={styles.heroImage} contain={data.image_url.includes("/blog-images/")} />}
      </div>
    </header>
    <div className={`container ${styles.layout}`}>
      <div className={styles.main}>
        <article className={styles.body} dangerouslySetInnerHTML={{ __html: data?.body_html || page.body_html }} />
        <div className={styles.editorial}><BookOpen size={22} aria-hidden="true" /><div><strong>Research for your next decision.</strong><p>This article reflects its original publication date. Confirm current dates, fees, eligibility and placement figures with the relevant institution or exam authority.</p><Link href="/editorial-policy">Our editorial policy <ArrowUpRight size={14} aria-hidden="true" /></Link></div></div>
        {!!page.source_urls.length && <section className={styles.sources}><h2>Sources &amp; further reading</h2>{page.source_urls.map(url => <a key={url} href={url} target="_blank" rel="noopener noreferrer">{url}<ArrowUpRight size={14} aria-hidden="true" /></a>)}</section>}
        <div className={styles.faqs}><FaqSection faqs={page.faqs} /></div>
        {!!page.feedback?.length && <section className={styles.conversation}><h2>Reader conversation</h2>{page.feedback.map(item => <article key={item.id}><strong>{item.author_name}</strong><p>{item.payload.message}</p></article>)}</section>}
        <details className={styles.comment}><summary>Share a question or experience</summary><SubmissionForm kind="comment" path={page.path} /></details>
      </div>
      <aside className={styles.aside}>
        {!!data?.toc.length && <nav aria-label="In this article"><span className={styles.eyebrow}>IN THIS STORY</span><ol>{data.toc.map(item => <li key={item.id}><a href={`#${item.id}`}>{item.title}</a></li>)}</ol></nav>}
        <div className={styles.guidance}><span className={styles.eyebrow}>YOUR NEXT STEP</span><h2>Make it personal.</h2><p>Have a question about your course, college or application? Talk it through with our team.</p><Link href="/contact-us">Get guidance<ArrowUpRight size={17} aria-hidden="true" /></Link></div>
      </aside>
    </div>
    <div className={`container ${styles.lower}`}>
      <ResearchLinks page={page} pages={pages}/>
      {!!related.length && <section className={styles.related}><span className={styles.eyebrow}>THE JOURNAL CONTINUES</span><div className={styles.relatedHeading}><h2>More to explore</h2><Link href="/admission-guides">All stories &amp; guides <ArrowUpRight size={17} aria-hidden="true" /></Link></div><div className={catalogStyles.grid}>{related.map(item => <CatalogCard key={item.path} page={item} kind="blog" />)}</div></section>}
      <LeadForm interest={page.heading} sourcePage={page.path} />
    </div>
  </div>;
}
