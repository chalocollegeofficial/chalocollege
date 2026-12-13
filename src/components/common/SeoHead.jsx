import React from 'react';
import { Helmet } from 'react-helmet';
import { DEFAULT_OG_IMAGE, fitSeoTitle, INDEX_ROBOTS, SITE_NAME, toAbsoluteUrl, truncate } from '@/lib/seo';

const SeoHead = ({
  title,
  description,
  canonicalPath = '/',
  canonicalUrl,
  ogType = 'website',
  ogImage = DEFAULT_OG_IMAGE,
  includeCanonical = true,
  jsonLd,
  children,
}) => {
  const resolvedTitle = fitSeoTitle(title || SITE_NAME);
  const resolvedDescription = truncate(String(description || '').trim(), 170);
  const resolvedCanonicalUrl = toAbsoluteUrl(canonicalUrl || canonicalPath);
  const resolvedImage = toAbsoluteUrl(ogImage);
  const jsonLdScripts = Array.isArray(jsonLd) ? jsonLd.filter(Boolean) : [jsonLd].filter(Boolean);

  return (
    <Helmet>
      <title>{resolvedTitle}</title>
      {resolvedDescription ? <meta name="description" content={resolvedDescription} /> : null}
      <meta name="robots" content={INDEX_ROBOTS} />
      <meta name="googlebot" content={INDEX_ROBOTS} />
      <meta name="bingbot" content={INDEX_ROBOTS} />
      {includeCanonical ? <link rel="canonical" href={resolvedCanonicalUrl} /> : null}

      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={resolvedTitle} />
      {resolvedDescription ? <meta property="og:description" content={resolvedDescription} /> : null}
      {includeCanonical ? <meta property="og:url" content={resolvedCanonicalUrl} /> : null}
      <meta property="og:image" content={resolvedImage} />
      <meta property="og:image:alt" content={`${resolvedTitle} preview`} />
      {resolvedImage === DEFAULT_OG_IMAGE ? <meta property="og:image:width" content="1200" /> : null}
      {resolvedImage === DEFAULT_OG_IMAGE ? <meta property="og:image:height" content="630" /> : null}

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={resolvedTitle} />
      {resolvedDescription ? <meta name="twitter:description" content={resolvedDescription} /> : null}
      <meta name="twitter:image" content={resolvedImage} />
      <meta name="twitter:image:alt" content={`${resolvedTitle} preview`} />

      {jsonLdScripts.map((item, index) => (
        <script key={`jsonld-${index}`} type="application/ld+json">
          {JSON.stringify(item)}
        </script>
      ))}

      {children}
    </Helmet>
  );
};

export default SeoHead;
