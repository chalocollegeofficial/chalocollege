import React from 'react';
import { Link } from 'react-router-dom';
import { BedDouble, Home, IndianRupee, MapPin, PlayCircle, ShieldCheck } from 'lucide-react';
import ImageGallery from '@/components/common/ImageGallery';
import { Button } from '@/components/ui/button';
import { getPgPath, parsePgArray } from '@/lib/pgSeo';

const PGCard = ({ pg, onEnquire }) => {
  const facilities = parsePgArray(pg?.facilities);
  const detailPath = getPgPath(pg);

  return (
    <article className="overflow-hidden rounded-xl bg-white shadow-lg transition-all hover:-translate-y-1 hover:shadow-xl">
      <div className="grid gap-6 md:grid-cols-3">
        <Link className="md:col-span-1" to={detailPath} aria-label={`View ${pg.pg_name || 'PG'} details`}>
          <ImageGallery
            images={pg.images}
            alt={`${pg.pg_name || 'Student PG'} in ${pg.location || 'India'}`}
            className="h-full min-h-[220px]"
          />
        </Link>

        <div className="p-6 md:col-span-2">
          <div className="mb-3 flex items-start justify-between">
            <div>
              <Link to={detailPath}>
                <h2 className="mb-2 text-2xl font-bold text-gray-900 transition-colors hover:text-blue-700">
                  {pg.pg_name || 'Student PG'}
                </h2>
              </Link>
              <div className="flex items-center text-gray-600">
                <MapPin className="mr-2 h-4 w-4" />
                <span>{pg.location || 'Location not provided'}</span>
              </div>
            </div>
            <div className="hidden items-center rounded-lg bg-blue-50 px-3 py-1 text-blue-700 sm:flex">
              <Home className="mr-1 h-4 w-4" />
              <span className="text-sm font-semibold">PG</span>
            </div>
          </div>

          <div className="mb-4 flex items-center gap-2 text-xs text-gray-500">
            <ShieldCheck className="h-4 w-4 text-green-600" />
            <span>Approved listing. Contact details are shared after a private enquiry.</span>
          </div>

          <div className="mb-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="flex items-center text-gray-600">
              <BedDouble className="mr-2 h-4 w-4 text-purple-600" />
              <div>
                <p className="text-xs text-gray-500">Room Type</p>
                <p className="font-semibold text-gray-900">{pg.room_type || 'Ask owner'}</p>
              </div>
            </div>
            <div className="flex items-center text-gray-600">
              <IndianRupee className="mr-2 h-4 w-4 text-green-600" />
              <div>
                <p className="text-xs text-gray-500">Rent</p>
                <p className="font-semibold text-gray-900">{pg.rent_range || 'Ask owner'}</p>
              </div>
            </div>
          </div>

          {facilities.length > 0 ? (
            <div className="mb-4">
              <p className="mb-2 text-sm text-gray-500">Facilities:</p>
              <div className="flex flex-wrap gap-2">
                {facilities.slice(0, 8).map((facility) => (
                  <span key={facility} className="rounded-lg bg-gray-100 px-3 py-1 text-sm font-medium text-gray-700">
                    {facility}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button asChild className="bg-blue-600 hover:bg-blue-700">
              <Link to={detailPath}>View PG Details</Link>
            </Button>
            <Button
              variant="outline"
              onClick={() => onEnquire?.({ location: pg.location, pg })}
              className="border-blue-200 text-blue-700 hover:bg-blue-50"
            >
              Send Enquiry
            </Button>
            {pg.video_url ? (
              <a
                href={pg.video_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center justify-center rounded-md border border-red-200 bg-white px-4 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
              >
                <PlayCircle className="mr-2 h-4 w-4" /> Video Tour
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
};

export default PGCard;
