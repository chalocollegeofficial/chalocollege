import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigationType } from 'react-router-dom';
import { Toaster } from '@/components/ui/toaster';
import AnalyticsTracker from '@/components/common/AnalyticsTracker';

// --- Scroll restoration ---
// Keeps the user at the same scroll position when they navigate back to a page
// (especially important for long listings like /colleges).
const SCROLL_STORAGE_PREFIX = 'scroll-pos:';

const getScrollStorageKey = (location) => `${location.pathname}${location.search}`;

function ScrollRestoration() {
  const location = useLocation();
  const navigationType = useNavigationType();

  // Ensure the browser doesn't fight our manual restoration.
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  // Save scroll position for the current route when we leave it.
  useEffect(() => {
    const key = getScrollStorageKey(location);
    return () => {
      try {
        sessionStorage.setItem(`${SCROLL_STORAGE_PREFIX}${key}`, String(window.scrollY || 0));
      } catch {
        // ignore storage errors (private mode, quota, etc.)
      }
    };
  }, [location]);

  // Restore scroll position on back/forward navigation.
  useEffect(() => {
    const key = getScrollStorageKey(location);

    // Restore on POP (browser back/forward), or when a navigation explicitly asks for it,
    // and also for long listing pages (like /colleges) when we have a saved position.
    let stored = null;
    try {
      stored = sessionStorage.getItem(`${SCROLL_STORAGE_PREFIX}${key}`);
    } catch {
      stored = null;
    }

    const isListingPage = location.pathname === '/colleges';
    const shouldRestore =
      navigationType === 'POP' ||
      location.state?.restoreScroll === true ||
      (isListingPage && stored !== null);

    if (shouldRestore) {
      const y = parseInt(stored || '0', 10);
      const targetY = Number.isFinite(y) ? y : 0;

      // Wait until the next paint so layout is ready.
      requestAnimationFrame(() => {
        window.scrollTo(0, targetY);
      });
      return;
    }

    // Default behavior for new navigations: go to top (or hash target).
    if (location.hash) {
      const id = location.hash.replace('#', '');
      requestAnimationFrame(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView();
        else window.scrollTo(0, 0);
      });
    } else {
      window.scrollTo(0, 0);
    }
  }, [location.key, location.hash, location.search, location.pathname, navigationType, location.state]);

  return null;
}

// Keep every route in its own async chunk. In particular, admin-only editors,
// charts, and management screens are no longer part of the public bundle.
const PublicLayout = lazy(() => import('@/components/layout/PublicLayout'));
const HomePage = lazy(() => import('@/pages/HomePage'));
const AboutPage = lazy(() => import('@/pages/AboutPage'));
const ServicesPage = lazy(() => import('@/pages/ServicesPage'));
const CollegeListingsPage = lazy(() => import('@/pages/CollegeListingsPage'));
const CollegeDetailPage = lazy(() => import('@/pages/CollegeDetailPage'));
const CollegeCoursesPage = lazy(() => import('@/pages/CollegeCoursesPage'));
const CollegeCourseDetailPage = lazy(() => import('@/pages/CollegeCourseDetailPage'));
const CollegeSeoLandingPage = lazy(() => import('@/pages/CollegeSeoLandingPage'));
const ContactPage = lazy(() => import('@/pages/ContactPage'));
const BlogPage = lazy(() => import('@/pages/BlogPage'));
const BlogDetailPage = lazy(() => import('@/pages/BlogDetailPage'));
const PGListingsPage = lazy(() => import('@/pages/PGListingsPage'));
const PGRegisterPage = lazy(() => import('@/pages/PGRegisterPage'));
const PGDetailPage = lazy(() => import('@/pages/PGDetailPage'));
const PGLocationPage = lazy(() => import('@/pages/PGLocationPage'));
const MentorshipPage = lazy(() => import('@/pages/MentorshipPage'));
const EMICalculatorPage = lazy(() => import('@/pages/EMICalculatorPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const TrustPage = lazy(() => import('@/pages/TrustPage'));

const AdminLayout = lazy(() => import('@/pages/admin/AdminLayout'));
const AdminLogin = lazy(() => import('@/pages/admin/AdminLogin'));
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const AdminSeoDashboard = lazy(() => import('@/pages/admin/AdminSeoDashboard'));
const AdminLeads = lazy(() => import('@/pages/admin/AdminLeads'));
const AdminUnifiedLeads = lazy(() => import('@/pages/admin/AdminUnifiedLeads'));
const AdminBlogs = lazy(() => import('@/pages/admin/AdminBlogs'));
const AdminColleges = lazy(() => import('@/pages/admin/AdminColleges'));
const AdminPGEnquiries = lazy(() => import('@/pages/admin/AdminPGEnquiries'));
const AdminPGListings = lazy(() => import('@/pages/admin/AdminPGListings'));
const AdminSuccessStories = lazy(() => import('@/pages/admin/AdminSuccessStories'));
const AdminReviews = lazy(() => import('@/pages/admin/AdminReviews'));
const ProtectedAdminRoute = lazy(() => import('@/pages/admin/ProtectedAdminRoute'));
const AuthProvider = lazy(() =>
  import('@/contexts/SupabaseAuthContext').then((module) => ({
    default: module.AuthProvider,
  }))
);

const RouteLoadingFallback = () => (
  <div
    data-route-loading="true"
    className="min-h-[50vh] flex items-center justify-center text-sm text-gray-500"
    role="status"
    aria-live="polite"
  >
    <span className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" aria-hidden="true" />
    <span className="sr-only">Loading page</span>
  </div>
);

function App() {
  return (
    <Router>
        <AnalyticsTracker />
        {/* Maintains scroll position when navigating back (e.g., College listings → College detail → Back) */}
        <ScrollRestoration />

        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes>
          {/* Admin Routes - Login is PUBLIC */}
          <Route
            path="/admin/login"
            element={
              <AuthProvider>
                <AdminLogin />
              </AuthProvider>
            }
          />

          {/* Protected Admin Section */}
          <Route
            path="/admin"
            element={
              <AuthProvider>
                <ProtectedAdminRoute>
                  <AdminLayout />
                </ProtectedAdminRoute>
              </AuthProvider>
            }
          >
            {/* Redirect /admin to /admin/dashboard */}
            <Route index element={<Navigate to="/admin/dashboard" replace />} />

            {/* Actual Dashboard Route */}
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="seo" element={<AdminSeoDashboard />} />

            <Route path="leads" element={<AdminLeads />} />
            <Route path="unified-leads" element={<AdminUnifiedLeads />} />
            <Route path="blogs" element={<AdminBlogs />} />
            <Route path="colleges" element={<AdminColleges />} />
            <Route path="reviews" element={<AdminReviews />} />
            <Route path="pg-enquiries" element={<AdminPGEnquiries />} />
            <Route path="pg-listings" element={<AdminPGListings />} />
            <Route path="success-stories" element={<AdminSuccessStories />} />
          </Route>

          {/* Public Routes */}
          <Route
            path="/*"
            element={
              <PublicLayout>
                <Suspense fallback={<RouteLoadingFallback />}>
                  <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/services" element={<ServicesPage />} />
                  <Route path="/services/:serviceSlug" element={<ServicesPage />} />
                  <Route path="/mentorship" element={<MentorshipPage />} />
                  <Route path="/emi-calculator" element={<EMICalculatorPage />} />
                  <Route path="/colleges" element={<CollegeListingsPage />} />
                  <Route path="/colleges-in/:citySlug/:categoryKey" element={<CollegeSeoLandingPage mode="city-category" />} />
                  <Route path="/colleges-in/:citySlug" element={<CollegeSeoLandingPage mode="city" />} />
                  <Route path="/courses/:categoryKey/colleges" element={<CollegeSeoLandingPage mode="category" />} />

                  {/* ✅ SEO-friendly College + Course URLs */}
                  <Route path="/colleges/:collegeSlug/courses/:courseSlug" element={<CollegeCourseDetailPage />} />
                  <Route path="/colleges/:collegeSlug/courses" element={<CollegeCoursesPage />} />
                  <Route path="/colleges/:collegeSlug" element={<CollegeDetailPage />} />

                  <Route path="/get-pg" element={<PGListingsPage />} />
                  <Route path="/get-pg/:pgSlug" element={<PGDetailPage />} />
                  <Route path="/pg-in/:locationSlug" element={<PGLocationPage />} />
                  <Route path="/register-pg" element={<PGRegisterPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/blog" element={<BlogPage />} />
                  <Route path="/blog/:blogSlug/:blogId" element={<BlogDetailPage />} />
                  <Route path="/blog/:id" element={<BlogDetailPage />} />
                  <Route path="/editorial-policy" element={<TrustPage pageKey="editorial-policy" />} />
                  <Route path="/college-data-methodology" element={<TrustPage pageKey="college-data-methodology" />} />
                  <Route path="/authors/aao-college-team" element={<TrustPage pageKey="authors/aao-college-team" />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </PublicLayout>
            }
          />
          </Routes>
        </Suspense>

        <Toaster />
    </Router>
  );
}

export default App;
