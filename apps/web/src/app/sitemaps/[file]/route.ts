import { absoluteUrl, publications, sitemapFiles, xml, xmlResponse } from "@/lib/search-discovery";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!/^(colleges|courses|locations|articles|exams|pages)-[1-9]\d*\.xml$/.test(file))
    return new Response("Sitemap not found", { status: 404 });
  const sitemap = sitemapFiles(await publications()).find(item => item.name === file);
  if (!sitemap) return new Response("Sitemap not found", { status: 404 });
  return xmlResponse(`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemap.pages.map(page => {
    const modified = page.last_modified && !Number.isNaN(Date.parse(page.last_modified))
      ? `<lastmod>${xml(page.last_modified)}</lastmod>` : "";
    return `  <url><loc>${xml(absoluteUrl(page.path))}</loc>${modified}</url>`;
  }).join("\n")}\n</urlset>`);
}
