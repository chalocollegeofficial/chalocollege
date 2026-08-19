import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, CalendarCheck, Mail } from 'lucide-react';
import Breadcrumbs from '@/components/common/Breadcrumbs';
import SeoHead from '@/components/common/SeoHead';
import { SITE_URL } from '@/lib/seo';
import { getTrustPageContent } from '@/lib/trustContent';

const TrustPage = ({ pageKey }) => {
  const page = getTrustPageContent(pageKey);

  if (!page) return null;

  const breadcrumbs = [
    { label: 'Home', path: '/' },
    { label: page.heading },
  ];
  const authorPage = pageKey === 'authors/aao-college-team';
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbs.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.label,
        item: `${SITE_URL}${item.path || page.path}`,
      })),
    },
    authorPage
      ? {
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: 'Aao College Editorial Team',
          url: `${SITE_URL}${page.path}`,
          email: 'info@aaocollege.com',
          parentOrganization: {
            '@type': 'Organization',
            name: 'Aao College',
            url: SITE_URL,
          },
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: page.heading,
          description: page.description,
          url: `${SITE_URL}${page.path}`,
          publisher: {
            '@type': 'Organization',
            name: 'Aao College',
            url: SITE_URL,
          },
        },
  ];

  return (
    <>
      <SeoHead
        title={page.title}
        description={page.description}
        canonicalPath={page.path}
        jsonLd={jsonLd}
      />

      <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white py-12 md:py-16">
        <article className="container mx-auto max-w-4xl px-4">
          <Breadcrumbs items={breadcrumbs} className="mb-8" />
          <header className="rounded-2xl border border-blue-100 bg-white p-7 shadow-sm md:p-10">
            <BookOpenCheck className="h-10 w-10 text-blue-600" />
            <h1 className="mt-4 text-4xl font-bold text-gray-900 md:text-5xl">{page.heading}</h1>
            <p className="mt-5 text-lg leading-8 text-gray-600">{page.intro}</p>
            <p className="mt-5 inline-flex items-center rounded-full bg-blue-50 px-4 py-2 text-sm font-medium text-blue-800">
              <CalendarCheck className="mr-2 h-4 w-4" />
              {page.updatedLabel}
            </p>
          </header>

          <div className="mt-8 space-y-6">
            {page.sections.map((section) => (
              <section key={section.heading} className="rounded-2xl border border-gray-200 bg-white p-7 shadow-sm md:p-8">
                <h2 className="text-2xl font-bold text-gray-900">{section.heading}</h2>
                <div className="mt-4 space-y-4 leading-7 text-gray-600">
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <aside className="mt-8 rounded-2xl bg-gray-900 p-7 text-white md:p-8">
            <h2 className="text-xl font-bold">Questions or corrections?</h2>
            <p className="mt-2 text-gray-300">
              Send the affected page URL and a supporting source, or speak with our counseling team.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a className="inline-flex items-center rounded-lg bg-white px-4 py-2 font-semibold text-gray-900" href="mailto:info@aaocollege.com">
                <Mail className="mr-2 h-4 w-4" /> Email editorial team
              </a>
              <Link className="rounded-lg border border-gray-600 px-4 py-2 font-semibold hover:bg-gray-800" to="/contact">
                Contact counseling
              </Link>
            </div>
          </aside>
        </article>
      </div>
    </>
  );
};

export default TrustPage;
