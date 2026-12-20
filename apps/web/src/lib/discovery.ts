import "server-only";
import { cache } from "react";
import type { ExamUpdate } from "./exam-updates";

export interface ExamProfile {
  type: "exam";
  family: string;
  year: number | null;
  name: string;
  code: string;
  category: string;
  authority: string;
  official_url: string;
  overview: string;
  eligibility: string;
  pattern: string;
  notices: ExamUpdate[];
}
export interface ScholarshipProfile {
  type: "scholarship";
  name: string;
  provider: string;
  category: string;
  audience: string;
  description: string;
  official_url: string;
  guidelines_url: string;
  amount: string;
  deadline: string | null;
  last_checked_at?: string;
}
export interface StreamProfile {
  type: "stream";
  name: string;
  code: string;
  course_paths: string[];
}
export interface DiscoveryCatalog {
  exams: {
    path: string;
    heading: string;
    description: string;
    family: string;
    year: number | null;
    code: string;
    category: string;
    official_url: string;
  }[];
  streams: {
    path: string;
    heading: string;
    description: string;
    code: string;
    count: number;
  }[];
  scholarships: (Omit<
    ScholarshipProfile,
    "type" | "name" | "guidelines_url"
  > & { path: string; heading: string; description: string })[];
}
export const getDiscoveryCatalog = cache(
  async (): Promise<DiscoveryCatalog> => {
    const backend = process.env.API_INTERNAL_URL || "http://127.0.0.1:8000";
    try {
      const response = await fetch(`${backend}/api/v1/public/discovery/`, {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) return await response.json();
    } catch {
      /* The rest of the public website remains available during a source outage. */
    }
    return { exams: [], streams: [], scholarships: [] };
  },
);

export function featuredExams(exams: DiscoveryCatalog["exams"]) {
  return Object.values(
    exams.reduce<Record<string, DiscoveryCatalog["exams"][number]>>(
      (result, exam) => {
        if (
          !result[exam.family] ||
          (exam.year || 0) > (result[exam.family].year || 0)
        )
          result[exam.family] = exam;
        return result;
      },
      {},
    ),
  );
}
