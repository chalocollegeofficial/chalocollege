import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight, ArrowUpRight } from "lucide-react";
import {
  getPage,
  getPages,
  jsonLd,
  pageCategory,
  siteUrl,
} from "@/lib/catalog";
import { HomePage } from "@/components/public/HomePage";
import { CatalogBrowser } from "@/components/public/CatalogBrowser";
import { FaqSection } from "@/components/public/FaqSection";
import { LeadForm } from "@/components/public/LeadForm";
import { EmiCalculator } from "@/components/public/EmiCalculator";
import { SubmissionForm } from "@/components/public/SubmissionForm";
import { CollegePage } from "@/components/public/college/CollegePage";
import { collegeDescription, collegeSchemas } from "@/lib/college-content";
import { BlogArticle } from "@/components/public/blog/BlogArticle";
import { SponsoredPlacements } from "@/components/public/SponsoredPlacements";
import { JournalLanding } from "@/components/public/blog/JournalLanding";
import { blogSchemas } from "@/lib/blog-content";
import { DiscoveryPage } from "@/components/public/discovery/DiscoveryPage";
import { DirectoryPage } from "@/components/public/directory/DirectoryPage";
import { directoryQuery } from "@/lib/directory";
import { recommendations } from "@/lib/recommendations";
import { CampusPreview, StudentUtilities } from "@/components/public/student/StudentUtilities";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug?: string[] }>; searchParams: Promise<Record<string,string|string[]|undefined>> };
function queryString(values: Record<string,string|string[]|undefined>) {
  const query = new URLSearchParams();
  for (const [key,value] of Object.entries(values)) for (const item of Array.isArray(value) ? value : typeof value === "string" ? [value] : []) query.append(key,item);
  return query.toString();
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const path = "/" + (slug || []).join("/");
  const search = await searchParams;
  const page = await getPage(path, queryString(search));
  const directory = path === "/colleges" || page?.discovery_data?.type === "directory";
  const filtered = directory && ["q","state","city","stream","degree","type","selected"].some(key=>!!search[key]);
  const number = typeof search.page === "string" ? Number(search.page) : 1;
  const canonical = path + (directory && Number.isInteger(number) && number>1 ? `?page=${number}` : "");
  if (!page)
    return {
      title: "Page not found | Aao College",
      robots: { index: false, follow: false },
    };
  const title =
    path === "/"
      ? "Find Colleges in India & Admission Guidance | Aao College"
      : page.title;
  const metadataTitle = directory && Number.isInteger(number) && number > 1
    ? `${title} - Page ${number}` : title;
  const description =
    path === "/"
      ? "Explore colleges and courses across India. Compare eligibility, fees and locations, find student accommodation, and get personal admission guidance."
      : page.kind === "college" ? page.description || collegeDescription(page) : page.description;
  const socialImage =
    path === "/"
      ? {
          url: "/images/india-campus-social.jpg",
          width: 1200,
          height: 630,
          alt: "The main building at IIT Roorkee in Uttarakhand, India",
        }
      : page.kind === "college" && page.college_data?.images?.[0]
        ? { url: page.college_data.images[0], alt: `${page.heading} campus` }
        : page.kind === "blog" && page.blog_profile?.image_url
          ? { url: page.blog_profile.image_url, alt: page.blog_profile.image_alt || `Cover image for ${page.heading}` }
          : { url: "/og-banner.jpg", width: 1200, height: 630, alt: "Aao College" };
  return {
    title: metadataTitle,
    description,
    alternates: { canonical },
    robots: {
      index: page.indexable && !filtered,
      follow: true,
      googleBot: {
        index: page.indexable && !filtered,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      title: metadataTitle,
      description,
      url: canonical,
      type: page.kind === "blog" ? "article" : "website",
      siteName: "Aao College",
      locale: "en_IN",
      images: [socialImage],
    },
    twitter: {
      card: "summary_large_image",
      title: metadataTitle,
      description,
      images: [socialImage],
    },
  };
}

export default async function PublicPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const path = "/" + (slug || []).join("/");
  const search = await searchParams;
  const page = await getPage(path, queryString(search));
  if (!page) notFound();
  const pages = await getPages();
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteUrl}/#organization`,
    name: "Aao College",
    url: siteUrl,
    logo: `${siteUrl}/nobglogo-128.webp`,
  };
  const schemas: Record<string, unknown>[] = page.kind === "college" ? collegeSchemas(page, siteUrl) : page.kind === "blog" ? blogSchemas(page, siteUrl) : page.structured_data.filter(
    (item) => item["@type"] !== "FAQPage",
  );
  if (path === "/") {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      name: "Aao College",
      url: siteUrl,
      inLanguage: "en-IN",
      publisher: { "@id": `${siteUrl}/#organization` },
    });
  }
  if (path === "/education-loan-emi-calculator") {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "WebApplication",
      "@id": `${siteUrl}${path}#calculator`,
      name: page.heading,
      description: page.description,
      url: `${siteUrl}${path}`,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Any",
      isAccessibleForFree: true,
      inLanguage: "en-IN",
      publisher: { "@id": `${siteUrl}/#organization` },
    });
  }
  if (["exam", "scholarship", "stream"].includes(page.kind)) {
    schemas.push({"@context":"https://schema.org","@type":"WebPage","@id":`${siteUrl}${path}#page`,url:`${siteUrl}${path}`,name:page.heading,description:page.description,inLanguage:"en-IN",isBasedOn:page.source_urls,publisher:{"@id":`${siteUrl}/#organization`}});
    schemas.push({"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"Home",item:siteUrl},{"@type":"ListItem",position:2,name:page.kind==="exam"?"Exams":page.kind==="scholarship"?"Scholarships":"Streams",item:siteUrl+(page.kind==="exam"?"/entrance-exams":page.kind==="scholarship"?"/scholarships":"/course-streams")},{"@type":"ListItem",position:3,name:page.heading,item:`${siteUrl}${path}`}]});
  }
  if (path !== "/" && !["college", "blog", "exam", "scholarship", "stream", "directory"].includes(page.kind)) {
    schemas.push({"@context":"https://schema.org","@type":"WebPage","@id":`${siteUrl}${path}#page`,url:`${siteUrl}${path}`,name:page.heading,description:page.description,inLanguage:"en-IN",isBasedOn:page.source_urls,publisher:{"@id":`${siteUrl}/#organization`}});
    schemas.push({"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[{"@type":"ListItem",position:1,name:"Home",item:siteUrl},{"@type":"ListItem",position:2,name:page.heading,item:`${siteUrl}${path}`}]});
  }
  const schemaScript = (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: jsonLd([organization, ...schemas]) }}
    />
  );
  if (path === "/")
    return (
      <>
        {schemaScript}
        <HomePage page={page} pages={pages} />
        <SponsoredPlacements placement="home" />
      </>
    );
  if (path === "/colleges" || page.discovery_data?.type === "directory") return <>{schemaScript}<DirectoryPage page={page} query={directoryQuery(await searchParams)} /><SponsoredPlacements placement="colleges" /></>;
  if (path === "/entrance-exams" || path === "/entrance-exam-updates" || path === "/course-streams" || path === "/scholarships" || ["exam", "scholarship", "stream"].includes(page.discovery_data?.type || "")) return <>{schemaScript}<DiscoveryPage page={page} pages={pages} />{path !== "/course-streams" && page.kind !== "stream" && <SponsoredPlacements placement={path === "/scholarships" || page.kind === "scholarship" ? "scholarships" : "exams"} />}</>;
  if (path === "/admission-guides") return <>{schemaScript}<JournalLanding page={page} pages={pages}/></>;
  const listingKind =
    path === "/colleges"
      ? "college"
      : path === "/admission-guides"
        ? "blog"
        : path === "/student-accommodation"
          ? "pg"
          : "";
  const related = recommendations(page,pages,[page.kind],3);
  if (page.kind === "college") return <>{schemaScript}<CollegePage page={page} related={related} pages={pages} /><SponsoredPlacements placement="colleges" /></>;
  if (page.kind === "blog") return <>{schemaScript}<BlogArticle page={page} related={related} pages={pages} /></>;
  return (
    <>
      {schemaScript}
      <div className="page-banner">
        <div className="container">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            <ChevronRight size={13} />
            <span>{pageCategory(path)}</span>
          </nav>
          <span className="eyebrow">{pageCategory(path)}</span>
          <h1>{path === "/admission-guides" ? "Admission guides & stories" : page.heading}</h1>
          {page.description && <p>{page.description}</p>}
          {page.author && (
            <div className="byline">
              By {page.author}
              {page.reviewed_by && ` · Reviewed by ${page.reviewed_by}`}
              {page.reviewed_at && (
                <span>
                  {" "}
                  · Verified{" "}
                  <time dateTime={page.reviewed_at}>
                    {new Date(page.reviewed_at).toLocaleDateString("en-IN", {
                      dateStyle: "medium",
                    })}
                  </time>
                </span>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="container page-content">
        {page.kind === "college-location" && <CampusPreview college={pages.find(item => item.kind === "college" && item.path === path.replace(/\/location$/, ""))}/>}
        {listingKind ? (
          <CatalogBrowser
            pages={pages.filter((item) => item.kind === listingKind)}
            kind={listingKind}
          />
        ) : (
          <div className="article-layout">
            <article
              className="article-body"
              dangerouslySetInnerHTML={{ __html: page.body_html }}
            />
            <aside className="article-aside">
              <span className="eyebrow">A little expert guidance</span>
              <h2>Let’s find your next step.</h2>
              <p>
                Bring your questions. We can help you compare options and
                prepare your application.
              </p>
              <a href="#get-guidance" className="button">
                Get guidance <ArrowUpRight size={16} />
              </a>
              <Link href="/colleges" className="text-link">
                Explore colleges <ArrowRight size={15} />
              </Link>
            </aside>
          </div>
        )}
        {["/student-tools", "/entrance-exam-results", "/college-application-forms"].includes(path) && <StudentUtilities mode={path}/>}
        {path === "/education-loan-emi-calculator" && <EmiCalculator />}
        {path === "/list-student-accommodation" && <SubmissionForm kind="pg" path={path} />}
        {(page.kind === "college" || page.kind === "blog") && (
          <section className="feedback-section">
            {!!page.feedback?.length && (
              <div className="feedback-list">
                <h2>
                  {page.kind === "college"
                    ? "Student experiences"
                    : "Reader conversation"}
                </h2>
                {page.feedback.map((item) => (
                  <article key={item.id}>
                    <strong>{item.author_name}</strong>
                    {item.payload.rating && (
                      <span> · {item.payload.rating} / 5</span>
                    )}
                    <p>{item.payload.message}</p>
                  </article>
                ))}
              </div>
            )}
            <SubmissionForm
              kind={page.kind === "college" ? "review" : "comment"}
              path={path}
            />
          </section>
        )}
        {!!page.source_urls.length && (
          <section className="sources">
            <h2>Sources and verification</h2>
            <ul>
              {page.source_urls.map((url) => (
                <li key={url}>
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    {new URL(url).hostname} <ArrowUpRight size={12} />
                  </a>
                </li>
              ))}
            </ul>
            <p>
              Confirm time-sensitive fees, eligibility, and admission dates
              directly with the institution.
            </p>
          </section>
        )}
        <FaqSection faqs={page.faqs} />
        <LeadForm
          interest={page.kind === "page" ? "" : page.heading}
          sourcePage={path}
        />
        {!!related.length && !listingKind && (
          <section className="section related-section">
            <span className="eyebrow">Continue exploring</span>
            <h2>You may also find these useful.</h2>
            <div className="related-links">
              {related.map((item) => (
                <Link key={item.path} href={item.path}>
                  {item.heading}
                  <ArrowUpRight size={18} />
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </>
  );
}
