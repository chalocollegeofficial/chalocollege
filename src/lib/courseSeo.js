import { getCourseLevelShortLabel, normalizeCourseLevel } from './courseLevels.js';

const text = (value) => String(value || '').trim();

const UNAVAILABLE_VALUE = /^(?:-|—|n\/?a|na|not available|not provided|contact (?:the )?college|contact institution)$/i;

export const isMeaningfulCourseValue = (value) => {
  const normalized = text(value);
  return Boolean(normalized && !UNAVAILABLE_VALUE.test(normalized));
};

const uniqueMeaningfulValues = (values = []) =>
  Array.from(
    new Map(
      values
        .filter(isMeaningfulCourseValue)
        .map((value) => [text(value).toLowerCase(), text(value)])
    ).values()
  );

const parseList = (value) => {
  if (Array.isArray(value)) return uniqueMeaningfulValues(value);
  const raw = text(value);
  if (!raw) return [];
  if (raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return uniqueMeaningfulValues(parsed);
    } catch {
      // Fall back to the comma/newline parser for malformed legacy values.
    }
  }
  return uniqueMeaningfulValues(raw.split(/[,\n;]+/).map((item) => item.trim()));
};

const validHttpUrl = (value) => {
  try {
    const parsed = new URL(text(value));
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
  } catch {
    return '';
  }
};

export const getCourseSpecializations = (course) =>
  (Array.isArray(course?.subcategories) ? course.subcategories : []).filter((specialization) =>
    text(specialization?.name)
  );

/**
 * Returns only facts that are actually present in the course record. Keeping
 * this shared between React and the prerenderer prevents SEO snapshots from
 * claiming more detail than a visitor can see on the rendered page.
 */
export const getCourseDataSummary = (course) => {
  const specializations = getCourseSpecializations(course);
  const fees = uniqueMeaningfulValues(specializations.map((item) => item?.fee));
  const durations = uniqueMeaningfulValues(specializations.map((item) => item?.duration));
  const entranceExams = parseList(course?.entrance_exams);
  const curriculum = parseList(course?.curriculum);
  const careerOpportunities = parseList(course?.career_opportunities);

  return {
    specializations,
    specializationCount: specializations.length,
    fees,
    durations,
    feeCount: fees.length,
    durationCount: durations.length,
    specializationsWithFee: specializations.filter((item) => isMeaningfulCourseValue(item?.fee)).length,
    specializationsWithDuration: specializations.filter((item) => isMeaningfulCourseValue(item?.duration)).length,
    hasBrochure: /^https?:\/\//i.test(text(course?.brochure_url)),
    description: text(course?.description),
    eligibility: text(course?.eligibility),
    entranceExams,
    intake: text(course?.intake),
    curriculum,
    admissionProcess: text(course?.admission_process),
    careerOpportunities,
    officialUrl: validHttpUrl(course?.official_url),
    lastVerifiedAt: text(course?.last_verified_at),
  };
};

const normalizedCourseKey = (course) =>
  `${text(course?.name).toLowerCase()}|${normalizeCourseLevel(course?.level || 'UG')}`;

const conciseSpecializationName = (course) => {
  const first = text(getCourseSpecializations(course)[0]?.name);
  if (!first) return '';

  const concise = first
    .split(/\s+[–—-]\s+|\s+\(/, 1)[0]
    .trim();
  return (concise || first).slice(0, 45);
};

const coursePosition = (courses, course) => {
  const byReference = courses.indexOf(course);
  if (byReference >= 0) return byReference;
  if (Number.isFinite(Number(course?.__index))) {
    return courses.findIndex(
      (candidate) => Number(candidate?.__index) === Number(course.__index)
    );
  }
  return -1;
};

/**
 * Produces a human-readable qualifier that also disambiguates repeated course
 * groups inside the same college (for example B.Com vs M.Com stored under the
 * same legacy course name and level).
 */
export const getCourseSeoQualifier = (course, allCourses = []) => {
  const level = getCourseLevelShortLabel(course?.level || 'UG');
  const sameKeyCourses = (allCourses || []).filter(
    (candidate) => normalizedCourseKey(candidate) === normalizedCourseKey(course)
  );

  if (sameKeyCourses.length <= 1) return level;

  const specialization = conciseSpecializationName(course);
  if (!specialization) {
    const ordinal = Math.max(0, coursePosition(sameKeyCourses, course)) + 1;
    return `${level} · Program ${ordinal}`;
  }

  const sameQualifierCourses = sameKeyCourses.filter(
    (candidate) => conciseSpecializationName(candidate).toLowerCase() === specialization.toLowerCase()
  );
  if (sameQualifierCourses.length <= 1) return `${level} · ${specialization}`;

  const ordinal = Math.max(0, coursePosition(sameQualifierCourses, course)) + 1;
  return `${level} · ${specialization} ${ordinal}`;
};
