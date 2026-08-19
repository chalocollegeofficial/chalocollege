const UUID_REGEX = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

// Public pages deliberately exclude owner phone/email/name fields. Enquiries
// are routed through the protected form instead of exposing vendor PII.
export const PUBLIC_PG_SELECT = [
  'id',
  'pg_name',
  'location',
  'room_type',
  'rent_range',
  'facilities',
  'images',
  'created_at',
  'video_url',
  'status',
  'is_approved',
  'meta_title',
  'meta_description',
].join(',');

const slugify = (value = '') => {
  const clean = String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return clean || 'student-pg';
};

const uuidToBase36 = (uuid) => {
  const hex = String(uuid || '').replace(/-/g, '').toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex)) return '';
  return BigInt(`0x${hex}`).toString(36);
};

const base36ToUuid = (token) => {
  const value = String(token || '').toLowerCase();
  if (!/^[0-9a-z]{10,30}$/.test(value)) return '';

  try {
    let number = 0n;
    for (const character of value) {
      const parsed = parseInt(character, 36);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 35) return '';
      number = number * 36n + BigInt(parsed);
    }

    const hex = number.toString(16).padStart(32, '0');
    if (!/^[0-9a-f]{32}$/.test(hex)) return '';
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  } catch {
    return '';
  }
};

export const parsePgArray = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value !== 'string') return [];

  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) return parsed.filter(Boolean);
  } catch {
    // Some legacy facility fields are comma-separated instead of JSON.
  }

  return value.split(',').map((item) => item.trim()).filter(Boolean);
};

export const isPgApproved = (pg) => {
  if (!pg || typeof pg !== 'object') return false;
  if (Object.prototype.hasOwnProperty.call(pg, 'is_approved')) return pg.is_approved === true;
  if (Object.prototype.hasOwnProperty.call(pg, 'approved')) return pg.approved === true;
  if (Object.prototype.hasOwnProperty.call(pg, 'status')) {
    return String(pg.status || '').toLowerCase() === 'approved';
  }
  if (Object.prototype.hasOwnProperty.call(pg, 'approval_status')) {
    return String(pg.approval_status || '').toLowerCase() === 'approved';
  }
  return true;
};

export const isPgSeoEligible = (pg) => {
  if (!isPgApproved(pg)) return false;
  if (!String(pg?.pg_name || '').trim() || !String(pg?.location || '').trim()) return false;

  const usefulFields = [
    String(pg?.room_type || '').trim(),
    String(pg?.rent_range || '').trim(),
    parsePgArray(pg?.facilities).length > 0 ? 'facilities' : '',
    parsePgArray(pg?.images).length > 0 ? 'images' : '',
  ].filter(Boolean);

  return usefulFields.length >= 2;
};

export const createPgSlug = (pg) => {
  const base = slugify(`${pg?.pg_name || 'student-pg'} ${pg?.location || ''}`);
  const token = uuidToBase36(pg?.id || '');
  return token ? `${base}-${token}` : base;
};

export const extractPgIdFromSlug = (slugOrId = '') => {
  const raw = String(slugOrId || '').trim();
  const uuid = raw.match(UUID_REGEX)?.[0];
  if (uuid) return uuid.toLowerCase();
  return base36ToUuid(raw.split('-').filter(Boolean).pop() || '') || raw;
};

export const getPgPath = (pg) => `/get-pg/${createPgSlug(pg)}`;

export const getPgLocationSlug = (location) => slugify(location);

export const getPgLocationPath = (location) =>
  `/pg-in/${getPgLocationSlug(location)}`;

export const getCuratedPgLocationLandings = (pgListings = [], minimum = 2) => {
  const groups = new Map();

  for (const pg of (pgListings || []).filter(isPgSeoEligible)) {
    const label = String(pg.location || '').trim().replace(/\s+/g, ' ');
    const key = label.toLowerCase();
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, { label, listings: [] });
    groups.get(key).listings.push(pg);
  }

  return Array.from(groups.values())
    .filter((landing) => landing.listings.length >= minimum)
    .map((landing) => ({
      ...landing,
      slug: getPgLocationSlug(landing.label),
      path: getPgLocationPath(landing.label),
      count: landing.listings.length,
      title: `Student PG in ${landing.label}: Rent, Rooms & Facilities | Aao College`,
      description: `Compare ${landing.listings.length} approved student PG listings in ${landing.label}. Check room types, rent ranges and facilities, then send a private enquiry.`,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
};

export const resolvePgLocationLanding = (pgListings, locationSlug) =>
  getCuratedPgLocationLandings(pgListings).find(
    (landing) => landing.slug === locationSlug
  ) || null;
