export const SITE_URL = 'https://aaocollege.com';
export const SITE_NAME = 'Aao College';
export const INDEX_ROBOTS = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-banner.jpg`;

export const ORGANIZATION_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: {
    '@type': 'ImageObject',
    url: `${SITE_URL}/nobglogo-128.webp`,
    width: 128,
    height: 128,
  },
  email: 'info@aaocollege.com',
  telephone: '+91-7065657041',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Greater Noida',
    addressRegion: 'Uttar Pradesh',
    addressCountry: 'IN',
  },
  sameAs: [
    'https://www.facebook.com/people/Aao-College/61583548201621/',
    'https://x.com/Aao_college',
    'https://www.instagram.com/aao_college/',
    'https://www.linkedin.com/in/chalo-college-b54527398/',
    'https://www.youtube.com/@aaocollege',
  ],
};

export const WEBSITE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE_URL}/#website`,
  name: SITE_NAME,
  url: `${SITE_URL}/`,
  publisher: { '@id': `${SITE_URL}/#organization` },
};

export const BASE_SEO_KEYWORDS = [
  'aao college',
  'college admissions',
  'college counseling',
  'college search india',
  'career guidance',
  'admission consulting',
  'course counseling',
  'scholarship guidance',
  'entrance exam prep',
];

const textOrEmpty = (value) => String(value || '').trim();

export const collapseWhitespace = (value = '') =>
  String(value || '').replace(/\s+/g, ' ').trim();

export const stripHtml = (value = '') => collapseWhitespace(String(value || '').replace(/<[^>]+>/g, ' '));

export const truncate = (value = '', max = 160) => {
  const clean = collapseWhitespace(value);
  if (!clean || clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
};

export const truncateAtWord = (value = '', max = 65) => {
  const clean = collapseWhitespace(value);
  if (!clean || clean.length <= max) return clean;
  if (max <= 1) return clean.slice(0, Math.max(0, max));

  const available = max - 1;
  const initial = clean.slice(0, available).trimEnd();
  const lastSpace = initial.lastIndexOf(' ');
  const cut = lastSpace >= Math.floor(available * 0.65)
    ? initial.slice(0, lastSpace)
    : initial;
  return `${cut.trimEnd()}…`;
};

export const fitSeoTitle = (value = '', max = 65) =>
  truncateAtWord(value, max) || SITE_NAME;

export const truncateMiddle = (value = '', max = 32) => {
  const clean = collapseWhitespace(value);
  if (!clean || clean.length <= max) return clean;
  if (max < 5) return truncateAtWord(clean, max);
  const available = max - 1;
  const startLength = Math.ceil(available * 0.55);
  const endLength = available - startLength;
  return `${clean.slice(0, startLength).trimEnd()}…${clean.slice(-endLength).trimStart()}`;
};

export const composeCourseSeoTitle = (courseName, qualifier, collegeName, max = 65) => {
  const segments = [courseName, qualifier, collegeName].map(collapseWhitespace).filter(Boolean);
  if (segments.length < 3) return composeSeoTitle(segments, { max });
  const separator = ' | ';
  const available = max - separator.length * 2;
  // The qualifier often carries the only disambiguator (BCA vs MCA, DJMC vs
  // BJMC), so preserve short qualifiers in full before distributing space.
  const minimums = [18, 15, 14].map((size, index) => Math.min(size, segments[index].length));
  const allocations = [...minimums];

  while (allocations.reduce((sum, size) => sum + size, 0) < available) {
    let candidate = -1;
    let remaining = 0;
    allocations.forEach((size, index) => {
      const room = segments[index].length - size;
      if (room > remaining) {
        candidate = index;
        remaining = room;
      }
    });
    if (candidate < 0) break;
    allocations[candidate] += 1;
  }

  return segments.map((segment, index) => truncateMiddle(segment, allocations[index])).join(separator);
};

/**
 * Fits multiple meaningful title segments while keeping every segment visible.
 * This is preferable to cutting a long course title before its college name.
 */
export const composeSeoTitle = (parts = [], options = {}) => {
  const max = Number.isFinite(options.max) ? options.max : 65;
  const separator = options.separator || ' | ';
  const segments = parts.map(collapseWhitespace).filter(Boolean);
  if (!segments.length) return SITE_NAME;

  const joined = segments.join(separator);
  if (joined.length <= max) return joined;
  if (segments.length === 1) return fitSeoTitle(joined, max);

  const separatorLength = separator.length * (segments.length - 1);
  const available = Math.max(segments.length * 8, max - separatorLength);
  const allocations = segments.map((segment) => segment.length);
  const minimums = segments.map((segment) => Math.min(segment.length, 10));

  while (allocations.reduce((total, size) => total + size, 0) > available) {
    let candidate = -1;
    let reducible = -1;
    allocations.forEach((size, index) => {
      const room = size - minimums[index];
      if (room > reducible) {
        candidate = index;
        reducible = room;
      }
    });
    if (candidate < 0 || reducible <= 0) break;
    allocations[candidate] -= 1;
  }

  return fitSeoTitle(
    segments.map((segment, index) => truncateAtWord(segment, allocations[index])).join(separator),
    max
  );
};

const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'of',
  'to',
  'for',
  'in',
  'on',
  'with',
  'by',
  'from',
  'at',
  'is',
  'are',
  'be',
  'this',
  'that',
  'your',
  'you',
  'our',
  'we',
  'it',
  'as',
  'about',
  'into',
  'after',
  'how',
  'what',
  'why',
  'when',
  'where',
  'who',
  'all',
  'best',
  'top',
  'get',
  'guide',
  'tips',
  'college',
  'colleges',
  'aao',
]);

const tokenize = (value = '') =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);

export const extractKeywordsFromText = (text = '', options = {}) => {
  const limit = Number.isFinite(options.limit) ? options.limit : 8;
  const minLength = Number.isFinite(options.minLength) ? options.minLength : 3;
  const counts = new Map();

  tokenize(text).forEach((token) => {
    if (token.length < minLength) return;
    if (STOP_WORDS.has(token)) return;
    counts.set(token, (counts.get(token) || 0) + 1);
  });

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([token]) => token);
};

export const autoDescriptionFromText = (text = '', fallback = '', max = 170) => {
  const source = collapseWhitespace(text) || collapseWhitespace(fallback);
  return truncate(source, max);
};

export const parseKeywordInput = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => textOrEmpty(item)).filter(Boolean);
  }

  const raw = textOrEmpty(value);
  if (!raw) return [];

  return raw
    .split(',')
    .map((item) => textOrEmpty(item))
    .filter(Boolean);
};

export const mergeKeywords = (...keywordGroups) => {
  const unique = new Map();

  keywordGroups
    .flatMap((group) => parseKeywordInput(group))
    .forEach((keyword) => {
      const normalized = keyword.toLowerCase();
      if (!unique.has(normalized)) unique.set(normalized, keyword);
    });

  return Array.from(unique.values());
};

export const toAbsoluteUrl = (pathOrUrl = '/') => {
  const value = textOrEmpty(pathOrUrl);
  if (!value) return SITE_URL;
  if (/^https?:\/\//i.test(value)) return value;
  const normalizedPath = value.startsWith('/') ? value : `/${value}`;
  return `${SITE_URL}${normalizedPath}`;
};

export const pickSeoTitle = (customTitle, fallbackTitle) => {
  const custom = textOrEmpty(customTitle);
  const fallback = textOrEmpty(fallbackTitle);
  return fitSeoTitle(custom || fallback || SITE_NAME);
};

export const pickSeoDescription = (customDescription, fallbackDescription) => {
  const custom = collapseWhitespace(customDescription);
  const fallback = collapseWhitespace(fallbackDescription);
  if (!custom) return truncate(fallback, 170);
  if (custom.length >= 105 || !fallback) return truncate(custom, 170);

  const normalizedCustom = custom.toLowerCase();
  const additionalContext = fallback
    .split(/(?<=[.!?])\s+/)
    .find((sentence) => sentence && !normalizedCustom.includes(sentence.toLowerCase())) || fallback;
  return truncate(`${custom} ${additionalContext}`, 170);
};

export const pickSeoKeywords = (customKeywords, fallbackKeywords = []) =>
  mergeKeywords(customKeywords, fallbackKeywords, BASE_SEO_KEYWORDS);

export const STATIC_PAGE_SEO = {
  home: {
    title: 'Aao College: College Search & Admission Guidance',
    description:
      'Compare colleges, courses, fees, and student reviews. Get expert admission consulting, course counseling, scholarship guidance, and PG search support.',
    keywords: [
      'home',
      'best college in india',
      'college search',
      'college admission guidance',
      'top colleges',
      'pg near college',
    ],
    canonicalPath: '/',
  },
  about: {
    title: 'About Aao College | College Admission Experts & Counselors',
    description:
      'Know the Aao College team, mission, and track record in guiding students with college search, admissions, mentorship, and scholarship planning.',
    keywords: ['about aao college', 'admission experts', 'education counselors india'],
    canonicalPath: '/about',
  },
  services: {
    title: 'College Admission Services | Aao College',
    description:
      'Explore College Search, Admission Consulting, Course Counseling, Scholarship Guidance, and Entrance Exam Prep services with expert support.',
    keywords: [
      'college search',
      'admission consulting',
      'course counseling',
      'scholarship guidance',
      'entrance exam prep',
      'student loan assistance',
      'mentorship till placement',
    ],
    canonicalPath: '/services',
  },
  colleges: {
    title: 'Colleges in India: Courses, Fees & Admission | Aao College',
    description:
      'Browse and compare colleges by city, state, category, courses, fees, and placements. Find the right college with expert guidance.',
    keywords: ['colleges in india', 'college list', 'college comparison', 'college fees', 'college placements'],
    canonicalPath: '/colleges',
  },
  blog: {
    title: 'College Admission, Courses & Career Blog | Aao College',
    description:
      'Read practical articles on admissions, entrance exams, scholarships, career planning, and college life to make better education decisions.',
    keywords: ['college blog', 'admission tips', 'entrance exam tips', 'career guidance blog'],
    canonicalPath: '/blog',
  },
  pgListings: {
    title: 'Student PG & Hostel Listings Near Colleges | Aao College',
    description:
      'Discover approved PG and hostel listings near colleges with room types, rent range, facilities, and quick enquiry support.',
    keywords: ['pg near college', 'student pg', 'hostel near college', 'pg listing'],
    canonicalPath: '/get-pg',
  },
  pgRegister: {
    title: 'List Your PG | Add Student PG/Hostel Listing | Aao College',
    description:
      'PG owners can submit their property for student listings. Add PG details, facilities, rent, and photos for approval.',
    keywords: ['list your pg', 'add pg listing', 'student hostel listing'],
    canonicalPath: '/register-pg',
  },
  mentorship: {
    title: 'College Mentorship & Career Guidance | Aao College',
    description:
      'Connect with mentors from top colleges for admission strategy, profile building, and long-term career planning.',
    keywords: ['college mentorship', 'student mentor', 'career mentorship'],
    canonicalPath: '/mentorship',
  },
  contact: {
    title: 'Admission Enquiry & Counseling | Aao College',
    description:
      'Talk to admission counselors for college search, application support, scholarship guidance, and personalized counseling.',
    keywords: ['admission enquiry', 'college counseling', 'contact aao college'],
    canonicalPath: '/contact',
  },
  emi: {
    title: 'Education Loan EMI Calculator | Aao College',
    description:
      'Calculate monthly EMI, total interest, and repayment for education loans. Get expert support for student loan planning.',
    keywords: ['education loan emi calculator', 'student loan calculator', 'college loan assistance'],
    canonicalPath: '/emi-calculator',
  },
};

export const SERVICE_PAGE_SEO = {
  'college-search': {
    title: 'College Search Service | Aao College',
    description: 'Find the right college by course, location, budget, and career goal with expert-guided college search.',
    keywords: ['college search', 'find best college', 'college selection help'],
    canonicalPath: '/services/college-search',
    anchor: 'college-search',
  },
  'admission-consulting': {
    title: 'Admission Consulting Service | Aao College',
    description: 'Get step-by-step admission consulting for form filling, documentation, strategy, and seat confirmation.',
    keywords: ['admission consulting', 'college admission help', 'application guidance'],
    canonicalPath: '/services/admission-consulting',
    anchor: 'admission-consulting',
  },
  'course-counseling': {
    title: 'Course Counseling Service | Aao College',
    description: 'Get one-on-one course counseling to match your academic profile, interests, budget, preferred subjects, and long-term career plan.',
    keywords: ['course counseling', 'career counseling', 'course selection guidance'],
    canonicalPath: '/services/course-counseling',
    anchor: 'course-counseling',
  },
  'scholarship-guidance': {
    title: 'Scholarship Guidance Service | Aao College',
    description: 'Identify eligible scholarships and receive support for scholarship applications and financial planning.',
    keywords: ['scholarship guidance', 'education scholarship', 'financial aid counseling'],
    canonicalPath: '/services/scholarship-guidance',
    anchor: 'scholarship-guidance',
  },
  'entrance-exam-prep': {
    title: 'Entrance Exam Prep Guidance | Aao College',
    description: 'Get structured guidance for entrance-exam planning, syllabus coverage, study strategy, mock-test review, revision, and score improvement.',
    keywords: ['entrance exam prep', 'exam preparation guidance', 'college entrance coaching support'],
    canonicalPath: '/services/entrance-exam-prep',
    anchor: 'entrance-exam-prep',
  },
};
