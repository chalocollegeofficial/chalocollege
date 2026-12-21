# College directory research and expansion

Reviewed in the user's Chrome on 21 December 2026: CollegeChalo's home page, college listing, VIT overview, course table, fee table, Tamil Nadu state page, Chennai city page, course directory and B.Com–LLB guide, comparison workflow, student tools and news directory. These were template and information-architecture reviews, not a claim that every institution was individually reviewed.

The public listing contains 1,555 institutions across 65 pages. Its sitemap contains additional aliases and college subpages; a sitemap URL count is not an institution count. Its public robots file allows these pages and excludes APIs, authentication, dashboards and brochures. Research stays on the permitted public HTML pages.

Only factual institution identity, location, programme names, durations and reported fee amounts are collected. Editorial descriptions, FAQs, reviews, predictions, marketing claims and image files are not copied. Institution websites lose tracking query parameters. Reference checks are distinguished from official fee verification. Numeric fees must retain their period and source; missing information remains missing. Existing photographs, articles, users, leads, documents and source archives must be preserved.

Primary fee references examined:

- https://vit.ac.in/admission/ug/fee-structure
- https://www.sharda.ac.in/course-fee/
- https://www.bennett.edu.in/admission/fee-structure/
- https://www.galgotiasuniversity.edu.in/public/uploads/media/Prospectus-2026-27-Revised-New.pdf

Google's current guidance: https://developers.google.com/search/docs/fundamentals/ai-optimization-guide

Use original guidance, accessible server-rendered facts, useful location collections, accurate source dates, canonical URLs and structured data matching visible information. Location pages must contain actual matching institutions; unknown locations and empty search combinations must not become indexable doorway pages. AEO/GEO work does not establish a ranking or inclusion guarantee.

Implemented: 1,555 reference records and 29,464 programme entries. Twenty reviewed aliases preserve existing profile URLs and owned photos; eight separately reviewed location corrections fix older defaults. The combined local catalogue contains 1,593 profiles. Fee rows retain their source, period and academic year where available. Only specifically checked programme/cohort prices receive an official-source badge. Reference photos are hotlinked to a bounded image host and attributed; absent photos use an institution monogram.

Blog body links use unambiguous institution mentions, skip existing anchors and code, and are bounded to eight destinations. Related college, course, location, exam and article links follow page topics and geography. CMS college saves refresh collections and link targets; rerunning the import preserves subsequent editorial changes.

Validation: 73 backend tests and 13 browser flow/responsive tests passed. Browser coverage includes 320–1,920 px, keyboard navigation, no-JavaScript pagination, locked geographic filters, canonical/noindex handling, fee provenance, comparison and working contextual links.

## Editorial design and official campus photo follow-up

The college menu now uses distinct subject icons, bordered destination cards, separate UGC/AICTE verification resources, dated NIRF links and a six-tool planning panel. The exam notice desk includes a featured official notice, search and exam filters, source dates and source-check explanations. The journal and article mastheads use denser editorial layouts. Markdown markers in older imported articles are presented as proper headings, lists and emphasis without changing the saved article or original publication date.

Photo research audited all 594 profiles that initially had no image. Public official homepages and campus/gallery/infrastructure pages were checked, with robots restrictions, bounded requests, image-size/type checks and manual visual review. Logos, posters, stock images and images that could not be matched to the correct campus were not substituted as campus photographs. Three ambiguous records still need an official campus identity/source.

A total of 269 reviewed campus/facility photographs were approved. The original 999 profile cover URLs were independently checked and all returned HTTP 200 or 206. After the new imports, 1,268 of 1,593 published college profiles have photographs. The remaining 325 profiles are explicitly unresolved: a matching usable campus/facility photograph was not verified, rather than a claim that no image exists anywhere. Their public source and verification status are listed in [the pending-photo CSV](data/college-photos-pending.csv).

[The import manifest](data/official-campus-photo-manifest.json) records exact institution paths, source pages, source image URLs, dimensions, checksums and review status. Original galleries are preserved. New WebP image bytes are stored as public `StoredAsset` rows in the dedicated Aao College PostgreSQL database, with source credits on the college profile. Downloads and rejected candidates stay outside the Git repository. The import command validates all input before an atomic write, supports `--dry-run`, and skips profiles that already have a gallery.

Validation included 76 backend tests before the final formatting adjustment, targeted Markdown presentation tests, 14 local browser tests, and live menu/journal/news checks at 320 to 1,920 px. The live 320px check exposed a longer real notice than the test seed; grid minimum widths and headline wrapping were corrected and rechecked with the production feed. Google verification and GTM remain available. Deployment preservation checks protect existing users, leads, original assets and unrelated pages; Zennext remains outside the deployment scope.
