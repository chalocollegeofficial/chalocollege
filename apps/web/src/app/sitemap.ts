import type { MetadataRoute } from "next";
import { getPages, siteUrl } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = await getPages();
  return pages.map((page) => ({
    url: `${siteUrl}${page.path}`,
    ...(["college", "directory"].includes(page.kind) && page.updated_at
      ? { lastModified: page.updated_at }
      : page.legacy_updated_at
      ? { lastModified: page.legacy_updated_at }
      : ["exam", "scholarship", "stream"].includes(page.kind) && page.updated_at
        ? { lastModified: page.updated_at }
        : {}),
  }));
}
