import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/customSupabaseClient';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import ImageGallery from '@/components/common/ImageGallery';
import PGEnquiryModal from '@/components/PGEnquiryModal';
import { Loader2, Search, MapPin, Home, PlayCircle, BedDouble, IndianRupee, ShieldCheck } from 'lucide-react';
import SeoHead from '@/components/common/SeoHead';
import { STATIC_PAGE_SEO } from '@/lib/seo';
import { getCuratedPgLocationLandings, getPgPath, PUBLIC_PG_SELECT } from '@/lib/pgSeo';

const PGListingsPage = () => {
  const pageSeo = STATIC_PAGE_SEO.pgListings;
  const { toast } = useToast();

  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchTerm, setSearchTerm] = useState('');
  const [showEnquiry, setShowEnquiry] = useState(false);
  const [prefillLocation, setPrefillLocation] = useState('');
  const [selectedPg, setSelectedPg] = useState(null);

  useEffect(() => {
    fetchListings();
  }, []);

  const fetchListings = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('pg_listings')
        .select(PUBLIC_PG_SELECT)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setListings(data || []);
    } catch (error) {
      console.error(error);
      toast({
        title: 'Error',
        description: 'Failed to fetch PG listings',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const isApproved = (pg) => {
    if (!pg || typeof pg !== 'object') return false;

    const hasIsApproved = Object.prototype.hasOwnProperty.call(pg, 'is_approved');
    const hasApproved = Object.prototype.hasOwnProperty.call(pg, 'approved');
    const hasStatus = Object.prototype.hasOwnProperty.call(pg, 'status');
    const hasApprovalStatus = Object.prototype.hasOwnProperty.call(pg, 'approval_status');

    // Legacy records: if no approval columns exist, treat as approved.
    if (!hasIsApproved && !hasApproved && !hasStatus && !hasApprovalStatus) return true;

    if (hasIsApproved && pg.is_approved === true) return true;
    if (hasApproved && pg.approved === true) return true;
    if (hasStatus && String(pg.status || '').toLowerCase() === 'approved') return true;
    if (hasApprovalStatus && String(pg.approval_status || '').toLowerCase() === 'approved') return true;

    return false;
  };

  const filtered = useMemo(() => {
    const approvedListings = (listings || []).filter(isApproved);
    const q = (searchTerm || '').trim().toLowerCase();
    if (!q) return approvedListings;

    return approvedListings.filter((pg) => {
      const name = (pg.pg_name || '').toLowerCase();
      const loc = (pg.location || '').toLowerCase();
      return name.includes(q) || loc.includes(q);
    });
  }, [listings, searchTerm]);

  const locationLandings = useMemo(
    () => getCuratedPgLocationLandings(listings),
    [listings]
  );

  const openEnquiry = ({ location = '', pg = null } = {}) => {
    setPrefillLocation(location || '');
    setSelectedPg(pg);
    setShowEnquiry(true);
  };

  const parseFacilities = (fac) => {
    if (!fac) return [];
    if (Array.isArray(fac)) return fac.filter(Boolean);
    if (typeof fac === 'string') {
      return fac.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [];
  };

  const pgListingSchema = useMemo(() => {
    const elements = (listings || [])
      .filter(isApproved)
      .slice(0, 20)
      .map((pg, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: pg.pg_name || 'PG Listing',
        item: `https://aaocollege.com${getPgPath(pg)}`,
      }));

    if (elements.length === 0) return null;

    return {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Student PG Listings',
      itemListElement: elements,
    };
  }, [listings]);

  return (
    <>
      <SeoHead
        title={pageSeo.title}
        description={pageSeo.description}
        keywords={pageSeo.keywords}
        canonicalPath={pageSeo.canonicalPath}
        jsonLd={pgListingSchema}
      />

      <PGEnquiryModal
        isOpen={showEnquiry}
        onClose={() => setShowEnquiry(false)}
        prefillLocation={prefillLocation}
        selectedPg={selectedPg}
      />

      <div className="bg-gradient-to-b from-blue-50 to-white min-h-screen">
        {/* Header */}
        <section className="py-8 bg-white shadow-sm sticky top-16 z-40">
          <div className="container mx-auto px-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                Find Your <span className="text-blue-600">PG</span>
              </h1>

              <div className="relative max-w-md w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  className="w-full pl-10 pr-4 py-2 border rounded-full bg-gray-50 focus:bg-white focus:ring-2 focus:ring-blue-100 outline-none transition-all"
                  placeholder="Search by PG name or location..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              {/* ✅ Actions */}
              <div className="flex items-center gap-3">
                <Button
                  onClick={() => openEnquiry({ location: '', pg: null })}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  Send Enquiry
                </Button>

                {/* ✅ List Your PG moved here */}
                <Button
                  asChild
                  variant="outline"
                  className="border-blue-200 text-blue-700 hover:bg-blue-50"
                >
                  <Link to="/register-pg">List Your PG</Link>
                </Button>
              </div>
            </div>

            {/* Optional small helper text under header */}
            {/* <div className="mt-4 flex items-center gap-2 text-xs text-gray-500">
              <ShieldCheck className="h-4 w-4 text-green-600" />
              <span>
                Approved listings only. Contact details are shared after enquiry (phone number is not shown publicly).
              </span>
            </div> */}
          </div>
        </section>

        {/* Content */}
        <section className="py-8">
          <div className="container mx-auto px-4">
            {locationLandings.length > 0 && (
              <nav className="mb-7 rounded-xl border border-blue-100 bg-white p-5 shadow-sm" aria-label="PG location guides">
                <h2 className="text-lg font-bold text-gray-900">Browse PGs by location</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {locationLandings.map((location) => (
                    <Link
                      key={location.path}
                      to={location.path}
                      className="rounded-full border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-800 hover:bg-blue-100"
                    >
                      PG in {location.label} ({location.count})
                    </Link>
                  ))}
                </div>
              </nav>
            )}

            <div className="mb-4 flex items-center justify-between">
              <p className="text-gray-600 text-sm">
                {loading ? 'Loading...' : `Showing ${filtered.length} results`}
              </p>
            </div>

            {loading ? (
              <div className="flex justify-center items-center py-20">
                <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-xl shadow border border-dashed border-gray-300">
                <h3 className="text-xl font-medium text-gray-900">No PG found</h3>
                <p className="text-gray-500 mt-2">Try searching with a different name or location.</p>
                <Button variant="link" className="text-blue-600 mt-2" onClick={() => setSearchTerm('')}>
                  Clear search
                </Button>
              </div>
            ) : (
              <div className="grid gap-6">
                {filtered.map((pg) => {
                  const facilities = parseFacilities(pg.facilities);
                  return (
                    <article
                      key={pg.id}
                      className="bg-white rounded-xl shadow-lg overflow-hidden hover:shadow-xl transition-all hover:-translate-y-1"
                    >
                      <div className="grid md:grid-cols-3 gap-6">
                        <Link
                          to={getPgPath(pg)}
                          className="md:col-span-1"
                          aria-label={`View ${pg.pg_name || 'PG'} details`}
                        >
                          <ImageGallery
                            images={pg.images}
                            alt={`${pg.pg_name || 'Student PG'} in ${pg.location || 'India'}`}
                            className="h-full min-h-[220px]"
                            sizes="(min-width: 768px) 33vw, 100vw"
                          />
                        </Link>

                        <div className="md:col-span-2 p-6">
                          <div className="flex items-start justify-between mb-3">
                            <div>
                              <Link to={getPgPath(pg)}>
                                <h2 className="text-2xl font-bold text-gray-900 mb-2 hover:text-blue-700 transition-colors">
                                  {pg.pg_name || 'PG'}
                                </h2>
                              </Link>

                              <div className="flex items-center text-gray-600">
                                <MapPin className="h-4 w-4 mr-2" />
                                <span>{pg.location || 'N/A'}</span>
                              </div>
                            </div>

                            <div className="hidden sm:flex items-center bg-blue-50 px-3 py-1 rounded-lg text-blue-700">
                              <Home className="h-4 w-4 mr-1" />
                              <span className="text-sm font-semibold">PG</span>
                            </div>
                          </div>

                          <div className="mb-4 flex items-center gap-2 text-xs text-gray-500">
                            <ShieldCheck className="h-4 w-4 text-green-600" />
                            <span>
                              Approved listings only. Contact details are shared after you send an enquiry.
                            </span>
                          </div>

                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                            <div className="flex items-center text-gray-600">
                              <BedDouble className="h-4 w-4 mr-2 text-purple-600" />
                              <div>
                                <p className="text-xs text-gray-500">Room Type</p>
                                <p className="font-semibold text-gray-900">{pg.room_type || 'N/A'}</p>
                              </div>
                            </div>

                            <div className="flex items-center text-gray-600">
                              <IndianRupee className="h-4 w-4 mr-2 text-green-600" />
                              <div>
                                <p className="text-xs text-gray-500">Rent</p>
                                <p className="font-semibold text-gray-900">{pg.rent_range || 'N/A'}</p>
                              </div>
                            </div>
                          </div>

                          {facilities.length > 0 && (
                            <div className="mb-4">
                              <p className="text-sm text-gray-500 mb-2">Facilities:</p>
                              <div className="flex flex-wrap gap-2">
                                {facilities.slice(0, 8).map((f, idx) => (
                                  <span
                                    key={idx}
                                    className="bg-gray-100 text-gray-700 px-3 py-1 rounded-lg text-sm font-medium"
                                  >
                                    {f}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap gap-3 items-center">
                            <Button asChild className="bg-blue-600 hover:bg-blue-700">
                              <Link to={getPgPath(pg)}>View PG Details</Link>
                            </Button>
                            <Button
                              onClick={() => openEnquiry({ location: pg.location, pg })}
                              variant="outline"
                              className="border-blue-200 text-blue-700 hover:bg-blue-50"
                            >
                              Send Enquiry
                            </Button>

                            {pg.video_url && (
                              <a
                                href={pg.video_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center justify-center h-10 px-4 rounded-md border border-red-200 bg-white text-red-600 hover:bg-red-50 hover:text-red-700 font-medium transition-colors text-sm"
                                title="Watch Video"
                              >
                                <PlayCircle className="h-4 w-4 mr-2" />
                                Video Tour
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </>
  );
};

export default PGListingsPage;
