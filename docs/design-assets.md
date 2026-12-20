# Website visual assets

The website uses the existing `nobglogo.png` AC symbol, matching the logo supplied by the owner, with a blue and green AaoCollege wordmark. CSS trims its transparent padding for the navigation lockup; the original asset is preserved.

The brand palette follows the supplied logo: blue `#2863ed` and green `#119e47`, with white, pale blue and pale green surfaces. Shared tokens live in `globals.css`. Action buttons use the darker green `#087f38` for readable white text; blue links, the blue exam strip, green notice badges and mint chapter accents carry the same palette through the public site. The wordmark uses a bold Arial/Helvetica lockup close to the supplied reference, and PWA/browser chrome uses brand blue.

Source Sans 3 (interface and body) and Libre Caslon Display (editorial headings) are self-hosted through `next/font/local`. WOFF2 files are stored in `apps/web/src/app/fonts` alongside their SIL Open Font License notices. Sources: [Source Sans 3](https://fontsource.org/fonts/source-sans-3), [Libre Caslon Display](https://fontsource.org/fonts/libre-caslon-display). The older font files remain available for rollback but are not loaded by the layout.

Photography is stored locally in `apps/web/public/images` and served responsively through Next Image. It is illustrative photography, not a claim that the pictured institutions are partners or that the pictured students are clients.

| File | Source | Subject |
| --- | --- | --- |
| `iit-roorkee-campus.webp`, `india-campus-social.jpg` | [Ayaneshu Bhardwaj / Unsplash](https://unsplash.com/photos/Acx3N9h-QXs) | James Thomason Building, IIT Roorkee, Uttarakhand |
| `campus.jpg` | [Suraj Anandan / Unsplash](https://unsplash.com/photos/Wobgby4RX38) | UPES campus, Dehradun |
| `students.jpg` | [Kiran Pokuri Photography / Pexels](https://www.pexels.com/photo/4622108/) | Students studying outdoors in India |
| `library.jpg` | [Unsplash](https://images.unsplash.com/photo-1498243691581-b145c3f54a5a) | Library shelving |

Campus and library photographs use the [Unsplash License](https://unsplash.com/license). The student photograph uses the [Pexels License](https://www.pexels.com/license/). The generic library photo is no longer used on the homepage; the opening shot, story sequence, and campus perspective now show real Indian campuses and students. Captions identify pictured campuses without implying a partnership, endorsement or admissions arrangement.

Scroll effects use GSAP and ScrollTrigger with React-scoped cleanup. Scrolling remains native. Desktop has a gradual hero pullback, independently moving headline, student-photo reveal and chapter progress line. Reduced-motion preferences disable parallax and reveals; the page also remains readable with JavaScript disabled. On smaller screens, each chapter displays its own photo instead of using the desktop sticky photo sequence; heavy parallax is disabled.

The homepage keeps server-rendered headings, crawlable image elements, descriptive image alt text, visible FAQs and internal links. Its admission checklist focuses on eligibility, recognition, complete costs, deadlines and campus life. Metadata uses an India-specific title and description, and explicit social images prevent nested metadata from dropping the parent image. See [Google's people-first guidance](https://developers.google.com/search/docs/fundamentals/creating-helpful-content) and [image SEO guidance](https://developers.google.com/search/docs/appearance/google-images). Rankings and rich-result appearances are not guaranteed.
