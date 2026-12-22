import type { ContentPage } from "./types";

export function blogSchemas(page: ContentPage, origin: string): Record<string, unknown>[] {
  const data = page.blog_profile;
  return [
    { "@context": "https://schema.org", "@type": "Article", "@id": `${origin}${page.path}#article`, headline: page.heading, description: page.description, url: `${origin}${page.path}`, mainEntityOfPage: `${origin}${page.path}`, ...(data?.image_url ? { image: [new URL(data.image_url, origin).href] } : {}), ...(data?.published_at ? { datePublished: data.published_at } : {}), author: { "@type": "Organization", name: data?.author || page.author || "Aao College editorial team", url: `${origin}/authors/aao-college-team` }, publisher: { "@id": `${origin}/#organization` } },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: origin }, { "@type": "ListItem", position: 2, name: "Journal", item: `${origin}/blog` }, { "@type": "ListItem", position: 3, name: page.heading, item: `${origin}${page.path}` }] },
  ];
}
