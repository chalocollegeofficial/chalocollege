# Entrance exam notice strip

The Python API automatically checks the NTA notice board, NTA notices page and IIT Madras GATE 2027 notifications every 15 minutes while the API is awake. No manual notice entry or news API key is needed. PostgreSQL stores the last successful snapshot of each source. Visible browser tabs refresh their server-rendered data every five minutes; hidden tabs do not poll.

Sources are fixed in `backend/platform_core/exam_feeds.py`. Only approved official HTTPS links are accepted. Downloads have time and size limits, and source scripts never execute. Titles and short summaries are escaped text. Source layout changes and timeouts preserve the last successful snapshot and retry on the next interval. An atomic database claim prevents concurrent workers from fetching the same source repeatedly. This task runs independently of CRM lead processing.

The public `/api/v1/public/exam-updates/` endpoint returns at most twelve notices, newest first, without duplicates or expired records. Notices normally age out after thirty days; an explicit validity date can expire them earlier. A notice title links to the issuing authority and does not imply an application window is still open. The panel displays the last successful synchronization and source check date.

`New` is shown for fourteen days from an explicit source publication date, never from the date checked or deployed. Dates inferred from document filenames are labelled "Document date" and never create a `New` badge. Tentative schedules remain tentative. If snapshots are empty or unavailable, the website temporarily uses the expiring reviewed fallbacks in `apps/web/src/lib/exam-updates.ts`, then links to official notices after those expire. Normal news updates need no deployment.

Set `EXAM_FEED_SYNC_ENABLED=true` on the API; the Render Free Blueprint enables it. The initial refresh starts on API startup and subsequent refreshes respect the saved schedule. Render Free sleeping pauses background processing, which resumes automatically when the service wakes. This does not provide continuous execution while a free instance is asleep. The NTA feeds are year-independent; the institute-specific GATE source needs replacing for later exam years.

The scrolling ticker, pause checkbox and full list work without JavaScript. Keyboard focus, hovering and opening the list pause movement. Reduced-motion visitors get a static scrollable list. JavaScript is only needed to refresh an already-open page automatically.

Reviewed on 20 December 2026:

- [CUET PG advisory, NTA](https://www.nta.gov.in/exams/cuet-pg/) — document preparation before registration; do not claim applications are open.
- [GATE notifications, IIT Madras](https://gate2027.iitm.ac.in/notifications) and [tentative paper schedule](https://gate2027.iitm.ac.in/examination_schedule) — release dated 14 December 2026.
- [JEE Main Session 1 official notice](https://nta.gov.in/cms/uploads/Notice_20261024220013_f4f2f65bee.pdf) — city intimation scheduled for 30 December 2026.
- [Official XAT website](https://xatonline.in/) — examination on 3 January 2027; do not infer admit-card availability from a tentative release date.
