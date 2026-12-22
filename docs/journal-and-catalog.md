# Journal and catalog presentation

The public pages endpoint supplies small listing records with each college's own first database photo, city and institution type. Course data and full HTML are not included in listing responses. Capital College of Higher Education still has no photo in its source record, so its card uses an explicit empty state.

All 45 published journal articles use their existing cover images, original publication dates and author credits. Categories are grouped consistently into Admissions, Exams, Careers, College choices and Campus life. The journal has topic filters, search, a featured story and nine items per page. College cards use the same search/pagination pattern. All links remain in server-rendered HTML, and the no-JavaScript fallback displays the complete listing.

Six articles had broken former Unsplash covers (five unique URLs returned HTTP 404). Their presentation uses existing project photographs of students or library shelving, with alt text identifying these as illustrative covers. Original database records are preserved. Uploaded cover artwork is contained in its image frame so titles and graphics are not cropped.

Article pages have a dedicated cover, byline, reading-time estimate, readable content column, contents index, editorial note, sources, existing comments, FAQs and related stories. Legacy generated breadcrumbs and related-story boilerplate are removed from the article body. Existing heading-like paragraphs and bullet points are formatted into headings and lists without rewriting their factual claims. Original publication dates are retained; no recent-verification claim is added.

College profiles now use six selectable information cards instead of a horizontal anchor bar. Native radio controls and CSS select one panel at a time without changing the URL or scrolling to a distant section. The same controls work with JavaScript disabled and support keyboard arrows and visible focus. Courses, gallery and FAQs retain their existing behavior inside their respective panels.
