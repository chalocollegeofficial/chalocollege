#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import {
  BASE_SEO_KEYWORDS,
  DEFAULT_OG_IMAGE,
  SERVICE_PAGE_SEO,
  SITE_NAME,
  SITE_URL,
  STATIC_PAGE_SEO,
  autoDescriptionFromText,
  mergeKeywords,
  pickSeoDescription,
  pickSeoTitle,
  stripHtml,
} from '../src/lib/seo.js';
import { getCourseSpecializations, hasIndexableCourseDetails } from '../src/lib/courseSeo.js';
import {
  createBlogSlug,
  createCollegeSlug,
  createCourseSlug,
  fetchDynamicSeoData,
  isPgApproved,
  parseArrayField,
  slugify,
} from './seo-utils.js';

const DIST_DIR = path.join(process.cwd(), 'dist');
const TEMPLATE_PATH = path.join(DIST_DIR, 'index.html');

const escapeHtml = (value = '') =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const cleanText = (value = '') => String(value || '').replace(/\s+/g, ' ').trim();
const safeTextFromHtml = (value = '') => cleanText(stripHtml(value));

const jsonLdText = (value) =>
  JSON.stringify(value).replace(/</g, '\\u003c').replace(/-->/g, '--\\u003e');

const routeUrl = (route) => `${SITE_URL}${route === '/' ? '/' : route}`;

const navLinks = [
  ['/', 'Home'],
  ['/about', 'About'],
  ['/services', 'Services'],
  ['/colleges', 'Colleges'],
  ['/blog', 'Blog'],
  ['/get-pg', 'Find PG'],
  ['/mentorship', 'Mentorship'],
  ['/contact', 'Contact'],
];

const renderShell = (main) => `
  <div class="seo-prerender">
    <header class="seo-site-header">
      <a class="seo-brand" href="/" aria-label="Aao College home">Aao College</a>
      <nav aria-label="Primary navigation">
        ${navLinks.map(([href, label]) => `<a href="${href}">${escapeHtml(label)}</a>`).join('')}
      </nav>
    </header>
    <main>${main}</main>
    <footer>
      <p>College search, admission guidance, mentorship, and student accommodation support across India.</p>
      <nav aria-label="Footer navigation">
        <a href="/colleges">Browse colleges</a>
        <a href="/blog">Admission resources</a>
        <a href="/contact">Talk to a counselor</a>
      </nav>
    </footer>
  </div>`;

const renderBreadcrumbs = (items) => `
  <nav class="seo-breadcrumbs" aria-label="Breadcrumb">
    ${items
      .map((item, index) =>
        item.href
          ? `<a href="${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>${index < items.length - 1 ? '<span>/</span>' : ''}`
          : `<span aria-current="page">${escapeHtml(item.label)}</span>`
      )
      .join('')}
  </nav>`;

const renderLinkCards = (items) => `
  <div class="seo-card-grid">
    ${items
      .map(
        (item) => `<article class="seo-card">
          <h2><a href="${escapeHtml(item.href)}">${escapeHtml(item.title)}</a></h2>
          ${item.meta ? `<p class="seo-meta">${escapeHtml(item.meta)}</p>` : ''}
          ${item.description ? `<p>${escapeHtml(item.description)}</p>` : ''}
        </article>`
      )
      .join('')}
  </div>`;

const renderStaticArticle = ({ heading, intro, sections = [], links = [] }) => `
  <article class="seo-page">
    <h1>${escapeHtml(heading)}</h1>
    <p class="seo-lead">${escapeHtml(intro)}</p>
    ${sections
      .map(
        (section) => `<section>
          <h2>${escapeHtml(section.heading)}</h2>
          <p>${escapeHtml(section.body)}</p>
        </section>`
      )
      .join('')}
    ${links.length ? renderLinkCards(links) : ''}
  </article>`;

const PRERENDER_STYLE = `
  <style id="seo-prerender-styles">
    .seo-prerender{font-family:Arial,sans-serif;color:#172033;background:#fff;min-height:100vh}
    .seo-site-header,.seo-prerender footer{max-width:1180px;margin:0 auto;padding:20px 24px;display:flex;gap:24px;align-items:center;justify-content:space-between;flex-wrap:wrap}
    .seo-site-header{border-bottom:1px solid #e7eaf0}.seo-brand{font-size:24px;font-weight:700;color:#1764d8;text-decoration:none}
    .seo-prerender nav{display:flex;gap:16px;flex-wrap:wrap}.seo-prerender a{color:#1559b7}.seo-site-header nav a,.seo-prerender footer a{text-decoration:none}
    .seo-prerender main{max-width:1180px;margin:0 auto;padding:40px 24px}.seo-page>h1{font-size:38px;line-height:1.2;margin:0 0 16px}.seo-lead{font-size:19px;line-height:1.65;max-width:850px}
    .seo-page section{margin-top:32px}.seo-page h2{font-size:24px}.seo-page p,.seo-page li,.seo-page td,.seo-page th{line-height:1.65}
    .seo-card-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px;margin-top:28px}.seo-card{border:1px solid #e2e7ef;border-radius:12px;padding:18px}.seo-card h2{font-size:19px;margin:0 0 8px}.seo-meta{color:#596579;font-size:14px}
    .seo-breadcrumbs{margin-bottom:24px}.seo-breadcrumbs span{margin:0 6px}.seo-facts{display:flex;gap:18px;flex-wrap:wrap;padding:16px 0}.seo-facts li{list-style:none;background:#f3f7fd;padding:10px 14px;border-radius:8px}
    .seo-table{border-collapse:collapse;width:100%;margin-top:20px}.seo-table th,.seo-table td{border:1px solid #dfe5ee;padding:10px;text-align:left}.seo-prerender footer{border-top:1px solid #e7eaf0;color:#596579}
  </style>`;

const removeManagedHeadTags = (html) =>
  html
    .replace(/<title[^>]*>[\s\S]*?<\/title>/gi, '')
    .replace(/<meta[^>]+name=["'](?:description|keywords|robots|googlebot|bingbot|twitter:[^"']+)["'][^>]*>\s*/gi, '')
    .replace(/<meta[^>]+property=["']og:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<link[^>]+rel=["']canonical["'][^>]*>\s*/gi, '')
    .replace(/<style[^>]+id=["']seo-prerender-styles["'][^>]*>[\s\S]*?<\/style>\s*/gi, '');

const renderDocument = (template, page) => {
  const robots = page.noIndex
    ? 'noindex, follow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
  const canonical = page.includeCanonical === false ? '' : page.canonical || routeUrl(page.route);
  const description = cleanText(page.description);
  const image = page.image || DEFAULT_OG_IMAGE;
  const keywords = mergeKeywords(page.keywords || [], BASE_SEO_KEYWORDS).join(', ');
  const head = [
    `<title>${escapeHtml(page.title || SITE_NAME)}</title>`,
    description ? `<meta name="description" content="${escapeHtml(description)}" data-react-helmet="true" />` : '',
    keywords ? `<meta name="keywords" content="${escapeHtml(keywords)}" data-react-helmet="true" />` : '',
    `<meta name="robots" content="${robots}" data-react-helmet="true" />`,
    `<meta name="googlebot" content="${robots}" data-react-helmet="true" />`,
    `<meta name="bingbot" content="${robots}" data-react-helmet="true" />`,
    canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}" data-react-helmet="true" />` : '',
    `<meta property="og:site_name" content="${SITE_NAME}" data-react-helmet="true" />`,
    `<meta property="og:type" content="${page.ogType || 'website'}" data-react-helmet="true" />`,
    `<meta property="og:title" content="${escapeHtml(page.title || SITE_NAME)}" data-react-helmet="true" />`,
    description ? `<meta property="og:description" content="${escapeHtml(description)}" data-react-helmet="true" />` : '',
    canonical ? `<meta property="og:url" content="${escapeHtml(canonical)}" data-react-helmet="true" />` : '',
    `<meta property="og:image" content="${escapeHtml(image)}" data-react-helmet="true" />`,
    `<meta name="twitter:card" content="summary_large_image" data-react-helmet="true" />`,
    `<meta name="twitter:title" content="${escapeHtml(page.title || SITE_NAME)}" data-react-helmet="true" />`,
    description ? `<meta name="twitter:description" content="${escapeHtml(description)}" data-react-helmet="true" />` : '',
    `<meta name="twitter:image" content="${escapeHtml(image)}" data-react-helmet="true" />`,
    ...(page.jsonLd || []).filter(Boolean).map(
      (item) => `<script type="application/ld+json" data-react-helmet="true">${jsonLdText(item)}</script>`
    ),
    PRERENDER_STYLE,
  ]
    .filter(Boolean)
    .join('\n    ');

  const cleanTemplate = removeManagedHeadTags(template);
  const withHead = cleanTemplate.replace('</head>', `    ${head}\n</head>`);
  const rootPattern = /<div id=["']root["'][^>]*>\s*<\/div>/i;
  if (!rootPattern.test(withHead)) {
    throw new Error(`Unable to find the Vite root in ${TEMPLATE_PATH}`);
  }
  return withHead.replace(
    rootPattern,
    `<div id="root" data-prerendered="true">${renderShell(page.body)}</div>`
  );
};

const routeOutputPath = (route) => {
  if (route === '/') return TEMPLATE_PATH;
  const segments = route.split('/').filter(Boolean);
  if (segments.some((segment) => segment === '.' || segment === '..')) {
    throw new Error(`Unsafe route path: ${route}`);
  }
  return path.join(DIST_DIR, ...segments, 'index.html');
};

const collegeDescription = (college) =>
  pickSeoDescription(
    college.meta_description,
    autoDescriptionFromText(
      college.brief_description || safeTextFromHtml(college.description),
      `Learn about ${college.college_name || 'this college'}${college.city ? ` in ${college.city}` : ''}. Get details on courses, fees, placements, facilities, and admission process.`,
      170
    )
  );

const collegeTitle = (college) =>
  pickSeoTitle(
    college.meta_title,
    `${college.college_name || 'College'}${college.city ? `, ${college.city}` : ''} - Courses, Fees, Placements | Aao College`
  );

const renderCollegeBody = (college, collegePath, courses) => {
  const description = safeTextFromHtml(college.description);
  const brief = cleanText(college.brief_description) || collegeDescription(college);
  const facts = [
    college.city || college.state ? ['Location', [college.city, college.state].filter(Boolean).join(', ')] : null,
    college.category ? ['College type', college.category] : null,
    college.affiliation ? ['Affiliation', college.affiliation] : null,
    college.fee_range ? ['Fee range', college.fee_range] : null,
    college.ranking ? ['Ranking', college.ranking] : null,
  ].filter(Boolean);

  return `
    <article class="seo-page">
      ${renderBreadcrumbs([
        { href: '/colleges', label: 'Colleges' },
        { label: college.college_name || 'College' },
      ])}
      <h1>${escapeHtml(college.college_name || 'College')}</h1>
      <p class="seo-lead">${escapeHtml(brief)}</p>
      ${facts.length ? `<ul class="seo-facts">${facts.map(([label, value]) => `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</li>`).join('')}</ul>` : ''}
      ${description && description !== brief ? `<section><h2>About ${escapeHtml(college.college_name)}</h2><p>${escapeHtml(description)}</p></section>` : ''}
      <section>
        <h2>Courses at ${escapeHtml(college.college_name || 'this college')}</h2>
        <p>Compare program levels, specializations, fees, duration, and available brochures.</p>
        <p><a href="${collegePath}/courses">View every course and specialization</a></p>
        ${renderLinkCards(
          courses.slice(0, 12).map((course) => ({
            href: `${collegePath}/courses/${createCourseSlug(course, course.__index)}`,
            title: course.name,
            meta: course.level ? `${course.level} program` : 'Course details',
            description: `${getCourseSpecializations(course).length} specialization${getCourseSpecializations(course).length === 1 ? '' : 's'} listed`,
          }))
        )}
      </section>
    </article>`;
};

const renderCourseListBody = (college, collegePath, courses) => `
  <article class="seo-page">
    ${renderBreadcrumbs([
      { href: '/colleges', label: 'Colleges' },
      { href: collegePath, label: college.college_name || 'College' },
      { label: 'Courses' },
    ])}
    <h1>${escapeHtml(college.college_name || 'College')} Courses &amp; Fees</h1>
    <p class="seo-lead">Explore ${courses.length} course group${courses.length === 1 ? '' : 's'} with available specializations, fees, duration, and brochure information.</p>
    ${renderLinkCards(
      courses.map((course) => ({
        href: `${collegePath}/courses/${createCourseSlug(course, course.__index)}`,
        title: course.name,
        meta: course.level || 'Program',
        description: `${getCourseSpecializations(course).length} specialization${getCourseSpecializations(course).length === 1 ? '' : 's'}`,
      }))
    )}
  </article>`;

const renderCourseBody = (college, collegePath, course) => {
  const specializations = getCourseSpecializations(course);
  return `
    <article class="seo-page">
      ${renderBreadcrumbs([
        { href: '/colleges', label: 'Colleges' },
        { href: collegePath, label: college.college_name || 'College' },
        { href: `${collegePath}/courses`, label: 'Courses' },
        { label: course.name || 'Course' },
      ])}
      <h1>${escapeHtml(course.name || 'Course')} at ${escapeHtml(college.college_name || 'College')}</h1>
      <p class="seo-lead">Compare the available ${escapeHtml(course.name || 'course')} specializations at ${escapeHtml(college.college_name || 'this college')}, including published fee and duration information.</p>
      <ul class="seo-facts">
        ${course.level ? `<li><strong>Level:</strong> ${escapeHtml(course.level)}</li>` : ''}
        <li><strong>Specializations:</strong> ${specializations.length}</li>
        ${college.city ? `<li><strong>Location:</strong> ${escapeHtml([college.city, college.state].filter(Boolean).join(', '))}</li>` : ''}
      </ul>
      <section>
        <h2>Specializations, fees and duration</h2>
        ${
          specializations.length
            ? `<table class="seo-table"><thead><tr><th>Specialization</th><th>Fee</th><th>Duration</th></tr></thead><tbody>${specializations
                .map(
                  (specialization) => `<tr><td>${escapeHtml(specialization.name)}</td><td>${escapeHtml(specialization.fee || 'Contact college')}</td><td>${escapeHtml(specialization.duration || 'Contact college')}</td></tr>`
                )
                .join('')}</tbody></table>`
            : '<p>Detailed fee and duration information is not yet available. Review the parent course list or contact a counselor.</p>'
        }
      </section>
      <section><h2>Admission information</h2><p>Eligibility, fees, intake, and duration can change by academic session. Verify the latest details with the college before applying.</p></section>
    </article>`;
};

const renderBlogBody = (post) => {
  const content = safeTextFromHtml(post.full_content) || cleanText(post.short_description);
  return `
    <article class="seo-page">
      ${renderBreadcrumbs([{ href: '/blog', label: 'Blog' }, { label: post.title || 'Article' }])}
      <h1>${escapeHtml(post.title || 'Aao College article')}</h1>
      <p class="seo-meta">By ${escapeHtml(post.author || 'Aao College Team')}${post.created_at ? ` · ${escapeHtml(new Date(post.created_at).toLocaleDateString('en-IN'))}` : ''}${post.category ? ` · ${escapeHtml(post.category)}` : ''}</p>
      ${post.short_description ? `<p class="seo-lead">${escapeHtml(post.short_description)}</p>` : ''}
      <section><h2>Article</h2><p>${escapeHtml(content)}</p></section>
    </article>`;
};

const staticPageDefinitions = (colleges, blogs, pgListings) => {
  const featuredColleges = colleges.slice(0, 12).map((college) => ({
    href: `/colleges/${createCollegeSlug(college)}`,
    title: college.college_name,
    meta: [college.city, college.state].filter(Boolean).join(', '),
    description: cleanText(college.brief_description) || collegeDescription(college),
  }));
  const blogLinks = blogs.map((post) => ({
    href: `/blog/${createBlogSlug(post)}/${post.id}`,
    title: post.title,
    meta: [post.category, post.author].filter(Boolean).join(' · '),
    description: cleanText(post.short_description),
  }));
  const collegeLinks = colleges.map((college) => ({
    href: `/colleges/${createCollegeSlug(college)}`,
    title: college.college_name,
    meta: [college.city, college.state, college.category].filter(Boolean).join(' · '),
    description: cleanText(college.brief_description) || collegeDescription(college),
  }));
  const approvedPgs = pgListings.filter(isPgApproved).map((pg) => ({
    href: '/get-pg',
    title: pg.pg_name || 'Student PG',
    meta: [pg.location, pg.room_type, pg.rent_range].filter(Boolean).join(' · '),
    description: cleanText(pg.meta_description) || `Student accommodation${pg.location ? ` in ${pg.location}` : ''} with published room, rent, and facility details.`,
  }));

  const definitions = [
    {
      route: '/',
      seo: STATIC_PAGE_SEO.home,
      body: renderStaticArticle({
        heading: 'Find the right college, course, and student accommodation',
        intro: STATIC_PAGE_SEO.home.description,
        sections: [
          { heading: 'College admission guidance', body: 'Compare colleges, courses, fees, placements, and facilities, then speak with an admission counselor for personalized support.' },
          { heading: 'Guidance beyond admission', body: 'Get course counseling, scholarship planning, education-loan assistance, mentorship, and PG or hostel discovery in one place.' },
        ],
        links: featuredColleges,
      }),
    },
    {
      route: '/about',
      seo: STATIC_PAGE_SEO.about,
      body: renderStaticArticle({
        heading: 'About Aao College',
        intro: 'Aao College helps students make informed higher-education decisions with structured college information and personalized human guidance.',
        sections: [
          { heading: 'Our mission', body: 'We simplify college selection and admissions by bringing course, fee, placement, scholarship, and accommodation information into a student-focused platform.' },
          { heading: 'How we help', body: 'Students can research colleges independently and connect with counselors for application planning, documentation, mentorship, loans, and career direction.' },
        ],
      }),
    },
    {
      route: '/services',
      seo: STATIC_PAGE_SEO.services,
      body: renderStaticArticle({
        heading: 'College admission and student support services',
        intro: STATIC_PAGE_SEO.services.description,
        links: Object.values(SERVICE_PAGE_SEO).map((service) => ({ href: service.canonicalPath, title: service.title.replace(' | Aao College', ''), description: service.description })),
      }),
    },
    {
      route: '/colleges',
      seo: STATIC_PAGE_SEO.colleges,
      body: renderStaticArticle({ heading: 'Colleges in India', intro: STATIC_PAGE_SEO.colleges.description, links: collegeLinks }),
    },
    {
      route: '/blog',
      seo: STATIC_PAGE_SEO.blog,
      body: renderStaticArticle({ heading: 'College admission and career articles', intro: STATIC_PAGE_SEO.blog.description, links: blogLinks }),
    },
    {
      route: '/get-pg',
      seo: STATIC_PAGE_SEO.pgListings,
      body: renderStaticArticle({ heading: 'Find student PG and hostel options', intro: STATIC_PAGE_SEO.pgListings.description, links: approvedPgs }),
    },
    {
      route: '/register-pg',
      seo: STATIC_PAGE_SEO.pgRegister,
      body: renderStaticArticle({ heading: 'List your student PG or hostel', intro: STATIC_PAGE_SEO.pgRegister.description, sections: [{ heading: 'Listing review', body: 'Submit property, rent, room, facility, contact, and photo details. Listings are reviewed before they become visible to students.' }] }),
    },
    {
      route: '/mentorship',
      seo: STATIC_PAGE_SEO.mentorship,
      body: renderStaticArticle({ heading: 'Mentorship for college and career decisions', intro: STATIC_PAGE_SEO.mentorship.description, sections: [{ heading: 'Personalized direction', body: 'Discuss college selection, applications, profile building, internships, placements, and long-term career planning with experienced mentors.' }] }),
    },
    {
      route: '/contact',
      seo: STATIC_PAGE_SEO.contact,
      body: renderStaticArticle({ heading: 'Talk to an admission counselor', intro: STATIC_PAGE_SEO.contact.description, sections: [{ heading: 'What to expect', body: 'Share your academic profile, preferred course, location, and budget so the counseling team can provide relevant college and admission guidance.' }] }),
    },
    {
      route: '/emi-calculator',
      seo: STATIC_PAGE_SEO.emi,
      body: renderStaticArticle({ heading: 'Education loan EMI calculator', intro: STATIC_PAGE_SEO.emi.description, sections: [{ heading: 'Plan before borrowing', body: 'Estimate monthly repayments and total interest, then compare the result with your education budget and expected repayment capacity.' }] }),
    },
  ];

  Object.values(SERVICE_PAGE_SEO).forEach((service) => {
    definitions.push({
      route: service.canonicalPath,
      seo: service,
      body: renderStaticArticle({
        heading: service.title.replace(' | Aao College', ''),
        intro: service.description,
        sections: [
          { heading: 'Personalized student support', body: 'Recommendations are based on the student’s academic profile, course interest, preferred location, budget, and admission timeline.' },
          { heading: 'Next step', body: 'Talk to an Aao College counselor to understand the process, required documents, relevant options, and important deadlines.' },
        ],
      }),
    });
  });

  return definitions;
};

const main = async () => {
  if (!fs.existsSync(TEMPLATE_PATH)) {
    throw new Error('dist/index.html is missing. Run vite build before prerendering.');
  }

  const template = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  const { colleges, blogs, pgListings } = await fetchDynamicSeoData({ strict: true });
  const pages = [];
  const redirects = new Map();

  const addPage = (page) => {
    if (!page?.route || !page?.title || !page?.body) throw new Error('Invalid prerender page definition');
    pages.push(page);
  };

  staticPageDefinitions(colleges, blogs, pgListings).forEach(({ route, seo, body }) =>
    addPage({ route, ...seo, body })
  );

  colleges.forEach((college) => {
    if (!college?.id || !college?.college_name) return;
    const collegeSlug = createCollegeSlug(college);
    const collegePath = `/colleges/${collegeSlug}`;
    const courses = parseArrayField(college.courses)
      .map((course, index) => ({ ...course, __index: index }))
      .filter((course) => course.name);
    const description = collegeDescription(college);
    const title = collegeTitle(college);
    const collegeSchema = {
      '@context': 'https://schema.org',
      '@type': 'CollegeOrUniversity',
      name: college.college_name,
      description,
      url: routeUrl(collegePath),
      address: {
        '@type': 'PostalAddress',
        addressLocality: college.city || '',
        addressRegion: college.state || '',
        addressCountry: 'IN',
      },
    };

    addPage({
      route: collegePath,
      title,
      description,
      keywords: college.meta_keywords,
      jsonLd: [collegeSchema],
      body: renderCollegeBody(college, collegePath, courses),
    });

    addPage({
      route: `${collegePath}/courses`,
      title: `${college.college_name} Courses & Fees | Aao College`,
      description: `Explore courses and fees at ${college.college_name}. Compare program levels, specializations, duration, and available brochures.`,
      keywords: mergeKeywords(college.meta_keywords, [college.college_name, `${college.college_name} courses`, `${college.college_name} fees`]),
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: `${college.college_name} courses`,
          itemListElement: courses.slice(0, 50).map((course, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: routeUrl(`${collegePath}/courses/${createCourseSlug(course, course.__index)}`),
          })),
        },
      ],
      body: renderCourseListBody(college, collegePath, courses),
    });

    courses.forEach((course) => {
      const coursePath = `${collegePath}/courses/${createCourseSlug(course, course.__index)}`;
      const indexable = hasIndexableCourseDetails(course);
      const courseDescription = `Explore ${course.name} at ${college.college_name}. Compare published specializations, fee, duration, and admission information.`;
      addPage({
        route: coursePath,
        title: `${course.name} at ${college.college_name} | Aao College`,
        description: courseDescription,
        keywords: mergeKeywords(college.meta_keywords, [course.name, `${course.name} fees`, `${course.name} duration`, college.college_name]),
        noIndex: !indexable,
        jsonLd: indexable
          ? [
              {
                '@context': 'https://schema.org',
                '@type': 'Course',
                name: `${course.name} - ${college.college_name}`,
                description: courseDescription,
                provider: { '@type': 'CollegeOrUniversity', name: college.college_name, url: routeUrl(collegePath) },
              },
            ]
          : [],
        body: renderCourseBody(college, collegePath, course),
      });
    });

    redirects.set(`/colleges/${college.id}`, collegePath);
    redirects.set(`/colleges/${slugify(college.college_name)}-${college.id}`, collegePath);
  });

  blogs.forEach((post) => {
    if (!post?.id || !post?.title) return;
    const blogPath = `/blog/${createBlogSlug(post)}/${post.id}`;
    const description = pickSeoDescription(
      post.meta_description,
      autoDescriptionFromText(post.short_description, safeTextFromHtml(post.full_content), 170)
    );
    const title = pickSeoTitle(post.meta_title, `${post.title} - Aao College Blog`);
    addPage({
      route: blogPath,
      title,
      description,
      keywords: post.meta_keywords,
      ogType: 'article',
      image: post.image || DEFAULT_OG_IMAGE,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          description,
          author: { '@type': 'Person', name: post.author || 'Aao College Team' },
          datePublished: post.created_at,
          dateModified: post.updated_at || post.created_at,
          mainEntityOfPage: routeUrl(blogPath),
          image: post.image || DEFAULT_OG_IMAGE,
        },
      ],
      body: renderBlogBody(post),
    });
    redirects.set(`/blog/${post.id}`, blogPath);
  });

  const uniquePages = new Map(pages.map((page) => [page.route, page]));
  for (const page of uniquePages.values()) {
    const outputPath = routeOutputPath(page.route);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, renderDocument(template, page), 'utf8');
  }

  const notFoundPage = {
    route: '/404',
    title: 'Page Not Found | Aao College',
    description: 'The requested page could not be found.',
    noIndex: true,
    includeCanonical: false,
    body: renderStaticArticle({
      heading: 'Page not found',
      intro: 'The page may have moved or the address may be incorrect.',
      links: [
        { href: '/', title: 'Return to Aao College home' },
        { href: '/colleges', title: 'Browse colleges' },
        { href: '/blog', title: 'Read admission resources' },
      ],
    }),
  };
  fs.writeFileSync(path.join(DIST_DIR, '404.html'), renderDocument(template, notFoundPage), 'utf8');

  const adminPage = {
    route: '/admin',
    title: 'Aao College Admin',
    description: 'Authorized administration area.',
    noIndex: true,
    includeCanonical: false,
    body: '<section class="seo-page"><h1>Aao College Admin</h1><p>This area is for authorized administrators.</p></section>',
  };
  fs.writeFileSync(path.join(DIST_DIR, 'admin.html'), renderDocument(template, adminPage), 'utf8');

  const rewriteLines = ['# Generated by tools/prerender-seo.js. Do not edit dist/_redirects manually.'];
  for (const [from, to] of redirects) {
    if (from !== to) rewriteLines.push(`${from} ${to} 301`);
  }
  for (const page of uniquePages.values()) {
    const target = page.route === '/' ? '/index.html' : `${page.route}/index.html`;
    // Force the rewrite so Netlify serves the no-trailing-slash canonical URL
    // instead of Pretty URLs redirecting directory indexes to a trailing slash.
    if (page.route !== '/') rewriteLines.push(`${page.route} ${target} 200!`);
  }
  rewriteLines.push('/admin/* /admin.html 200!');
  rewriteLines.push('/* /404.html 404');
  fs.writeFileSync(path.join(DIST_DIR, '_redirects'), `${rewriteLines.join('\n')}\n`, 'utf8');

  const indexableCount = [...uniquePages.values()].filter((page) => !page.noIndex).length;
  const noIndexCount = [...uniquePages.values()].filter((page) => page.noIndex).length;
  console.log(
    `SEO prerender: generated ${uniquePages.size} route snapshots (${indexableCount} indexable, ${noIndexCount} noindex) and ${rewriteLines.length - 1} Netlify rules`
  );
};

main().catch((error) => {
  console.error(`SEO prerender failed: ${error.message}`);
  process.exit(1);
});
