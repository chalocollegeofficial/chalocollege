"""Academic subjects and geographic spelling; no inferred admissions or fee claims."""
import re
from django.utils.text import slugify

STATES = ['Andaman and Nicobar Islands','Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chandigarh','Chhattisgarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Goa','Gujarat','Haryana','Himachal Pradesh','Jammu and Kashmir','Jharkhand','Karnataka','Kerala','Ladakh','Lakshadweep','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Puducherry','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal']
STATE_NAMES = {slugify(name): name for name in STATES}
ALIASES = {'orissa':'odisha','uttaranchal':'uttarakhand','pondicherry':'puducherry','nct-of-delhi':'delhi','new-delhi':'delhi','andaman-nicobar-islands':'andaman-and-nicobar-islands','jammu-kashmir':'jammu-and-kashmir'}
CITY_ALIASES = {'bangalore':'Bengaluru','gurgaon':'Gurugram','allahabad':'Prayagraj','calcutta':'Kolkata','bombay':'Mumbai','madras':'Chennai','trivandrum':'Thiruvananthapuram','cochin':'Kochi','tiruchirappalli':'Tiruchirappalli','thiruchirapalli':'Tiruchirappalli','tiruchengodu':'Tiruchengode'}

DEGREES = [
 ('btech','B.Tech / BE','engineering',r'b\.?\s*tech|bachelor.*(?:technology|engineering)|\bb\.?\s*e\.?\b'),
 ('mtech','M.Tech / ME','engineering',r'm\.?\s*tech|master.*(?:technology|engineering)|\bm\.?\s*e\.?\b'),
 ('mba','MBA','management',r'\bm\.?\s*b\.?\s*a\b|master.*business administration'),
 ('pgdm','PGDM','management',r'\bpgdm\b|post.?graduate diploma.*management'),
 ('bba','BBA / BMS','management',r'\bb\.?\s*b\.?\s*a\b|\bbms\b|bachelor.*(?:business administration|management studies)'),
 ('bca','BCA','computer-applications',r'\bb\.?\s*c\.?\s*a\b|bachelor.*computer applications?'),
 ('mca','MCA','computer-applications',r'\bm\.?\s*c\.?\s*a\b|master.*computer applications?'),
 ('bcom','B.Com','commerce',r'\bb\.?\s*com\b|bachelor.*commerce'),
 ('mcom','M.Com','commerce',r'\bm\.?\s*com\b|master.*commerce'),
 ('bsc','B.Sc','science',r'\bb\.?\s*sc\b|bachelor.*science'),
 ('msc','M.Sc','science',r'\bm\.?\s*sc\b|master.*science'),
 ('ba','BA','arts-humanities',r'\bb\.?\s*a\b|bachelor.*arts'),
 ('ma','MA','arts-humanities',r'\bm\.?\s*a\b|master.*arts'),
 ('mbbs','MBBS','medical',r'\bmbbs\b|bachelor.*medicine.*surgery'),
 ('md-ms','MD / MS','medical',r'\bm\.?\s*d\b|doctor of medicine|master of surgery'),
 ('bds','BDS','medical',r'\bbds\b|bachelor.*dental'),
 ('bams','BAMS','medical',r'\bbams\b|ayurvedic medicine'),
 ('bhms','BHMS','medical',r'\bbhms\b|homoeopathic medicine'),
 ('nursing','Nursing','paramedical',r'nursing|\bgnm\b|\banm\b|midwifery'),
 ('physiotherapy','Physiotherapy','paramedical',r'physiotherapy|\bbpt\b|\bmpt\b'),
 ('bpharm','B.Pharm','pharmacy',r'\bb\.?\s*pharm|bachelor.*pharmacy'),
 ('mpharm','M.Pharm','pharmacy',r'\bm\.?\s*pharm|master.*pharmacy'),
 ('dpharm','D.Pharm / Pharm.D','pharmacy',r'\bd\.?\s*pharm|diploma.*pharmacy|pharm\.?\s*d\b'),
 ('llb','LLB / Integrated Law','law',r'\bll\.?\s*b\b|bachelor.*law'),
 ('llm','LLM','law',r'\bll\.?\s*m\b|master.*law'),
 ('barch','B.Arch','architecture',r'\bb\.?\s*arch|bachelor.*architecture'),
 ('march','M.Arch','architecture',r'\bm\.?\s*arch|master.*architecture'),
 ('design','Design','design',r'\bb\.?\s*des|\bm\.?\s*des|fashion|design|animation'),
 ('bed','B.Ed','education',r'\bb\.?\s*ed\b|bachelor.*education'),
 ('med','M.Ed','education',r'\bm\.?\s*ed\b|master.*education'),
 ('agriculture','Agriculture','agriculture',r'agricultur|horticultur|forestry|fisheries'),
 ('hospitality','Hotel Management','hospitality',r'hotel|hospitality|\bbhm\b|catering'),
 ('phd','Ph.D.','research',r'ph\.?\s*d|doctor of philosophy'),
 ('diploma','Diploma','vocational',r'diploma|polytechnic'),
]
STREAMS = [('agriculture','Agriculture'),('architecture','Architecture'),('arts-humanities','Arts & humanities'),('commerce','Commerce'),('computer-applications','Computer applications'),('design','Design'),('education','Education'),('engineering','Engineering'),('hospitality','Hospitality'),('law','Law'),('management','Management'),('medical','Medical'),('paramedical','Paramedical'),('pharmacy','Pharmacy'),('science','Science'),('vocational','Diploma & vocational'),('research','Research')]

def state_name(value):
    key=slugify(str(value or ''))
    return STATE_NAMES.get(ALIASES.get(key,key),'')

def city_name(value):
    value=re.sub(r'\s+',' ',str(value or '')).strip()
    return '' if value.lower() in ('unknown','online','na','n/a','none','null','-','') else CITY_ALIASES.get(value.lower(),value)

def classifications(programmes):
    names=[row.get('name','') for row in programmes]
    degrees=[slug for slug,_,_,pattern in DEGREES if any(re.search(pattern,name,re.I) for name in names)]
    streams=sorted({stream for slug,_,stream,_ in DEGREES if slug in degrees})
    # Science and arts labels are intentionally broad; the exact programme remains visible.
    return degrees,streams

def period(value,heading=''):
    value=(str(value)+' '+str(heading)).lower()
    if re.search(r'first[ -]?year|1st[ -]?year|year\s*1\b',value):return 'First year'
    if re.search(r'per[ -]?(?:year|annum)|annual|/\s*(?:yr|year)|a year',value):return 'Per year'
    if re.search(r'per[ -]?sem|/\s*sem',value):return 'Per semester'
    if re.search(r'full[ -]?course|whole[ -]?course|total[ -]?(?:course|tuition)',value):return 'Full course'
    return 'Period not specified'

def city_path(state,city):return '/colleges/city/'+slugify(state)+'/'+slugify(city)
