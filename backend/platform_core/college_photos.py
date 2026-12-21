"""Import reviewed campus photographs into PostgreSQL without replacing existing galleries."""
import hashlib
from pathlib import Path
import re
from urllib.parse import urlsplit
from django.core.cache import cache
from django.db import transaction
from .models import ContentPage,StoredAsset


def source_url(value):
    value=str(value or '')[:2000]
    try:
        parsed=urlsplit(value)
        return value if parsed.scheme in ('http','https') and parsed.hostname and not parsed.username and not parsed.password else ''
    except ValueError:return ''


@transaction.atomic
def import_photo_manifest(records,assets,dry_run=False):
    assets=Path(assets).resolve();planned=[];preserved=0;seen=set()
    if not isinstance(records,list) or len(records)>3000:raise ValueError('Provide at most 3,000 reviewed photographs.')
    for row in records:
        path=row.get('path','')
        if not re.fullmatch(r'/colleges/[a-z0-9-]+',path) or path in seen:raise ValueError('Invalid or repeated college path.')
        seen.add(path)
        page=ContentPage.objects.select_for_update().filter(path=path,kind='college',published=True).first()
        if page is None:raise ValueError('A reviewed photo does not match a published college.')
        if page.college_data.get('images'):preserved+=1;continue
        if row.get('name')!=page.heading:raise ValueError('The institution name changed after photo review.')
        checksum=row.get('checksum','');filename=row.get('filename','')
        if not re.fullmatch(r'[a-f0-9]{64}',checksum) or filename!=checksum+'.webp':raise ValueError('Invalid photograph checksum or filename.')
        target=(assets/filename).resolve()
        if target.parent!=assets:raise ValueError('Photo is outside the approved assets folder.')
        data=target.read_bytes()
        if not 32<=len(data)<=8_000_000 or data[:4]!=b'RIFF' or data[8:12]!=b'WEBP' or hashlib.sha256(data).hexdigest()!=checksum:raise ValueError('Photo content or checksum verification failed.')
        origin=source_url(row.get('source_url'));source=source_url(row.get('source_page'))
        if not origin or not source or row.get('reviewed') is not True:raise ValueError('Every photo requires a reviewed official source.')
        planned.append((page,row,data,origin,source))
    if dry_run:return {'ready':len(planned),'preserved':preserved,'imported':0,'dry_run':True}
    for page,row,data,origin,source in planned:
        identifier=hashlib.sha256(('official-campus-v1:'+page.path+':'+row['checksum']).encode()).hexdigest()
        asset,created=StoredAsset.objects.get_or_create(pk=identifier,defaults={'source_key':'official-campus-v1:'+page.path,'source_url':origin,'filename':page.path.removeprefix('/colleges/')+'.webp','content_type':'image/webp','data':data,'byte_length':len(data),'checksum':row['checksum'],'is_public':True})
        if not created and (not asset.is_public or asset.checksum!=row['checksum']):raise ValueError('Existing asset visibility or content does not match.')
        url='/media/'+identifier;details=dict(page.college_data)
        details['images']=[url];details['photo_sources']=[{'image_url':url,'source_url':origin,'source_page':source,'label':'Official institution website','checked_at':str(row.get('checked_at',''))[:60]}]
        page.college_data=details;page.save(update_fields=['college_data','updated_at'])
    cache.delete('aaocollege:directory:v1')
    return {'ready':len(planned),'preserved':preserved,'imported':len(planned),'dry_run':False}
