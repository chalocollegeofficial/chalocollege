import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Download, ExternalLink, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/customSupabaseClient';
import { createCollegeSlug, createCourseSlug, extractCollegeIdFromSlug } from '@/utils/slug';
import {
  DEFAULT_COURSE_LEVEL,
  getCourseLevelCoursesLabel,
  getCourseLevelOrder,
  getCourseLevelShortLabel,
  normalizeCourseLevel,
} from '@/lib/courseLevels';
import SeoHead from '@/components/common/SeoHead';
import { composeSeoTitle, SITE_URL, pickSeoDescription, pickSeoKeywords, pickSeoTitle, truncate } from '@/lib/seo';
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

const CollegeCoursesPage = () => {
  const { collegeSlug } = useParams();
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
        console.error('Failed to load college for courses page:', e);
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

  const canonicalPath = useMemo(
    () => `/colleges/${collegeCanonicalSlug}/courses`,
    [collegeCanonicalSlug]
  );

  const canonicalUrl = `${SITE_URL}${canonicalPath}`;

  const courseCategories = useMemo(() => {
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

  const coursesByLevel = useMemo(() => {
    const groups = {};
    for (const c of courseCategories) {
      const lvl = normalizeCourseLevel(c.level || DEFAULT_COURSE_LEVEL);
      if (!groups[lvl]) groups[lvl] = [];
      groups[lvl].push(c);
    }
    return groups;
  }, [courseCategories]);

  const courseStats = useMemo(() => {
    const summaries = courseCategories.map(getCourseDataSummary);
    return {
      courseGroups: courseCategories.length,
      specializations: summaries.reduce((total, item) => total + item.specializationCount, 0),
      feeRecords: summaries.reduce((total, item) => total + item.specializationsWithFee, 0),
      durationRecords: summaries.reduce((total, item) => total + item.specializationsWithDuration, 0),
      levels: Object.keys(coursesByLevel).length,
    };
  }, [courseCategories, coursesByLevel]);

  const jsonLdItemList = useMemo(() => {
    const items = courseCategories.slice(0, 20).map((c, i) => {
      const courseSlugForUrl = createCourseSlug(c, c.__index);
      const url = `${SITE_URL}/colleges/${collegeCanonicalSlug}/courses/${courseSlugForUrl}`;
      const summary = getCourseDataSummary(c);
      return {
        '@type': 'ListItem',
        position: i + 1,
        name: c.name,
        url,
        item: {
          '@type': 'Course',
          url,
          name: `${c.name} (${getCourseSeoQualifier(c, courseCategories)})`,
          description: truncate(summary.description || `${c.name} course at ${collegeData?.college_name || 'this college'}.`, 60),
          provider: {
            '@type': 'CollegeOrUniversity',
            name: collegeData?.college_name || 'College',
            url: `${SITE_URL}/colleges/${collegeCanonicalSlug}`,
          },
        },
      };
    });

    if (!items.length) return null;

    return {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `${collegeData?.college_name || 'College'} courses`,
      numberOfItems: items.length,
      itemListElement: items,
    };
  }, [collegeCanonicalSlug, collegeData?.college_name, courseCategories]);

  const breadcrumbSchema = useMemo(() => ({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Colleges', item: `${SITE_URL}/colleges` },
      { '@type': 'ListItem', position: 3, name: collegeData?.college_name || 'College', item: `${SITE_URL}/colleges/${collegeCanonicalSlug}` },
      { '@type': 'ListItem', position: 4, name: 'Courses', item: canonicalUrl },
    ],
  }), [canonicalUrl, collegeCanonicalSlug, collegeData?.college_name]);

  const seoTitle = useMemo(
    () =>
      pickSeoTitle(
        '',
        composeSeoTitle(['Courses & Fees', collegeData?.college_name || 'College'])
      ),
    [collegeData?.college_name]
  );

  const seoDescription = useMemo(
    () =>
      pickSeoDescription(
        collegeData?.meta_description,
        `Explore all courses and fees at ${collegeData?.college_name || 'this college'}. View UG, PG, certificate, diploma, doctoral, and working-professional programs with specializations, duration, and brochure links.`
      ),
    [collegeData?.college_name, collegeData?.meta_description]
  );

  const seoKeywords = useMemo(
    () =>
      pickSeoKeywords(collegeData?.meta_keywords, [
        collegeData?.college_name,
        `${collegeData?.college_name || 'college'} courses`,
        `${collegeData?.college_name || 'college'} fees`,
        'college courses',
      ]),
    [collegeData?.college_name, collegeData?.meta_keywords]
  );

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="animate-spin w-8 h-8 text-blue-600 mr-2" />
        Loading courses...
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

  return (
    <>
      <SeoHead
        title={seoTitle}
        description={seoDescription}
        keywords={seoKeywords}
        canonicalUrl={canonicalUrl}
        jsonLd={[jsonLdItemList, breadcrumbSchema]}
      />

      <div className="bg-gradient-to-b from-blue-50 to-white min-h-screen pb-12">
        <section className="py-8">
          <div className="container mx-auto px-4">
            <div className="flex flex-col gap-3">
              <Button
                onClick={() => navigate(`/colleges/${collegeCanonicalSlug}`)}
                variant="outline"
                className="w-fit"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to College
              </Button>

              <div className="bg-white rounded-2xl shadow-xl p-6">
                <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                  Courses & Fees at <span className="text-blue-600">{collegeData.college_name}</span>
                </h1>
                <p className="text-gray-600 mt-2">
                  Browse {courseStats.courseGroups} course group{courseStats.courseGroups === 1 ? '' : 's'} and {courseStats.specializations} published specialization{courseStats.specializations === 1 ? '' : 's'}, with available duration and fee details.
                </p>
                <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg bg-slate-50 p-3">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Course groups</dt>
                    <dd className="mt-1 font-semibold text-slate-900">{courseStats.courseGroups}</dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Program levels</dt>
                    <dd className="mt-1 font-semibold text-slate-900">{courseStats.levels}</dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Fee records</dt>
                    <dd className="mt-1 font-semibold text-slate-900">{courseStats.feeRecords}</dd>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">Duration records</dt>
                    <dd className="mt-1 font-semibold text-slate-900">{courseStats.durationRecords}</dd>
                  </div>
                </dl>
              </div>
            </div>

            <div className="mt-8 space-y-8">
              {Object.keys(coursesByLevel).length === 0 ? (
                <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
                  <p className="text-gray-600">No courses added yet.</p>
                </div>
              ) : (
                Object.entries(coursesByLevel)
                  .sort(([a], [b]) => {
                    return getCourseLevelOrder(a) - getCourseLevelOrder(b);
                  })
                  .map(([level, list]) => (
                    <div key={level} className="bg-white rounded-2xl shadow-xl p-6">
                      <h2 className="text-xl md:text-2xl font-bold text-gray-900 mb-4">
                        {getCourseLevelCoursesLabel(level)}
                      </h2>

                      <div className="grid md:grid-cols-2 gap-6">
                        {list.map((course) => {
                          const courseSlugForUrl = createCourseSlug(course, course.__index);
                          const courseUrl = `/colleges/${collegeCanonicalSlug}/courses/${courseSlugForUrl}`;

                          return (
                            <div
                              key={`${level}-${course.__index}`}
                              className="border border-slate-200 rounded-2xl p-5 hover:shadow-lg transition-shadow"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <Link to={courseUrl} className="text-lg font-semibold text-slate-900 hover:text-blue-700">
                                    {course.name}
                                  </Link>
                                  <p className="text-xs text-slate-500 mt-1 uppercase tracking-wide">
                                    {getCourseLevelShortLabel(course.level || DEFAULT_COURSE_LEVEL)}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2">
                                  <Link
                                    to={courseUrl}
                                    className="inline-flex items-center text-sm text-blue-700 hover:text-blue-900"
                                    title="Open course details"
                                  >
                                    <ExternalLink className="h-4 w-4 mr-1" />
                                    Details
                                  </Link>

                                  {course.brochure_url ? (
                                    <a
                                      href={course.brochure_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center text-sm text-slate-700 hover:text-slate-900"
                                      title="Open brochure"
                                    >
                                      <Download className="h-4 w-4 mr-1" />
                                      Brochure
                                    </a>
                                  ) : null}
                                </div>
                              </div>

                              {Array.isArray(course.subcategories) && course.subcategories.length > 0 ? (
                                <div className="mt-4">
                                  <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                                    <BookOpen className="h-4 w-4 text-slate-700" />
                                    Specializations
                                  </p>

                                  <div className="mt-2 overflow-x-auto">
                                    <table className="w-full text-sm">
                                      <thead>
                                        <tr className="text-left text-slate-500">
                                          <th className="py-2 pr-3">Name</th>
                                          <th className="py-2 pr-3">Fee</th>
                                          <th className="py-2">Duration</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {course.subcategories.map((s, idx) => (
                                          <tr key={idx} className="border-t border-slate-100">
                                            <td className="py-2 pr-3 text-slate-900">{s?.name || '—'}</td>
                                            <td className="py-2 pr-3 text-slate-700">{s?.fee || '—'}</td>
                                            <td className="py-2 text-slate-700">{s?.duration || '—'}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              ) : (
                                <p className="mt-3 text-sm text-slate-500 italic">Specialization details not added yet.</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))
              )}
            </div>

            <section className="mt-8 rounded-2xl border border-blue-100 bg-blue-50/60 p-6" aria-labelledby="course-data-notes-heading">
              <h2 id="course-data-notes-heading" className="text-xl font-bold text-slate-900">How to use this course information</h2>
              <p className="mt-2 text-slate-700 leading-7">
                Compare program level, specialization, fee, and duration before opening an individual course page. Published values can change by academic session; confirm current eligibility, intake, final fees, and admission dates with {collegeData.college_name} before applying.
              </p>
              <p className="mt-3 text-sm">
                <Link to={`/colleges/${collegeCanonicalSlug}`} className="text-blue-700 hover:underline">View the complete college profile</Link>
                {' · '}
                <Link to="/colleges" className="text-blue-700 hover:underline">Compare other colleges</Link>
              </p>
            </section>
          </div>
        </section>
      </div>
    </>
  );
};

export default CollegeCoursesPage;
