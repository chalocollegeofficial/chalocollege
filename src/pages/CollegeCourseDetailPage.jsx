import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Download, ExternalLink, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/customSupabaseClient';
import { createCollegeSlug, createCourseSlug, extractCollegeIdFromSlug, parseCourseSlug } from '@/utils/slug';
import {
  DEFAULT_COURSE_LEVEL,
  getCourseLevelShortLabel,
  normalizeCourseLevel,
} from '@/lib/courseLevels';
import SeoHead from '@/components/common/SeoHead';
import { composeCourseSeoTitle, SITE_URL, pickSeoDescription, pickSeoKeywords, pickSeoTitle, truncate } from '@/lib/seo';
import { getCourseDataSummary, getCourseSeoQualifier } from '@/lib/courseSeo';

const parseCourseCategories = (raw) => {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }
  return [];
};

const toValidHttpUrl = (value) => {
  try {
    const parsed = new URL(String(value || '').trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '';
  } catch {
    return '';
  }
};

const formatDisplayDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
};

const CollegeCourseDetailPage = () => {
  const { collegeSlug, courseSlug } = useParams();
  const navigate = useNavigate();

  const [collegeData, setCollegeData] = useState(null);
  const [loading, setLoading] = useState(true);

  const collegeId = useMemo(() => extractCollegeIdFromSlug(collegeSlug), [collegeSlug]);

  useEffect(() => {
    const fetchCollege = async () => {
      try {
        setLoading(true);
        const { data, error } = await supabase.from('colleges').select('*').eq('id', collegeId).single();
        if (error) throw error;
        setCollegeData(data || null);
      } catch (e) {
        console.error('Failed to load college for course detail:', e);
        setCollegeData(null);
      } finally {
        setLoading(false);
      }
    };

    if (collegeId) fetchCollege();
  }, [collegeId]);

  const collegeCanonicalSlug = useMemo(() => {
    if (collegeData?.id) return createCollegeSlug(collegeData);
    return collegeSlug;
  }, [collegeData, collegeSlug]);

  const courses = useMemo(() => {
    const list = parseCourseCategories(collegeData?.courses)
      .map((c, idx) => ({
        ...c,
        __index: idx,
        name: c?.name || '',
        level: normalizeCourseLevel(c?.level || DEFAULT_COURSE_LEVEL),
        brochure_url: c?.brochure_url || '',
        subcategories: Array.isArray(c?.subcategories) ? c.subcategories : [],
      }))
      .filter((c) => c.name);

    return list;
  }, [collegeData?.courses]);

  const selectedCourse = useMemo(() => {
    if (!courseSlug) return null;

    const parsed = parseCourseSlug(courseSlug);
    if (parsed?.index !== null && Number.isFinite(parsed.index)) {
      const byIndex = courses.find((c) => c.__index === parsed.index);
      if (byIndex) return byIndex;
    }

    // fallback
    const fallback = courses.find((c) => createCourseSlug(c, c.__index) === courseSlug);
    return fallback || null;
  }, [courseSlug, courses]);

  const canonicalPath = useMemo(() => {
    const slug = selectedCourse ? createCourseSlug(selectedCourse, selectedCourse.__index) : courseSlug;
    return `/colleges/${collegeCanonicalSlug}/courses/${slug}`;
  }, [collegeCanonicalSlug, selectedCourse, courseSlug]);

  const canonicalUrl = `${SITE_URL}${canonicalPath}`;

  const courseQualifier = useMemo(
    () => selectedCourse ? getCourseSeoQualifier(selectedCourse, courses) : 'Program',
    [courses, selectedCourse]
  );

  const courseSummary = useMemo(
    () => getCourseDataSummary(selectedCourse),
    [selectedCourse]
  );

  const relatedCourses = useMemo(
    () => {
      if (!selectedCourse || courses.length < 2) return [];
      const selectedPosition = courses.findIndex((course) => course.__index === selectedCourse.__index);
      return Array.from({ length: Math.min(8, courses.length - 1) }, (_, offset) =>
        courses[(selectedPosition + offset + 1) % courses.length]
      );
    },
    [courses, selectedCourse?.__index]
  );

  const sourceUrl = useMemo(
    () => courseSummary.officialUrl || toValidHttpUrl(collegeData?.data_source_url || collegeData?.website_url),
    [collegeData?.data_source_url, collegeData?.website_url, courseSummary.officialUrl]
  );

  const profileUpdatedDate = useMemo(
    () => formatDisplayDate(courseSummary.lastVerifiedAt || collegeData?.last_verified_at || collegeData?.updated_at),
    [collegeData?.last_verified_at, collegeData?.updated_at, courseSummary.lastVerifiedAt]
  );

  const courseSchema = useMemo(() => {
    if (!selectedCourse || !collegeData) return null;

    return {
      '@context': 'https://schema.org',
      '@type': 'Course',
      name: `${selectedCourse.name} (${courseQualifier}) - ${collegeData.college_name}`,
      description: truncate(
        courseSummary.description || `${courseQualifier} ${selectedCourse.name} course at ${collegeData.college_name}.`,
        60
      ),
      provider: {
        '@type': 'CollegeOrUniversity',
        name: collegeData.college_name,
        url: `${SITE_URL}/colleges/${collegeCanonicalSlug}`,
        ...(toValidHttpUrl(collegeData.data_source_url || collegeData.website_url)
          ? { sameAs: toValidHttpUrl(collegeData.data_source_url || collegeData.website_url) }
          : {}),
      },
    };
  }, [selectedCourse, collegeData, collegeCanonicalSlug, courseQualifier, courseSummary.description]);

  const breadcrumbSchema = useMemo(() => {
    if (!selectedCourse || !collegeData) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        { '@type': 'ListItem', position: 2, name: 'Colleges', item: `${SITE_URL}/colleges` },
        { '@type': 'ListItem', position: 3, name: collegeData.college_name, item: `${SITE_URL}/colleges/${collegeCanonicalSlug}` },
        { '@type': 'ListItem', position: 4, name: 'Courses', item: `${SITE_URL}/colleges/${collegeCanonicalSlug}/courses` },
        { '@type': 'ListItem', position: 5, name: `${selectedCourse.name} (${courseQualifier})`, item: canonicalUrl },
      ],
    };
  }, [canonicalUrl, collegeCanonicalSlug, collegeData, courseQualifier, selectedCourse]);

  const seoTitle = useMemo(
    () =>
      pickSeoTitle(
        '',
        composeCourseSeoTitle(
          selectedCourse?.name || 'Course',
          courseQualifier,
          collegeData?.college_name || 'College'
        )
      ),
    [selectedCourse?.name, courseQualifier, collegeData?.college_name]
  );

  const seoDescription = useMemo(
    () =>
      pickSeoDescription(
        '',
        courseSummary.description || `Explore the ${courseQualifier} ${selectedCourse?.name || 'course'} program at ${collegeData?.college_name || 'this college'}. View specializations, fees, duration, and brochure links.`
      ),
    [selectedCourse?.name, courseQualifier, collegeData?.college_name, courseSummary.description]
  );

  const seoKeywords = useMemo(
    () =>
      pickSeoKeywords(collegeData?.meta_keywords, [
        selectedCourse?.name,
        `${selectedCourse?.name || 'course'} fee`,
        `${selectedCourse?.name || 'course'} duration`,
        collegeData?.college_name,
      ]),
    [collegeData?.college_name, collegeData?.meta_keywords, selectedCourse?.name]
  );

  const specializationCount = courseSummary.specializationCount;

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="animate-spin w-8 h-8 text-blue-600 mr-2" />
        Loading course details...
      </div>
    );
  }

  if (!collegeData) {
    return (
      <>
        <SeoHead title="College Not Found | Aao College" includeCanonical={false} />
        <div className="min-h-[60vh] flex flex-col items-center justify-center p-4">
          <h1 className="text-2xl font-bold mb-4">College Not Found</h1>
          <Button onClick={() => navigate('/colleges')}>Back to Listings</Button>
        </div>
      </>
    );
  }

  if (!selectedCourse) {
    return (
      <>
        <SeoHead title="Course Not Found | Aao College" includeCanonical={false} />
        <div className="min-h-[60vh] flex flex-col items-center justify-center p-4">
          <h1 className="text-2xl font-bold mb-2">Course Not Found</h1>
          <p className="text-gray-600 mb-6">This course may have been removed or updated.</p>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => navigate(`/colleges/${collegeCanonicalSlug}/courses`)}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Courses
            </Button>
            <Button onClick={() => navigate(`/colleges/${collegeCanonicalSlug}`)}>College Overview</Button>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <SeoHead
        title={seoTitle}
        description={seoDescription}
        keywords={seoKeywords}
        canonicalUrl={canonicalUrl}
        jsonLd={[courseSchema, breadcrumbSchema]}
      />

      <div className="bg-gradient-to-b from-blue-50 to-white min-h-screen pb-12">
        <section className="py-8">
          <div className="container mx-auto px-4">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-3">
                <Button
                  onClick={() => navigate(`/colleges/${collegeCanonicalSlug}/courses`)}
                  variant="outline"
                  className="w-fit"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  Back to Courses
                </Button>

                <Button
                  onClick={() => navigate(`/colleges/${collegeCanonicalSlug}`)}
                  variant="outline"
                  className="w-fit"
                >
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  College Overview
                </Button>
              </div>

              <div className="bg-white rounded-2xl shadow-xl p-6">
                <nav className="text-sm text-gray-600 mb-4">
                  <Link to="/colleges" className="hover:text-gray-900 underline">
                    Colleges
                  </Link>
                  <span className="mx-2">/</span>
                  <Link to={`/colleges/${collegeCanonicalSlug}`} className="hover:text-gray-900 underline">
                    {collegeData.college_name}
                  </Link>
                  <span className="mx-2">/</span>
                  <Link to={`/colleges/${collegeCanonicalSlug}/courses`} className="hover:text-gray-900 underline">
                    Courses
                  </Link>
                  <span className="mx-2">/</span>
                  <span className="text-gray-900 font-medium">{selectedCourse.name} ({courseQualifier})</span>
                </nav>

                <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                  {selectedCourse.name}{' '}
                  <span className="text-gray-500 font-semibold">
                    ({courseQualifier})
                  </span>
                </h1>

                <p className="mt-3 max-w-3xl text-gray-600">
                  Compare {specializationCount} published specialization{specializationCount === 1 ? '' : 's'} for{' '}
                  {selectedCourse.name} at {collegeData.college_name}
                  {collegeData.city ? ` in ${collegeData.city}` : ''}, including available fee and duration information.
                </p>

                <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Program level</dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {getCourseLevelShortLabel(selectedCourse.level || DEFAULT_COURSE_LEVEL)}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">College</dt>
                    <dd className="mt-1 font-medium text-slate-900">{collegeData.college_name}</dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Specializations</dt>
                    <dd className="mt-1 font-medium text-slate-900">{specializationCount}</dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Published duration</dt>
                    <dd className="mt-1 font-medium text-slate-900">
                      {courseSummary.durations.slice(0, 2).join(', ') || 'Being updated'}
                    </dd>
                  </div>
                </dl>

                <div className="mt-4 flex flex-wrap gap-3">
                  <Link
                    to={`/colleges/${collegeCanonicalSlug}/courses`}
                    className="inline-flex items-center text-sm text-blue-700 hover:text-blue-900"
                    title="View all courses"
                  >
                    <ExternalLink className="h-4 w-4 mr-1" />
                    View all courses
                  </Link>

                  {selectedCourse.brochure_url ? (
                    <a
                      href={selectedCourse.brochure_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center text-sm text-slate-700 hover:text-slate-900"
                      title="Open brochure"
                    >
                      <Download className="h-4 w-4 mr-1" />
                      Download brochure
                    </a>
                  ) : null}
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-xl p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-3">Program overview</h2>
                <p className="text-gray-600 leading-7">
                  {courseSummary.description || `${collegeData.college_name} lists ${selectedCourse.name} as a ${courseQualifier} program${collegeData.city ? ` in ${collegeData.city}` : ''}.`}{' '}
                  {courseSummary.specializationCount > 0
                    ? `${courseSummary.specializationCount} specialization${courseSummary.specializationCount === 1 ? '' : 's'} are currently published, including ${courseSummary.specializations.slice(0, 5).map((item) => item.name).join(', ')}${courseSummary.specializationCount > 5 ? ', and more' : ''}.`
                    : 'The structured specialization list is currently being updated.'}
                  {' '}Use the table below to compare the fee and duration values available for each pathway.
                </p>
              </div>

              {(courseSummary.eligibility || courseSummary.entranceExams.length > 0 || courseSummary.intake || courseSummary.curriculum.length > 0 || courseSummary.admissionProcess || courseSummary.careerOpportunities.length > 0) && (
                <section className="bg-white rounded-2xl shadow-xl p-6" aria-labelledby="verified-course-facts-heading">
                  <h2 id="verified-course-facts-heading" className="text-xl font-bold text-gray-900 mb-4">Verified course facts</h2>
                  <dl className="grid gap-4 md:grid-cols-2">
                    {courseSummary.eligibility && <div><dt className="font-semibold text-slate-900">Eligibility</dt><dd className="mt-1 text-slate-600 leading-7">{courseSummary.eligibility}</dd></div>}
                    {courseSummary.entranceExams.length > 0 && <div><dt className="font-semibold text-slate-900">Accepted entrance exams</dt><dd className="mt-1 text-slate-600">{courseSummary.entranceExams.join(', ')}</dd></div>}
                    {courseSummary.intake && <div><dt className="font-semibold text-slate-900">Published intake</dt><dd className="mt-1 text-slate-600">{courseSummary.intake}</dd></div>}
                    {courseSummary.curriculum.length > 0 && <div><dt className="font-semibold text-slate-900">Curriculum highlights</dt><dd className="mt-1 text-slate-600">{courseSummary.curriculum.join(', ')}</dd></div>}
                    {courseSummary.admissionProcess && <div><dt className="font-semibold text-slate-900">Admission process</dt><dd className="mt-1 text-slate-600 leading-7">{courseSummary.admissionProcess}</dd></div>}
                    {courseSummary.careerOpportunities.length > 0 && <div><dt className="font-semibold text-slate-900">Career opportunities</dt><dd className="mt-1 text-slate-600">{courseSummary.careerOpportunities.join(', ')}</dd></div>}
                  </dl>
                </section>
              )}

              <div className="bg-white rounded-2xl shadow-xl p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-gray-700" />
                  Specializations, Fees & Duration
                </h2>

                {Array.isArray(selectedCourse.subcategories) && selectedCourse.subcategories.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-slate-500">
                          <th className="py-2 pr-3">Specialization</th>
                          <th className="py-2 pr-3">Fee</th>
                          <th className="py-2">Duration</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedCourse.subcategories.map((s, idx) => (
                          <tr key={idx} className="border-t border-slate-100">
                            <td className="py-2 pr-3 text-slate-900">{s?.name || '—'}</td>
                            <td className="py-2 pr-3 text-slate-700">{s?.fee || '—'}</td>
                            <td className="py-2 text-slate-700">{s?.duration || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-gray-600">Specialization details not added yet.</p>
                )}

                <div className="mt-6 text-xs text-gray-500">
                  Note: Fees and duration are based on the latest information provided by the college/admin and may change.
                </div>
              </div>

              <div className="bg-white rounded-2xl shadow-xl p-6">
                <h2 className="text-xl font-bold text-gray-900 mb-3">Admission information</h2>
                <p className="text-gray-600">
                  {courseSummary.admissionProcess
                    ? courseSummary.admissionProcess
                    : 'Eligibility, intake, fees, and program duration can change by academic session. Review the college overview and brochure, then confirm the latest requirements with the institution before applying.'}
                </p>
              </div>

              {(sourceUrl || profileUpdatedDate) && (
                <div className="bg-white rounded-2xl shadow-xl p-6">
                  <h2 className="text-xl font-bold text-gray-900 mb-3">Source and update information</h2>
                  <p className="text-gray-600">
                    {profileUpdatedDate ? `Profile data updated ${profileUpdatedDate}. ` : ''}
                    {sourceUrl ? (
                      <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
                        Review the official course or institution source.
                      </a>
                    ) : null}
                  </p>
                </div>
              )}

              {relatedCourses.length > 0 && (
                <section className="bg-white rounded-2xl shadow-xl p-6" aria-labelledby="related-courses-heading">
                  <h2 id="related-courses-heading" className="text-xl font-bold text-gray-900 mb-4">
                    Other courses at {collegeData.college_name}
                  </h2>
                  <div className="grid gap-3 md:grid-cols-2">
                    {relatedCourses.map((course) => {
                      const slug = createCourseSlug(course, course.__index);
                      const summary = getCourseDataSummary(course);
                      return (
                        <Link
                          key={course.__index}
                          to={`/colleges/${collegeCanonicalSlug}/courses/${slug}`}
                          className="rounded-xl border border-slate-200 p-4 hover:border-blue-300 hover:bg-blue-50/40"
                        >
                          <span className="font-semibold text-slate-900">{course.name}</span>
                          <span className="mt-1 block text-sm text-slate-600">
                            {getCourseSeoQualifier(course, courses)} · {summary.specializationCount} specialization{summary.specializationCount === 1 ? '' : 's'}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          </div>
        </section>
      </div>
    </>
  );
};

export default CollegeCourseDetailPage;
