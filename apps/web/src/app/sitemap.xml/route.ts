import { absoluteUrl, publications, sitemapFiles, xml, xmlResponse } from "@/lib/search-discovery";

export const dynamic = "force-dynamic";

export async function GET() {
  const files = sitemapFiles(await publications());
  return xmlResponse(`<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files.map(file =>
    `  <sitemap><loc>${xml(absoluteUrl(`/sitemap-${file.name}`))}</loc></sitemap>`
  ).join("\n")}\n</sitemapindex>`);
}
