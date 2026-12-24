# SEO implementation and editorial workflow

The [22 December audit and prepared search improvements](seo-2026-12-22.md) document the current live baseline, local validation, deployment access blockers and priority indexing work. Those changes are not yet live; no new Google requests were submitted in that session.

Guidance checked on 20 December 2026 against [Google Search Central updates](https://developers.google.com/search/updates), the [SEO Starter Guide](https://developers.google.com/search/docs/fundamentals/seo-starter-guide), and [people-first content guidance](https://developers.google.com/search/docs/fundamentals/creating-helpful-content).

## Implemented

- Server-rendered public pages and metadata, including support when JavaScript is disabled.
- Original public URL paths, unique existing titles/descriptions, self-canonical URLs, Open Graph metadata, and appropriate index directives.
- A database-driven sitemap containing published, indexable pages; private dashboards, login, and API routes are excluded.
- Real HTTP 404 responses for unknown public paths.
- Visible, accessible FAQs on public content pages. Imported answers use the existing page content; the CMS supports page-specific editorial edits.
- Sanitized public content and JSON-LD escaped safely for HTML. Existing factual structured data is retained, except retired FAQPage rich-result markup.
- Internal links through college/blog/PG directories, college/course pages, location/course guides, related content, services, and trust pages. Catalog records are rendered without requiring a crawler to click a load-more button.
- SEO and content dashboards flag missing source links, editorial verification dates, FAQ content, and metadata problems. These are checks for editors, not a fabricated ranking score.
- Editing a live page records a genuine content-change time. Migration and builds do not fabricate editorial verification dates or refresh every source date.

## Content workspace categories

The SEO workspace opens on **Blogs & articles**. Colleges, courses and streams, exams and updates, locations, scholarships, accommodation, student tools, college collections, resource guides and general website pages have separate category cards with live published/draft counts. About us, Contact, the homepage and policies belong to **Website pages**. They remain available for deliberate editorial work instead of appearing in the initial blog listing. Additional content types appear under Other content; All content is an explicit selection.

The library and SEO report share server-side category, title/URL search and publication-status filters. Pagination stays within that selection. New pages use the selected category's content type; when an editor changes a page's type, the workspace moves to its resulting category after saving. Community submissions are opened separately from the page library. A missing SEO report is not displayed as successful checks.

`GET /api/v1/cms/pages/categories/` returns dynamic category counts. `category`, `status` and `q` filters work on both `/api/v1/cms/pages/` and `/api/v1/seo/report/`; the existing `kind` filter remains supported. Classification uses the stored kind, source/canonical URLs and directory purpose. An automatic exam page appears in Exams & updates on the next dashboard fetch without a frontend rebuild. Grouping does not rewrite content records or public URLs, or change editorial access permissions.

## Current FAQ guidance

Google retired FAQ rich results starting **7 May 2026** and removed their documentation in June. FAQs remain useful visible content, but adding FAQPage schema does not restore the retired feature. See the May and June entries in [Google's documentation changelog](https://developers.google.com/search/updates).

`llms.txt` is not a Google ranking requirement. Current Google guidance says it does not positively or negatively affect Search visibility; this migration focuses on accessible content, crawlable links, accurate metadata, and source quality.

## Editorial publication checklist

1. Answer the page's actual student questions. Include the details needed to make the decision; do not pad pages to a word count or repeat unrelated FAQs.
2. Check changing facts such as fees, eligibility, accreditation, admission dates, placements, and room availability against authoritative institution/property sources. Store source URLs and a real verification date.
3. Name the actual author/reviewer where applicable. Do not invent expert credentials, ratings, reviews, deadlines, or placement guarantees.
4. Keep page headings clear and factual. Use the page editor to maintain its title, description, FAQs, indexability, and publication state together.
5. Review submitted PG listings, comments, and college experiences before publication. Approved property submissions still need fact-checking and publication as a separate action.
6. Verify canonical URLs, redirects, sitemap coverage, internal links, and error statuses after deployment. Use Search Console with the organization's verified property to monitor real indexing and queries.
7. Measure Core Web Vitals on the deployed site with real traffic. Local build and responsive tests do not establish field performance or rankings.

Private dashboards and error/login pages do not receive filler FAQs. SEO changes cannot guarantee a search position. A new Google update requires review of the actual updated guidance, rather than automatically generating more page text.
