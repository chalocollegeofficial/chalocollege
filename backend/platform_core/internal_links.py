"""Link unambiguous institution mentions; never invent a campus match."""
from collections import defaultdict
import re
from bs4 import BeautifulSoup,NavigableString
from django.core.cache import cache
from .models import ContentPage

def institution_targets():
    targets=cache.get('aaocollege:institution-anchors:v1')
    if targets is not None:return targets
    candidates=defaultdict(set)
    for row in ContentPage.objects.filter(kind='college',published=True,indexable=True).values('heading','path','canonical_path'):
        row['path'] = row['canonical_path'] or row['path']
        name=re.split(r'\s[\[(]|,|\s[-–—]\s',row['heading'],maxsplit=1)[0].strip()
        for value in {row['heading'].strip(),name}:
            if len(value)>=12 and len(value.split())>=2:candidates[value.casefold()].add((value,row['path']))
    targets=[next(iter(items)) for items in candidates.values() if len({path for _,path in items})==1]
    targets.sort(key=lambda item:-len(item[0]));cache.set('aaocollege:institution-anchors:v1',targets,60)
    return targets

def link_institution_mentions(html,targets=None,limit=8):
    soup=BeautifulSoup(html,'html.parser');used=set();count=0
    for label,path in targets if targets is not None else institution_targets():
        if count>=limit:break
        if path in used or not re.fullmatch(r'/[a-z0-9/-]+',path):continue
        pattern=re.compile(r'(?<!\w)'+re.escape(label)+r'(?!\w)',re.I)
        for node in list(soup.find_all(string=pattern)):
            if not isinstance(node,NavigableString) or any(parent.name in ('a','script','style','code','pre','h1','h2','h3','h4') for parent in node.parents):continue
            match=pattern.search(str(node))
            if not match:continue
            anchor=soup.new_tag('a',href=path);anchor.string=match.group(0)
            node.replace_with(NavigableString(str(node)[:match.start()]),anchor,NavigableString(str(node)[match.end():]))
            used.add(path);count+=1;break
    return str(soup)
