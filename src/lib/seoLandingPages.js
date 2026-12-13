import {
  COURSE_CATEGORIES,
  collegeMatchesCourseCategory,
  getCourseCategoryByKey,
} from './courseCategories.js';
import { composeSeoTitle } from './seo.js';

export const MIN_CITY_COLLEGES = 1;
export const MIN_CATEGORY_COLLEGES = 1;
export const MIN_CITY_CATEGORY_COLLEGES = 1;

export const seoSlugify = (value = '') => {
  const normalized = String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  return normalized || 'location';
};

const normalizeText = (value = '') =>
  String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();

export const getCollegeCity = (college) =>
  String(college?.city || college?.location || '').trim().replace(/\s+/g, ' ');

const sortColleges = (colleges = []) =>
  [...colleges].sort((a, b) =>
    String(a?.college_name || '').localeCompare(String(b?.college_name || ''))
  );

export const getCuratedCityLandings = (colleges = []) => {
  const groups = new Map();

  for (const college of colleges || []) {
    const label = getCollegeCity(college);
    const key = normalizeText(label);
    if (!key) continue;

    if (!groups.has(key)) {
      groups.set(key, {
        label,
        slug: seoSlugify(label),
        state: String(college?.state || '').trim(),
        colleges: [],
      });
    }
    groups.get(key).colleges.push(college);
  }

  return Array.from(groups.values())
    .filter((landing) => landing.colleges.length >= MIN_CITY_COLLEGES)
    .map((landing) => ({
      ...landing,
      type: 'city',
      count: landing.colleges.length,
      colleges: sortColleges(landing.colleges),
      path: `/colleges-in/${landing.slug}`,
      title: composeSeoTitle([`Colleges in ${landing.label}`, 'Fees & Admission', 'Aao College']),
      description: `Compare ${landing.colleges.length} colleges in ${landing.label} by courses, fees, affiliation and placement details. Explore detailed college profiles and get admission guidance.`,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
};

export const getCuratedCategoryLandings = (colleges = []) =>
  COURSE_CATEGORIES.map((category) => {
    const matching = sortColleges(
      (colleges || []).filter((college) =>
        collegeMatchesCourseCategory(college, category.key)
      )
    );

    return {
      ...category,
      type: 'category',
      count: matching.length,
      colleges: matching,
      path: `/courses/${category.key}/colleges`,
      title: composeSeoTitle([`${category.label} Colleges`, 'India', 'Fees & Admission']),
      description: `Compare ${matching.length} colleges offering ${category.label.toLowerCase()} programs. Check available courses, fees, locations and admission details.`,
    };
  })
    .filter((landing) => landing.count >= MIN_CATEGORY_COLLEGES)
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

export const getCuratedCityCategoryLandings = (colleges = []) => {
  const cityLandings = getCuratedCityLandings(colleges);
  const combinations = [];

  for (const city of cityLandings) {
    for (const category of COURSE_CATEGORIES) {
      const matching = city.colleges.filter((college) =>
        collegeMatchesCourseCategory(college, category.key)
      );

      if (matching.length < MIN_CITY_CATEGORY_COLLEGES) continue;

      combinations.push({
        type: 'city-category',
        cityLabel: city.label,
        citySlug: city.slug,
        state: city.state,
        categoryKey: category.key,
        categoryLabel: category.label,
        count: matching.length,
        colleges: sortColleges(matching),
        path: `/colleges-in/${city.slug}/${category.key}`,
        title: composeSeoTitle([`${category.label} Colleges`, city.label, 'Fees & Admission']),
        description: `Compare ${matching.length} ${category.label.toLowerCase()} colleges in ${city.label}. Review courses, fees, affiliation and admission information in one place.`,
      });
    }
  }

  return combinations.sort(
    (a, b) => b.count - a.count || a.path.localeCompare(b.path)
  );
};

export const getAllCuratedCollegeLandings = (colleges = []) => ({
  cities: getCuratedCityLandings(colleges),
  categories: getCuratedCategoryLandings(colleges),
  cityCategories: getCuratedCityCategoryLandings(colleges),
});

export const resolveCollegeLanding = ({
  colleges = [],
  mode,
  citySlug = '',
  categoryKey = '',
}) => {
  const all = getAllCuratedCollegeLandings(colleges);

  if (mode === 'city') {
    return all.cities.find((landing) => landing.slug === citySlug) || null;
  }

  if (mode === 'category') {
    return all.categories.find((landing) => landing.key === categoryKey) || null;
  }

  if (mode === 'city-category') {
    return (
      all.cityCategories.find(
        (landing) =>
          landing.citySlug === citySlug && landing.categoryKey === categoryKey
      ) || null
    );
  }

  return null;
};

export const getRelatedCollegeLandings = (landing, colleges = []) => {
  if (!landing) return [];
  const all = getAllCuratedCollegeLandings(colleges);
  const byPath = new Map();

  const add = (item) => {
    if (!item || item.path === landing.path || byPath.has(item.path)) return;
    byPath.set(item.path, item);
  };

  if (landing.type === 'city') {
    all.cityCategories
      .filter((item) => item.citySlug === landing.slug)
      .forEach(add);
    all.categories.forEach(add);
  } else if (landing.type === 'category') {
    all.cityCategories
      .filter((item) => item.categoryKey === landing.key)
      .forEach(add);
    all.cities.forEach(add);
  } else {
    add(all.cities.find((item) => item.slug === landing.citySlug));
    add(all.categories.find((item) => item.key === landing.categoryKey));
    all.cityCategories
      .filter(
        (item) =>
          item.citySlug === landing.citySlug ||
          item.categoryKey === landing.categoryKey
      )
      .forEach(add);
  }

  return Array.from(byPath.values()).slice(0, 12);
};

export const getLandingHeading = (landing) => {
  if (!landing) return 'Explore Colleges';
  if (landing.type === 'city') return `Colleges in ${landing.label}`;
  if (landing.type === 'category') return `${landing.label} Colleges`;
  return `${landing.categoryLabel} Colleges in ${landing.cityLabel}`;
};

export const getLandingCategory = (landing) => {
  if (!landing) return null;
  return getCourseCategoryByKey(landing.categoryKey || landing.key) || null;
};
