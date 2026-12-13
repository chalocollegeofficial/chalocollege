#!/usr/bin/env node

import { getBlogSeoCompleteness, getCollegeSeoCompleteness, getCourseSeoCompleteness } from '../src/lib/seoQuality.js';
import { fetchDynamicSeoData, parseArrayField } from './seo-utils.js';

const average = (values) => values.length
  ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
  : 0;

const summarizeMissing = (reports) => {
  const counts = new Map();
  reports.forEach((report) => report.missing.forEach((label) => counts.set(label, (counts.get(label) || 0) + 1)));
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
};

const main = async () => {
  const { colleges, blogs, pgListings } = await fetchDynamicSeoData({ strict: true });
  const collegeReports = colleges.map(getCollegeSeoCompleteness);
  const courseReports = colleges.flatMap((college) =>
    parseArrayField(college.courses).filter((course) => course?.name).map(getCourseSeoCompleteness)
  );
  const blogReports = blogs.map(getBlogSeoCompleteness);

  console.log('SEO content quality report');
  console.log(`- Colleges: ${colleges.length}, average completeness ${average(collegeReports.map((item) => item.score))}%`);
  console.log(`- Course groups: ${courseReports.length}, average completeness ${average(courseReports.map((item) => item.score))}%`);
  console.log(`- Published blogs: ${blogs.length}, average completeness ${average(blogReports.map((item) => item.score))}%`);
  console.log(`- Approved/public PG records fetched: ${pgListings.length}`);

  for (const [label, reports] of [['College', collegeReports], ['Course', courseReports], ['Blog', blogReports]]) {
    const lowQuality = reports.filter((item) => item.score < 70).length;
    console.log(`\n${label}: ${lowQuality}/${reports.length} records below 70% completeness`);
    summarizeMissing(reports).slice(0, 8).forEach(([field, count]) => console.log(`  ${count} missing ${field}`));
  }
};

main().catch((error) => {
  console.error(`Content quality audit failed: ${error.message}`);
  process.exit(1);
});
