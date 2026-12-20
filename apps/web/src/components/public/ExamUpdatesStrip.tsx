import {
  ArrowUpRight,
  ChevronDown,
  Newspaper,
  Pause,
  Phone,
  Play,
} from "lucide-react";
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
          Math.min(notice.headline.length, 110) +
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
          <Newspaper size={14} aria-hidden="true" /> Exam updates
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
                        href={notice.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={duplicate ? -1 : undefined}
                        aria-label={`${notice.exam}: ${notice.headline}`}
                      >
                        <span className="exam-status">
                          {examUpdateLabel(notice, now)}
                        </span>
                        <strong>{notice.exam}</strong>
                        <span>
                          {notice.headline.length > 110
                            ? `${notice.headline.slice(0, 107)}…`
                            : notice.headline}
                        </span>
                        <ArrowUpRight size={13} aria-hidden="true" />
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
                      Read the latest official NTA exam notices{" "}
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  </li>
                )}
              </ul>
            ))}
          </div>
        </div>
        <label className="exam-pause-control">
          <input
            type="checkbox"
            className="sr-only"
            aria-label="Pause scrolling exam updates"
          />
          <span className="exam-pause-icon">
            <Pause size={14} aria-hidden="true" />
          </span>
          <span className="exam-play-icon">
            <Play size={14} aria-hidden="true" />
          </span>
        </label>
        <details className="exam-updates-details">
          <summary>
            All updates <ChevronDown size={13} aria-hidden="true" />
          </summary>
          <div className="exam-updates-panel">
            <div className="exam-panel-heading">
              <strong>Exams on your radar</strong>
              <span>
                {syncedAt
                  ? "Automatically synced from official exam sources"
                  : "Official notices, important dates & next steps"}
              </span>
              {syncedAt && (
                <small>
                  Last sync:{" "}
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
                    {notice.headline}{" "}
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                  <p>{notice.detail}</p>
                  <small>
                    {notice.source} · Checked{" "}
                    <time dateTime={notice.checkedAt}>
                      {examDateLabel(notice.checkedAt)}
                    </time>
                    {notice.publishedAt && (
                      <>
                        {" "}
                        · Notice{" "}
                        <time dateTime={notice.publishedAt}>
                          {examDateLabel(notice.publishedAt)}
                        </time>
                      </>
                    )}
                    {notice.documentDate && !notice.publishedAt && (
                      <>
                        {" "}
                        · Document date{" "}
                        <time dateTime={notice.documentDate}>
                          {examDateLabel(notice.documentDate)}
                        </time>
                      </>
                    )}
                  </small>
                </li>
              ))}
            </ul>
            <a
              className="exam-official-notices"
              href="https://nta.gov.in/notices/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Latest notices from NTA{" "}
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
        </details>
        <a className="exam-strip-phone" href="tel:+917065657041">
          <Phone size={12} aria-hidden="true" /> +91 70656 57041
        </a>
      </div>
    </aside>
  );
}
