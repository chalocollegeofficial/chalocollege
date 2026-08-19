#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import {
  DEFAULT_OG_IMAGE,
  ORGANIZATION_SCHEMA,
  SERVICE_PAGE_SEO,
  SITE_NAME,
  SITE_URL,
  STATIC_PAGE_SEO,
  WEBSITE_SCHEMA,
  autoDescriptionFromText,
  pickSeoDescription,
  pickSeoTitle,
  stripHtml,
} from '../src/lib/seo.js';
import { getCourseSeoQualifier, getCourseSpecializations, hasIndexableCourseDetails } from '../src/lib/courseSeo.js';
import {
  getAllCuratedCollegeLandings,
  getLandingHeading,
} from '../src/lib/seoLandingPages.js';
import {
  getCuratedPgLocationLandings,
  getPgPath,
  isPgSeoEligible,
  parsePgArray,
} from '../src/lib/pgSeo.js';
import { TRUST_PAGE_CONTENT } from '../src/lib/trustContent.js';
import {
  createBlogSlug,
  createCollegeSlug,
  createCourseSlug,
  fetchDynamicSeoData,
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

const safeHttpUrl = (value = '') => {
  try {
    const parsed = new URL(String(value || '').trim());
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
  } catch {
    return '';
  }
};

const jsonLdText = (value) =>
  JSON.stringify(value).replace(/</g, '\\u003c').replace(/-->/g, '--\\u003e');

const routeUrl = (route) => `${SITE_URL}${route === '/' ? '/' : route}`;

const breadcrumbSchema = (items, currentRoute) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.label,
    item: routeUrl(item.href || currentRoute),
  })),
});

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
        <a href="/editorial-policy">Editorial policy</a>
        <a href="/college-data-methodology">Data methodology</a>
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
  const head = [
    `<title>${escapeHtml(page.title || SITE_NAME)}</title>`,
    description ? `<meta name="description" content="${escapeHtml(description)}" data-react-helmet="true" />` : '',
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
    `<meta property="og:image:alt" content="${escapeHtml(`${page.title || SITE_NAME} preview`)}" data-react-helmet="true" />`,
    image === DEFAULT_OG_IMAGE ? `<meta property="og:image:width" content="1200" data-react-helmet="true" />` : '',
    image === DEFAULT_OG_IMAGE ? `<meta property="og:image:height" content="630" data-react-helmet="true" />` : '',
    `<meta name="twitter:card" content="summary_large_image" data-react-helmet="true" />`,
    `<meta name="twitter:title" content="${escapeHtml(page.title || SITE_NAME)}" data-react-helmet="true" />`,
    description ? `<meta name="twitter:description" content="${escapeHtml(description)}" data-react-helmet="true" />` : '',
    `<meta name="twitter:image" content="${escapeHtml(image)}" data-react-helmet="true" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(`${page.title || SITE_NAME} preview`)}" data-react-helmet="true" />`,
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

const renderCollegeBody = (college, collegePath, courses, relatedLandings = []) => {
  const description = safeTextFromHtml(college.description);
  const brief = cleanText(college.brief_description) || collegeDescription(college);
  const facts = [
    college.city || college.state ? ['Location', [college.city, college.state].filter(Boolean).join(', ')] : null,
    college.category ? ['College type', college.category] : null,
    college.affiliation ? ['Affiliation', college.affiliation] : null,
    college.fee_range ? ['Fee range', college.fee_range] : null,
    college.ranking ? ['Ranking', college.ranking] : null,
  ].filter(Boolean);
  const sourceUrl = safeHttpUrl(college.data_source_url || college.website_url);
  const verifiedDate = college.last_verified_at
    ? new Date(college.last_verified_at).toLocaleDateString('en-IN')
    : '';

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
      ${(sourceUrl || verifiedDate) ? `<section><h2>Data source and verification</h2><p>${verifiedDate ? `Last verified ${escapeHtml(verifiedDate)}.` : ''}${sourceUrl ? ` <a href="${escapeHtml(sourceUrl)}" rel="noopener noreferrer">Review the source used for this profile</a>.` : ''} Admission, fee, affiliation, and placement details can change; confirm time-sensitive information with the institution.</p></section>` : ''}
      <section>
        <h2>Courses at ${escapeHtml(college.college_name || 'this college')}</h2>
        <p>Compare program levels, specializations, fees, duration, and available brochures.</p>
        <p><a href="${collegePath}/courses">View every course and specialization</a></p>
        ${renderLinkCards(
          courses.slice(0, 12).map((course) => ({
            href: `${collegePath}/courses/${createCourseSlug(course, course.__index)}`,
            title: `${course.name} (${getCourseSeoQualifier(course, courses)})`,
            meta: course.level ? `${course.level} program` : 'Course details',
            description: `${getCourseSpecializations(course).length} specialization${getCourseSpecializations(course).length === 1 ? '' : 's'} listed`,
          }))
        )}
      </section>
      ${relatedLandings.length ? `<section><h2>Compare with related college guides</h2>${renderLinkCards(relatedLandings.map((landing) => ({ href: landing.path, title: getLandingHeading(landing), meta: `${landing.count} colleges` })))}</section>` : ''}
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
        title: `${course.name} (${getCourseSeoQualifier(course, courses)})`,
        meta: course.level || 'Program',
        description: `${getCourseSpecializations(course).length} specialization${getCourseSpecializations(course).length === 1 ? '' : 's'}`,
      }))
    )}
  </article>`;

const renderCourseBody = (college, collegePath, course, allCourses) => {
  const specializations = getCourseSpecializations(course);
  const courseQualifier = getCourseSeoQualifier(course, allCourses);
  return `
    <article class="seo-page">
      ${renderBreadcrumbs([
        { href: '/colleges', label: 'Colleges' },
        { href: collegePath, label: college.college_name || 'College' },
        { href: `${collegePath}/courses`, label: 'Courses' },
        { label: `${course.name || 'Course'} (${courseQualifier})` },
      ])}
      <h1>${escapeHtml(course.name || 'Course')} (${escapeHtml(courseQualifier)}) at ${escapeHtml(college.college_name || 'College')}</h1>
      <p class="seo-lead">Compare the available ${escapeHtml(courseQualifier)} ${escapeHtml(course.name || 'course')} specializations at ${escapeHtml(college.college_name || 'this college')}, including published fee and duration information.</p>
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
  const sourceUrls = parseArrayField(post.source_urls).map(safeHttpUrl).filter(Boolean);
  return `
    <article class="seo-page">
      ${renderBreadcrumbs([{ href: '/blog', label: 'Blog' }, { label: post.title || 'Article' }])}
      <h1>${escapeHtml(post.title || 'Aao College article')}</h1>
      <p class="seo-meta">By ${escapeHtml(post.author || 'Aao College Editorial Team')}${post.reviewed_by ? ` · Reviewed by ${escapeHtml(post.reviewed_by)}` : ''}${post.created_at ? ` · ${escapeHtml(new Date(post.created_at).toLocaleDateString('en-IN'))}` : ''}${post.category ? ` · ${escapeHtml(post.category)}` : ''}</p>
      ${post.short_description ? `<p class="seo-lead">${escapeHtml(post.short_description)}</p>` : ''}
      <section><h2>Article</h2><p>${escapeHtml(content)}</p></section>
      ${sourceUrls.length ? `<section><h2>Sources</h2><ul>${sourceUrls.map((source) => `<li><a href="${escapeHtml(source)}" rel="noopener noreferrer">${escapeHtml(source)}</a></li>`).join('')}</ul></section>` : ''}
      <section><h2>Editorial information</h2><p><a href="/authors/aao-college-team">About the Aao College Editorial Team</a> · <a href="/editorial-policy">Read our editorial policy</a></p></section>
    </article>`;
};

const renderCollegeLandingBody = (landing, related = []) => {
  const heading = getLandingHeading(landing);
  const breadcrumbs = [
    { href: '/colleges', label: 'Colleges' },
  ];

  if (landing.type === 'city') {
    breadcrumbs.push({ label: heading });
  } else if (landing.type === 'category') {
    breadcrumbs.push({ label: landing.label });
  } else {
    breadcrumbs.push({ href: `/colleges-in/${landing.citySlug}`, label: `Colleges in ${landing.cityLabel}` });
    breadcrumbs.push({ label: landing.categoryLabel });
  }

  return `
    <article class="seo-page">
      ${renderBreadcrumbs(breadcrumbs)}
      <h1>${escapeHtml(heading)}</h1>
      <p class="seo-lead">${escapeHtml(landing.description)}</p>
      <ul class="seo-facts">
        <li><strong>Profiles:</strong> ${landing.count}</li>
        ${landing.state ? `<li><strong>State:</strong> ${escapeHtml(landing.state)}</li>` : ''}
      </ul>
      <section>
        <h2>Compare colleges using structured profile fields</h2>
        <p>This curated page uses the college and structured-course information available on Aao College. Compare course availability, fee ranges, affiliation, facilities, and placement information, then confirm current eligibility, fees, and deadlines with the institution before applying.</p>
      </section>
      ${renderLinkCards(landing.colleges.map((college) => ({
        href: `/colleges/${createCollegeSlug(college)}`,
        title: college.college_name,
        meta: [college.city, college.state, college.category].filter(Boolean).join(' · '),
        description: cleanText(college.brief_description) || collegeDescription(college),
      })))}
      <section>
        <h2>Frequently asked questions</h2>
        <h3>How many colleges are included?</h3>
        <p>${landing.count} colleges currently meet the location and course criteria for this page.</p>
        <h3>How should students shortlist them?</h3>
        <p>Compare relevant courses, total fees, affiliation, facilities, and placement context. Always verify admission-year information with an authoritative source.</p>
      </section>
      ${related.length ? `<section><h2>Related college guides</h2>${renderLinkCards(related.map((item) => ({ href: item.path, title: getLandingHeading(item), meta: `${item.count} colleges` })))}</section>` : ''}
    </article>`;
};

const renderPgBody = (pg) => {
  const facilities = parsePgArray(pg.facilities);
  const path = getPgPath(pg);
  return `
    <article class="seo-page">
      ${renderBreadcrumbs([
        { href: '/get-pg', label: 'Student PG' },
        { label: pg.pg_name || 'PG details' },
      ])}
      <h1>${escapeHtml(pg.pg_name || 'Student PG')} in ${escapeHtml(pg.location || 'India')}</h1>
      <p class="seo-lead">${escapeHtml(cleanText(pg.meta_description) || `View room types, rent range, and facilities for ${pg.pg_name || 'this student PG'} in ${pg.location || 'India'}, then send a private enquiry.`)}</p>
      <ul class="seo-facts">
        ${pg.location ? `<li><strong>Location:</strong> ${escapeHtml(pg.location)}</li>` : ''}
        ${pg.room_type ? `<li><strong>Room type:</strong> ${escapeHtml(pg.room_type)}</li>` : ''}
        ${pg.rent_range ? `<li><strong>Rent range:</strong> ${escapeHtml(pg.rent_range)}</li>` : ''}
      </ul>
      ${facilities.length ? `<section><h2>Facilities</h2><ul>${facilities.map((facility) => `<li>${escapeHtml(facility)}</li>`).join('')}</ul></section>` : ''}
      <section><h2>Before you book</h2><p>Ask about current availability, deposit, food, house rules, exact address, and a property visit. Contact information is shared privately after an enquiry; do not pay before independently checking the property and terms.</p></section>
      <p><a href="/get-pg">Compare other approved PG listings</a> · <a href="${escapeHtml(path)}">Open this PG listing</a></p>
    </article>`;
};

const renderPgLocationBody = (landing) => `
  <article class="seo-page">
    ${renderBreadcrumbs([{ href: '/get-pg', label: 'Student PG' }, { label: `PG in ${landing.label}` }])}
    <h1>Student PG in ${escapeHtml(landing.label)}</h1>
    <p class="seo-lead">${escapeHtml(landing.description)}</p>
    <section><h2>Compare approved listings</h2><p>Review room types, rent ranges, and published facilities. Availability and pricing can change, so confirm the exact address and terms and visit the property before paying.</p></section>
    ${renderLinkCards(landing.listings.map((pg) => ({
      href: getPgPath(pg),
      title: pg.pg_name || 'Student PG',
      meta: [pg.location, pg.room_type, pg.rent_range].filter(Boolean).join(' · '),
      description: cleanText(pg.meta_description),
    })))}
  </article>`;

const renderTrustBody = (page) => `
  <article class="seo-page">
    ${renderBreadcrumbs([{ label: page.heading }])}
    <h1>${escapeHtml(page.heading)}</h1>
    <p class="seo-lead">${escapeHtml(page.intro)}</p>
    <p class="seo-meta">${escapeHtml(page.updatedLabel)}</p>
    ${page.sections.map((section) => `<section><h2>${escapeHtml(section.heading)}</h2>${section.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}</section>`).join('')}
    <section><h2>Questions or corrections?</h2><p>Email <a href="mailto:info@aaocollege.com">info@aaocollege.com</a> with the affected page URL and an authoritative supporting source.</p></section>
  </article>`;

const staticPageDefinitions = (colleges, blogs, pgListings) => {
  const curatedLandings = getAllCuratedCollegeLandings(colleges);
  const guideLinks = [
    ...curatedLandings.cities,
    ...curatedLandings.categories,
  ].map((landing) => ({
    href: landing.path,
    title: getLandingHeading(landing),
    meta: `${landing.count} colleges`,
    description: landing.description,
  }));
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
  const approvedPgs = pgListings.filter(isPgSeoEligible).map((pg) => ({
    href: getPgPath(pg),
    title: pg.pg_name || 'Student PG',
    meta: [pg.location, pg.room_type, pg.rent_range].filter(Boolean).join(' · '),
    description: cleanText(pg.meta_description) || `Student accommodation${pg.location ? ` in ${pg.location}` : ''} with published room, rent, and facility details.`,
  }));

  const definitions = [
    {
      route: '/',
      seo: {
        ...STATIC_PAGE_SEO.home,
        jsonLd: [ORGANIZATION_SCHEMA, WEBSITE_SCHEMA],
      },
      body: renderStaticArticle({
        heading: 'Find the right college, course, and student accommodation',
        intro: STATIC_PAGE_SEO.home.description,
        sections: [
          { heading: 'College admission guidance', body: 'Compare colleges, courses, fees, placements, and facilities, then speak with an admission counselor for personalized support.' },
          { heading: 'Guidance beyond admission', body: 'Get course counseling, scholarship planning, education-loan assistance, mentorship, and PG or hostel discovery in one place.' },
        ],
        links: [...guideLinks, ...featuredColleges.slice(0, 6)],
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
      body: renderStaticArticle({ heading: 'Colleges in India', intro: STATIC_PAGE_SEO.colleges.description, links: [...guideLinks, ...collegeLinks] }),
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

  Object.values(TRUST_PAGE_CONTENT).forEach((page) => {
    definitions.push({
      route: page.path,
      seo: {
        title: page.title,
        description: page.description,
        canonicalPath: page.path,
        jsonLd: [
          breadcrumbSchema([
            { href: '/', label: 'Home' },
            { label: page.heading },
          ], page.path),
          page.path === '/authors/aao-college-team'
            ? {
                '@context': 'https://schema.org',
                '@type': 'Organization',
                name: 'Aao College Editorial Team',
                url: routeUrl(page.path),
                email: 'info@aaocollege.com',
                parentOrganization: {
                  '@type': 'Organization',
                  name: 'Aao College',
                  url: SITE_URL,
                },
              }
            : {
                '@context': 'https://schema.org',
                '@type': 'WebPage',
                name: page.heading,
                description: page.description,
                url: routeUrl(page.path),
                publisher: {
                  '@type': 'Organization',
                  name: 'Aao College',
                  url: SITE_URL,
                },
              },
        ],
      },
      body: renderTrustBody(page),
    });
  });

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

  const curatedCollegeLandings = getAllCuratedCollegeLandings(colleges);
  const allCollegeLandings = [
    ...curatedCollegeLandings.cities,
    ...curatedCollegeLandings.categories,
    ...curatedCollegeLandings.cityCategories,
  ];

  allCollegeLandings.forEach((landing) => {
    const heading = getLandingHeading(landing);
    const related = allCollegeLandings
      .filter((candidate) => {
        if (candidate.path === landing.path) return false;
        if (landing.type === 'city') {
          return candidate.citySlug === landing.slug || candidate.type === 'category';
        }
        if (landing.type === 'category') {
          return candidate.categoryKey === landing.key || candidate.type === 'city';
        }
        return (
          candidate.slug === landing.citySlug ||
          candidate.key === landing.categoryKey ||
          candidate.citySlug === landing.citySlug ||
          candidate.categoryKey === landing.categoryKey
        );
      })
      .slice(0, 12);
    const breadcrumbItems = [
      { href: '/', label: 'Home' },
      { href: '/colleges', label: 'Colleges' },
    ];
    if (landing.type === 'city') {
      breadcrumbItems.push({ label: heading });
    } else if (landing.type === 'category') {
      breadcrumbItems.push({ label: landing.label });
    } else {
      breadcrumbItems.push({ href: `/colleges-in/${landing.citySlug}`, label: `Colleges in ${landing.cityLabel}` });
      breadcrumbItems.push({ label: landing.categoryLabel });
    }

    addPage({
      route: landing.path,
      title: landing.title,
      description: landing.description,
      jsonLd: [
        breadcrumbSchema(breadcrumbItems, landing.path),
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: heading,
          numberOfItems: landing.count,
          itemListElement: landing.colleges.map((college, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: college.college_name,
            url: routeUrl(`/colleges/${createCollegeSlug(college)}`),
          })),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: `How many colleges are included on this ${heading} page?`,
              acceptedAnswer: { '@type': 'Answer', text: `${landing.count} colleges currently meet the criteria for this curated page.` },
            },
            {
              '@type': 'Question',
              name: 'How should students compare these colleges?',
              acceptedAnswer: { '@type': 'Answer', text: 'Compare relevant courses, total fees, affiliation, facilities, and placement context, then verify admission-year information with authoritative sources.' },
            },
          ],
        },
      ],
      body: renderCollegeLandingBody(landing, related),
    });
  });

  const pgLocationLandings = getCuratedPgLocationLandings(pgListings);
  const pgLocationsByLabel = new Map(
    pgLocationLandings.map((landing) => [landing.label.toLowerCase(), landing])
  );

  pgListings.filter(isPgSeoEligible).forEach((pg) => {
    const pgPath = getPgPath(pg);
    const images = parsePgArray(pg.images).map(safeHttpUrl).filter(Boolean);
    const facilities = parsePgArray(pg.facilities);
    const description = pickSeoDescription(
      pg.meta_description,
      `View room types, rent range, and facilities for ${pg.pg_name} in ${pg.location}, then send a private enquiry.`
    );
    const locationLanding = pgLocationsByLabel.get(String(pg.location || '').trim().toLowerCase());
    const breadcrumbItems = [
      { href: '/', label: 'Home' },
      { href: '/get-pg', label: 'Student PG' },
      ...(locationLanding ? [{ href: locationLanding.path, label: `PG in ${locationLanding.label}` }] : []),
      { label: pg.pg_name || 'PG details' },
    ];

    addPage({
      route: pgPath,
      title: pickSeoTitle(pg.meta_title, `${pg.pg_name} in ${pg.location} | Aao College`),
      description,
      image: images[0] || DEFAULT_OG_IMAGE,
      jsonLd: [
        breadcrumbSchema(breadcrumbItems, pgPath),
        {
          '@context': 'https://schema.org',
          '@type': 'Place',
          name: pg.pg_name,
          description,
          url: routeUrl(pgPath),
          ...(images.length ? { image: images } : {}),
          address: {
            '@type': 'PostalAddress',
            addressLocality: pg.location,
            addressCountry: 'IN',
          },
          amenityFeature: facilities.map((facility) => ({
            '@type': 'LocationFeatureSpecification',
            name: facility,
            value: true,
          })),
        },
      ],
      body: renderPgBody(pg),
    });
    redirects.set(`/get-pg/${pg.id}`, pgPath);
  });

  pgLocationLandings.forEach((landing) => {
    addPage({
      route: landing.path,
      title: landing.title,
      description: landing.description,
      jsonLd: [
        breadcrumbSchema([
          { href: '/', label: 'Home' },
          { href: '/get-pg', label: 'Student PG' },
          { label: `PG in ${landing.label}` },
        ], landing.path),
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: `Student PG in ${landing.label}`,
          numberOfItems: landing.count,
          itemListElement: landing.listings.map((pg, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: pg.pg_name,
            url: routeUrl(getPgPath(pg)),
          })),
        },
      ],
      body: renderPgLocationBody(landing),
    });
  });

  colleges.forEach((college) => {
    if (!college?.id || !college?.college_name) return;
    const collegeSlug = createCollegeSlug(college);
    const collegePath = `/colleges/${collegeSlug}`;
    const courses = parseArrayField(college.courses)
      .map((course, index) => ({ ...course, __index: index }))
      .filter((course) => course.name);
    const description = collegeDescription(college);
    const title = collegeTitle(college);
    const collegeImages = parseArrayField(college.images).map(safeHttpUrl).filter(Boolean);
    const collegeSourceUrl = safeHttpUrl(college.data_source_url || college.website_url);
    const relatedLandings = allCollegeLandings
      .filter((landing) => landing.colleges.some((item) => item.id === college.id))
      .slice(0, 10);
    const collegeSchema = {
      '@context': 'https://schema.org',
      '@type': 'CollegeOrUniversity',
      name: college.college_name,
      description,
      url: routeUrl(collegePath),
      ...(collegeImages.length ? { image: collegeImages } : {}),
      ...(collegeSourceUrl
        ? {
            sameAs: [collegeSourceUrl],
            subjectOf: {
              '@type': 'WebPage',
              '@id': collegeSourceUrl,
              url: collegeSourceUrl,
              name: `${college.college_name} official information source`,
            },
          }
        : {}),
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
      image: collegeImages[0] || DEFAULT_OG_IMAGE,
      jsonLd: [
        collegeSchema,
        breadcrumbSchema([
          { href: '/', label: 'Home' },
          { href: '/colleges', label: 'Colleges' },
          { label: college.college_name },
        ], collegePath),
      ],
      body: renderCollegeBody(college, collegePath, courses, relatedLandings),
    });

    addPage({
      route: `${collegePath}/courses`,
      title: `${college.college_name} Courses & Fees | Aao College`,
      description: `Explore courses and fees at ${college.college_name}. Compare program levels, specializations, duration, and available brochures.`,
      jsonLd: [
        breadcrumbSchema([
          { href: '/', label: 'Home' },
          { href: '/colleges', label: 'Colleges' },
          { href: collegePath, label: college.college_name },
          { label: 'Courses' },
        ], `${collegePath}/courses`),
        {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          name: `${college.college_name} courses`,
          itemListElement: courses.slice(0, 50).map((course, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: `${course.name} (${getCourseSeoQualifier(course, courses)})`,
            url: routeUrl(`${collegePath}/courses/${createCourseSlug(course, course.__index)}`),
          })),
        },
      ],
      body: renderCourseListBody(college, collegePath, courses),
    });

    courses.forEach((course) => {
      const coursePath = `${collegePath}/courses/${createCourseSlug(course, course.__index)}`;
      const indexable = hasIndexableCourseDetails(course);
      const courseQualifier = getCourseSeoQualifier(course, courses);
      const courseDescription = `Explore the ${courseQualifier} ${course.name} program at ${college.college_name}. Compare published specializations, fees, duration, and admission information.`;
      addPage({
        route: coursePath,
        title: `${course.name} (${courseQualifier}) at ${college.college_name} | Aao College`,
        description: courseDescription,
        noIndex: !indexable,
        jsonLd: indexable
          ? [
              breadcrumbSchema([
                { href: '/', label: 'Home' },
                { href: '/colleges', label: 'Colleges' },
                { href: collegePath, label: college.college_name },
                { href: `${collegePath}/courses`, label: 'Courses' },
                { label: `${course.name} (${courseQualifier})` },
              ], coursePath),
              {
                '@context': 'https://schema.org',
                '@type': 'Course',
                name: `${course.name} (${courseQualifier}) - ${college.college_name}`,
                description: courseDescription,
                provider: { '@type': 'CollegeOrUniversity', name: college.college_name, url: routeUrl(collegePath) },
              },
            ]
          : [],
        body: renderCourseBody(college, collegePath, course, courses),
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
    const sourceUrls = parseArrayField(post.source_urls).map(safeHttpUrl).filter(Boolean);
    const postImage = safeHttpUrl(post.image) || (
      String(post.image || '').startsWith('/') ? routeUrl(post.image) : DEFAULT_OG_IMAGE
    );
    addPage({
      route: blogPath,
      title,
      description,
      ogType: 'article',
      image: postImage,
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          description,
          author: {
            '@type': post.author ? 'Person' : 'Organization',
            name: post.author || 'Aao College Editorial Team',
            url: routeUrl('/authors/aao-college-team'),
          },
          ...(post.reviewed_by
            ? {
                editor: {
                  '@type': 'Person',
                  name: post.reviewed_by,
                  url: routeUrl('/authors/aao-college-team'),
                },
              }
            : {}),
          publisher: {
            '@type': 'Organization',
            '@id': `${SITE_URL}/#organization`,
            name: 'Aao College',
            url: SITE_URL,
            logo: {
              '@type': 'ImageObject',
              url: routeUrl('/nobglogo.png'),
            },
          },
          datePublished: post.created_at,
          dateModified: post.updated_at || post.created_at,
          mainEntityOfPage: {
            '@type': 'WebPage',
            '@id': routeUrl(blogPath),
            ...(post.reviewed_by
              ? {
                  reviewedBy: {
                    '@type': 'Person',
                    name: post.reviewed_by,
                    url: routeUrl('/authors/aao-college-team'),
                  },
                  lastReviewed: String(post.updated_at || post.created_at || '').slice(0, 10),
                }
              : {}),
          },
          image: postImage,
          ...(sourceUrls.length ? { citation: sourceUrls } : {}),
        },
        breadcrumbSchema([
          { href: '/', label: 'Home' },
          { href: '/blog', label: 'Blog' },
          { label: post.title },
        ], blogPath),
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
