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

