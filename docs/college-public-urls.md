# College URLs and student discovery

## Public URL policy

- College profiles use one root-level, name-based URL, for example `/acet-aligarh-college-of-engineering-tech`. Random import IDs and `/colleges/` are absent from canonical profile URLs.
- A stable `ContentPage.canonical_path` is separate from the original source record path. Source IDs, original bodies, photos, legacy archives, CRM attribution and existing submission references remain intact. Names are slugged once; later heading edits do not silently move a published URL. Reserved paths and collisions are checked; readable city/state qualifiers distinguish institutions.
- Original profile, course-child and UUID URLs permanently redirect to the final public path. Imported fixtures continue finding the original records on subsequent boots. Query parameters survive redirects, including pagination and campaign attribution.
- College location utilities use `/college-name/location`. `/college-name/city-name` aliases redirect to that utility. State and city collections use `/colleges-in-place`, adding the state when names collide. Collections retain matching filters and actual college counts.
- Location utilities show the available city/state, campus photo, a labelled map search, official/source links and visit-planning questions. They do not invent a street address, distance, coordinate or verified map pin. Where a full street address is unavailable, the utility is intentionally noindex; the college profile and substantive geographic collection remain the main indexed destinations.
- Public catalog/directory records, rendered body links, JSON-LD, canonical metadata, comparison links, sitemaps and llms discovery files all use public paths. Old private attribution is not rewritten.
- CMS views show the public canonical URL. Imported source record paths are read-only once a canonical URL has been assigned, preventing a later fixture import from creating a duplicate college.
- The comparison tool uses `/compare-colleges`. Its retained `/compare` source record permanently redirects to that URL; saved college selections, qualification filters and campaign parameters survive the redirect. Internal links and publication indexes use the new canonical.

## Descriptive sections and tools

| Previous URL | Canonical public URL |
| --- | --- |
| `/compare` | `/compare-colleges` |
| `/emi-calculator` | `/education-loan-emi-calculator` |
| `/results` | `/entrance-exam-results` |
| `/application-forms` | `/college-application-forms` |
| `/blog` | `/admission-guides` |
| `/get-pg` | `/student-accommodation` |
| `/register-pg` | `/list-student-accommodation` |
| `/locations` | `/college-locations` |
| `/best-colleges` | `/best-colleges-in-india` |
| `/services` | `/admission-counselling` |
| `/mentorship` | `/student-mentorship` |
| `/about` | `/about-us` |
| `/contact` | `/contact-us` |
| `/exams/updates` | `/entrance-exam-updates` |
| `/exams` | `/entrance-exams` |
| `/streams` | `/course-streams` |

Article URLs use `/admission-guides/article-title`; accommodation URLs use `/student-accommodation/property-name-in-city`. Imported UUIDs are retained as source aliases, rather than exposed in canonicals. Names are assigned once and readable numeric suffixes distinguish collisions. Existing clear `/colleges`, `/courses`, `/scholarships` and college/location URLs stay stable.

`public_url_rules.py` defines exact and prefix mappings shared by page resolution, public API links and the publication index. Future worker-created exam/year pages immediately resolve under `/entrance-exams/` without a route-sync command, frontend rebuild or deployment. Public legacy redirects resolve through the same API; private dashboard redirects remain in Next configuration. Saved query parameters survive a single permanent redirect to the final canonical URL.

## Student resources

`/student-tools` connects the existing college comparison, directory, location guides, blog, scholarships and education-loan EMI calculator. `/entrance-exam-results` filters the supported official notice feed for result/scorecard/merit-list notices, without claiming that an individual result is released. `/college-application-forms` provides official application-related notices, original form-review guidance and an interactive seven-step checklist. Checkbox progress lasts for the current visit. The tool does not collect passwords, OTPs, payments or documents, and does not submit an official application.

Header/footer and contextual links on college/blog research sections connect these resources. Visible FAQ answers remain; retired FAQPage markup is not added. Generic public guides have WebPage and breadcrumb metadata matching the visible content.

## Operation and checks

Concurrent requests share one directory-cache rebuild per Python worker. Large public listing queries are also generated one at a time per worker, without caching publication decisions. This limits simultaneous JSON allocations during crawler bursts. A local four-request cold-cache benchmark fell from 131.6 MiB to 39.5 MiB peak traced Python allocations; this is not a measurement of total production RSS. VPS memory limits remain unchanged.

Page rendering resolves redirects and missing records before fetching the complete public catalogue. Legacy URL crawls therefore do not start catalogue requests that the redirect response cannot use.

`python manage.py sync_public_routes --dry-run --output /private/path/routes.json` previews assignments inside a rolled-back transaction. The normal command runs after source imports during setup/startup and after college, article and accommodation CMS changes. It is idempotent and preserves existing editorial fields and publication choices.

Before production: test source/UUID redirects, clean canonicals, geographic filters, old/new comparison selections, review submission/visibility, preserved campaign/pagination parameters, responsive resources and complete publication reachability. After production: verify the real sitemap, key redirects and own health receipts; resubmit the updated sitemap and selected live URLs in Search Console; let the existing IndexNow service notify additions/changes/removals. Submission acknowledgement is not completed indexing or a ranking guarantee.

## Current guidance consulted

- [Google URL migrations](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes): matching permanent redirects, updated internal links/canonicals and a new sitemap; a path change on the same domain does not require the Change of Address tool.
- [Google redirect guidance](https://developers.google.com/search/docs/crawling-indexing/301-redirects): use a permanent server redirect for a permanent move.
- [Google AI optimization guide](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide): useful, accessible and indexable content remains foundational; special AI files are not a substitute for eligibility and content quality.
- [Google documentation updates](https://developers.google.com/search/updates), consulted 22 December 2026.

Google/Bing determine crawling and indexing. There is no universal service that guarantees ChatGPT or other AI engines will list llms.txt.
