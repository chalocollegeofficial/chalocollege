# Website visual assets

The website uses the existing `nobglogo.png` AC symbol, matching the logo supplied by the owner, with a blue and green AaoCollege wordmark. CSS trims its transparent padding for the navigation lockup; the original asset is preserved.

Public Sans (interface and body) and Newsreader (editorial headings) are self-hosted through `next/font/local`. Latin variable WOFF2 files are stored in `apps/web/src/app/fonts` alongside their SIL Open Font License notices. Sources: [Public Sans](https://fontsource.org/fonts/public-sans), [Newsreader](https://fontsource.org/fonts/newsreader).

Photography is stored locally in `apps/web/public/images` and served responsively through Next Image. It is illustrative photography, not a claim that the pictured institutions are partners or that the pictured students are clients.

| File | Source | Subject |
| --- | --- | --- |
| `campus.jpg` | [Suraj Anandan / Unsplash](https://unsplash.com/photos/Wobgby4RX38) | UPES campus, Dehradun |
| `students.jpg` | [Kiran Pokuri Photography / Pexels](https://www.pexels.com/photo/4622108/) | Students studying outdoors in India |
| `library.jpg` | [Unsplash](https://images.unsplash.com/photo-1498243691581-b145c3f54a5a) | Library shelving |

Campus and library photographs use the [Unsplash License](https://unsplash.com/license). The student photograph uses the [Pexels License](https://www.pexels.com/license/).

Scroll effects use GSAP and ScrollTrigger with React-scoped cleanup. Scrolling remains native. Reduced-motion preferences disable parallax and reveals; the page also remains readable with JavaScript disabled. On smaller screens, each chapter displays its own photo instead of using the desktop sticky photo sequence.
