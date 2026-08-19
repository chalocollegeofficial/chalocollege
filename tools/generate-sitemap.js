#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import {
  createBlogSlug,
  createCollegeSlug,
  createCourseSlug,
  fetchDynamicSeoData,
  formatDate,
  parseArrayField,
  toAbsoluteUrl,
} from './seo-utils.js';
import { hasIndexableCourseDetails } from '../src/lib/courseSeo.js';
import { getAllCuratedCollegeLandings } from '../src/lib/seoLandingPages.js';
import {
  getCuratedPgLocationLandings,
  getPgPath,
  isPgSeoEligible,
  parsePgArray,
} from '../src/lib/pgSeo.js';
import { TRUST_PAGE_CONTENT } from '../src/lib/trustContent.js';

const STATIC_URLS = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/about', changefreq: 'monthly', priority: '0.8' },
  { path: '/services', changefreq: 'weekly', priority: '0.9' },
  { path: '/services/college-search', changefreq: 'weekly', priority: '0.7' },
  { path: '/services/admission-consulting', changefreq: 'weekly', priority: '0.7' },
  { path: '/services/course-counseling', changefreq: 'weekly', priority: '0.7' },
  { path: '/services/scholarship-guidance', changefreq: 'weekly', priority: '0.7' },
  { path: '/services/entrance-exam-prep', changefreq: 'weekly', priority: '0.7' },
  { path: '/colleges', changefreq: 'weekly', priority: '0.9' },
  { path: '/blog', changefreq: 'daily', priority: '0.8' },
  { path: '/get-pg', changefreq: 'weekly', priority: '0.8' },
  { path: '/register-pg', changefreq: 'monthly', priority: '0.6' },
  { path: '/mentorship', changefreq: 'weekly', priority: '0.8' },
  { path: '/contact', changefreq: 'monthly', priority: '0.8' },
  { path: '/emi-calculator', changefreq: 'monthly', priority: '0.6' },
];

const xmlEscape = (value = '') =>
  String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const normalizeAbsoluteImageUrl = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return null;

  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.href;
  } catch {
    return null;
  }
};

const collectImageUrls = (...values) => {
  const candidates = [];

  const visit = (value) => {
    if (!value) return;
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (typeof value === 'object') {
      visit(value.url || value.src || value.image_url);
      return;
    }

    const raw = String(value).trim();
    if (!raw) return;
    if (raw.startsWith('[') || raw.startsWith('{')) {
      try {
        visit(JSON.parse(raw));
        return;
      } catch {
        // Treat malformed legacy JSON as a plain value; validation below drops it.
      }
    }
    candidates.push(raw);
  };

  values.forEach(visit);
  return Array.from(new Set(candidates.map(normalizeAbsoluteImageUrl).filter(Boolean)));
};

const getLatestLastmod = (records = []) => {
  const latest = (records || []).reduce((maximum, record) => {
    const raw = record?.updated_at || record?.created_at;
    if (!raw) return maximum;
    const timestamp = new Date(raw).getTime();
    return Number.isFinite(timestamp) ? Math.max(maximum, timestamp) : maximum;
  }, 0);

  return latest ? formatDate(new Date(latest)) || undefined : undefined;
};

const buildUrlNode = (entry) => {
  const lines = ['  <url>'];
  lines.push(`    <loc>${xmlEscape(entry.loc)}</loc>`);
  if (entry.lastmod) lines.push(`    <lastmod>${entry.lastmod}</lastmod>`);
  if (entry.changefreq) lines.push(`    <changefreq>${entry.changefreq}</changefreq>`);
  if (entry.priority) lines.push(`    <priority>${entry.priority}</priority>`);
  (entry.images || []).forEach((imageUrl) => {
    lines.push('    <image:image>');
    lines.push(`      <image:loc>${xmlEscape(imageUrl)}</image:loc>`);
    lines.push('    </image:image>');
  });
  lines.push('  </url>');
  return lines.join('\n');
};

const dedupeUrls = (urls) => {
  const map = new Map();
  urls.forEach((entry) => {
    if (!entry?.loc) return;
    map.set(entry.loc, entry);
  });
  return Array.from(map.values());
};

const main = async () => {
  const { colleges, blogs, pgListings } = await fetchDynamicSeoData({ strict: true });

  const entries = [
    ...STATIC_URLS.map((item) => ({
      loc: toAbsoluteUrl(item.path),
      changefreq: item.changefreq,
      priority: item.priority,
    })),
    ...Object.values(TRUST_PAGE_CONTENT).map((page) => ({
      loc: toAbsoluteUrl(page.path),
      changefreq: 'monthly',
      priority: page.path.startsWith('/authors/') ? '0.5' : '0.6',
    })),
  ];

  const collegeLandings = getAllCuratedCollegeLandings(colleges);
  [
    ...collegeLandings.cities,
    ...collegeLandings.categories,
    ...collegeLandings.cityCategories,
  ].forEach((landing) => {
    entries.push({
      loc: toAbsoluteUrl(landing.path),
      changefreq: 'weekly',
      priority: landing.type === 'city-category' ? '0.6' : '0.7',
      lastmod: getLatestLastmod(landing.colleges),
      images: collectImageUrls(landing.colleges.map((college) => college.images)),
    });
  });

  colleges.forEach((college) => {
    if (!college?.id) return;
    const collegeSlug = createCollegeSlug(college);
    const basePath = `/colleges/${collegeSlug}`;
    const lastmod = formatDate(college.updated_at || college.created_at) || undefined;

    entries.push({
      loc: toAbsoluteUrl(basePath),
      changefreq: 'weekly',
      priority: '0.8',
      lastmod,
      images: collectImageUrls(college.images),
    });

    entries.push({
      loc: toAbsoluteUrl(`${basePath}/courses`),
      changefreq: 'weekly',
      priority: '0.7',
      lastmod,
    });

    const courses = parseArrayField(college.courses);
    courses.forEach((course, index) => {
      if (!course?.name || !hasIndexableCourseDetails(course)) return;
      const courseSlug = createCourseSlug(course, index);
      entries.push({
        loc: toAbsoluteUrl(`${basePath}/courses/${courseSlug}`),
        changefreq: 'weekly',
        priority: '0.6',
        lastmod,
      });
    });
  });

  blogs.forEach((blog) => {
    if (!blog?.id) return;
    const slug = createBlogSlug(blog);
    entries.push({
      loc: toAbsoluteUrl(`/blog/${slug}/${blog.id}`),
      changefreq: 'weekly',
      priority: '0.7',
      lastmod: formatDate(blog.updated_at || blog.created_at) || undefined,
      images: collectImageUrls(blog.image, blog.images),
    });
  });

  pgListings.forEach((pg) => {
    if (!pg?.id || !isPgSeoEligible(pg)) return;
    entries.push({
      loc: toAbsoluteUrl(getPgPath(pg)),
      changefreq: 'weekly',
      priority: '0.7',
      lastmod: formatDate(pg.updated_at || pg.created_at) || undefined,
      images: collectImageUrls(parsePgArray(pg.images)),
    });
  });

  getCuratedPgLocationLandings(pgListings).forEach((landing) => {
    entries.push({
      loc: toAbsoluteUrl(landing.path),
      changefreq: 'weekly',
      priority: '0.6',
      lastmod: getLatestLastmod(landing.listings),
      images: collectImageUrls(landing.listings.map((pg) => parsePgArray(pg.images))),
    });
  });

  const uniqueEntries = dedupeUrls(entries).sort((a, b) => a.loc.localeCompare(b.loc));
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...uniqueEntries.map(buildUrlNode),
    '</urlset>',
    '',
  ].join('\n');

  const outputPath = path.join(process.cwd(), 'public', 'sitemap.xml');
  fs.writeFileSync(outputPath, xml, 'utf8');
  console.log(`SEO generator: sitemap updated (${uniqueEntries.length} URLs)`);
};

main().catch((error) => {
  console.error(`SEO generator: sitemap failed: ${error.message}`);
  process.exit(1);
});
