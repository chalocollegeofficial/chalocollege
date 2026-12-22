export interface ExamUpdate {
  id: string;
  exam: string;
  headline: string;
  detail: string;
  href: string;
  source: string;
  publishedAt?: string | null;
  documentDate?: string | null;
  checkedAt: string;
  expiresAt: string;
  status: "Notice" | "Upcoming";
  pagePath?: string | null;
  events?: { label: string; date: string; source_url: string }[];
}

// Reviewed against the linked official sources. Replace or retire notices
// after rechecking; a "NEW" badge never uses the site's deployment date.
export const examUpdates: readonly ExamUpdate[] = [
  {
    id: "cuet-pg-2027-advisory",
    exam: "CUET PG 2027",
    headline: "Pre-registration document advisory released",
    detail:
      "NTA advises applicants to check Aadhaar, category and disability documents before registration. Read the official advisory for identity verification instructions; application dates are still to be announced.",
    href: "https://www.nta.gov.in/exams/cuet-pg/",
    source: "National Testing Agency",
    publishedAt: "2026-12-14",
    checkedAt: "2026-12-20",
    expiresAt: "2027-01-01T00:00:00+05:30",
    status: "Notice",
  },
  {
    id: "gate-2027-paper-schedule",
    exam: "GATE 2027",
    headline: "Tentative paper schedule released",
    detail:
      "IIT Madras has published the paper-wise examination schedule. The schedule is tentative and subject to change; check your paper code on the official website.",
    href: "https://gate2027.iitm.ac.in/examination_schedule",
    source: "IIT Madras — GATE 2027",
    publishedAt: "2026-12-14",
    checkedAt: "2026-12-20",
    expiresAt: "2027-02-22T00:00:00+05:30",
    status: "Notice",
  },
  {
    id: "jee-main-2027-city-slip",
    exam: "JEE Main 2027",
    headline: "Session 1 city slip scheduled for 30 Dec",
    detail:
      "The Session 1 notice schedules city intimation for 30 December 2026 and admit cards for 13 January 2027. A scheduled release is not confirmation that downloads are open.",
    href: "https://nta.gov.in/cms/uploads/Notice_20261024220013_f4f2f65bee.pdf",
    source: "National Testing Agency — official notice",
    publishedAt: "2026-10-24",
    checkedAt: "2026-12-20",
    expiresAt: "2026-12-31T00:00:00+05:30",
    status: "Upcoming",
  },
  {
    id: "xat-2027-exam",
    exam: "XAT 2027",
    headline: "Examination on 3 Jan 2027",
    detail:
      "XLRI lists the XAT examination on 3 January 2027, from 2 pm to 5 pm. Check the official portal for your admit card and examination instructions.",
    href: "https://xatonline.in/",
    source: "XLRI — official XAT website",
    checkedAt: "2026-12-20",
    expiresAt: "2027-01-04T00:00:00+05:30",
    status: "Upcoming",
  },
];

export function getActiveExamUpdates(now = new Date()) {
  return examUpdates.filter(
    (notice) =>
      Date.parse(notice.expiresAt) > now.getTime() &&
      (!notice.publishedAt ||
        Date.parse(`${notice.publishedAt}T00:00:00+05:30`) <= now.getTime()),
  );
}

export function examUpdateLabel(notice: ExamUpdate, now: Date) {
  const age = notice.publishedAt
    ? now.getTime() - Date.parse(`${notice.publishedAt}T00:00:00+05:30`)
    : Infinity;
  return age >= 0 && age < 14 * 24 * 60 * 60 * 1000 ? "New" : notice.status;
}

export function examDateLabel(date: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(`${date}T00:00:00+05:30`));
}
