"""Source-labelled academic facts, useful geographic collections and bounded public queries."""
from collections import Counter
from datetime import datetime
from html import escape
import json
from pathlib import Path
from threading import Lock
import re
from urllib.parse import urlsplit

from django.core.cache import cache
from django.db import transaction
from django.utils.text import slugify
from rest_framework import serializers

from .college_profiles import public_url,text
from .directory_taxonomy import DEGREES,STREAMS,STATES,classifications,city_name,city_path,period,state_name
from .models import ContentPage,PageRedirect

MANAGER='national-directory-v1'
CACHE_KEY='aaocollege:directory:v1'
_DIRECTORY_BUILD_LOCK = Lock()

def fee_example(programmes):
    available=[row for row in programmes if row.get('fee')]
    available.sort(key=lambda row:(not row.get('official_fee_verified',False),row.get('period',period(row.get('fee',''),row.get('fee_heading','')))=='Period not specified'))
    if not available:return None
    row=available[0]
    return {'course':row['name'],'amount':row['fee'],'period':row.get('period') or period(row['fee'],row.get('fee_heading','')),'verified':row.get('official_fee_verified',False),'academic_year':row.get('academic_year','')}

def degree_fee_examples(programmes):
    return {slug:example for slug,_,_,pattern in DEGREES if (example:=fee_example([row for row in programmes if re.search(pattern,row.get('name',''),re.I)]))}

def normalize_reference(value):
    if not isinstance(value,dict):raise serializers.ValidationError('Directory evidence must be an object.')
    rows=value.get('programmes',[])
    if not isinstance(rows,list) or len(rows)>1000:raise serializers.ValidationError('Provide at most 1,000 programme entries.')
    programmes=[]
    for row in rows:
        if not isinstance(row,dict) or not text(row.get('name'),300):continue
        programme={key:text(row.get(key),600 if key=='eligibility' else 300) for key in ('name','duration','fee','fee_heading','eligibility','level','academic_year','fee_note')}
        badge=re.search(r'\s+(UG|PG|Doctorate)$',programme['name'])
        if badge:
            programme['level']=programme['level'] or badge.group(1)
            programme['name']=programme['name'][:badge.start()].strip()
        if programme['name'].startswith('Integrated ') and programme['name'].endswith(' Integrated'):programme['name']=programme['name'].removesuffix(' Integrated')
        if programme['fee']=='0':programme['fee']=''
        if len(programme['eligibility'])>=240:programme['eligibility']=''
        programme['source_url']=public_url(row.get('source_url') or value.get('courses_source_url'))
        programme['official_source_url']=public_url(row.get('official_source_url'))
        programme['official_fee_verified']=row.get('official_fee_verified') is True and bool(programme['official_source_url']) and bool(programme['academic_year'])
        programme['period']=period(programme['fee'],programme['fee_heading'])
        programmes.append(programme)
    result={key:text(value.get(key),500) for key in ('source_label','checked_at','founded','institution_type','managed_by')}
    result.update({key:public_url(value.get(key)) for key in ('source_url','courses_source_url','location_source_url')})
    result['programmes']=programmes
    result['degree_slugs'],result['stream_slugs']=classifications(programmes)
    result['fee_examples']=degree_fee_examples(programmes)
    result['reference_photo_url']=public_url(value.get('reference_photo_url'),image=True)
    return result

def programmes_for(data):
    reference=data.get('directory') or {}
    if reference.get('programmes'):return reference['programmes']
    return [{'name':course.get('name','')+' '+row.get('name',''),'fee':row.get('fee',''),'duration':row.get('duration',''),'period':period(row.get('fee',''))} for course in data.get('courses',[]) for row in course.get('subcategories',[])]

def _summary(page,routes=None):
    data=page['college_data'];reference=data.get('directory') or {};programmes=programmes_for(data)
    degrees,streams=(reference['degree_slugs'],reference['stream_slugs']) if reference.get('programmes') and 'degree_slugs' in reference else classifications(programmes)
    state=state_name(data.get('state'));city=city_name(data.get('city'))
    example=fee_example(programmes)
    from .public_routes import public_url as route_url
    return {'path':page.get('canonical_path') or page['path'],'heading':page['heading'],'description':page['description'],'city':city,'state':state,'state_slug':slugify(state),'city_slug':slugify(city),'city_path':route_url(city_path(state,city),routes) if state and city else '',
            'college_type':data.get('college_type') or reference.get('institution_type',''),'image_url':next((safe for raw in data.get('images',[]) if (safe:=public_url(raw,image=True))),''),'degree_slugs':degrees,'stream_slugs':streams,'programme_count':len(programmes),'source_url':reference.get('source_url',''),'checked_at':reference.get('checked_at',''),
            'fee_example':example,'fee_examples':reference.get('fee_examples') or degree_fee_examples(programmes)}

def directory_rows():
    rows=cache.get(CACHE_KEY)
    if rows is None:
        # A cache expiry can coincide with several crawler/page requests. Allow one
        # catalogue rebuild per process instead of loading all programme JSON repeatedly.
        with _DIRECTORY_BUILD_LOCK:
            rows=cache.get(CACHE_KEY)
            if rows is None:
                rows=_load_directory_rows()
                cache.set(CACHE_KEY,rows,60)
    return rows


def _load_directory_rows():
    from .public_routes import route_map
    routes=route_map()
    return [_summary(row,routes) for row in ContentPage.objects.filter(kind='college',published=True).values('path','canonical_path','heading','description','college_data').iterator(chunk_size=100)]

def matching(rows,filters):
    query=str(filters.get('q','')).strip().casefold()[:100]
    qualification=re.sub(r'[^a-z0-9]','',query)
    return [row for row in rows if (not filters.get('state') or row['state_slug']==filters['state']) and (not filters.get('city') or row['city_slug']==filters['city']) and (not filters.get('stream') or filters['stream'] in row['stream_slugs']) and (not filters.get('degree') or filters['degree'] in row['degree_slugs']) and (not filters.get('type') or row['college_type'].casefold()==filters['type'].casefold()) and (not query or query in ' '.join([row['heading'],row['city'],row['state'],*row['degree_slugs'],*row['stream_slugs']]).casefold() or qualification in row['degree_slugs'])]

def facets(rows):
    states=Counter(row['state'] for row in rows if row['state']);cities=Counter((row['state'],row['city']) for row in rows if row['state'] and row['city'])
    return {'states':[{'name':name,'slug':slugify(name),'count':states.get(name,0),'path':'/colleges/state/'+slugify(name)} for name in STATES],
            'cities':[{'name':city,'state':state,'slug':slugify(city),'state_slug':slugify(state),'count':count,'path':city_path(state,city)} for (state,city),count in sorted(cities.items(),key=lambda pair:(-pair[1],pair[0]))],
            'streams':[{'slug':slug,'name':name,'count':sum(slug in row['stream_slugs'] for row in rows),'path':'/colleges/stream/'+slug} for slug,name in STREAMS],
            'degrees':[{'slug':slug,'name':name,'stream':stream,'count':sum(slug in row['degree_slugs'] for row in rows),'path':'/courses/'+slug} for slug,name,stream,_ in DEGREES],
            'types':sorted({row['college_type'] for row in rows if row['college_type']})}

def directory_response(params):
    rows=directory_rows();path=str(params.get('path','/colleges'))[:600]
    from .public_routes import find_page
    page=find_page(path,published=True)
    base=(page.discovery_data.get('filters') or {}) if page and page.discovery_data.get('type')=='directory' else {}
    filters={**{key:str(params[key])[:100] for key in ('q','state','city','stream','degree','type') if params.get(key)},**base}
    selected=matching(rows,filters)
    if (path=='/compare' or (page and page.discovery_data.get('view')=='compare')) and params.get('selected'):
        identifiers=str(params['selected'])[:1000].split(',')[:4]
        from .public_routes import public_url as route_url
        paths={route_url('/colleges/'+identifier.lstrip('/')) for identifier in identifiers}
        paths.update('/'+identifier.lstrip('/') for identifier in identifiers)
        selected=[row for row in rows if row['path'] in paths]
    selected.sort(key=lambda row:row['heading'].casefold())
    try:number=max(1,int(params.get('page',1)))
    except (TypeError,ValueError):number=1
    size=24;total=max(1,(len(selected)+size-1)//size);number=min(number,total)
    return {'count':len(selected),'total_colleges':len(rows),'page':number,'total_pages':total,'page_size':size,'results':selected[(number-1)*size:number*size],'filters':filters,'facets':facets(rows),'heading':page.heading if page else 'Explore colleges','programme_entries':sum(row['programme_count'] for row in selected)}

def _original_overview(name,city,state,programmes):
    degrees,streams=classifications(programmes)
    labels=[label for slug,label in STREAMS if slug in streams]
    count=len(programmes)
    return f"{name} is listed in {', '.join(filter(None,[city,state])) or 'the India college directory'}. This profile brings together {count} programme entries"+(f" across {', '.join(labels[:5]).lower()}" if labels else '')+". Use the exact programme name and study duration when comparing institutions.\n\nThe course table distinguishes a fee reported for the first year, a recurring annual or semester amount, and a full-course price. A reported amount is not an admission offer. Academic year, fee category, scholarships, hostel, deposits and additional charges can change the amount payable.\n\nEach reference fee links to its source. An official-source badge is used only for a specifically checked programme and academic year. Before paying, obtain the current fee schedule and refund rules directly from the institution. Check recognition for your exact programme and campus, the accepted entrance route, required subjects and documents, and the current admission deadline."

@transaction.atomic
def import_directory(payload,aliases=None,official_updates=None,corrections=None):
    aliases=aliases or {};official_updates=official_updates or {};created=enriched=preserved=0
    records=payload.get('records',[])
    if not records:raise ValueError('A directory fixture must contain records.')
    legacy_fixture={row['path']:row['college_data'] for row in json.loads((Path(__file__).parent.parent/'fixtures/college-profiles.json').read_text(encoding='utf-8'))}
    legacy_pages={row['path']:row for row in json.loads((Path(__file__).parent.parent/'fixtures/public-content.json').read_text(encoding='utf-8'))}
    for row in records:
        if not re.fullmatch(r'[a-z0-9-]+',row['slug']):raise ValueError('Invalid institution slug.')
        path=aliases.get(row['slug']) or '/colleges/'+row['slug']
        page=ContentPage.objects.filter(path=path).first()
        if page and (page.kind!='college' or page.college_data.get('directory',{})):
            preserved+=1;continue
        data=dict(page.college_data) if page else {}
        address=row.get('address') or {};city=city_name(address.get('addressLocality'));state=state_name(address.get('addressRegion'))
        programmes=[{**program,'source_url':row['courses_reference_url']} for program in row.get('programmes',[])]
        for update in official_updates.get(row['slug'],[]):
            found=False
            for programme in programmes:
                if re.search(update['match'],programme['name'],re.I):programme.update({key:value for key,value in update.items() if key!='match'});found=True
            if not found and update.get('name'):programmes.append({key:value for key,value in update.items() if key!='match'})
        reference=normalize_reference({'managed_by':MANAGER,'source_label':'CollegeChalo public reference','source_url':row['reference_url'],'courses_source_url':row['courses_reference_url'],'location_source_url':row['reference_url'],'checked_at':row['checked_at'],'founded':row.get('founded',''),'institution_type':row.get('institution_type',''),'reference_photo_url':row.get('reference_photo_url',''),'programmes':programmes})
        overview=_original_overview(row['name'],city,state,programmes)
        # Exact alias mappings are reviewed before import; never fuzzy-match a campus on the server.
        data.update({'city':city or data.get('city',''),'state':state or data.get('state',''),'directory':reference})
        data.setdefault('images',[]);data.setdefault('courses',[]);data.setdefault('facilities',[])
        if not data['images'] and reference.get('reference_photo_url'):data['images']=[reference['reference_photo_url']]
        if not data.get('college_type'):data['college_type']=row.get('institution_type','')
        if not data.get('website_url'):data['website_url']=next((public_url(url) for url in row.get('listed_websites',[]) if public_url(url)),'')
        for key,value in [('overview',overview),('summary',f"Explore {row['name']}, its location and {len(programmes)} listed programme entries. Compare course durations, sourced fees and admission checks.")]:
            if not data.get(key) or data.get(key)==legacy_fixture.get(path,{}).get(key):data[key]=value
        sources=list(dict.fromkeys([*(page.source_urls if page else []),row['reference_url'],row['courses_reference_url'],*[p['official_source_url'] for p in programmes if p.get('official_source_url')]]))[:30]
        if page:
            page.college_data=data;page.source_urls=sources
            page.save(update_fields=['college_data','source_urls','updated_at']);enriched+=1
        else:
            ContentPage.objects.create(path=path,kind='college',heading=row['name'][:300],title=(row['name'][:125]+' — Courses, Fees & Admission | Aao College')[:200],description=f"Compare listed courses, tuition periods, location and admission checks at {row['name']}. Review fee sources before applying."[:400],body_html='<p>'+escape(overview).replace('\n\n','</p><p>')+'</p>',college_data=data,source_urls=sources,published=True,indexable=bool(programmes and city and state))
            created+=1
    corrected=0
    for path,correction in (corrections or {}).items():
        page=ContentPage.objects.filter(path=path,kind='college').first()
        if not page:raise ValueError('A reviewed location correction has no matching college.')
        data=dict(page.college_data)
        if data.get('city')!=correction['expected_city']:continue
        data.update({key:correction[key] for key in ('city','state','organization_type','college_type','affiliation','institution_notice') if key in correction})
        reference=dict(data.get('directory') or {})
        reference.update({'location_source_url':correction['source_url']})
        data['directory']=normalize_reference(reference)
        page.college_data=data;page.source_urls=list(dict.fromkeys([*page.source_urls,correction['source_url']]))[:30]
        fields=['college_data','source_urls','updated_at']
        for field in ('title','description','heading'):
            original=getattr(page,field)
            if original==legacy_pages.get(path,{}).get(field):
                revised=re.sub(r'\bGreater Noida\b',correction['city'],original,flags=re.I)
                if revised!=original:setattr(page,field,revised);fields.append(field)
        page.save(update_fields=fields);corrected+=1
    cache.delete(CACHE_KEY)
    sync_directory_pages()
    return {'created':created,'enriched':enriched,'preserved':preserved,'locations_corrected':corrected}

def refresh_directory():
    cache.delete(CACHE_KEY)
    cache.delete('aaocollege:institution-anchors:v1')
    sync_directory_pages()


def directory_description(heading, count, view):
    if view == 'compare':
        return 'Compare up to four colleges in India by course, location, fee period and source evidence. Build and share your college shortlist.'
    if view == 'locations':
        return 'Find colleges across Indian states and cities. Browse location guides, compare courses and fees, and build a shortlist near your preferred campus.'
    if view == 'courses':
        return 'Explore courses and colleges in India by qualification and subject. Compare listed programmes, tuition periods and admission requirements.'
    label = 'profile' if count == 1 else 'profiles'
    return f'{heading}. Explore {count} college {label}; compare courses, fee periods and admission requirements with links to the underlying sources.'


def sync_directory_pages():
    rows=directory_rows();choices=facets(rows)
    hubs=[('/locations','Find colleges by location',{},'locations'),('/courses','Find your course',{},'courses'),('/compare','Compare colleges',{},'compare')]
    hubs += [(item['path'],'Colleges in '+item['name'],{'state':item['slug']},'state') for item in choices['states']]
    hubs += [(item['path'],'Colleges in '+item['name']+', '+item['state'],{'state':item['state_slug'],'city':item['slug']},'city') for item in choices['cities']]
    hubs += [(item['path'],item['name']+' colleges',{'stream':item['slug']},'stream') for item in choices['streams'] if item['count']]
    hubs += [(item['path'],item['name']+' courses & colleges',{'degree':item['slug']},'course') for item in choices['degrees'] if item['count']]
    # Enrich the existing directory hub without changing its editorial copy.
    page=ContentPage.objects.filter(path='/colleges').first()
    if page and not page.discovery_data:
        page.discovery_data={'type':'directory','view':'colleges','filters':{},'managed_by':MANAGER};page.save(update_fields=['discovery_data'])
    for path,heading,filters,view in hubs:
        selected=matching(rows,filters);count=len(selected)
        names=', '.join(row['heading'] for row in selected[:3])
        faqs=[{'question':f'Which colleges are included in {heading.lower()}?','answer':f'This collection currently contains {count} published college profiles'+(f', including {names}.' if names else '.')+' Counts describe this directory, not every recognised institution or available admission seat.'},
              {'question':'How should I compare fees?','answer':'Compare the exact programme, campus, academic year and fee period. A first-year tuition fee differs from a semester charge or a full-course total. Source links and official-check badges identify the evidence available for individual programme entries.'},
              {'question':'What should I check before applying?','answer':'Verify current programme recognition, subjects and marks required, entrance examinations, total charges, refund rules, documents and deadlines on the institution or counselling authority website. A guidance enquiry does not guarantee admission.'}]
        data={'type':'directory','managed_by':MANAGER,'view':view,'filters':filters,'college_count':count}
        description=directory_description(heading,count,view)
        existing=ContentPage.objects.filter(path=path).first()
        if existing:
            if existing.discovery_data.get('managed_by')==MANAGER:
                fields=[]
                previous_count=existing.discovery_data.get('college_count',count)
                previous_description=f"Explore {previous_count} college profiles. Compare course options, fee periods, location and admission checks, with links to the underlying sources."
                # Replace the known generated copy, preserving individual CMS edits.
                if existing.description in (previous_description,directory_description(existing.heading,previous_count,view)) and existing.description!=description:
                    existing.description=description;fields.append('description')
                if existing.body_html==f'<p>{escape(previous_description)}</p>':
                    existing.body_html=f'<p>{escape(description)}</p>';fields.append('body_html')
                if existing.discovery_data!=data:existing.discovery_data=data;fields.append('discovery_data')
                if count==0 and existing.indexable:existing.indexable=False;fields.append('indexable')
                if fields:existing.save(update_fields=[*fields,'updated_at'])
            continue
        ContentPage.objects.create(path=path,kind='directory',heading=heading,title=(heading[:145]+' | Aao College')[:200],description=description,body_html=f'<p>{escape(description)}</p>',faqs=faqs,discovery_data=data,published=True,indexable=view!='compare' and count>0,source_urls=['https://dashboard.aishe.gov.in/hedirectory/','https://www.ugc.gov.in/'])
    cache.delete(CACHE_KEY)
