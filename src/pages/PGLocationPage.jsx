import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import SeoHead from '@/components/common/SeoHead';
import PGCard from '@/components/pg/PGCard';
import PGEnquiryModal from '@/components/PGEnquiryModal';
import { supabase } from '@/lib/customSupabaseClient';
import { SITE_URL } from '@/lib/seo';
import { getPgPath, PUBLIC_PG_SELECT, resolvePgLocationLanding } from '@/lib/pgSeo';

const PGLocationPage = () => {
  const { locationSlug = '' } = useParams();
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showEnquiry, setShowEnquiry] = useState(false);
  const [selectedPg, setSelectedPg] = useState(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data } = await supabase.from('pg_listings').select(PUBLIC_PG_SELECT).order('created_at', { ascending: false });
      if (!active) return;
      setListings(data || []);
      setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const landing = useMemo(
    () => resolvePgLocationLanding(listings, locationSlug),
    [listings, locationSlug]
  );

  const openEnquiry = ({ location = '', pg = null } = {}) => {
    setSelectedPg(pg || { location });
    setShowEnquiry(true);
  };

  if (loading) {
    return <div className="min-h-[55vh] flex items-center justify-center"><Loader2 className="h-9 w-9 animate-spin text-blue-600" /></div>;
  }

  if (!landing) {
    return (
      <div className="container mx-auto min-h-[55vh] px-4 py-20 text-center">
        <SeoHead
          title="PG Location Guide Not Available | Aao College"
          description="This location does not yet have enough approved PG listings for a dedicated guide."
          canonicalPath={`/pg-in/${locationSlug}`}
          noIndex
        />
        <h1 className="text-3xl font-bold text-gray-900">PG location guide not available</h1>
        <p className="mt-3 text-gray-600">Browse all approved listings or send a location-specific enquiry.</p>
        <Link className="mt-6 inline-flex rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white" to="/get-pg">Browse all PGs</Link>
      </div>
    );
  }

  const breadcrumbs = [
    { label: 'Home', path: '/' },
    { label: 'Student PG', path: '/get-pg' },
    { label: `PG in ${landing.label}` },
  ];
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.label,
        item: `${SITE_URL}${item.path || landing.path}`,
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: `Student PG in ${landing.label}`,
      numberOfItems: landing.count,
      itemListElement: landing.listings.map((pg, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: pg.pg_name,
        url: `${SITE_URL}${getPgPath(pg)}`,
      })),
    },
  ];

  return (
    <>
      <SeoHead title={landing.title} description={landing.description} canonicalPath={landing.path} jsonLd={jsonLd} />
      <PGEnquiryModal
        isOpen={showEnquiry}
        onClose={() => setShowEnquiry(false)}
        prefillLocation={selectedPg?.location || landing.label}
        selectedPg={selectedPg}
      />
      <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
        <header className="border-b border-blue-100 bg-white py-10">
          <div className="container mx-auto px-4">
            <Breadcrumbs items={breadcrumbs} className="mb-6" />
            <h1 className="text-3xl font-bold text-gray-900 md:text-5xl">Student PG in {landing.label}</h1>
            <p className="mt-4 max-w-3xl text-lg leading-8 text-gray-600">{landing.description}</p>
            <p className="mt-3 text-sm text-gray-500">Availability and pricing can change. Confirm exact terms and visit the property before paying.</p>
          </div>
        </header>
        <main className="container mx-auto px-4 py-10">
          <div className="grid gap-7">
            {landing.listings.map((pg) => <PGCard key={pg.id} pg={pg} onEnquire={openEnquiry} />)}
          </div>
        </main>
      </div>
    </>
  );
};

export default PGLocationPage;
