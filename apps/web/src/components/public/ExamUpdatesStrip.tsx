import Link from "next/link";
import { ArrowUpRight, ChevronDown, Newspaper } from "lucide-react";
import { examDateLabel, examUpdateLabel } from "@/lib/exam-updates";
import { getLiveExamUpdates } from "@/lib/exam-feed";
import { ExamFeedRefresh } from "./ExamFeedRefresh";
import type { CSSProperties } from "react";

export async function ExamUpdatesStrip() {
  const now = new Date();
  const { notices, syncedAt } = await getLiveExamUpdates();
  const tickerSeconds = Math.max(
    60,
    Math.ceil(
      notices.reduce(
        (total, notice) =>
          total +
          notice.exam.length +
          Math.min(notice.headline.length, 80) +
          20,
        0,
      ) / 7,
    ),
  );
  return (
    <aside className="exam-strip" aria-label="Entrance exam updates">
      <ExamFeedRefresh />
      <div className="container exam-strip-inner">
        <span className="exam-strip-label">
          <Newspaper size={16} aria-hidden="true" />
          Latest news
        </span>
        <div
          className="exam-ticker-viewport"
          role="region"
          tabIndex={0}
          aria-label="Scrolling exam headlines; focus to stop scrolling"
        >
          <div
            className="exam-ticker-track"
            style={
              { "--exam-ticker-duration": `${tickerSeconds}s` } as CSSProperties
            }
          >
            {[false, true].map((duplicate) => (
              <ul
                className="exam-ticker-items"
                key={String(duplicate)}
                aria-hidden={duplicate || undefined}
              >
                {notices.length ? (
                  notices.map((notice) => (
                    <li key={notice.id}>
                      <a
                        href={notice.pagePath || notice.href}
                        target={notice.pagePath ? undefined : "_blank"}
                        rel="noopener noreferrer"
                        tabIndex={duplicate ? -1 : undefined}
                        aria-label={`${notice.exam}: ${notice.headline}`}
                      >
                        <span className="exam-mini-mark">
                          {notice.exam.startsWith("NTA")
                            ? "NTA"
                            : notice.exam
                                .replace(/20\d{2}/g, "")
                                .replace(/\(Advanced\)/g, "Adv")
                                .trim()}
                        </span>
                        <span className="exam-news-copy">
                          <strong>
                            {notice.headline.length > 72
                              ? `${notice.headline.slice(0, 69)}…`
                              : notice.headline}
                          </strong>
                          <small>
                            <span className="exam-status">
                              {examUpdateLabel(notice, now)}
                            </span>
                            {examDateLabel(
                              notice.publishedAt ||
                                notice.documentDate ||
                                notice.checkedAt,
                            )}
                          </small>
                        </span>
                      </a>
                    </li>
                  ))
                ) : (
                  <li>
                    <a
                      href="https://nta.gov.in/notices/"
                      target="_blank"
                      rel="noopener noreferrer"
                      tabIndex={duplicate ? -1 : undefined}
                    >
                      Read the latest official NTA exam notices
                      <ArrowUpRight size={13} />
                    </a>
                  </li>
                )}
              </ul>
            ))}
          </div>
        </div>
        <details className="exam-updates-details">
          <summary>
            Quick view
            <ChevronDown size={13} />
          </summary>
          <div className="exam-updates-panel">
            <div className="exam-panel-heading">
              <strong>Exams on your radar</strong>
              <span>
                {syncedAt
                  ? "Automatically synced from official exam sources"
                  : "Reviewed notices and official examination links"}
              </span>
              {syncedAt && (
                <small>
                  Last successful sync:{" "}
                  <time dateTime={syncedAt}>
                    {new Intl.DateTimeFormat("en-IN", {
                      day: "numeric",
                      month: "short",
                      hour: "numeric",
                      minute: "2-digit",
                      timeZone: "Asia/Kolkata",
                    }).format(new Date(syncedAt))}{" "}
                    IST
                  </time>
                </small>
              )}
            </div>
            <ul>
              {notices.map((notice) => (
                <li key={notice.id}>
                  <div className="exam-notice-meta">
                    <strong>{notice.exam}</strong>
                    <span>{examUpdateLabel(notice, now)}</span>
                  </div>
                  <a
                    href={notice.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {notice.headline}
                    <ArrowUpRight size={15} />
                  </a>
                  <p>{notice.detail}</p>
                  <small>
                    {notice.source} · Checked{" "}
                    <time dateTime={notice.checkedAt}>
                      {examDateLabel(notice.checkedAt)}
                    </time>
                    {(notice.publishedAt || notice.documentDate) && (
                      <>
                        {" "}
                        · {notice.publishedAt
                          ? "Published"
                          : "Document date"}{" "}
                        <time
                          dateTime={
                            notice.publishedAt || notice.documentDate || ""
                          }
                        >
                          {examDateLabel(
                            notice.publishedAt || notice.documentDate || "",
                          )}
                        </time>
                      </>
                    )}
                  </small>
                  {notice.pagePath && (
                    <Link
                      href={notice.pagePath}
                      className="exam-official-notices"
                    >
                      Read exam guide
                      <ArrowUpRight size={14} />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <Link href="/entrance-exam-updates" className="exam-official-notices">
              View all exam updates
              <ArrowUpRight size={14} />
            </Link>
            <a
              href="https://nta.gov.in/notices/"
              target="_blank"
              rel="noopener noreferrer"
              className="exam-official-notices"
            >
              Latest notices from NTA
              <ArrowUpRight size={14} />
            </a>
          </div>
        </details>
        <Link href="/entrance-exam-updates" className="exam-strip-viewall">
          View all
          <ArrowUpRight size={16} />
        </Link>
      </div>
    </aside>
  );
}
