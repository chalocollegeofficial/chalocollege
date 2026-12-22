import "server-only";
import { siteUrl } from "./catalog";

type Publication = {
  path: string;
  kind: string;
  title: string;
  heading: string;
  description: string;
  last_modified: string | null;
};
type Batch = { pages: Publication[]; next_cursor: string | null };
export const sitemapGroups = ["colleges", "courses", "locations", "articles", "exams", "pages"] as const;
export type SitemapGroup = typeof sitemapGroups[number];
export const shardSize = 10000;

export async function publications(): Promise<Publication[]> {
  const backend = process.env.API_INTERNAL_URL || "http://127.0.0.1:8000";
  const pages = new Map<string, Publication>();
  const seenCursors = new Set<string>();
  let cursor = "";
  do {
    const response = await fetch(`${backend}/api/v1/public/search-index/?after=${encodeURIComponent(cursor)}`, {
      cache: "no-store", signal: AbortSignal.timeout(15000),
    });
    // Never silently return an empty sitemap on a database/API outage.
    if (!response.ok) throw new Error("The publication index is temporarily unavailable.");
    const batch = await response.json() as Batch;
    for (const page of batch.pages) pages.set(page.path, page);
    if (batch.next_cursor !== null && (batch.next_cursor === cursor || seenCursors.has(batch.next_cursor)))
      throw new Error("The publication index did not advance.");
    if (batch.next_cursor !== null) seenCursors.add(batch.next_cursor);
    cursor = batch.next_cursor || "";
  } while (cursor);
  return [...pages.values()];
}

export function groupFor(page: Publication): SitemapGroup {
  if (page.path === "/college-locations" || page.kind === "college-location" || page.path.startsWith("/colleges-in-") || /^\/colleges\/(state|city)\//.test(page.path)) return "locations";
  if (page.path === "/courses" || page.path.startsWith("/courses/") || ["course", "course-list"].includes(page.kind)) return "courses";
  if (page.kind === "college" || page.path === "/colleges") return "colleges";
  if (page.kind === "blog" || page.path === "/admission-guides") return "articles";
  if (page.kind === "exam" || page.path === "/entrance-exams" || page.path.startsWith("/entrance-exams/")) return "exams";
  return "pages";
}

export function sitemapFiles(pages: Publication[]) {
  return sitemapGroups.flatMap(group => {
    const members = pages.filter(page => groupFor(page) === group);
    return Array.from({ length: Math.ceil(members.length / shardSize) }, (_, index) => ({
      name: `${group}-${index + 1}.xml`, pages: members.slice(index * shardSize, (index + 1) * shardSize),
    }));
  });
}

export function absoluteUrl(path: string) {
  return new URL(path, `${siteUrl}/`).href.replace(/\(/g, "%28").replace(/\)/g, "%29");
}
export function xml(value: string) {
  return value.replace(/[<>&"']/g, char => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[char]!);
}
export function xmlResponse(body: string) {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n${body}\n`, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "no-store" },
  });
}
export function textResponse(body: string) {
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}
export function markdown(value: string) {
  return value.replace(/[\r\n\t]+/g, " ").replace(/[\\[\]<>*_`#]/g, "");
}
