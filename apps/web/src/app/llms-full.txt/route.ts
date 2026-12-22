import { absoluteUrl, groupFor, markdown, publications, sitemapGroups, textResponse } from "@/lib/search-discovery";

export const dynamic = "force-dynamic";

export async function GET() {
  const pages = await publications();
  return textResponse(`# Aao College public link catalog\n\nPublished, indexable pages only. This is a link catalog, not full page content. Read each linked page and its official sources before citing fees, dates or eligibility.\n\n${sitemapGroups.map(group =>
    `## ${group}\n\n${pages.filter(page => groupFor(page) === group).map(page =>
      `- [${markdown(page.heading || page.title)}](${absoluteUrl(page.path)}): ${markdown(page.description)}`
    ).join("\n")}`
  ).join("\n\n")}\n`);
}
