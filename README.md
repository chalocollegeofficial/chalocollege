# Chalo College - Student Admission & PG Finder Platform

A comprehensive platform for students to find colleges, get admission guidance, and search for PG accommodations. Built with React, TailwindCSS, and Supabase.

## 📋 Table of Contents
1. [Project Overview](#project-overview)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Database Schema](#database-schema)
5. [Environment Variables](#environment-variables)
6. [Installation & Setup](#installation--setup)
7. [Data Access Patterns](#data-access-patterns)
8. [Authentication & RLS](#authentication--rls)

## 🚀 Project Overview
**Chalo College** solves the problem of fragmented information in the education sector. It connects students with:
- **Colleges:** Detailed listings with fees, courses, and placements.
- **Counseling:** Direct lead forms for expert guidance.
- **Accommodation:** A dedicated section for finding PGs and Hostels.
- **Success Stories:** Real examples of students placed in top institutions

## 🛠 Tech Stack
- **Frontend:** React 18, Vite, React Router 6
- **Styling:** TailwindCSS, Shadcn/UI, Lucide Icons
- **Animations:** Framer Motion
- **Backend/Database:** Supabase (PostgreSQL + Auth + Storage)
- **State Management:** React Context (Auth) + Local State

## 📂 Project Structure"# college-consultancy-website-" 
"# chalocollege" 
"# chalocollege" 

## Google Analytics 4 (optional)

Analytics is disabled unless `VITE_GA_MEASUREMENT_ID` is configured. Copy `.env.example` to `.env.local` and set it to the GA4 web-stream measurement ID from Google Analytics:

```env
VITE_GA_MEASUREMENT_ID=your_measurement_id
```

The loader disables automatic page views because React Router page changes are tracked by `AnalyticsTracker`. In the GA4 web stream's Enhanced Measurement settings, also disable **Page changes based on browser history events** to prevent duplicate page views.

Mount the tracker once inside `BrowserRouter`:

```jsx
import AnalyticsTracker from '@/components/common/AnalyticsTracker';

<Router>
  <AnalyticsTracker />
  {/* routes */}
</Router>
```

Conversion helpers live in `src/lib/analytics.js`. Call them only after a successful database submission. They accept only non-personal context such as a page source, college/listing ID, slug, or city; do not send names, phone numbers, email addresses, free-text messages, or other student data to GA4. Advertising and personalization signals are disabled, and the loader honors browser Do Not Track and Global Privacy Control signals.

## SEO quality and Search Console reports

The production build generates the sitemap index, prerenders every public sitemap route, and fails if a URL is missing, non-indexable, duplicated, incorrectly canonicalized, or unreachable through internal links:

```bash
npm run build
```

Use the content report to identify missing verified college, course, and blog facts without inventing values:

```bash
npm run seo:content-audit
```

For a live Search Console report, provide a temporary server-side OAuth token with access to the configured property. Never expose this token through a `VITE_` variable or commit it:

```bash
GSC_ACCESS_TOKEN='temporary-oauth-token' npm run seo:gsc-report
```

The report shows sitemap submitted/indexed counts, top pages for the previous 28-day window, and up to five configured URL Inspection samples.
