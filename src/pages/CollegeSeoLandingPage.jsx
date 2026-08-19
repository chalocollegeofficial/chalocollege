import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Building2, Loader2, MapPin, SearchCheck } from 'lucide-react';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import SeoHead from '@/components/common/SeoHead';
import CollegeCard from '@/components/colleges/CollegeCard';
import { supabase } from '@/lib/customSupabaseClient';
import {
  getLandingCategory,
  getLandingHeading,
  getRelatedCollegeLandings,
  resolveCollegeLanding,
} from '@/lib/seoLandingPages';
import { SITE_URL } from '@/lib/seo';
import { createCollegeSlug } from '@/utils/slug';

const buildBreadcrumbs = (landing) => {
  const items = [
    { label: 'Home', path: '/' },
    { label: 'Colleges', path: '/colleges' },
  ];

  if (landing?.type === 'city') {
    items.push({ label: `Colleges in ${landing.label}` });
  } else if (landing?.type === 'category') {
    items.push({ label: landing.label });
  } else if (landing?.type === 'city-category') {
    items.push({ label: `Colleges in ${landing.cityLabel}`, path: `/colleges-in/${landing.citySlug}` });
    items.push({ label: landing.categoryLabel });
  }

  return items;
};

const CollegeSeoLandingPage = ({ mode }) => {
  const { citySlug = '', categoryKey = '' } = useParams();
  const [colleges, setColleges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from('colleges')
        .select('*')
        .order('college_name');

      if (!active) return;
      if (error) {
        setLoadError('College information could not be loaded right now.');
        setColleges([]);
      } else {
        setLoadError('');
        setColleges(data || []);
      }
      setLoading(false);
    };

    load();
    return () => {
      active = false;
    };
  }, []);

  const landing = useMemo(
    () => resolveCollegeLanding({ colleges, mode, citySlug, categoryKey }),
    [colleges, mode, citySlug, categoryKey]
  );

  const related = useMemo(
    () => getRelatedCollegeLandings(landing, colleges),
    [landing, colleges]
  );
  const breadcrumbs = useMemo(() => buildBreadcrumbs(landing), [landing]);
  const heading = getLandingHeading(landing);
  const category = getLandingCategory(landing);

  const jsonLd = useMemo(() => {
    if (!landing) return null;

    const breadcrumbSchema = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.label,
        item: `${SITE_URL}${item.path || landing.path}`,
      })),
    };

    const itemListSchema = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: heading,
      numberOfItems: landing.count,
      itemListElement: landing.colleges.map((college, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: college.college_name,
        url: `${SITE_URL}/colleges/${createCollegeSlug(college)}`,
      })),
    };

    const faqSchema = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: `How many colleges are listed on this ${heading} page?`,
          acceptedAnswer: {
            '@type': 'Answer',
            text: `${landing.count} colleges currently meet the location and course criteria for this curated page.`,
          },
        },
        {
          '@type': 'Question',
          name: 'How should I compare these colleges?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Compare course availability, fees, affiliation, placement information and campus facilities, then verify current admission details with the institution.',
          },
        },
      ],
    };

    return [breadcrumbSchema, itemListSchema, faqSchema];
  }, [breadcrumbs, heading, landing]);

  if (loading) {
    return (
      <div className="min-h-[55vh] flex items-center justify-center">
        <SeoHead
          title="Explore Colleges | Aao College"
          description="Explore curated college guides by city and course."
          canonicalPath={window.location.pathname}
          noIndex
        />
        <Loader2 className="h-9 w-9 animate-spin text-blue-600" aria-label="Loading colleges" />
      </div>
    );
  }

  if (!landing || loadError) {
    return (
      <div className="container mx-auto min-h-[55vh] px-4 py-20 text-center">
        <SeoHead
          title="College Guide Not Available | Aao College"
          description="This college guide is not available. Browse the complete college directory instead."
          canonicalPath={window.location.pathname}
          noIndex
        />
        <SearchCheck className="mx-auto mb-4 h-12 w-12 text-gray-400" />
        <h1 className="text-3xl font-bold text-gray-900">College guide not available</h1>
        <p className="mx-auto mt-3 max-w-xl text-gray-600">
          {loadError || 'This combination does not have enough detailed listings for a dedicated page yet.'}
        </p>
        <Link className="mt-6 inline-flex rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700" to="/colleges">
          Browse all colleges
        </Link>
      </div>
    );
  }

  const scope = landing.type === 'category'
    ? 'across the cities currently covered by Aao College'
    : `in ${landing.cityLabel || landing.label}`;

  return (
    <>
      <SeoHead
        title={landing.title}
        description={landing.description}
        canonicalPath={landing.path}
        jsonLd={jsonLd}
      />

      <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
        <section className="border-b border-blue-100 bg-white py-10">
          <div className="container mx-auto px-4">
            <Breadcrumbs items={breadcrumbs} className="mb-6" />
            <div className="max-w-4xl">
              <h1 className="text-3xl font-bold text-gray-900 md:text-5xl">{heading}</h1>
              <p className="mt-4 text-lg leading-8 text-gray-600">{landing.description}</p>
              <div className="mt-5 flex flex-wrap gap-3 text-sm font-medium">
                <span className="inline-flex items-center rounded-full bg-blue-100 px-4 py-2 text-blue-800">
                  <Building2 className="mr-2 h-4 w-4" />
                  {landing.count} colleges
                </span>
                {landing.state ? (
                  <span className="inline-flex items-center rounded-full bg-green-100 px-4 py-2 text-green-800">
                    <MapPin className="mr-2 h-4 w-4" />
                    {landing.state}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </section>

        <section className="container mx-auto px-4 py-10">
          <div className="mb-8 rounded-2xl border border-blue-100 bg-white p-6 shadow-sm">
            <h2 className="text-2xl font-bold text-gray-900">How this list can help you</h2>
            <p className="mt-3 leading-7 text-gray-600">
              This is a curated guide based on the college profiles currently available {scope}.
              Use it to shortlist institutions, then open each profile to review courses, fee ranges,
              affiliation, facilities and placement information. Admission rules and fees can change,
              so confirm final details with the college before applying.
            </p>
            {category ? (
              <p className="mt-3 leading-7 text-gray-600">
                A college appears here when at least one structured course matches the {category.label}
                category; unrelated filter combinations are not published as indexable pages.
              </p>
            ) : null}
          </div>

          <div className="grid gap-7">
            {landing.colleges.map((college) => (
              <CollegeCard key={college.id} college={college} />
            ))}
          </div>
        </section>

        <section className="border-y border-gray-200 bg-white py-10">
          <div className="container mx-auto px-4">
            <h2 className="text-2xl font-bold text-gray-900">Frequently asked questions</h2>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <article className="rounded-xl border border-gray-200 p-5">
                <h3 className="font-bold text-gray-900">How many colleges are included?</h3>
                <p className="mt-2 text-gray-600">
                  This curated page currently includes {landing.count} colleges that meet its criteria.
                </p>
              </article>
              <article className="rounded-xl border border-gray-200 p-5">
                <h3 className="font-bold text-gray-900">What should I compare before applying?</h3>
                <p className="mt-2 text-gray-600">
                  Compare course availability, total fees, affiliation, facilities and placements, and
                  verify the latest eligibility and deadlines directly with the college.
                </p>
              </article>
            </div>
          </div>
        </section>

        {related.length > 0 ? (
          <section className="container mx-auto px-4 py-10">
            <h2 className="text-2xl font-bold text-gray-900">Explore related college guides</h2>
            <div className="mt-5 flex flex-wrap gap-3">
              {related.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className="rounded-full border border-blue-200 bg-white px-4 py-2 font-medium text-blue-700 hover:bg-blue-50"
                >
                  {getLandingHeading(item)} ({item.count})
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
};

export default CollegeSeoLandingPage;
