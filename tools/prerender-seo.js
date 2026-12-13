#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import {
  DEFAULT_OG_IMAGE,
  INDEX_ROBOTS,
  ORGANIZATION_SCHEMA,
  SERVICE_PAGE_SEO,
  SITE_NAME,
  SITE_URL,
  STATIC_PAGE_SEO,
  WEBSITE_SCHEMA,
  autoDescriptionFromText,
  composeCourseSeoTitle,
  composeSeoTitle,
  fitSeoTitle,
  pickSeoDescription,
  pickSeoTitle,
  stripHtml,
  truncate,
} from '../src/lib/seo.js';
import {
  getCourseDataSummary,
  getCourseSeoQualifier,
  getCourseSpecializations,
} from '../src/lib/courseSeo.js';
import {
  getAllCuratedCollegeLandings,
  getLandingHeading,
} from '../src/lib/seoLandingPages.js';
import {
  getCuratedPgLocationLandings,
  getPgLocationPath,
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
        <a href="/register-pg">List your PG</a>
        <a href="/emi-calculator">Education loan EMI calculator</a>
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
  const robots = INDEX_ROBOTS;
  const canonical = page.includeCanonical === false ? '' : page.canonical || routeUrl(page.route);
  const description = cleanText(page.description);
  const image = page.image || DEFAULT_OG_IMAGE;
  const title = fitSeoTitle(page.title || SITE_NAME);
  const head = [
    `<title>${escapeHtml(title)}</title>`,
    description ? `<meta name="description" content="${escapeHtml(description)}" data-react-helmet="true" />` : '',
    `<meta name="robots" content="${robots}" data-react-helmet="true" />`,
    `<meta name="googlebot" content="${robots}" data-react-helmet="true" />`,
    `<meta name="bingbot" content="${robots}" data-react-helmet="true" />`,
    canonical ? `<link rel="canonical" href="${escapeHtml(canonical)}" data-react-helmet="true" />` : '',
    `<meta property="og:site_name" content="${SITE_NAME}" data-react-helmet="true" />`,
    `<meta property="og:type" content="${page.ogType || 'website'}" data-react-helmet="true" />`,
    `<meta property="og:title" content="${escapeHtml(title)}" data-react-helmet="true" />`,
    description ? `<meta property="og:description" content="${escapeHtml(description)}" data-react-helmet="true" />` : '',
    canonical ? `<meta property="og:url" content="${escapeHtml(canonical)}" data-react-helmet="true" />` : '',
    `<meta property="og:image" content="${escapeHtml(image)}" data-react-helmet="true" />`,
    `<meta property="og:image:alt" content="${escapeHtml(`${title} preview`)}" data-react-helmet="true" />`,
    image === DEFAULT_OG_IMAGE ? `<meta property="og:image:width" content="1200" data-react-helmet="true" />` : '',
    image === DEFAULT_OG_IMAGE ? `<meta property="og:image:height" content="630" data-react-helmet="true" />` : '',
    `<meta name="twitter:card" content="summary_large_image" data-react-helmet="true" />`,
    `<meta name="twitter:title" content="${escapeHtml(title)}" data-react-helmet="true" />`,
    description ? `<meta name="twitter:description" content="${escapeHtml(description)}" data-react-helmet="true" />` : '',
    `<meta name="twitter:image" content="${escapeHtml(image)}" data-react-helmet="true" />`,
    `<meta name="twitter:image:alt" content="${escapeHtml(`${title} preview`)}" data-react-helmet="true" />`,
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
  ).replace(/[\t ]+$/gm, '');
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
    composeSeoTitle([college.college_name || 'College', college.city || '', 'Courses & Fees'])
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

const renderCourseListBody = (college, collegePath, courses) => {
  const summaries = courses.map((course) => ({ course, summary: getCourseDataSummary(course) }));
  const levels = Array.from(new Set(courses.map((course) => cleanText(course.level)).filter(Boolean)));
  const specializationCount = summaries.reduce((total, item) => total + item.summary.specializationCount, 0);
  const feeCoverage = summaries.reduce((total, item) => total + item.summary.specializationsWithFee, 0);
  const durationCoverage = summaries.reduce((total, item) => total + item.summary.specializationsWithDuration, 0);
  const sourceUrl = safeHttpUrl(college.data_source_url || college.website_url);
  const updatedDate = college.last_verified_at || college.updated_at;

  const courseRows = summaries.map(({ course, summary }) => {
    const href = `${collegePath}/courses/${createCourseSlug(course, course.__index)}`;
    const fees = summary.fees.slice(0, 2).join(' · ') || 'Not published';
    const durations = summary.durations.slice(0, 2).join(' · ') || 'Not published';
    return `<tr>
      <td><a href="${escapeHtml(href)}">${escapeHtml(course.name)}</a></td>
      <td>${escapeHtml(getCourseSeoQualifier(course, courses))}</td>
      <td>${summary.specializationCount}</td>
      <td>${escapeHtml(fees)}</td>
      <td>${escapeHtml(durations)}</td>
    </tr>`;
  }).join('');

  return `
    <article class="seo-page">
      ${renderBreadcrumbs([
        { href: '/colleges', label: 'Colleges' },
        { href: collegePath, label: college.college_name || 'College' },
        { label: 'Courses' },
      ])}
      <h1>${escapeHtml(college.college_name || 'College')} Courses &amp; Fees</h1>
      <p class="seo-lead">Explore ${courses.length} course group${courses.length === 1 ? '' : 's'} at ${escapeHtml(college.college_name || 'this college')}${college.city ? ` in ${escapeHtml(college.city)}` : ''}, with available specialization, fee, duration, and brochure information.</p>
      <ul class="seo-facts">
        <li><strong>Course groups:</strong> ${courses.length}</li>
        <li><strong>Specializations listed:</strong> ${specializationCount}</li>
        <li><strong>Program levels:</strong> ${escapeHtml(levels.join(', ') || 'Information being updated')}</li>
      </ul>
      <section>
        <h2>Course comparison at ${escapeHtml(college.college_name || 'this college')}</h2>
        ${courses.length
          ? `<p>The table separates every published course group by level and shows the fee and duration values currently available in the college profile. Open a course to review its individual specializations.</p>
             <table class="seo-table"><thead><tr><th>Program</th><th>Level</th><th>Specializations</th><th>Published fees</th><th>Published duration</th></tr></thead><tbody>${courseRows}</tbody></table>`
          : `<p>Structured course records have not yet been added for this college. Review the <a href="${escapeHtml(collegePath)}">${escapeHtml(college.college_name || 'college')} profile</a> for available institutional information, or <a href="/contact">ask an admission counselor</a> about current programs.</p>`}
      </section>
      <section>
        <h2>Published data coverage</h2>
        <p>${feeCoverage} specialization record${feeCoverage === 1 ? '' : 's'} currently include a fee value, and ${durationCoverage} include duration information. Fees, eligibility, intake, and program structure may change by academic session, so verify time-sensitive details before applying.</p>
      </section>
      ${(sourceUrl || updatedDate) ? `<section><h2>Source and update information</h2><p>${updatedDate ? `Profile data updated ${escapeHtml(new Date(updatedDate).toLocaleDateString('en-IN'))}.` : ''}${sourceUrl ? ` <a href="${escapeHtml(sourceUrl)}" rel="noopener noreferrer">Review the institution source</a>.` : ''}</p></section>` : ''}
      <p><a href="${escapeHtml(collegePath)}">Return to the ${escapeHtml(college.college_name || 'college')} overview</a> or <a href="/colleges">compare other colleges</a>.</p>
    </article>`;
};

const renderCourseBody = (college, collegePath, course, allCourses) => {
  const summary = getCourseDataSummary(course);
  const specializations = summary.specializations;
  const courseQualifier = getCourseSeoQualifier(course, allCourses);
  const brochureUrl = safeHttpUrl(course.brochure_url);
  const sourceUrl = summary.officialUrl || safeHttpUrl(college.data_source_url || college.website_url);
  const updatedDate = summary.lastVerifiedAt || college.last_verified_at || college.updated_at;
  const currentIndex = allCourses.indexOf(course);
  const relatedCourses = allCourses.length > 1
    ? Array.from({ length: Math.min(8, allCourses.length - 1) }, (_, offset) =>
        allCourses[(currentIndex + offset + 1) % allCourses.length]
      )
    : [];
  const pathways = specializations.slice(0, 6).map((item) => item.name).filter(Boolean);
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
        ${summary.durations.length ? `<li><strong>Published duration:</strong> ${escapeHtml(summary.durations.join(', '))}</li>` : ''}
        ${summary.fees.length ? `<li><strong>Published fee values:</strong> ${summary.fees.length}</li>` : ''}
        ${college.city ? `<li><strong>Location:</strong> ${escapeHtml([college.city, college.state].filter(Boolean).join(', '))}</li>` : ''}
      </ul>
      <section>
        <h2>${escapeHtml(course.name || 'Course')} program overview</h2>
        <p>${summary.description ? escapeHtml(summary.description) : `${escapeHtml(college.college_name || 'This college')} lists this as a ${escapeHtml(courseQualifier)} program${college.city ? ` in ${escapeHtml(college.city)}` : ''}.`} ${pathways.length ? `Published study pathways include ${escapeHtml(pathways.join(', '))}${specializations.length > pathways.length ? ', and additional options' : ''}.` : 'The structured specialization list is currently being updated.'} Use the comparison below to review the information available for each pathway.</p>
      </section>
      ${(summary.eligibility || summary.entranceExams.length || summary.intake || summary.curriculum.length || summary.admissionProcess || summary.careerOpportunities.length) ? `<section>
        <h2>Verified eligibility, curriculum and outcomes</h2>
        <dl class="seo-facts">
          ${summary.eligibility ? `<div><dt><strong>Eligibility</strong></dt><dd>${escapeHtml(summary.eligibility)}</dd></div>` : ''}
          ${summary.entranceExams.length ? `<div><dt><strong>Accepted entrance exams</strong></dt><dd>${escapeHtml(summary.entranceExams.join(', '))}</dd></div>` : ''}
          ${summary.intake ? `<div><dt><strong>Published intake</strong></dt><dd>${escapeHtml(summary.intake)}</dd></div>` : ''}
          ${summary.curriculum.length ? `<div><dt><strong>Curriculum highlights</strong></dt><dd>${escapeHtml(summary.curriculum.join(', '))}</dd></div>` : ''}
          ${summary.admissionProcess ? `<div><dt><strong>Admission process</strong></dt><dd>${escapeHtml(summary.admissionProcess)}</dd></div>` : ''}
          ${summary.careerOpportunities.length ? `<div><dt><strong>Career opportunities</strong></dt><dd>${escapeHtml(summary.careerOpportunities.join(', '))}</dd></div>` : ''}
        </dl>
      </section>` : ''}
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
      ${brochureUrl ? `<section><h2>Course brochure</h2><p><a href="${escapeHtml(brochureUrl)}">Download the ${escapeHtml(course.name)} brochure</a> for the course information published by the institution.</p></section>` : ''}
      <section><h2>Data coverage and admission checks</h2><p>${summary.specializationsWithFee} of ${specializations.length} listed specialization${specializations.length === 1 ? '' : 's'} include a published fee value, while ${summary.specializationsWithDuration} include duration information. Before applying, confirm current eligibility, accepted entrance exams, intake, final fees, and important dates with the institution.</p></section>
      ${(sourceUrl || updatedDate) ? `<section><h2>Source and update information</h2><p>${updatedDate ? `Course data updated ${escapeHtml(new Date(updatedDate).toLocaleDateString('en-IN'))}.` : ''}${sourceUrl ? ` <a href="${escapeHtml(sourceUrl)}" rel="noopener noreferrer">Review the official course or institution source</a>.` : ''}</p></section>` : ''}
      ${relatedCourses.length ? `<section><h2>Other courses at ${escapeHtml(college.college_name || 'this college')}</h2>${renderLinkCards(relatedCourses.map((related) => {
        const relatedSummary = getCourseDataSummary(related);
        return {
          href: `${collegePath}/courses/${createCourseSlug(related, related.__index)}`,
          title: `${related.name} (${getCourseSeoQualifier(related, allCourses)})`,
          meta: `${relatedSummary.specializationCount} specialization${relatedSummary.specializationCount === 1 ? '' : 's'}`,
          description: [relatedSummary.durations.slice(0, 2).join(', '), relatedSummary.fees.slice(0, 1).join('')].filter(Boolean).join(' · ') || 'Open the course page for published details',
        };
      }))}</section>` : ''}
      <p><a href="${collegePath}">View the ${escapeHtml(college.college_name)} profile</a> or <a href="${collegePath}/courses">compare all courses at this college</a>.</p>
    </article>`;
};

const renderArticleText = (value) => {
  const withBreaks = String(value || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/\s*(?:p|div|section|article|h[1-6]|li|ul|ol|blockquote)\s*>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '• ');
  const blocks = withBreaks
    .split(/\n+/)
    .map((block) => safeTextFromHtml(block))
    .filter(Boolean);
  return blocks.length
    ? blocks.map((block) => `<p>${escapeHtml(block)}</p>`).join('')
    : '<p>Article details are being updated.</p>';
};

const renderBlogBody = (post, relatedPosts = []) => {
  const content = post.full_content || post.short_description;
  const sourceUrls = parseArrayField(post.source_urls).map(safeHttpUrl).filter(Boolean);
  return `
    <article class="seo-page">
      ${renderBreadcrumbs([{ href: '/blog', label: 'Blog' }, { label: post.title || 'Article' }])}
      <h1>${escapeHtml(post.title || 'Aao College article')}</h1>
      <p class="seo-meta">By ${escapeHtml(post.author || 'Aao College Editorial Team')}${post.reviewed_by ? ` · Reviewed by ${escapeHtml(post.reviewed_by)}` : ''}${post.created_at ? ` · ${escapeHtml(new Date(post.created_at).toLocaleDateString('en-IN'))}` : ''}${post.category ? ` · ${escapeHtml(post.category)}` : ''}</p>
      ${post.short_description ? `<p class="seo-lead">${escapeHtml(post.short_description)}</p>` : ''}
      <section><h2>Article</h2>${renderArticleText(content)}</section>
      ${sourceUrls.length ? `<section><h2>Sources</h2><ul>${sourceUrls.map((source) => `<li><a href="${escapeHtml(source)}" rel="noopener noreferrer">${escapeHtml(source)}</a></li>`).join('')}</ul></section>` : ''}
      <section><h2>Editorial information</h2><p><a href="/authors/aao-college-team">About the Aao College Editorial Team</a> · <a href="/editorial-policy">Read our editorial policy</a></p></section>
      ${relatedPosts.length ? `<section><h2>Related admission and career guides</h2>${renderLinkCards(relatedPosts.map((related) => ({
        href: `/blog/${createBlogSlug(related)}/${related.id}`,
        title: related.title,
        meta: [related.category, related.author].filter(Boolean).join(' · '),
        description: cleanText(related.short_description),
      })))}</section>` : ''}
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
        ...(pg.location ? [{ href: getPgLocationPath(pg.location), label: `PG in ${pg.location}` }] : []),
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

const SERVICE_PRERENDER_SECTIONS = {
  'college-search': [
    { heading: 'Build a relevant college shortlist', body: 'Start with course interest, academic profile, preferred location, budget, and campus priorities. Use these requirements to compare suitable college profiles instead of relying on a single ranking or promotional claim.' },
    { heading: 'Compare the details that matter', body: 'Review available programs, published fees, affiliation, facilities, placement context, and admission requirements. Confirm time-sensitive information with the institution before making an application or payment.' },
    { heading: 'Prepare for a counseling discussion', body: 'Keep recent academic results, entrance-exam details, preferred courses, location choices, and an estimated education budget ready. This helps the counselor explain relevant options and practical next steps.' },
  ],
  'admission-consulting': [
    { heading: 'Plan the admission timeline', body: 'Organize target colleges, application dates, entrance requirements, documents, interviews, and enrollment deadlines in one plan. Early preparation reduces avoidable form and documentation errors.' },
    { heading: 'Application and document support', body: 'Review the information required by each institution and prepare accurate academic, identity, category, and entrance-exam documents. Final admission decisions and document acceptance remain with the institution.' },
    { heading: 'Make an informed final choice', body: 'Compare the complete cost, course structure, location, institutional approvals, and published outcomes before confirming a seat. Verify the final offer and payment instructions directly with the college.' },
  ],
  'course-counseling': [
    { heading: 'Match courses with your profile', body: 'Consider academic strengths, subjects studied, interests, preferred learning style, budget, and long-term career direction. A suitable course should be realistic for the student and relevant to the intended outcome.' },
    { heading: 'Compare pathways and specializations', body: 'Review degree level, curriculum focus, duration, eligibility, entrance exams, and available specializations. Similar course names can have different structures across colleges, so compare the underlying program details.' },
    { heading: 'Plan the next academic step', body: 'Create a shortlist with primary and backup options, then note application requirements and deadlines. Confirm current eligibility and program availability with each institution before applying.' },
  ],
  'scholarship-guidance': [
    { heading: 'Identify relevant scholarship options', body: 'Review merit, need, category, institution, state, and course-specific opportunities. Eligibility, award value, renewal rules, and application dates differ, so check the official scholarship notice carefully.' },
    { heading: 'Prepare supporting documents', body: 'Common requirements can include academic records, identity documents, income or category certificates, bank details, and admission proof. Use only accurate and current documents requested by the scholarship provider.' },
    { heading: 'Track applications and deadlines', body: 'Maintain a list of submitted forms, reference numbers, correction windows, verification steps, and result dates. Scholarship approval is controlled by the relevant provider and cannot be guaranteed by a counseling platform.' },
  ],
  'entrance-exam-prep': [
    { heading: 'Understand the exam requirement', body: 'Check which entrance exams are accepted for the target course and college, along with current eligibility, pattern, syllabus, dates, and score rules. Use the official exam notice as the final authority.' },
    { heading: 'Create a practical study plan', body: 'Break the syllabus into weekly goals, schedule revision, and use timed practice to identify weak areas. The plan should reflect the student’s available time and the weight of different exam sections.' },
    { heading: 'Review progress before the exam', body: 'Analyse mock-test accuracy, speed, recurring mistakes, and topic coverage. Adjust revision priorities while keeping application, admit-card, and counseling deadlines in the same planning calendar.' },
  ],
};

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
  const collegeCourseLinks = colleges.map((college) => ({
    href: `/colleges/${createCollegeSlug(college)}/courses`,
    title: `Courses at ${college.college_name}`,
    meta: [college.city, college.state].filter(Boolean).join(' · '),
    description: 'Compare published program levels, specializations, fees, duration, and brochures.',
  }));
  const approvedPgs = pgListings.filter(isPgSeoEligible).map((pg) => ({
    href: getPgPath(pg),
    title: pg.pg_name || 'Student PG',
    meta: [pg.location, pg.room_type, pg.rent_range].filter(Boolean).join(' · '),
    description: cleanText(pg.meta_description) || `Student accommodation${pg.location ? ` in ${pg.location}` : ''} with published room, rent, and facility details.`,
  }));
  const pgLocationLinks = getCuratedPgLocationLandings(pgListings).map((landing) => ({
    href: landing.path,
    title: `Student PG in ${landing.label}`,
    meta: `${landing.count} approved listing${landing.count === 1 ? '' : 's'}`,
    description: landing.description,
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
      body: renderStaticArticle({ heading: 'Colleges in India', intro: STATIC_PAGE_SEO.colleges.description, links: [...guideLinks, ...collegeLinks, ...collegeCourseLinks] }),
    },
    {
      route: '/blog',
      seo: STATIC_PAGE_SEO.blog,
      body: renderStaticArticle({ heading: 'College admission and career articles', intro: STATIC_PAGE_SEO.blog.description, links: blogLinks }),
    },
    {
      route: '/get-pg',
      seo: STATIC_PAGE_SEO.pgListings,
      body: renderStaticArticle({
        heading: 'Find student PG and hostel options',
        intro: STATIC_PAGE_SEO.pgListings.description,
        sections: [
          { heading: 'Compare accommodation details', body: 'Review room type, published rent range, facilities, food arrangements, distance from college, deposit expectations, and house rules. Availability and pricing can change, so confirm the latest terms with the property.' },
          { heading: 'Check before paying', body: 'Ask for the exact address, visit the property when possible, review the room and common areas, and understand refund or notice terms. Independently verify the owner or operator before making a payment.' },
        ],
        links: [
          ...pgLocationLinks,
          ...approvedPgs,
          {
            href: '/register-pg',
            title: 'List your student PG or hostel',
            description: 'Submit property details for review and possible publication on Aao College.',
          },
        ],
      }),
    },
    {
      route: '/register-pg',
      seo: STATIC_PAGE_SEO.pgRegister,
      body: renderStaticArticle({ heading: 'List your student PG or hostel', intro: STATIC_PAGE_SEO.pgRegister.description, sections: [
        { heading: 'Information required for a listing', body: 'Submit the property name, location, room types, rent range, facilities, contact details, and clear property photos. Accurate details help students understand whether the accommodation matches their needs.' },
        { heading: 'Listing review', body: 'Submitted information is reviewed before it becomes visible to students. A submission does not guarantee publication, ranking, enquiries, occupancy, or verification of every claim made by the property operator.' },
        { heading: 'Keep details current', body: 'Update availability, rent, deposit, food, facility, and contact information whenever it changes. Students should receive the same terms that are presented in the active listing.' },
      ] }),
    },
    {
      route: '/mentorship',
      seo: STATIC_PAGE_SEO.mentorship,
      body: renderStaticArticle({ heading: 'Mentorship for college and career decisions', intro: STATIC_PAGE_SEO.mentorship.description, sections: [
        { heading: 'Personalized direction', body: 'Discuss college selection, applications, profile building, internships, placements, and long-term career planning. Mentoring should help the student evaluate options rather than promise a specific admission or job outcome.' },
        { heading: 'Prepare useful context', body: 'Share academic background, current course or target program, skills, interests, preferred industries, and the decision you are trying to make. Clear context helps make a mentoring conversation more practical.' },
        { heading: 'Turn discussion into action', body: 'Record the next research, learning, application, or networking steps after a session. Review progress regularly and update the plan when academic results, interests, or opportunities change.' },
      ] }),
    },
    {
      route: '/contact',
      seo: STATIC_PAGE_SEO.contact,
      body: renderStaticArticle({ heading: 'Talk to an admission counselor', intro: STATIC_PAGE_SEO.contact.description, sections: [
        { heading: 'What to share', body: 'Provide your academic profile, preferred course, entrance-exam status, location choices, budget, and the admission stage where you need help. Do not submit passwords, payment credentials, or unnecessary sensitive documents.' },
        { heading: 'What to expect', body: 'The counseling team can discuss college research, course selection, application planning, scholarship information, and next steps based on the details provided. Admission and scholarship decisions remain with the relevant institution or provider.' },
        { heading: 'Verify before making a decision', body: 'Confirm current fees, eligibility, approvals, deadlines, seat availability, and payment instructions using authoritative college or exam sources. Ask for clarification whenever published information and an offer differ.' },
      ] }),
    },
    {
      route: '/emi-calculator',
      seo: STATIC_PAGE_SEO.emi,
      body: renderStaticArticle({ heading: 'Education loan EMI calculator', intro: STATIC_PAGE_SEO.emi.description, sections: [
        { heading: 'Plan before borrowing', body: 'Estimate the monthly repayment and total interest using the intended loan amount, annual interest rate, and repayment tenure. Compare the estimate with the full education budget and a realistic future repayment capacity.' },
        { heading: 'Understand the estimate', body: 'Calculator results are illustrative and can differ from a lender’s schedule because of moratorium interest, processing charges, insurance, rate changes, rounding, or repayment structure. Review the lender’s official terms before accepting a loan.' },
        { heading: 'Compare the complete cost', body: 'Look beyond the monthly EMI and compare total interest, fees, collateral requirements, co-applicant terms, prepayment rules, and the repayment start date. Borrow only after understanding the complete obligation.' },
      ] }),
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
    const serviceKey = service.canonicalPath.split('/').filter(Boolean).pop();
    const relatedServices = Object.values(SERVICE_PAGE_SEO)
      .filter((candidate) => candidate.canonicalPath !== service.canonicalPath)
      .map((candidate) => ({
        href: candidate.canonicalPath,
        title: candidate.title.replace(' | Aao College', ''),
        description: candidate.description,
      }));
    definitions.push({
      route: service.canonicalPath,
      seo: service,
      body: renderStaticArticle({
        heading: service.title.replace(' | Aao College', ''),
        intro: service.description,
        sections: SERVICE_PRERENDER_SECTIONS[serviceKey] || [],
        links: [
          ...relatedServices,
          { href: '/colleges', title: 'Browse college profiles', description: 'Compare structured college, course, fee, and location information.' },
          { href: '/contact', title: 'Talk to a counselor', description: 'Share your profile and questions for personalized guidance.' },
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
      title: composeSeoTitle(['Courses & Fees', college.college_name]),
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
          itemListElement: courses.slice(0, 50).map((course, index) => {
            const url = routeUrl(`${collegePath}/courses/${createCourseSlug(course, course.__index)}`);
            const summary = getCourseDataSummary(course);
            const name = `${course.name} (${getCourseSeoQualifier(course, courses)})`;
            return {
              '@type': 'ListItem',
              position: index + 1,
              name,
              url,
              item: {
                '@type': 'Course',
                url,
                name,
                description: truncate(summary.description || `${course.name} course at ${college.college_name}.`, 60),
                provider: { '@type': 'CollegeOrUniversity', name: college.college_name, url: routeUrl(collegePath) },
              },
            };
          }),
        },
      ],
      body: renderCourseListBody(college, collegePath, courses),
    });

    courses.forEach((course) => {
      const coursePath = `${collegePath}/courses/${createCourseSlug(course, course.__index)}`;
      const courseQualifier = getCourseSeoQualifier(course, courses);
      const courseSummary = getCourseDataSummary(course);
      const courseDescription = pickSeoDescription(
        '',
        courseSummary.description || `Explore the ${courseQualifier} ${course.name} program at ${college.college_name}. Compare published specializations, fees, duration, and admission information.`
      );
      addPage({
        route: coursePath,
        title: composeCourseSeoTitle(course.name, courseQualifier, college.college_name),
        description: courseDescription,
        jsonLd: [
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
            description: truncate(courseSummary.description || courseDescription, 60),
            provider: {
              '@type': 'CollegeOrUniversity',
              name: college.college_name,
              url: routeUrl(collegePath),
              ...(collegeSourceUrl ? { sameAs: collegeSourceUrl } : {}),
            },
          },
        ],
        body: renderCourseBody(college, collegePath, course, courses),
      });
    });

    redirects.set(`/colleges/${college.id}`, collegePath);
    redirects.set(`/colleges/${slugify(college.college_name)}-${college.id}`, collegePath);
  });

  blogs.forEach((post, postIndex) => {
    if (!post?.id || !post?.title) return;
    const blogPath = `/blog/${createBlogSlug(post)}/${post.id}`;
    const description = pickSeoDescription(
      post.meta_description,
      autoDescriptionFromText(post.short_description, safeTextFromHtml(post.full_content), 170)
    );
    const title = pickSeoTitle(post.meta_title, composeSeoTitle([post.title, 'Aao College']));
    const sourceUrls = parseArrayField(post.source_urls).map(safeHttpUrl).filter(Boolean);
    const postImage = safeHttpUrl(post.image) || (
      String(post.image || '').startsWith('/') ? routeUrl(post.image) : DEFAULT_OG_IMAGE
    );
    const postImages = [
      postImage,
      ...parseArrayField(post.images).map(safeHttpUrl).filter(Boolean),
    ].filter((value, index, items) => value && items.indexOf(value) === index);
    const neighbours = blogs.length > 1
      ? [
          blogs[(postIndex - 1 + blogs.length) % blogs.length],
          blogs[(postIndex + 1) % blogs.length],
        ]
      : [];
    const relatedPosts = [
      ...neighbours,
      ...blogs.filter((candidate) =>
        candidate.id !== post.id &&
        post.category &&
        String(candidate.category || '').toLowerCase() === String(post.category).toLowerCase()
      ),
      ...blogs.filter((candidate) => candidate.id !== post.id),
    ].filter((candidate, index, items) =>
      items.findIndex((item) => item.id === candidate.id) === index
    ).slice(0, 6);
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
          image: postImages,
          ...(sourceUrls.length ? { citation: sourceUrls } : {}),
        },
        breadcrumbSchema([
          { href: '/', label: 'Home' },
          { href: '/blog', label: 'Blog' },
          { label: post.title },
        ], blogPath),
      ],
      body: renderBlogBody(post, relatedPosts),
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
    includeCanonical: false,
    body: '<section class="seo-page"><h1>Aao College Admin</h1><p>This area is for authorized administrators.</p></section>',
  };
  fs.writeFileSync(path.join(DIST_DIR, 'admin.html'), renderDocument(template, adminPage), 'utf8');

  const rewriteLines = [
    '# Generated by tools/prerender-seo.js. Do not edit dist/_redirects manually.',
    '/index.html / 301!',
  ];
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

  console.log(
    `SEO prerender: generated ${uniquePages.size} indexable route snapshots and ${rewriteLines.length - 1} Netlify rules`
  );
};

main().catch((error) => {
  console.error(`SEO prerender failed: ${error.message}`);
  process.exit(1);
});
