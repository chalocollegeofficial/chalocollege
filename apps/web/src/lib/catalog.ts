import "server-only";
import { cache } from "react";
import { permanentRedirect } from "next/navigation";
import type { ContentPage, PageSummary } from "./types";

export const siteUrl = (
  process.env.SITE_URL || "https://aaocollege.com"
).replace(/\/$/, "");
const backend = process.env.API_INTERNAL_URL || "http://127.0.0.1:8000";

async function publicRequest<T>(path: string): Promise<T | null> {
  const response = await fetch(`${backend}/api/v1/public/${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 404) return null;
  if (!response.ok)
    throw new Error("Published content is temporarily unavailable.");
  return response.json() as Promise<T>;
}

export const getPage = cache(async (path: string, query = "") => {
  const page = await publicRequest<ContentPage | { redirect_to: string }>(
    `page/?path=${encodeURIComponent(path)}`,
  );
  if (page && "redirect_to" in page) permanentRedirect(page.redirect_to + (query ? `?${query}` : ""));
  return page as ContentPage | null;
});
export const getPages = cache(
  async () => (await publicRequest<PageSummary[]>("pages/")) || [],
);

export function jsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function pageCategory(path: string) {
  if (path.endsWith("/location")) return "Campus location";
  if (["/student-tools", "/entrance-exam-results", "/college-application-forms"].includes(path)) return "Student planning";
  if (path.startsWith("/colleges")) return "College guide";
  if (path.startsWith("/admission-guides/")) return "Student resources";
  if (path.startsWith("/student-accommodation/")) return "Student accommodation";
  if (path.startsWith("/admission-counselling")) return "Admission support";
  return "Aao College";
}
