#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { SITE_URL } from './seo-utils.js';

const PUBLIC_DIR = path.join(process.cwd(), 'public');
const DIST_DIR = path.join(process.cwd(), 'dist');
const SITEMAP_INDEX = path.join(PUBLIC_DIR, 'sitemap.xml');

const decodeXml = (value = '') => String(value)
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>');

const decodeHtml = (value = '') => decodeXml(value)
  .replace(/&#39;|&#x27;/gi, "'")
  .replace(/&nbsp;/gi, ' ')
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)));

const extractLocs = (xml = '') =>
  [...String(xml).matchAll(/<loc>([\s\S]*?)<\/loc>/g)].map((match) => decodeXml(match[1].trim()));

const outputPathForUrl = (urlString) => {
  const url = new URL(urlString);
  if (url.pathname === '/') return path.join(DIST_DIR, 'index.html');
  const segments = url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  return path.join(DIST_DIR, ...segments, 'index.html');
};

const getAttribute = (html, tagPattern, attribute) => {
  const tag = String(html).match(tagPattern)?.[0] || '';
  return tag.match(new RegExp(`${attribute}=["']([^"']+)["']`, 'i'))?.[1] || '';
};

const canonicalPath = (value) => {
  try {
    const parsed = new URL(value, SITE_URL);
    if (parsed.origin !== SITE_URL) return '';
    return parsed.pathname.replace(/\/$/, '') || '/';
  } catch {
    return '';
  }
};

const schemaTypes = (node) => {
  const type = node?.['@type'];
  return Array.isArray(type) ? type : [type].filter(Boolean);
};

const validateStructuredData = (node, pageUrl, errors) => {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    node.forEach((item) => validateStructuredData(item, pageUrl, errors));
    return;
  }

  const types = schemaTypes(node);
  if (types.includes('Course')) {
    if (!String(node.name || '').trim()) errors.push(`Course schema missing name: ${pageUrl}`);
    if (!String(node.description || '').trim()) errors.push(`Course schema missing description: ${pageUrl}`);
    if (String(node.description || '').length > 60) errors.push(`Course schema description exceeds 60 characters: ${pageUrl}`);
    if (!String(node.provider?.name || '').trim()) errors.push(`Course schema missing provider: ${pageUrl}`);
  }

  if (types.includes('Article')) {
    if (!String(node.headline || '').trim()) errors.push(`Article schema missing headline: ${pageUrl}`);
    if (!String(node.author?.name || '').trim()) errors.push(`Article schema missing author: ${pageUrl}`);
    if (!node.datePublished || !node.dateModified) errors.push(`Article schema missing publish/modified date: ${pageUrl}`);
    if (!node.image || (Array.isArray(node.image) && node.image.length === 0)) errors.push(`Article schema missing image: ${pageUrl}`);
  }

  if (types.includes('ItemList')) {
    for (const listItem of node.itemListElement || []) {
      const courseItem = schemaTypes(listItem?.item).includes('Course');
      if (courseItem && !String(listItem.url || listItem.item?.url || '').trim()) {
        errors.push(`Course ItemList entry missing URL: ${pageUrl}`);
      }
    }
  }

  Object.values(node).forEach((value) => validateStructuredData(value, pageUrl, errors));
};

const main = () => {
  if (!fs.existsSync(SITEMAP_INDEX)) throw new Error('public/sitemap.xml is missing');
  if (!fs.existsSync(DIST_DIR)) throw new Error('dist is missing; run the production build first');

  const indexXml = fs.readFileSync(SITEMAP_INDEX, 'utf8');
  if (!/<sitemapindex\b/i.test(indexXml)) throw new Error('sitemap.xml must be a sitemap index');

  const sitemapUrls = extractLocs(indexXml);
  const pageUrls = [];
  const errors = [];
  const warnings = [];

  for (const sitemapUrl of sitemapUrls) {
    const parsed = new URL(sitemapUrl);
    if (parsed.origin !== SITE_URL) {
      errors.push(`External sitemap URL: ${sitemapUrl}`);
      continue;
    }
    const sitemapPath = path.join(PUBLIC_DIR, path.basename(parsed.pathname));
    if (!fs.existsSync(sitemapPath)) {
      errors.push(`Missing child sitemap: ${sitemapPath}`);
      continue;
    }
    const xml = fs.readFileSync(sitemapPath, 'utf8');
    if (!/<urlset\b/i.test(xml)) errors.push(`Invalid urlset document: ${sitemapPath}`);
    pageUrls.push(...extractLocs(xml));
  }

  const uniqueUrls = new Set();
  const titles = new Map();
  const canonicals = new Map();
  const internalLinks = new Map();

  for (const pageUrl of pageUrls) {
    if (uniqueUrls.has(pageUrl)) {
      errors.push(`Duplicate sitemap URL: ${pageUrl}`);
      continue;
    }
    uniqueUrls.add(pageUrl);

    const parsed = new URL(pageUrl);
    if (parsed.origin !== SITE_URL) errors.push(`External page URL: ${pageUrl}`);
    if (parsed.search || parsed.hash) errors.push(`Non-canonical sitemap URL: ${pageUrl}`);

    const outputPath = outputPathForUrl(pageUrl);
    if (!fs.existsSync(outputPath)) {
      errors.push(`Missing prerendered file for ${pageUrl}`);
      continue;
    }

    const html = fs.readFileSync(outputPath, 'utf8');
    internalLinks.set(
      canonicalPath(pageUrl),
      new Set(
        [...html.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)]
          .map((match) => canonicalPath(match[1]))
          .filter(Boolean)
      )
    );
    const title = decodeHtml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() || '');
    const description = decodeHtml(getAttribute(html, /<meta\b[^>]*name=["']description["'][^>]*>/i, 'content'));
    const robots = getAttribute(html, /<meta\b[^>]*name=["']robots["'][^>]*>/i, 'content').toLowerCase();
    const canonical = getAttribute(html, /<link\b[^>]*rel=["']canonical["'][^>]*>/i, 'href');

    if (!title) errors.push(`Missing title: ${pageUrl}`);
    if (title.length > 65) errors.push(`Title exceeds 65 characters (${title.length}): ${pageUrl}`);
    if (!description) errors.push(`Missing meta description: ${pageUrl}`);
    if (description.length > 170) errors.push(`Description exceeds 170 characters (${description.length}): ${pageUrl}`);
    if (description && description.length < 90) warnings.push(`Short meta description (${description.length} characters): ${pageUrl}`);
    if (!robots.includes('index') || robots.includes('noindex')) errors.push(`Page is not indexable: ${pageUrl} (${robots || 'missing robots'})`);
    if (canonical !== pageUrl) errors.push(`Canonical mismatch: ${pageUrl} -> ${canonical || 'missing'}`);

    if (title) {
      if (titles.has(title)) errors.push(`Duplicate title: ${title} (${titles.get(title)}, ${pageUrl})`);
      else titles.set(title, pageUrl);
    }
    if (canonical) {
      if (canonicals.has(canonical)) errors.push(`Duplicate canonical: ${canonical}`);
      else canonicals.set(canonical, pageUrl);
    }

    const jsonLdBlocks = [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
    for (const [, jsonText] of jsonLdBlocks) {
      try {
        const parsedJson = JSON.parse(jsonText);
        validateStructuredData(parsedJson, pageUrl, errors);
      } catch (error) {
        errors.push(`Invalid JSON-LD on ${pageUrl}: ${error.message}`);
      }
    }

    const mainText = (html.match(/<main>([\s\S]*?)<\/main>/i)?.[1] || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&\w+;/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const wordCount = mainText ? mainText.split(/\s+/).length : 0;
    if (wordCount < 60) warnings.push(`Low prerendered text (${wordCount} words): ${pageUrl}`);
    const h1Count = (html.match(/<h1\b/gi) || []).length;
    if (h1Count !== 1) errors.push(`Expected exactly one H1, found ${h1Count}: ${pageUrl}`);
  }

  const sitemapPaths = new Set([...uniqueUrls].map(canonicalPath));
  const reachablePaths = new Set(['/']);
  const crawlQueue = ['/'];
  while (crawlQueue.length) {
    const currentPath = crawlQueue.shift();
    for (const linkedPath of internalLinks.get(currentPath) || []) {
      if (!sitemapPaths.has(linkedPath) || reachablePaths.has(linkedPath)) continue;
      reachablePaths.add(linkedPath);
      crawlQueue.push(linkedPath);
    }
  }
  for (const sitemapPath of sitemapPaths) {
    if (!reachablePaths.has(sitemapPath)) {
      errors.push(`Sitemap URL is unreachable through prerendered internal links: ${SITE_URL}${sitemapPath}`);
    }
  }

  const inboundCounts = new Map([...sitemapPaths].map((sitemapPath) => [sitemapPath, 0]));
  for (const links of internalLinks.values()) {
    for (const linkedPath of links) {
      if (inboundCounts.has(linkedPath)) inboundCounts.set(linkedPath, inboundCounts.get(linkedPath) + 1);
    }
  }
  const weaklyLinked = [...inboundCounts].filter(([sitemapPath, count]) => sitemapPath !== '/' && count < 2);
  if (weaklyLinked.length) warnings.push(`${weaklyLinked.length} sitemap URLs have fewer than two prerendered internal inlinks`);

  console.log(`SEO audit: ${uniqueUrls.size} indexable and internally reachable URLs across ${sitemapUrls.length} child sitemaps`);
  if (warnings.length) {
    console.warn(`SEO audit warnings (${warnings.length}):`);
    warnings.slice(0, 20).forEach((warning) => console.warn(`- ${warning}`));
    if (warnings.length > 20) console.warn(`- ...and ${warnings.length - 20} more`);
  }
  if (errors.length) {
    console.error(`SEO audit failed (${errors.length} errors):`);
    errors.slice(0, 50).forEach((error) => console.error(`- ${error}`));
    if (errors.length > 50) console.error(`- ...and ${errors.length - 50} more`);
    process.exit(1);
  }
  console.log('SEO audit passed: every sitemap URL has unique metadata, a self-canonical, and index directives.');
};

try {
  main();
} catch (error) {
  console.error(`SEO audit failed: ${error.message}`);
  process.exit(1);
}
