const GA4_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]+$/i;
const SCRIPT_ID = 'aao-college-ga4';
const INITIALIZED_KEY = '__AAO_COLLEGE_GA4_MEASUREMENT_ID__';

const getMeasurementId = () => {
  const value = import.meta.env.VITE_GA_MEASUREMENT_ID;
  return typeof value === 'string' ? value.trim() : '';
};

const hasBrowserPrivacyOptOut = () => {
  if (typeof navigator === 'undefined') return false;

  const doNotTrack = navigator.doNotTrack || window.doNotTrack;
  return navigator.globalPrivacyControl === true || doNotTrack === '1' || doNotTrack === 'yes';
};

const cleanValue = (value, maxLength = 100) => {
  if (value === undefined || value === null) return undefined;

  const cleaned = String(value).trim();
  return cleaned ? cleaned.slice(0, maxLength) : undefined;
};

const removeEmptyValues = (values) => Object.fromEntries(
  Object.entries(values).filter(([, value]) => value !== undefined && value !== ''),
);

const privacySafePath = (pathname = '/') => {
  const path = cleanValue(pathname, 500) || '/';
  const pathWithoutQueryOrHash = path.split(/[?#]/, 1)[0] || '/';
  return pathWithoutQueryOrHash.startsWith('/') ? pathWithoutQueryOrHash : `/${pathWithoutQueryOrHash}`;
};

const sendEvent = (eventName, parameters = {}) => {
  try {
    if (!initializeAnalytics()) return false;

    window.gtag('event', eventName, {
      ...removeEmptyValues(parameters),
      send_to: getMeasurementId(),
    });

    return true;
  } catch {
    // Analytics must never interrupt a form submission or navigation.
    return false;
  }
};

/**
 * Loads and configures gtag.js once. Analytics stays completely disabled when
 * VITE_GA_MEASUREMENT_ID is absent/invalid or the browser sends DNT/GPC.
 */
export const initializeAnalytics = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;

  const measurementId = getMeasurementId();
  if (!GA4_MEASUREMENT_ID_PATTERN.test(measurementId) || hasBrowserPrivacyOptOut()) return false;

  if (window[INITIALIZED_KEY] === measurementId) return true;

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function gtag() {
    window.dataLayer.push(arguments);
  };

  // Advertising/personalization signals are intentionally disabled. This is
  // analytics-only setup; a consent banner can further update consent later.
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    personalization_storage: 'denied',
    analytics_storage: 'granted',
    functionality_storage: 'granted',
    security_storage: 'granted',
  });
  window.gtag('js', new Date());
  window.gtag('config', measurementId, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  if (!document.getElementById(SCRIPT_ID)) {
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(script);
  }

  window[INITIALIZED_KEY] = measurementId;
  return true;
};

export const isAnalyticsConfigured = () => GA4_MEASUREMENT_ID_PATTERN.test(getMeasurementId());

/** Tracks one virtual page view. Query strings and hashes are omitted by design. */
export const trackPageView = ({ pathname, title } = {}) => {
  if (typeof window === 'undefined') return false;

  const pagePath = privacySafePath(pathname || window.location.pathname);
  return sendEvent('page_view', {
    page_path: pagePath,
    page_location: `${window.location.origin}${pagePath}`,
    page_title: cleanValue(title || document.title, 300),
  });
};

/** Tracks a click through to a college page without collecting student data. */
export const trackCollegeDetailClick = ({ collegeId, collegeSlug, source = 'unknown' } = {}) => sendEvent(
  'select_content',
  {
    content_type: 'college',
    item_id: cleanValue(collegeSlug || collegeId),
    link_source: cleanValue(source),
  },
);

/** Call only after a counseling enquiry has been successfully stored. */
export const trackCounselingEnquiryConversion = ({
  source = 'unknown',
  collegeId,
  collegeSlug,
  serviceSlug,
} = {}) => sendEvent('generate_lead', {
  lead_type: 'counseling',
  form_source: cleanValue(source),
  college_id: cleanValue(collegeSlug || collegeId),
  service_id: cleanValue(serviceSlug),
});

/** Call only after a PG enquiry has been successfully stored. */
export const trackPgEnquiryConversion = ({
  source = 'unknown',
  listingId,
  listingSlug,
  city,
} = {}) => sendEvent('generate_lead', {
  lead_type: 'pg_enquiry',
  form_source: cleanValue(source),
  listing_id: cleanValue(listingSlug || listingId),
  city: cleanValue(city),
});
