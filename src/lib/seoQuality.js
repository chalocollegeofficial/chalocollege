import { getCourseDataSummary } from './courseSeo.js';

const text = (value) => String(value || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const parseArray = (value) => {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value !== 'string' || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return value.split(',').map((item) => item.trim()).filter(Boolean);
  }
};

const scoreChecks = (checks) => {
  const total = checks.reduce((sum, check) => sum + check.weight, 0);
  const earned = checks.reduce((sum, check) => sum + (check.complete ? check.weight : 0), 0);
  return {
    score: total ? Math.round((earned / total) * 100) : 0,
    missing: checks.filter((check) => !check.complete).map((check) => check.label),
  };
};

export const getCourseSeoCompleteness = (course) => {
  const summary = getCourseDataSummary(course);
  const specializationTotal = summary.specializationCount || 0;
  return scoreChecks([
    { label: 'course name', weight: 8, complete: Boolean(text(course?.name)) },
    { label: 'program level', weight: 5, complete: Boolean(text(course?.level)) },
    { label: 'course description', weight: 10, complete: summary.description.length >= 80 },
    { label: 'specializations', weight: 8, complete: specializationTotal > 0 },
    { label: 'fees', weight: 8, complete: specializationTotal > 0 && summary.specializationsWithFee === specializationTotal },
    { label: 'duration', weight: 8, complete: specializationTotal > 0 && summary.specializationsWithDuration === specializationTotal },
    { label: 'eligibility', weight: 10, complete: Boolean(summary.eligibility) },
    { label: 'entrance exams', weight: 7, complete: summary.entranceExams.length > 0 },
    { label: 'intake', weight: 5, complete: Boolean(summary.intake) },
    { label: 'curriculum', weight: 7, complete: summary.curriculum.length > 0 },
    { label: 'admission process', weight: 7, complete: Boolean(summary.admissionProcess) },
    { label: 'career opportunities', weight: 5, complete: summary.careerOpportunities.length > 0 },
    { label: 'official course source', weight: 6, complete: Boolean(summary.officialUrl) },
    { label: 'course verification date', weight: 6, complete: Boolean(summary.lastVerifiedAt) },
  ]);
};

export const getCollegeSeoCompleteness = (college) => {
  const courses = parseArray(college?.courses).filter((course) => text(course?.name));
  const courseScores = courses.map((course) => getCourseSeoCompleteness(course).score);
  const averageCourseScore = courseScores.length
    ? Math.round(courseScores.reduce((sum, score) => sum + score, 0) / courseScores.length)
    : 0;
  const images = parseArray(college?.images);
  const facilities = parseArray(college?.facilities);

  const result = scoreChecks([
    { label: 'college identity and location', weight: 10, complete: Boolean(text(college?.college_name) && text(college?.city) && text(college?.state)) },
    { label: 'brief description', weight: 7, complete: text(college?.brief_description).length >= 80 },
    { label: 'detailed description', weight: 10, complete: text(college?.description).length >= 250 },
    { label: 'SEO title', weight: 5, complete: Boolean(text(college?.meta_title)) },
    { label: 'SEO description', weight: 5, complete: text(college?.meta_description).length >= 100 },
    { label: 'official data source', weight: 9, complete: /^https?:\/\//i.test(text(college?.data_source_url)) },
    { label: 'verification date', weight: 8, complete: Boolean(college?.last_verified_at) },
    { label: 'affiliation/accreditation', weight: 6, complete: Boolean(text(college?.affiliation)) },
    { label: 'college category', weight: 4, complete: Boolean(text(college?.category)) },
    { label: 'fee range', weight: 4, complete: Boolean(text(college?.fee_range)) },
    { label: 'placement context', weight: 5, complete: Boolean(text(college?.placements?.average || college?.placements?.highest)) },
    { label: 'facilities', weight: 4, complete: facilities.length >= 3 },
    { label: 'images', weight: 5, complete: images.length > 0 },
    { label: 'structured courses', weight: 8, complete: courses.length > 0 },
    { label: 'complete course facts', weight: 10, complete: averageCourseScore >= 70 },
  ]);

  return { ...result, courseCount: courses.length, averageCourseScore };
};

export const getBlogSeoCompleteness = (post) => {
  const sources = parseArray(post?.source_urls);
  const images = parseArray(post?.images);
  return scoreChecks([
    { label: 'article title', weight: 10, complete: text(post?.title).length >= 20 },
    { label: 'short description', weight: 10, complete: text(post?.short_description).length >= 100 },
    { label: 'substantial article content', weight: 20, complete: text(post?.full_content).length >= 800 },
    { label: 'category', weight: 8, complete: Boolean(text(post?.category)) },
    { label: 'author', weight: 8, complete: Boolean(text(post?.author)) },
    { label: 'reviewer', weight: 7, complete: Boolean(text(post?.reviewed_by)) },
    { label: 'research sources', weight: 12, complete: sources.length > 0 },
    { label: 'primary image', weight: 8, complete: /^https?:\/\//i.test(text(post?.image)) },
    { label: 'additional images', weight: 3, complete: images.length > 0 },
    { label: 'SEO title', weight: 5, complete: Boolean(text(post?.meta_title)) },
    { label: 'SEO description', weight: 5, complete: text(post?.meta_description).length >= 100 },
    { label: 'updated date', weight: 4, complete: Boolean(post?.updated_at || post?.created_at) },
  ]);
};

export const getPgSeoCompleteness = (listing) => {
  const facilities = parseArray(listing?.facilities);
  const images = parseArray(listing?.images);

  return scoreChecks([
    { label: 'PG name', weight: 12, complete: text(listing?.pg_name).length >= 5 },
    { label: 'location', weight: 12, complete: Boolean(text(listing?.location)) },
    { label: 'room type', weight: 8, complete: Boolean(text(listing?.room_type)) },
    { label: 'rent range', weight: 10, complete: Boolean(text(listing?.rent_range)) },
    { label: 'facilities', weight: 12, complete: facilities.length >= 3 },
    { label: 'listing images', weight: 14, complete: images.length > 0 },
    { label: 'SEO title', weight: 12, complete: Boolean(text(listing?.meta_title)) },
    { label: 'SEO description', weight: 14, complete: text(listing?.meta_description).length >= 100 },
    { label: 'updated date', weight: 6, complete: Boolean(listing?.updated_at || listing?.created_at) },
  ]);
};
