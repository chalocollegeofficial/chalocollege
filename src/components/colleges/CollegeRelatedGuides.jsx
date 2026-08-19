import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { supabase } from '@/lib/customSupabaseClient';
import { getAllCuratedCollegeLandings, getLandingHeading } from '@/lib/seoLandingPages';

const CollegeRelatedGuides = ({ collegeId }) => {
  const [colleges, setColleges] = useState([]);

  useEffect(() => {
    if (!collegeId) return undefined;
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
  }, [collegeId]);

  const related = useMemo(() => {
    const landings = getAllCuratedCollegeLandings(colleges);
    return [
      ...landings.cities,
      ...landings.categories,
      ...landings.cityCategories,
    ]
      .filter((landing) => landing.colleges.some((college) => college.id === collegeId))
      .slice(0, 10);
  }, [collegeId, colleges]);

  if (related.length === 0) return null;

  return (
    <aside className="mb-8 rounded-2xl border border-blue-100 bg-white p-6 shadow-xl" aria-labelledby="related-college-guides">
      <h2 id="related-college-guides" className="flex items-center text-xl font-bold text-gray-900 md:text-2xl">
        <Compass className="mr-2 h-5 w-5 text-blue-600" /> Compare with related college guides
      </h2>
      <p className="mt-2 text-sm text-gray-600">
        Explore other colleges in the same city or offering related course categories.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {related.map((landing) => (
          <Link
            key={landing.path}
            to={landing.path}
            className="rounded-full border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-800 hover:bg-blue-100"
          >
            {getLandingHeading(landing)} ({landing.count})
          </Link>
        ))}
      </div>
    </aside>
  );
};

export default CollegeRelatedGuides;
