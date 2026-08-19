import React from 'react';
import { Link } from 'react-router-dom';
import SeoHead from '@/components/common/SeoHead';
import { Button } from '@/components/ui/button';

const NotFoundPage = () => (
  <>
    <SeoHead
      title="Page Not Found | Aao College"
      description="The requested page could not be found."
      noIndex
      includeCanonical={false}
    />
    <section className="min-h-[65vh] bg-slate-50 px-4 py-20 text-center">
      <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-blue-600">404 error</p>
      <h1 className="mb-4 text-4xl font-bold text-slate-900">Page not found</h1>
      <p className="mx-auto mb-8 max-w-xl text-slate-600">
        The page may have moved, been removed, or the address may be incorrect.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link to="/">Return home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/colleges">Browse colleges</Link>
        </Button>
      </div>
    </section>
  </>
);

export default NotFoundPage;

