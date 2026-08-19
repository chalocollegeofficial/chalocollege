import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { trackPageView } from '@/lib/analytics';

const isPublicRoute = (pathname) => !pathname.startsWith('/admin');

/** Sends one privacy-safe GA4 page_view for each public SPA route change. */
const AnalyticsTracker = () => {
  const location = useLocation();
  const lastTrackedPath = useRef(null);

  useEffect(() => {
    const pathname = location.pathname || '/';

    if (!isPublicRoute(pathname) || lastTrackedPath.current === pathname) return undefined;

    let completed = false;
    let timeoutId;
    const trackCurrentPage = () => {
      if (completed) return;
      completed = true;
      trackPageView({ pathname, title: document.title });
      lastTrackedPath.current = pathname;
      observer.disconnect();
      window.clearTimeout(timeoutId);
    };

    // Lazy route chunks can render after the location changes. Observe Helmet's
    // title mutation so the page_view receives the new page title, not the
    // previous route's title. The timeout covers pages that intentionally reuse it.
    const observer = new MutationObserver(trackCurrentPage);
    observer.observe(document.querySelector('title') || document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    timeoutId = window.setTimeout(trackCurrentPage, 1500);

    return () => {
      completed = true;
      observer.disconnect();
      window.clearTimeout(timeoutId);
    };
  }, [location.pathname]);

  return null;
};

export default AnalyticsTracker;
