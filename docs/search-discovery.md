# Search and AI discovery

`/sitemap.xml` is a live sitemap index. Its root-level category files (for example `/sitemap-colleges-1.xml`) cover published, indexable college profiles, courses, state/city collections, articles, exams and other public pages. A Next.js rewrite serves them through the internal `/sitemaps/[file]` handler while retaining root URL scope. Each file holds at most 10,000 URLs; new numbered files appear automatically as the catalog grows. The source uses keyset pagination without the UI listing's 5,000-record cap.

Publishing or unpublishing a page changes the next sitemap response. Official-feed exam guides use the same publication table, so newly created exam-year pages need no frontend build or manual sitemap edit. Drafts, noindex pages, private routes, redirects and query variants are excluded. A database outage returns an error rather than an empty successful sitemap. Legacy articles retain their source modification dates; fetching a sitemap does not change them. Managed official-feed pages omit optional lastmod because a feed refresh also changes source-check timestamps without necessarily changing substantive content.

`/robots.txt` advertises the sitemap and permits public crawling while excluding dashboard, authentication, API and administration routes. Robots rules are discovery instructions, not access control; private endpoints still require authorization. Existing page canonicals, noindex rules for filtered search variants, source links, breadcrumbs and visible-content structured data remain in effect.

`/llms.txt` provides a short optional overview and `/llms-full.txt` a live public link catalog with titles and descriptions. These are not full-content exports, a universal AI registration mechanism, or a substitute for readable pages. There are no standard `.geo` or `.aeo` files that guarantee inclusion in answer engines. Google does not require llms.txt for its AI search features.

Only substantive, indexable pages belong in the sitemap. Some published college records remain noindex while their data is incomplete. Do not remove that safeguard or create empty location/course pages to inflate coverage. Search engines independently decide crawling, indexing and ranking; sitemap inclusion cannot promise a first-page position.

Submit `https://aaocollege.com/sitemap.xml` in the verified Google Search Console property when account access is available. A successful sitemap fetch does not mean every URL has been indexed. Review coverage and representative college, course, location and exam URLs in URL Inspection after crawling.

References: [Google sitemap guidance](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), [Google AI search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), [OpenAI crawlers](https://developers.openai.com/api/docs/bots), [llms.txt proposal](https://llmstxt.org/).
