import { getCourseLevelShortLabel, normalizeCourseLevel } from './courseLevels.js';

const text = (value) => String(value || '').trim();

export const getCourseSpecializations = (course) =>
  (Array.isArray(course?.subcategories) ? course.subcategories : []).filter((specialization) =>
    text(specialization?.name)
  );

/**
 * A standalone course page is indexable only when it adds factual detail beyond
 * the parent college/course-list pages. Name-only course groups stay useful to
 * visitors, but are consolidated out of the search index to avoid thin pages.
 */
export const hasIndexableCourseDetails = (course) =>
  getCourseSpecializations(course).some(
    (specialization) => text(specialization?.fee) || text(specialization?.duration)
  );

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
