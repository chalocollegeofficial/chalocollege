#!/usr/bin/env node

const ACCESS_TOKEN = String(process.env.GSC_ACCESS_TOKEN || '').trim();
const PROPERTY = String(process.env.GSC_PROPERTY || 'sc-domain:aaocollege.com').trim();
const INSPECTION_URLS = String(process.env.GSC_INSPECTION_URLS || 'https://aaocollege.com/')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean)
  .slice(0, 5);

if (!ACCESS_TOKEN) {
  console.error('GSC_ACCESS_TOKEN is required. Use a server-side OAuth access token; never prefix it with VITE_.');
  process.exit(1);
}

const request = async (url, options = {}) => {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${response.status} ${payload?.error?.message || response.statusText}`);
  }
  return payload;
};

const isoDate = (date) => date.toISOString().slice(0, 10);

const main = async () => {
  const propertyPath = encodeURIComponent(PROPERTY);
  const endDate = new Date();
  endDate.setUTCDate(endDate.getUTCDate() - 2);
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - 27);

  const [sitemaps, performance] = await Promise.all([
    request(`https://www.googleapis.com/webmasters/v3/sites/${propertyPath}/sitemaps`),
    request(`https://www.googleapis.com/webmasters/v3/sites/${propertyPath}/searchAnalytics/query`, {
      method: 'POST',
      body: JSON.stringify({
        startDate: isoDate(startDate),
        endDate: isoDate(endDate),
        dimensions: ['page'],
        rowLimit: 10,
      }),
    }),
  ]);

  console.log(`Google Search Console report for ${PROPERTY}`);
  console.log(`Performance window: ${isoDate(startDate)} to ${isoDate(endDate)}`);
  console.log('\nSitemaps');
  for (const sitemap of sitemaps.sitemap || []) {
    console.log(`- ${sitemap.path}`);
    console.log(`  submitted ${sitemap.lastSubmitted || 'unknown'}; downloaded ${sitemap.lastDownloaded || 'not yet'}`);
    for (const content of sitemap.contents || []) {
      console.log(`  ${content.type || 'web'}: ${content.indexed ?? 0}/${content.submitted ?? 0} indexed`);
    }
    if (sitemap.errors || sitemap.warnings) console.log(`  errors ${sitemap.errors || 0}; warnings ${sitemap.warnings || 0}`);
  }

  console.log('\nTop pages');
  for (const row of performance.rows || []) {
    const [page] = row.keys || [];
    console.log(`- ${page}: ${row.clicks || 0} clicks, ${row.impressions || 0} impressions, ${(Number(row.ctr || 0) * 100).toFixed(1)}% CTR, position ${Number(row.position || 0).toFixed(1)}`);
  }

  console.log('\nURL inspection samples');
  for (const inspectionUrl of INSPECTION_URLS) {
    try {
      const payload = await request('https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', {
        method: 'POST',
        body: JSON.stringify({ inspectionUrl, siteUrl: PROPERTY, languageCode: 'en-IN' }),
      });
      const result = payload.inspectionResult?.indexStatusResult || {};
      console.log(`- ${inspectionUrl}: ${result.verdict || 'UNKNOWN'}; coverage ${result.coverageState || 'unknown'}; crawl ${result.pageFetchState || 'unknown'}; indexing ${result.indexingState || 'unknown'}`);
    } catch (error) {
      console.log(`- ${inspectionUrl}: inspection unavailable (${error.message})`);
    }
  }
};

main().catch((error) => {
  console.error(`Search Console report failed: ${error.message}`);
  process.exit(1);
});
