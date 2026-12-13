import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BedDouble, IndianRupee, Loader2, MapPin, ShieldCheck } from 'lucide-react';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import ImageGallery from '@/components/common/ImageGallery';
import SeoHead from '@/components/common/SeoHead';
import PGEnquiryModal from '@/components/PGEnquiryModal';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/customSupabaseClient';
import { SITE_URL } from '@/lib/seo';
import {
  createPgSlug,
  extractPgIdFromSlug,
  getPgPath,
  getPgLocationPath,
  isPgApproved,
  parsePgArray,
  PUBLIC_PG_SELECT,
} from '@/lib/pgSeo';

const PGDetailPage = () => {
  const { pgSlug = '' } = useParams();
  const [pg, setPg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showEnquiry, setShowEnquiry] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const id = extractPgIdFromSlug(pgSlug);
      const { data } = await supabase.from('pg_listings').select(PUBLIC_PG_SELECT).eq('id', id).maybeSingle();
      if (!active) return;
      setPg(data && isPgApproved(data) ? data : null);
      setLoading(false);
    };
    load();
    return () => {
      active = false;
    };
  }, [pgSlug]);

  const facilities = useMemo(() => parsePgArray(pg?.facilities), [pg]);
  const images = useMemo(() => parsePgArray(pg?.images), [pg]);
  const canonicalPath = pg ? getPgPath(pg) : `/get-pg/${pgSlug}`;
  const title = pg?.meta_title || `${pg?.pg_name || 'Student PG'} in ${pg?.location || 'India'} | Aao College`;
  const description = pg?.meta_description || (
    `View room types, rent range and facilities for ${pg?.pg_name || 'this student PG'} in ${pg?.location || 'India'}, then send a private enquiry.`
  );

  const breadcrumbs = pg
    ? [
        { label: 'Home', path: '/' },
        { label: 'Student PG', path: '/get-pg' },
        ...(pg.location ? [{ label: `PG in ${pg.location}`, path: getPgLocationPath(pg.location) }] : []),
        { label: pg.pg_name || 'PG details' },
      ]
    : [];

  const jsonLd = pg
    ? [
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: breadcrumbs.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.label,
            item: `${SITE_URL}${item.path || canonicalPath}`,
          })),
        },
        {
          '@context': 'https://schema.org',
          '@type': 'Place',
          name: pg.pg_name,
          description,
          url: `${SITE_URL}${canonicalPath}`,
          image: images,
          address: {
            '@type': 'PostalAddress',
            addressLocality: pg.location,
            addressCountry: 'IN',
          },
          amenityFeature: facilities.map((facility) => ({
            '@type': 'LocationFeatureSpecification',
            name: facility,
            value: true,
          })),
        },
      ]
    : null;

  if (loading) {
    return <div className="min-h-[55vh] flex items-center justify-center"><Loader2 className="h-9 w-9 animate-spin text-blue-600" /></div>;
  }

  if (!pg) {
    return (
      <div className="container mx-auto min-h-[55vh] px-4 py-20 text-center">
        <SeoHead
          title="PG Listing Not Found | Aao College"
          description="This PG listing is not available. Browse approved student PG listings instead."
          canonicalPath={`/get-pg/${pgSlug}`}
        />
        <h1 className="text-3xl font-bold text-gray-900">PG listing not found</h1>
        <p className="mt-3 text-gray-600">The listing may be unavailable or awaiting approval.</p>
        <Link className="mt-6 inline-flex rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white" to="/get-pg">Browse approved PGs</Link>
      </div>
    );
  }

  const canonicalSlug = createPgSlug(pg);

  return (
    <>
      <SeoHead
        title={title}
        description={description}
        canonicalPath={`/get-pg/${canonicalSlug}`}
        ogImage={images[0]}
        jsonLd={jsonLd}
      />
      <PGEnquiryModal
        isOpen={showEnquiry}
        onClose={() => setShowEnquiry(false)}
        prefillLocation={pg.location || ''}
        selectedPg={pg}
      />

      <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white py-10">
        <div className="container mx-auto px-4">
          <Breadcrumbs items={breadcrumbs} className="mb-7" />
          <div className="grid gap-8 lg:grid-cols-2">
            <ImageGallery
              images={pg.images}
              alt={`${pg.pg_name} student accommodation in ${pg.location}`}
              className="min-h-[320px] overflow-hidden rounded-2xl bg-white shadow-lg md:min-h-[460px]"
            />
            <article className="rounded-2xl bg-white p-7 shadow-lg md:p-9">
              <p className="inline-flex items-center rounded-full bg-green-100 px-3 py-1 text-sm font-semibold text-green-800">
                <ShieldCheck className="mr-2 h-4 w-4" /> Approved listing
              </p>
              <h1 className="mt-4 text-3xl font-bold text-gray-900 md:text-4xl">{pg.pg_name}</h1>
              <p className="mt-3 flex items-center text-gray-600"><MapPin className="mr-2 h-5 w-5 text-blue-600" /> {pg.location}</p>

              <div className="mt-7 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-purple-50 p-4">
                  <p className="text-sm text-gray-500">Room type</p>
                  <p className="mt-1 flex items-center font-bold text-gray-900"><BedDouble className="mr-2 h-5 w-5 text-purple-600" /> {pg.room_type || 'Ask owner'}</p>
                </div>
                <div className="rounded-xl bg-green-50 p-4">
                  <p className="text-sm text-gray-500">Rent range</p>
                  <p className="mt-1 flex items-center font-bold text-gray-900"><IndianRupee className="mr-2 h-5 w-5 text-green-600" /> {pg.rent_range || 'Ask owner'}</p>
                </div>
              </div>

              {facilities.length > 0 ? (
                <section className="mt-7">
                  <h2 className="text-xl font-bold text-gray-900">Facilities</h2>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {facilities.map((facility) => (
                      <li key={facility} className="rounded-full bg-gray-100 px-3 py-2 text-sm text-gray-700">{facility}</li>
                    ))}
                  </ul>
                </section>
              ) : null}

              <div className="mt-8 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-6 text-blue-900">
                Contact information is not displayed publicly. Ask about availability, deposit, food,
                house rules, exact address and a property visit through the private enquiry form.
              </div>
              <Button className="mt-6 w-full bg-blue-600 hover:bg-blue-700" size="lg" onClick={() => setShowEnquiry(true)}>
                Send Private Enquiry
              </Button>
            </article>
          </div>
        </div>
      </div>
    </>
  );
};

export default PGDetailPage;
