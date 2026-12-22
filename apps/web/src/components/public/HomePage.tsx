import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ContentPage, PageSummary } from "@/lib/types";
import { FaqSection } from "./FaqSection";
import { LeadForm } from "./LeadForm";
import { HomeHero } from "./home/HomeHero";
import { JourneySection } from "./home/JourneySection";
import { CollegeDiscovery } from "./home/CollegeDiscovery";
import { CampusPerspective } from "./home/CampusPerspective";
import { ApplicationChecklist } from "./home/ApplicationChecklist";
import { getDiscoveryCatalog } from "@/lib/discovery";
import {
  ExamCards,
  InstitutionStrip,
  ScholarshipCards,
  StreamCards,
} from "./discovery/DiscoveryCards";

export async function HomePage({
  page,
  pages,
}: {
  page: ContentPage;
  pages: PageSummary[];
}) {
  const blogs = pages.filter((item) => item.kind === "blog").slice(0, 3);
  const discovery = await getDiscoveryCatalog();
  return (
    <div className="editorial-home">
      <HomeHero />
      <InstitutionStrip pages={pages} />
      <StreamCards streams={discovery.streams} compact />
      <ExamCards exams={discovery.exams} compact />
      <ScholarshipCards scholarships={discovery.scholarships} compact />
      <CollegeDiscovery pages={pages} />
      <CampusPerspective />
      <JourneySection />
      <ApplicationChecklist />
      <section
        className="journal-section container"
        aria-labelledby="journal-heading"
      >
        <div className="journal-heading" data-reveal>
          <div>
            <span className="edition-label">THE AAO COLLEGE JOURNAL</span>
            <h2 id="journal-heading">
              A little research.
              <br />
              <span>A fresh perspective.</span>
            </h2>
          </div>
          <Link href="/admission-guides" className="journal-link">
            All stories & guides <ArrowUpRight size={19} />
          </Link>
        </div>
        <div className="journal-list">
          {blogs.map((blog, index) => (
            <article key={blog.path} data-reveal>
              <span className="journal-number">0{index + 1}</span>
              <div>
                <span className="edition-label">ADMISSIONS & STUDENT LIFE</span>
                <h3>
                  <Link href={blog.path}>{blog.heading}</Link>
                </h3>
                <p>{blog.description}</p>
              </div>
              <Link
                href={blog.path}
                className="journal-read"
                aria-label={`Read ${blog.heading}`}
              >
                <ArrowUpRight size={25} strokeWidth={1.3} />
              </Link>
            </article>
          ))}
        </div>
      </section>
      <section className="guide-index container">
        <details>
          <summary>
            Explore college guides by course & location{" "}
            <span aria-hidden="true">+</span>
          </summary>
          <div className="guide-links">
            {pages
              .filter((item) => item.kind === "guide")
              .map((guide) => (
                <Link key={guide.path} href={guide.path}>
                  {guide.heading}
                  <ArrowUpRight size={15} />
                </Link>
              ))}
          </div>
        </details>
      </section>
      <div className="home-questions">
        <div className="container">
          <FaqSection faqs={page.faqs} />
        </div>
      </div>
      <div className="container home-enquiry">
        <LeadForm sourcePage="/" />
      </div>
    </div>
  );
}
