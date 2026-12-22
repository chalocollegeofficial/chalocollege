"""Audit public crawlability; Google indexing status requires Search Console separately."""
import argparse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import json
from pathlib import Path
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

from bs4 import BeautifulSoup

NS = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}


def fetch(url):
    started = time.monotonic()
    request = Request(url, headers={'User-Agent': 'AaoCollege-PublicSEOAudit/1.0'})
    # One retry for transient network/server failures, without changing the verdict on 4xx.
    for attempt in range(2):
        try:
            with urlopen(request, timeout=30) as response:
                return response.status, response.url, dict(response.headers), response.read(), round(time.monotonic() - started, 3)
        except HTTPError as error:
            if error.code >= 500 and attempt == 0:
                time.sleep(1)
                continue
            return error.code, error.url, dict(error.headers), error.read(), round(time.monotonic() - started, 3)
        except (URLError, TimeoutError):
            if attempt:
                raise


def sitemap_urls(origin):
    status, _, _, body, _ = fetch(origin + '/sitemap.xml')
    if status != 200:
        raise RuntimeError(f'Sitemap index returned HTTP {status}')
    root = ET.fromstring(body)
    if root.tag == f"{{{NS['s']}}}urlset":
        return [node.text for node in root.findall('s:url/s:loc', NS)], []
    files = [node.text for node in root.findall('s:sitemap/s:loc', NS)]
    if not files:
        raise RuntimeError('No sitemap files found')
    urls, counts = [], []
    for url in files:
        if urlsplit(url).netloc != urlsplit(origin).netloc:
            raise RuntimeError('Unexpected cross-host sitemap')
        status, _, _, body, _ = fetch(url)
        if status != 200:
            raise RuntimeError(f'Sitemap {url} returned HTTP {status}')
        child = ET.fromstring(body)
        members = [node.text for node in child.findall('s:url/s:loc', NS)]
        if not members:
            raise RuntimeError(f'Empty or nested sitemap: {url}')
        urls.extend(members)
        counts.append({'url': url, 'urls': len(members)})
    return urls, counts


def inspect(url):
    try:
        status, final_url, headers, body, seconds = fetch(url)
        soup = BeautifulSoup(body, 'html.parser')
        meta = lambda name: [item.get('content', '') for item in soup.select(f'meta[name="{name}"]')]
        canonical = [urljoin(final_url, item.get('href', '')) for item in soup.select('link[rel="canonical"]')]
        robots = meta('robots') + meta('googlebot')
        header_robots = next((value for key, value in headers.items() if key.lower() == 'x-robots-tag'), '')
        h1 = [item.get_text(' ', strip=True) for item in soup.select('h1')]
        issues = []
        if status != 200: issues.append(f'http_{status}')
        if final_url.rstrip('/') != url.rstrip('/'): issues.append('redirect_in_sitemap')
        if len(canonical) != 1 or canonical[0].rstrip('/') != url.rstrip('/'): issues.append('canonical_mismatch')
        if 'noindex' in ','.join([*robots, header_robots]).lower(): issues.append('noindex_in_sitemap')
        if len(h1) != 1: issues.append('h1_count')
        if not soup.title or not soup.title.get_text(strip=True): issues.append('missing_title')
        if len(meta('description')) != 1 or not meta('description')[0].strip(): issues.append('missing_description')
        schemas = []
        for script in soup.select('script[type="application/ld+json"]'):
            try:
                value = json.loads(script.get_text())
                schemas.extend(value if isinstance(value, list) else [value])
            except (ValueError, TypeError): issues.append('invalid_json_ld')
        for node in soup(['script', 'style', 'nav', 'header', 'footer']): node.decompose()
        main = soup.find('main') or soup
        return {'url': url, 'status': status, 'final_url': final_url, 'seconds': seconds,
                'title': soup.title.get_text(' ', strip=True) if soup.title else '',
                'description': meta('description'), 'canonical': canonical, 'robots': robots,
                'h1': h1, 'content_words': len(main.get_text(' ', strip=True).split()),
                'schema_types': sorted({str(item.get('@type')) for item in schemas if isinstance(item, dict)}),
                'internal_links': sorted({urlsplit(urljoin(url, a['href'])).path or '/' for a in main.select('a[href]') if urlsplit(urljoin(url, a['href'])).netloc == urlsplit(url).netloc}),
                'issues': sorted(set(issues))}
    except Exception as error:
        return {'url': url, 'issues': ['fetch_failed'], 'error': str(error)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin', default='https://aaocollege.com')
    parser.add_argument('--limit', type=int, default=80, help='Maximum sitemap URLs to audit; 0 audits all')
    parser.add_argument('--workers', type=int, choices=range(1, 5), default=3)
    parser.add_argument('--output', type=Path, default=Path('.local/search-audit.json'))
    args = parser.parse_args()
    origin = args.origin.rstrip('/')
    if urlsplit(origin).scheme not in ('http', 'https') or urlsplit(origin).path:
        parser.error('Use an HTTP(S) origin without a path')
    urls, files = sitemap_urls(origin)
    unique = list(dict.fromkeys(urls))
    if any(urlsplit(url).netloc != urlsplit(origin).netloc for url in unique):
        raise RuntimeError('Unexpected cross-host publication URL')
    if args.limit == 0 or args.limit >= len(unique):
        selected = unique
    else:
        count = max(1, args.limit)
        # Include student journeys, then spread the sample across the entire catalog.
        priority = ['/', '/colleges', '/courses', '/locations', '/emi-calculator', '/exams', '/exams/updates',
                    '/blog', '/colleges/state/delhi', '/colleges/city/delhi/new-delhi', '/courses/btech']
        selected = list(dict.fromkeys([origin + path for path in priority if origin + path in unique] +
                                     [unique[index * len(unique) // count] for index in range(count)]))[:count]
    results = []
    with ThreadPoolExecutor(max_workers=args.workers) as pool:
        jobs = {pool.submit(inspect, url): url for url in selected}
        for job in as_completed(jobs):
            results.append(job.result())
            if len(results) % 100 == 0: print(f'Audited {len(results)}/{len(selected)} URLs', flush=True)
    duplicates = {}
    for field in ('title', 'description'):
        counts = Counter(tuple(row.get(field, [])) if field == 'description' else row.get(field, '') for row in results)
        duplicates[field] = [{'value': key, 'count': count} for key, count in counts.items() if key and count > 1]
    summary = {'sitemap_urls': len(urls), 'unique_sitemap_urls': len(unique), 'audited': len(results),
               'status_codes': dict(Counter(str(row.get('status', 'error')) for row in results)),
               'issue_counts': dict(Counter(issue for row in results for issue in row['issues'])),
               'duplicate_metadata_groups': {key: len(value) for key, value in duplicates.items()}}
    report = {'checked_at': datetime.now(timezone.utc).isoformat(), 'origin': origin,
              'scope': 'Public HTTP indexability only; Google indexed/not-indexed status is not known from this audit.',
              'summary': summary, 'sitemaps': files, 'duplicates': duplicates, 'pages': sorted(results, key=lambda row: row['url'])}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')
    print(json.dumps(summary, indent=2))
    print(f'Report: {args.output}')


if __name__ == '__main__':
    main()
