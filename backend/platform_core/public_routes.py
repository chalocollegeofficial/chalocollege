"""Stable public URLs, retaining imported source paths and all private references."""
from html import escape
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit, urlencode

from bs4 import BeautifulSoup
from django.core.cache import cache
from django.db import transaction
from django.db.models import Q
from django.utils.text import slugify
from django.utils import timezone

from .models import ContentPage, PageRedirect
from .public_url_rules import canonical_path_for, source_path_for, RESERVED_PUBLIC_ROOTS

CACHE_KEY = 'aaocollege:public-routes:v2'
RESERVED = {'api', 'admin', 'data-admin', 'dashboard', 'login', '_next', 'media', 'fonts', 'images', 'sitemaps',
            'colleges', 'courses', 'locations', 'exams', 'blog', 'results', 'application-forms', 'student-tools',
            'about', 'contact', 'services', 'compare', 'compare-colleges', 'best-colleges', 'emi-calculator', 'mentorship',
            'get-pg', 'register-pg', 'scholarships', 'streams', 'authors', 'editorial-policy', 'college-data-methodology'}
RESERVED.update(RESERVED_PUBLIC_ROOTS)
LOCATION_MANAGER = 'campus-location-v1'


def page_path(page):
    return canonical_path_for(page.path, page.canonical_path)


def route_map():
    value = cache.get(CACHE_KEY)
    if value is None:
        value = {source: target for source, explicit in ContentPage.objects.filter(published=True).values_list('path', 'canonical_path')
                 if (target := canonical_path_for(source, explicit)) != source}
        value.update({row.source: page_path(row.page) for row in PageRedirect.objects.filter(page__published=True).select_related('page')})
        cache.set(CACHE_KEY, value, 60)
    return value


def public_url(value, routes=None):
    if not isinstance(value, str) or not value.startswith(('/', 'https://aaocollege.com/', 'https://www.aaocollege.com/')):
        return value
    try:
        parsed = urlsplit(value)
    except ValueError:
        return value
    if parsed.netloc and parsed.netloc not in ('aaocollege.com', 'www.aaocollege.com'):
        return value
    routes = routes if routes is not None else route_map()
    path = routes.get(parsed.path, routes.get(source_path_for(parsed.path), canonical_path_for(parsed.path)))
    return urlunsplit((parsed.scheme, parsed.netloc, path, parsed.query, parsed.fragment))


def public_value(value, routes=None, key=''):
    """Project saved local links and schema URLs without changing imported source bytes."""
    routes = route_map() if routes is None else routes
    if isinstance(value, dict):
        return {name: public_value(item, routes, name) for name, item in value.items()}
    if isinstance(value, list):
        return [public_value(item, routes, key) for item in value]
    if key == 'body_html' and isinstance(value, str):
        soup = BeautifulSoup(value, 'html.parser')
        for tag in soup.find_all(href=True):
            tag['href'] = public_url(tag['href'], routes)
        return str(soup)
    return public_url(value, routes)


def find_page(path, **filters):
    return ContentPage.objects.filter(Q(path__in=[path, source_path_for(path)]) | Q(canonical_path=path), **filters).first()


def _reserve(base, page, occupied, qualifiers=()):
    base = base[:220].strip('-') or 'college'
    candidates = [base]
    for qualifier in qualifiers:
        if qualifier and slugify(qualifier) not in base:
            candidates.append(base + '-' + slugify(qualifier))
    for candidate in candidates:
        path = '/' + candidate
        if candidate not in RESERVED and occupied.get(path, page.pk) == page.pk:
            occupied[path] = page.pk
            return path
    # A human-readable number distinguishes separate institutions with identical names/locations.
    number = 2
    while '/' + base + '-' + str(number) in occupied:
        number += 1
    path = '/' + base + '-' + str(number)
    occupied[path] = page.pk
    return path


def _postal_address(page):
    data = page.college_data or {}
    address = {'addressLocality': data.get('city', ''), 'addressRegion': data.get('state', ''), 'addressCountry': 'IN'}
    for schema in page.structured_data:
        if isinstance(schema, dict) and isinstance(schema.get('address'), dict):
            address.update({key: str(schema['address'][key])[:500] for key in
                            ('streetAddress', 'addressLocality', 'addressRegion', 'postalCode', 'addressCountry') if schema['address'].get(key)})
            break
    return address


def _location_page(parent):
    path = page_path(parent) + '/location'
    address = _postal_address(parent)
    locality = ', '.join(dict.fromkeys(str(address.get(key, '')) for key in
                         ('streetAddress', 'addressLocality', 'addressRegion', 'postalCode') if address.get(key)))
    city = parent.college_data.get('city', '')
    state = parent.college_data.get('state', '')
    official = parent.college_data.get('website_url', '')
    heading = f'{parent.heading}: campus location'
    description = f'Find {parent.heading} in {city or state or "India"}. Check the listed campus location, map search, official website and visit-planning questions.'[:400]
    from .college_profiles import public_url as safe_url
    official = safe_url(official)
    body = (f'<p>{escape(parent.heading)} is listed in {escape(locality or "India")}. '
            'Use the college name and campus when checking directions; institutions can operate more than one campus.</p>'
            f'<h2>Listed campus location</h2><p>{escape(locality or "A complete campus address is not available in this directory.")}</p>')
    if not address.get('streetAddress'):
        body += '<p>A verified street address and map pin are not available in this profile. Ask the institution for the exact entrance address before travelling.</p>'
    map_url = 'https://www.google.com/maps/search/?' + urlencode({'api': '1', 'query': parent.heading + ', ' + locality})
    body += f'<p><a href="{escape(map_url, quote=True)}" rel="noopener noreferrer" target="_blank">Search for this campus on Google Maps</a></p>'
    if official:
        body += f'<p><a href="{escape(official, quote=True)}" rel="noopener noreferrer" target="_blank">Check the listed institution website</a></p>'
    body += (f'<h2>Plan a campus visit</h2><ul><li>Confirm the campus, entry gate, appointment and visitor ID requirements.</li>'
             '<li>Check transport for your actual arrival time; traffic and timetables can change.</li>'
             '<li>Ask about hostel location, accessibility and the route between accommodation and classrooms.</li>'
             '<li>Discuss the exact programme, fee schedule, admission route and refund rules with the institution.</li></ul>'
             f'<h2>Continue your research</h2><p><a href="{escape(page_path(parent))}">Courses, fees and photos for {escape(parent.heading)}</a> · '
             '<a href="/locations">Explore colleges by city</a> · <a href="/compare">Compare colleges</a> · '
             '<a href="/application-forms">Application checklist</a> · <a href="/emi-calculator">Estimate education-loan EMI</a></p>')
    defaults = dict(kind='college-location', title=(heading[:175] + ' | Aao College')[:200], heading=heading[:300],
                    description=description, body_html=body, published=parent.published,
                    # Incomplete location utilities remain accessible, without adding thin duplicates to the index.
                    indexable=parent.indexable and bool(address.get('streetAddress')),
                    discovery_data={'type': 'campus-location', 'managed_by': LOCATION_MANAGER, 'parent_id': parent.pk,
                                    'parent_path': page_path(parent), 'city': city, 'state': state},
                    source_urls=list(dict.fromkeys([url for url in [official, *parent.source_urls] if url]))[:30],
                    faqs=[{'question': f'Where is {parent.heading}?', 'answer': locality or 'The exact campus address is not available in this directory.'},
                          {'question': 'Does the map link confirm the exact campus entrance?', 'answer': 'No. It opens a map search for the listed institution and location. Confirm the campus, entrance and pin with the institution before travelling.'}])
    def fingerprint(value):
        return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
    generated_fields = ('title', 'heading', 'description', 'body_html', 'source_urls', 'faqs', 'indexable')
    defaults['discovery_data']['generated_fields'] = {field: fingerprint(defaults[field]) for field in generated_fields}
    defaults['discovery_data']['suppressed_by_parent'] = not parent.published
    location, created = ContentPage.objects.get_or_create(path=path, defaults=defaults)
    if not created and not location.deleted_at and location.discovery_data.get('managed_by') == LOCATION_MANAGER:
        fields = []
        previous = location.discovery_data
        for field in generated_fields:
            if previous.get('generated_fields', {}).get(field) == fingerprint(getattr(location, field)) and getattr(location, field) != defaults[field]:
                setattr(location, field, defaults[field]); fields.append(field)
        suppressed = previous.get('suppressed_by_parent', False)
        if not parent.published and location.published:
            location.published = False; suppressed = True; fields.append('published')
        elif parent.published and suppressed:
            location.published = True; suppressed = False; fields.append('published')
        discovery = {**defaults['discovery_data'], 'suppressed_by_parent': suppressed}
        if discovery != previous:
            location.discovery_data = discovery; fields.append('discovery_data')
        if fields:
            location.save(update_fields=[*fields, 'updated_at'])
    if location.discovery_data.get('parent_id') == parent.pk:
        for source in [page_path(parent) + '/' + slugify(city), parent.path + '/location']:
            if city and source != path and not ContentPage.objects.filter(path=source).exists():
                PageRedirect.objects.get_or_create(source=source, defaults={'page': location})
    return created


@transaction.atomic
def sync_public_routes():
    pages = list(ContentPage.objects.all().order_by('pk'))
    occupied = {page.path: page.pk for page in pages}
    occupied.update({page.canonical_path: page.pk for page in pages if page.canonical_path})
    occupied.update({row.source: row.page_id for row in PageRedirect.objects.all()})
    changed = []
    for page in pages:
        if page.canonical_path:
            continue
        if page.kind in ('blog', 'pg') and page.path.startswith(('/blog/', '/get-pg/')):
            root = 'admission-guides/' if page.kind == 'blog' else 'student-accommodation/'
            target = _reserve(root + (slugify(page.heading or page.title) or 'student-guide'), page, occupied)
        else:
            target = canonical_path_for(page.path)
        if target != page.path:
            if occupied.get(target, page.pk) != page.pk:
                raise ValueError(f'The public URL {target} already belongs to another page.')
            page.canonical_path = target
            occupied[page.canonical_path] = page.pk
            changed.append(page)
    colleges = [page for page in pages if page.kind == 'college']
    prefix = {}
    for page in colleges:
        if not page.canonical_path:
            data = page.college_data or {}
            page.canonical_path = _reserve(slugify(page.heading), page, occupied, (data.get('city'), data.get('state')))
            changed.append(page)
        prefix[page.path] = page.canonical_path
    for page in pages:
        if page.kind in ('course', 'course-list') and not page.canonical_path:
            parent = page.path.split('/courses', 1)[0]
            if parent in prefix:
                target = prefix[parent] + page.path[len(parent):]
                if target not in occupied or occupied[target] == page.pk:
                    page.canonical_path = target; occupied[target] = page.pk; changed.append(page)
    locations = [page for page in pages if page.discovery_data.get('type') == 'directory' and page.discovery_data.get('view') in ('state', 'city')]
    for page in sorted(locations, key=lambda item: (item.discovery_data.get('view') != 'state', item.path)):
        if not page.canonical_path:
            filters = page.discovery_data.get('filters') or {}
            base = 'colleges-in-' + (filters.get('city') or filters.get('state') or slugify(page.heading))
            page.canonical_path = _reserve(base, page, occupied, (filters.get('state'),))
            changed.append(page)
    for page in changed:
        page.updated_at = timezone.now()
    if changed:
        ContentPage.objects.bulk_update(changed, ['canonical_path', 'updated_at'])
    legacy = Path(__file__).resolve().parent.parent / 'fixtures' / 'legacy-public-redirects.json'
    by_path = {page.path: page for page in pages}
    for rule in json.loads(legacy.read_text(encoding='utf-8')):
        target = by_path.get(rule['destination'])
        if target and rule['source'] not in by_path:
            PageRedirect.objects.get_or_create(source=rule['source'], defaults={'page': target})
    created_locations = sum(_location_page(page) for page in colleges)
    for key in (CACHE_KEY, 'aaocollege:directory:v1', 'aaocollege:institution-anchors:v1'):
        cache.delete(key)
    return {'routes_assigned': len(changed), 'campus_location_pages_created': created_locations,
            'college_profiles': len(colleges), 'geographic_collections': len(locations)}
