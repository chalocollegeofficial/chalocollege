import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  BookOpen,
  FileText,
  HelpCircle,
  Megaphone,
  Building2,
  Clock3,
} from "lucide-react";
import { Children, type ReactNode } from "react";
import { getDiscoveryCatalog } from "@/lib/discovery";
import { getLiveExamUpdates } from "@/lib/exam-feed";
import { examDateLabel } from "@/lib/exam-updates";
import type { ExamUpdate } from "@/lib/exam-updates";
import type { ContentPage, PageSummary } from "@/lib/types";
import { FaqSection } from "../FaqSection";
import { LeadForm } from "../LeadForm";
import { ExamCards, ScholarshipCards, StreamCards } from "./DiscoveryCards";
import { ExamNewsroom } from "./ExamNewsroom";
import { whatsappUrl } from "../WhatsAppCta";
import styles from "./Discovery.module.css";

function NoticeList({ notices }: { notices: readonly ExamUpdate[] }) {
  if (!notices.length)
    return (
      <div className={styles.empty}>
        <h3>Start with the official examination portal.</h3>
        <p>
          No matched notices are available in our feed yet. Use the official
          link to check the current information bulletin and dates.
        </p>
      </div>
    );
  return (
    <ol className={styles.notices}>
      {notices.map((notice) => (
        <li key={notice.id}>
          <div>
            <span className={styles.category}>{notice.exam}</span>
            <time
              dateTime={
                notice.publishedAt || notice.documentDate || notice.checkedAt
              }
            >
              {examDateLabel(
                notice.publishedAt || notice.documentDate || notice.checkedAt,
              )}
            </time>
          </div>
          <h3>
            <a href={notice.href} target="_blank" rel="noopener noreferrer">
              {notice.headline}
              <ArrowUpRight size={17} />
            </a>
          </h3>
          <p>{notice.detail.slice(0, 260)}</p>
          <small>
            {notice.source} Ã‚·{" "}
            {notice.publishedAt
              ? "Publication date"
              : notice.documentDate
                ? "Document date"
                : "Source check date"}
          </small>
          {notice.pagePath && (
            <Link className={styles.detailLink} href={notice.pagePath}>
              Exam guide
              <ArrowUpRight size={14} />
            </Link>
          )}
        </li>
      ))}
    </ol>
  );
}

const panels = [
  { id: "updates", title: "Latest updates", Icon: Megaphone },
  { id: "overview", title: "Overview", Icon: BookOpen },
  { id: "dates", title: "Dates", Icon: CalendarDays },
  { id: "eligibility", title: "Eligibility", Icon: CheckCircle2 },
  { id: "pattern", title: "Pattern", Icon: FileText },
  { id: "faqs", title: "FAQs", Icon: HelpCircle },
];

function ExamPanels({
  children,
  aside,
}: {
  children: ReactNode;
  aside: ReactNode;
}) {
  const content = Children.toArray(children);
  return (
    <div className={styles.examBrowser}>
      <fieldset className={styles.panelChoices}>
        <legend className="sr-only">Choose exam information</legend>
        {panels.map(({ id, title, Icon }, index) => (
          <div key={id}>
            <input
              className="sr-only"
              type="radio"
              name="exam-information"
              id={`exam-view-${id}`}
              defaultChecked={index === 0}
              aria-controls={`exam-panel-${id}`}
            />
            <label htmlFor={`exam-view-${id}`} id={`exam-label-${id}`}>
              <Icon size={20} />
              <span>{title}</span>
            </label>
          </div>
        ))}
      </fieldset>
      <div className={styles.examLayout}>
        <div>
          {panels.map(({ id }, index) => (
            <section
              className={styles.examPanel}
              id={`exam-panel-${id}`}
              data-exam-panel={id}
              key={id}
              role="region"
              aria-labelledby={`exam-label-${id}`}
            >
              {content[index]}
            </section>
          ))}
        </div>
        {aside}
      </div>
    </div>
  );
}

export async function DiscoveryPage({
  page,
  pages,
}: {
  page: ContentPage;
  pages: PageSummary[];
}) {
  const data = page.discovery_data;
  const catalog = await getDiscoveryCatalog();
  if (data?.type === "exam") {
    const dates = data.notices
      .flatMap((notice) =>
        (notice.events || []).map((event) => ({ ...event, notice })),
      )
      .filter(
        (event, index, all) =>
          all.findIndex(
            (other) => other.label === event.label && other.date === event.date,
          ) === index,
      );
    const checked = data.notices
      .map((notice) => notice.checkedAt)
      .sort()
      .at(-1);
    const aside = (
      <aside className={styles.quickActions}>
        <span className={styles.eyebrow}>YOUR NEXT STEP</span>
        <h2>Keep the essentials close.</h2>
        <a
          href={data.official_url}
          className="button"
          target="_blank"
          rel="noopener noreferrer"
        >
          Official exam website
          <ArrowUpRight size={17} />
        </a>
        <a href="#get-guidance" className="button button-outline">
          Ask for guidance
        </a>
        <a
          className={styles.detailLink}
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Talk on WhatsApp
          <ArrowUpRight size={16} />
        </a>
        <p>
          Application status, eligibility and final dates are decided by the
          examination authority. A notice date is not the exam date.
        </p>
      </aside>
    );
    return (
      <>
        <section className={styles.examHero}>
          <div className={`container ${styles.examHeroInner}`}>
            <div><nav className={styles.breadcrumb}>
              <Link href="/">Home</Link>
              <span>/</span>
              <Link href="/entrance-exams">Exams</Link>
              <span>/</span>
              <span>{page.heading}</span>
            </nav>
            <div className={styles.heroTitle}>
              <div className={styles.heroBadge}>{data.code}</div>
              <div>
                <span className={styles.heroCategory}>
                  {data.category} Ã‚· Examination guide
                </span>
                <h1>{page.heading}</h1>
                <p>
                  <Building2 size={19} />
                  {data.authority}
                </p>
              </div>
            </div>
            <div className={styles.heroFacts}>
              <span>
                <CheckCircle2 size={17} />
                Official-source updates
              </span>
              {dates[0] && (
                <span>
                  <CalendarDays size={17} />
                  {examDateLabel(dates[0].date)}
                </span>
              )}
              {checked && (
                <span>
                  <Clock3 size={17} />
                  Source checked {examDateLabel(checked)}
                </span>
              )}
            </div></div><aside className={styles.heroBrief}><span className={styles.eyebrow}>YOUR EXAM AT A GLANCE</span><div><strong>{data.code}</strong><span>{data.category}</span></div><dl><div><dt>Notices in this guide</dt><dd>{data.notices.length}</dd></div><div><dt>Information source</dt><dd>Examination authority</dd></div></dl><a href={data.official_url} target="_blank" rel="noopener noreferrer">Visit the official portal<ArrowUpRight size={16}/></a></aside>
          </div>
        </section>
        <div className={`container ${styles.examContent}`}>
          <ExamPanels aside={aside}>
            <>
              <div className={styles.panelHeading}>
                <h2>{page.heading} updates</h2>
                <span>From supported official sources</span>
              </div>
              <NoticeList notices={data.notices} />
              <p className={styles.disclosure}>
                Notices are grouped automatically from their official source.
                Original publication dates are retained. Source checks are
                automated; they are not human editorial reviews.
              </p>
            </>
            <>
              <h2>About {data.name}</h2>
              <div dangerouslySetInnerHTML={{ __html: page.body_html }} />
              <h3>A practical way to plan</h3>
              <ol className={styles.checklist}>
                <li>
                  Choose your intended programme and check its examination
                  requirements.
                </li>
                <li>
                  Read the current information bulletin and subject syllabus.
                </li>
                <li>
                  Prepare the required documents and verify all details before
                  payment.
                </li>
                <li>
                  Track examination notices and the institutionÃ¢â‚¬â„¢s separate
                  admission process.
                </li>
              </ol>
            </>
            <>
              <h2>Important dates</h2>
              <p>
                Only dates explicitly stated in a supported official notice
                appear as confirmed dates here.
              </p>
              {dates.length ? (
                <div className={styles.dateTable}>
                  {dates.map((event) => (
                    <div key={event.label + event.date}>
                      <strong>{event.label}</strong>
                      <span>{examDateLabel(event.date)}</span>
                      <a
                        href={event.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Official notice
                        <ArrowUpRight size={14} />
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <p className={styles.empty}>
                  No examination or application dates have been verified in our
                  structured feed for this page. Check the official schedule
                  before making plans.
                </p>
              )}
              <a
                href={data.official_url}
                className={styles.detailLink}
                target="_blank"
                rel="noopener noreferrer"
              >
                Check current official dates
                <ArrowUpRight size={17} />
              </a>
            </>
            <>
              <h2>Eligibility: what to check</h2>
              <p>{data.eligibility}</p>
              <ul className={styles.checklist}>
                <li>Your qualifying examination, year and required subjects</li>
                <li>Applicable age, attempt, marks and category rules</li>
                <li>
                  The programme and institutionÃ¢â‚¬â„¢s separate admission
                  requirements
                </li>
                <li>
                  Documents and declarations required for your application
                </li>
              </ul>
              <a
                className={styles.detailLink}
                href={data.official_url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Read the current information bulletin
                <ArrowUpRight size={17} />
              </a>
            </>
            <>
              <h2>Examination pattern</h2>
              <p>{data.pattern}</p>
              <p>
                Before preparing, confirm your paper or subject code, mode,
                language, question format, duration and marking instructions. A
                previous paper can help with practice, but the current official
                rules take priority.
              </p>
            </>
            <FaqSection faqs={page.faqs} />
          </ExamPanels>
          <LeadForm sourcePage={page.path} interest={page.heading} />
        </div>
      </>
    );
  }
  if (data?.type === "scholarship")
    return (
      <>
        <div className={styles.indexHero}>
          <div className="container">
            <Link href="/scholarships" className={styles.detailLink}>
              Scholarships & support
            </Link>
            <span className={styles.eyebrow}>{data.category}</span>
            <h1>{page.heading}</h1>
            <p>{data.description}</p>
          </div>
        </div>
        <div className={`container ${styles.articleLayout}`}>
          <article className={styles.article}>
            <h2>Who this opportunity is for</h2>
            <p>
              {data.audience}. The issuing departmentÃ¢â‚¬â„¢s current eligibility
              conditions apply.
            </p>
            <h2>Provider & support</h2>
            <p>{data.provider}</p>
            <p>
              {data.amount}. Confirm the applicable amount and renewal
              conditions in the current scheme listing.
            </p>
            <h2>Application dates</h2>
            <p>
              {data.deadline
                ? `The current source announcement lists ${examDateLabel(data.deadline)}. Recheck the portal for any extension and the separate verification deadlines.`
                : "Check the official portal for the current application window. We do not display an unverified closing date."}
            </p>
            <h2>Before you apply</h2>
            <ol className={styles.checklist}>
              <li>
                Find the exact scheme and academic year on the official portal.
              </li>
              <li>
                Check course, institution, category, income and other applicable
                conditions.
              </li>
              <li>
                Compare fresh-application, renewal and verification deadlines.
              </li>
              <li>
                Follow the official document checklist and retain your
                acknowledgement.
              </li>
            </ol>
            <FaqSection faqs={page.faqs} />
          </article>
          <aside className={styles.quickActions}>
            <h2>Check the official scheme.</h2>
            <a
              href={data.official_url}
              className="button"
              target="_blank"
              rel="noopener noreferrer"
            >
              Official scholarship portal
              <ArrowUpRight size={17} />
            </a>
            <a
              href={data.guidelines_url}
              className={styles.detailLink}
              target="_blank"
              rel="noopener noreferrer"
            >
              Background guidelines
              <ArrowUpRight size={16} />
            </a>
            <p>
              Read the current academic-year listing for the final rules. Aao
              College does not award or guarantee these scholarships.
            </p>
          </aside>
        </div>
      </>
    );
  if (data?.type === "stream") {
    const matching = new Set(data.course_paths);
    return (
      <>
        <div className={styles.indexHero}>
          <div className="container">
            <span className={styles.eyebrow}>EXPLORE YOUR SUBJECT</span>
            <h1>{page.heading}</h1>
            <p>
              Compare course guides, check your options and build a shortlist.
            </p>
          </div>
        </div>
        <div className={`container ${styles.courseGrid}`}>
          {pages
            .filter((item) => matching.has(item.path))
            .map((item) => (
              <Link key={item.path} href={item.path}>
                <BookOpen size={24} />
                <h2>{item.heading}</h2>
                <p>{item.description.slice(0, 150)}</p>
                <span>
                  Explore course
                  <ArrowUpRight size={16} />
                </span>
              </Link>
            ))}
        </div>
        <div className={`container ${styles.guideFaq}`}>
          <FaqSection faqs={page.faqs} />
        </div>
      </>
    );
  }
  const feed =
    page.path === "/entrance-exam-updates" ? await getLiveExamUpdates() : null;
  if (page.path === "/entrance-exam-updates") return <><ExamNewsroom notices={feed?.notices || []} syncedAt={feed?.syncedAt}/><div className={`container ${styles.guideFaq}`}><FaqSection faqs={page.faqs}/></div></>;
  return (
    <>
      <div className={styles.indexHero}>
        <div className="container">
          <span className={styles.eyebrow}>
            RESEARCH. COMPARE. TAKE THE NEXT STEP.
          </span>
          <h1>{page.heading}</h1>
          <p>{page.description}</p>
          {page.path === "/entrance-exams" && (
            <Link href="/entrance-exam-updates" className={styles.detailLink}>
              Read all exam updates
              <ArrowUpRight size={17} />
            </Link>
          )}
        </div>
      </div>
      {page.path === "/entrance-exams" ? (
        <ExamCards exams={catalog.exams} />
      ) : page.path === "/course-streams" ? (
        <StreamCards streams={catalog.streams} />
      ) : page.path === "/scholarships" ? (
        <ScholarshipCards scholarships={catalog.scholarships} />
      ) : (
        <div className={`container ${styles.updatesPage}`}>
          <p className={styles.disclosure}>
            Checked periodically, usually every 15 minutes.{" "}
            {feed?.syncedAt
              ? `Last successful source sync: ${new Date(feed.syncedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST.`
              : "The live feed is temporarily unavailable; any reviewed fallback notices show their original check dates."}
          </p>
          <NoticeList notices={feed?.notices || []} />
        </div>
      )}
      <div className={`container ${styles.guideFaq}`}>
        <FaqSection faqs={page.faqs} />
      </div>
    </>
  );
}
