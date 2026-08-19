import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, MapPin } from 'lucide-react';
import { supabase } from '@/lib/customSupabaseClient';
import { COURSE_CATEGORIES } from '@/lib/courseCategories';
import { getAllCuratedCollegeLandings, getLandingHeading } from '@/lib/seoLandingPages';

const ExploreCollegeGuidesSection = () => {
  const [colleges, setColleges] = useState([]);

  useEffect(() => {
    let active = true;
    supabase
      .from('colleges')
      .select('id,college_name,city,state,courses,courses_offered')
      .then(({ data }) => {
        if (active) setColleges(data || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const landings = useMemo(
    () => getAllCuratedCollegeLandings(colleges),
    [colleges]
  );

  return (
    <section className="bg-white py-14 md:py-20" aria-labelledby="college-guides-heading">
      <div className="container mx-auto px-4">
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="college-guides-heading" className="text-3xl font-bold text-gray-900 md:text-4xl">
            Explore colleges by course and city
          </h2>
          <p className="mt-4 text-gray-600">
            Start with a curated guide, compare relevant college profiles, and verify the latest
            admission details before applying.
          </p>
        </div>

        <div className="mt-9 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-blue-100 bg-blue-50 p-6">
            <h3 className="flex items-center text-xl font-bold text-gray-900">
              <BookOpen className="mr-2 h-5 w-5 text-blue-600" /> Browse by course
            </h3>
            <div className="mt-5 flex flex-wrap gap-3">
              {COURSE_CATEGORIES.map((category) => (
                <Link
                  key={category.key}
                  to={`/courses/${category.key}/colleges`}
                  className="inline-flex items-center rounded-full border border-blue-200 bg-white px-4 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100"
                >
                  {category.label} <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-green-100 bg-green-50 p-6">
            <h3 className="flex items-center text-xl font-bold text-gray-900">
              <MapPin className="mr-2 h-5 w-5 text-green-600" /> Browse by city
            </h3>
            <div className="mt-5 flex flex-wrap gap-3">
              {landings.cities.length > 0 ? landings.cities.map((landing) => (
                <Link
                  key={landing.path}
                  to={landing.path}
                  className="inline-flex items-center rounded-full border border-green-200 bg-white px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-100"
                >
                  {getLandingHeading(landing)} ({landing.count})
                </Link>
              )) : (
                <Link to="/colleges" className="font-semibold text-green-800 hover:underline">
                  Browse the full college directory
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ExploreCollegeGuidesSection;
