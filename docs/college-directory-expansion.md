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

A total of 438 reviewed campus/facility photographs have been imported. The original 999 profile cover URLs were independently checked and all returned HTTP 200 or 206. After the new imports, 1,437 of 1,593 published college profiles have photographs. The remaining 156 profiles are explicitly unresolved: a matching usable campus/facility photograph was not verified, rather than a claim that no image exists anywhere. Their public source and verification status are listed in [the pending-photo CSV](data/college-photos-pending.csv).

[The import manifest](data/official-campus-photo-manifest.json) records exact institution paths, source pages, source image URLs, dimensions, checksums and review status. Original galleries are preserved. New WebP image bytes are stored as public `StoredAsset` rows in the dedicated Aao College PostgreSQL database, with source credits on the college profile. Downloads and rejected candidates stay outside the Git repository. The import command validates all input before an atomic write, supports `--dry-run`, and skips profiles that already have a gallery.

Validation included 76 backend tests before the final formatting adjustment, targeted Markdown presentation tests, 14 local browser tests, and live menu/journal/news checks at 320 to 1,920 px. The live 320px check exposed a longer real notice than the test seed; grid minimum widths and headline wrapping were corrected and rechecked with the production feed. Google verification and GTM remain available. Deployment preservation checks protect existing users, leads, original assets and unrelated pages; Zennext remains outside the deployment scope.

### Additional photo batch imported on 21 December 2026

All 325 unresolved profiles were researched again using multiple candidate photographs per institution, preserving page context and DOM order. A further pass checked campus, infrastructure, library, hostel and gallery pages for 146 reachable institutions that still lacked a reviewed photo. The review excluded posters, staff portraits, stock photographs, proposed-building renders and mismatched campuses. For example, ICAT Chennai was matched to its campus-specific address, NIELIT Ropar to the facilities-page contact, and JSS Medical College's resident hostel was excluded from the separate dental-college profile.

All **143 additional reviewed photographs were imported into production** in batch `20261221-c`, bringing the official-photo manifest to 412 images and overall coverage to 1,411 of 1,593 published profiles. The [ready queue](data/official-campus-photo-ready.json) is empty. The [research status CSV](data/college-photo-research-status.csv) retains the 325-profile follow-up history: 143 imported, 64 official sources that could not be retrieved or were disallowed, and 118 profiles without a verified matching campus photo. At completion of batch c, 182 profiles remained unresolved; see the newer follow-up below for current coverage.

The batch passed the actual importer against an isolated in-memory database before deployment, including dry run, first import, byte-checksum checks, public-field preservation and an idempotent repeat import. After access was restored, a fresh AaoCollege PostgreSQL backup was created and its restore catalogue verified. The guarded live import preserved existing users, leads, assets, galleries and unrelated content; Zennext's Nginx configuration, native PostgreSQL process and website checks remained unchanged.

Live verification downloaded all 143 new image objects and matched their checksums, profile image URLs and official source credits. Five college-profile flows passed at widths from 320 to 1,440 px, covering rendered images, source credits, admission and FAQ tabs, page errors and horizontal overflow. Desktop and mobile college cards displayed the reviewed image and navigated to the matching profile. This was a photo-data import; the application release remained `b1a96e2`.


### Official publication and public-asset photo follow-up

All 182 remaining profiles received another bounded official-source pass covering public campus/gallery pages, prospectus and annual-report PDFs, and images referenced by public JavaScript applications. Embedded publication photographs were extracted for visual review, retaining the official PDF URL, page number, document checksum and image reference. Image dimensions in the manifest describe the stored WebP; larger source dimensions are retained separately where available.

Batch `20261221-d` imported **26 further reviewed campus/facility photographs**, bringing the official-photo manifest to **438** and live coverage to **1,437 of 1,593** published college profiles. All 26 live image bytes, profile URLs and official source credits passed verification. Hindu College, IIT Ropar and IIT Mandi profile flows passed at 1,440, 390 and 320 px respectively, including decoded images, photo credits, admission/FAQ panels and overflow checks. Existing galleries, accounts, roles, leads, earlier assets and unrelated public content were preserved. Zennext's configuration, database process and website checks remained unchanged.

The [pending CSV](data/college-photos-pending.csv) now contains **156 profiles** without a verified matching photo; the [ready queue](data/official-campus-photo-ready.json) is empty. These remain unresolved because official sources could not be retrieved or did not provide a photo that could confidently be matched to the listed campus. Shared university images, stock banners, proposed-building renders and images from another institution or campus were excluded. No placeholder is represented as an actual campus photograph.
