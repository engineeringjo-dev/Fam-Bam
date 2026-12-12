"""Build a deduplicated directory from the supplied list and reviewed profiles.

The supplied list is evidence of the user's shortlist, not independent proof
of a company's current stand, product specification, or certification.
"""
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'research/marca-source-2026-12-12.md'
CATALOGUE = 'https://www.marcabybolognafiere.com/en/exhibitors/exhibitor-catalogue-2027/11384.html'

def bi(ar, en):
    return {'ar': ar, 'en': en}

CATEGORIES = [
    ('dairy', 'ألبان وزبدة وكريمة', 'Dairy, butter & cream'),
    ('cheese', 'أجبان وكريم تشيز', 'Cheese & cream cheese'),
    ('uht', 'حليب UHT', 'UHT milk'),
    ('desserts', 'حلويات وآيس كريم', 'Desserts & ice cream'),
    ('toppings', 'صوصات وسيرب وتزيين', 'Sauces, syrups & toppings'),
    ('coffee', 'قهوة وشاي وكبسولات', 'Coffee, tea & capsules'),
    ('beverages', 'عصائر ومشروبات', 'Juices & drinks'),
    ('chocolate', 'شوكولاتة', 'Chocolate'),
    ('bakery', 'بسكويت وكيك ومخبوزات', 'Biscuits, cakes & bakery'),
    ('spreads', 'حشوات وكريمات دهن ومكسرات', 'Fillings, spreads & nuts'),
    ('oils', 'زيت زيتون وزيوت طبخ', 'Olive & cooking oils'),
    ('halal-kosher', 'حلال / كوشر · تصنيف كتالوج', 'Halal / kosher · catalogue category'),
    ('cleaning', 'منظفات ومعطرات', 'Cleaning & air care'),
    ('laundry', 'غسيل ملابس', 'Laundry'),
    ('dishwash', 'جلي صحون', 'Dishwashing'),
    ('tissue', 'ورق ومستهلكات نظافة', 'Tissue & hygiene paper'),
    ('bodycare', 'صابون وعناية بالجسم', 'Soap & body care'),
    ('haircare', 'شامبو وعناية بالشعر', 'Hair care'),
    ('feminine', 'عناية نسائية', 'Feminine hygiene'),
    ('babycare', 'حفاضات ومناديل مبللة', 'Diapers & wipes'),
    ('oralcare', 'عناية بالأسنان', 'Oral care'),
    ('diy', 'عدد وأدوات وDIY', 'Tools & DIY'),
    ('plumbing', 'صحي ووصلات', 'Plumbing & fittings'),
    ('sitecare', 'تنظيف وصيانة المواقع', 'Site cleaning & maintenance'),
    ('safety', 'قفازات وسلامة · تحقق من المواصفة', 'Gloves & safety · check specification'),
    ('packaging', 'تغليف وعبوات وتقنيات تعبئة', 'Packaging & filling technology'),
    ('glutenfree', 'منتجات ومكونات غلوتين فري', 'GF products & ingredients'),
    ('retail', 'سلاسل وموزعون · مرجع تجاري', 'Retailers & distributors · benchmarking'),
]
LABELS = {key: bi(ar, en) for key, ar, en in CATEGORIES}
SECTIONS = dict(enumerate(['dairy','cheese','uht','desserts','toppings','coffee','beverages','chocolate','bakery','spreads','oils','halal-kosher'], 1))
SUBGROUPS = {
    'منظفات عامة ومعطرات': 'cleaning', 'مساحيق الغسيل': 'laundry', 'جلي صحون': 'dishwash', 'ورق تواليت ومطبخ': 'tissue',
    'صابون وشاور جل': 'bodycare', 'شامبو وعناية بالشعر': 'haircare', 'فوط نسائية': 'feminine',
    'حفاضات ومناديل مبللة': 'babycare', 'العناية بالأسنان': 'oralcare',
}
ALIASES = {
    'Albero Forte':'Albero Forte Composite', 'Caiazzo':'Caiazzo Industria Detergenti',
    'Co.Mo':'Co.Mo Cosmetics & More', 'Easysnap':'Easysnap Technology',
    'Goldsteig Käsereien Bayerwald':'Goldsteig', 'Gruppo Grifo':'Gruppo Grifo Agroalimentare',
    'Happy':'Happy Sh.p.k', 'Montrasio':'Montrasio Italia', 'OPI Frutta':'OPI Frutta - Liocreo',
    'Smapiù':'Smapiù Group', 'Sterilgarda':'Sterilgarda Alimenti', 'Svalya':'Svalya - Pieno Zvaigzdes',
    'BIB S.R.L':'BIB', 'BIB S.R.L.':'BIB', 'BIB Srl':'BIB',
    'Züger Frischkäse':'Zuger Frischkäse', 'Züger Frischkäse AG':'Zuger Frischkäse',
    'De Paoli':'De Paoli Luigi & Figli', 'Hot Form':'Hot Form', 'Tetra Pak':'Tetra Pak',
}

def clean_name(name):
    return re.sub(r'\s*\([^)]*\)', '', name).strip('* .')

def canonical(name):
    cleaned = clean_name(name)
    return ALIASES.get(cleaned, cleaned)

def slug(name):
    text = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', text).strip('-')

def rows():
    section = 0
    for line in SOURCE.read_text().splitlines():
        match = re.match(r'^## (\d+)\.', line)
        if match:
            section = int(match[1]); continue
        if ' · ' not in line or not 1 <= section <= 16 or line.startswith('منها'):
            continue
        category = SECTIONS.get(section)
        if section in (13,14):
            if not line.startswith('**'): continue
            sub = line.split('**')[1].rstrip(':')
            category = SUBGROUPS[sub]
            line = line.split('**', 2)[2].lstrip(': ')
        elif section == 15:
            category = 'diy'
            line = line.split(':',1)[1].strip().lstrip('* ')
            line = line.split(' (Mafra')[0]
        elif section == 16:
            category = 'retail'
            line = line.split(': ',1)[1]
        for name in line.split(' · '):
            yield name.strip().rstrip('.'), category
    # These names are present in the source's prose rather than dotted lists.
    yield 'BIB', 'diy'
    for name in ['Hot Form','ILIP','Soluzioni Imballaggi Alimentari','Tetra Pak']:
        yield name, 'packaging'

def main():
    companies = {}
    for raw, category in rows():
        name = canonical(raw)
        company = companies.setdefault(name, {'id':slug(name),'name':name,'aliases':[],'categories':[],
            'businesses':[],'priority':'C','rank':999,'curated':False,
            'catalogue':{'status':'reported','url':CATALOGUE,'hall':None,'stand':None,'checkedOn':None},
            'sources':[]})
        if raw not in company['aliases']: company['aliases'].append(raw)
        if category not in company['categories']: company['categories'].append(category)
    for company in companies.values():
        cats = company['categories']
        food = any(x in cats for x in ['dairy','cheese','uht','desserts','toppings','coffee','beverages','chocolate','bakery','spreads','oils','halal-kosher','glutenfree'])
        if food: company['businesses']=['almond','evora']
        if 'packaging' in cats: company['businesses']=['almond','evora']
        labels_ar='، '.join(LABELS[x]['ar'] for x in cats)
        labels_en=', '.join(LABELS[x]['en'] for x in cats)
        company['products']=bi('مصنّفة في الملف ضمن: '+labels_ar+'. تفاصيل الأصناف تحتاج مراجعة.', 'Listed in the supplied file under '+labels_en+'. Exact products need review.')
        company['fit']=bi('مرشّح من القائمة الأصلية؛ نراجع المنتجات وشروط التصدير قبل وضعه بأولوية زيارة.', 'Candidate from the supplied list; review products and export terms before prioritising a visit.')
        company['questions']=[bi('ما الأصناف المهنية المتاحة للتصدير للأردن، وبأي عبوات وMOQ؟','Which professional SKUs can you export to Jordan, in which packs and at what MOQ?'),bi('من جهة التصنيع، وهل لديكم موزع أو التزام حصري في الأردن؟','Who manufactures the products, and is a distributor or exclusivity commitment already in place in Jordan?')]
        company['keywords']=[labels_ar,labels_en]
        if 'halal-kosher' in cats:
            company['caution']=bi('تصنيف «حلال / كوشر» مشترك في الكتالوج؛ لا يثبت أن كل منتج حلال. اطلب شهادة تخص الصنف وموقع التصنيع.', 'The combined halal/kosher catalogue category does not certify every product as halal. Request a certificate covering the SKU and production site.')
    profile_path=ROOT/'research/marca-profiles.json'
    profiles=json.loads(profile_path.read_text()) if profile_path.exists() else []
    for profile in profiles:
        source_name=canonical(profile['sourceName'])
        if source_name not in companies:
            raise ValueError('Profile does not match supplied name: '+profile['sourceName'])
        company=companies[source_name]
        for key,value in profile.items():
            if key not in ('sourceName','categories','id','name','aliases'):
                company[key]=value
        for category in profile.get('categories',[]):
            if category not in LABELS: raise ValueError('Unknown category '+category)
            if category not in company['categories']: company['categories'].append(category)
        # Lead cards with the reviewed business fit; retain every imported category.
        company['categories']=list(dict.fromkeys(profile.get('categories',[])+company['categories']))
        company['keywords']=list(dict.fromkeys(company['keywords']+profile.get('keywords',[])))
    # A combined directory heading cannot establish SKU-level halal status.
    for company in companies.values():
        if 'halal-kosher' not in company['categories']:
            continue
        warning=bi('تصنيف «حلال / كوشر» مشترك في الكتالوج؛ لا يثبت أن كل منتج حلال. اطلب شهادة تخص الصنف وموقع التصنيع.', 'The combined halal/kosher catalogue category does not certify every product as halal. Request a certificate covering the SKU and production site.')
        caution=company.setdefault('caution',bi('',''))
        for language in ('ar','en'):
            if warning[language] not in caution[language]:
                caution[language]=(caution[language]+' '+warning[language]).strip()
    # Imported taxonomy must not misidentify this medical/personal-care company.
    corman=companies['Corman']
    corman.update({'businesses':[],'priority':'C','curated':False,
        'fit':bi('شركة عناية شخصية. ليست Corman البلجيكية التي نبحث معها زبدة الكرواسان.', 'Personal-care company; not the Belgian Corman butter supplier.'),
        'products':bi('فوط وعناية نسائية ومنتجات سلس وحفاضات ومناديل مبللة بحسب صفحة العارض.', 'Feminine hygiene, incontinence products, diapers and wipes, per the exhibitor page.'),
        'catalogue':{'status':'verified','url':'https://www.marcabybolognafiere.com/en/exhibitors/exhibitor-catalogue-2027/exhibitors-info/11385.html?idanagrafica=145070','hall':'30','stand':'A12','checkedOn':'2026-12-12'},
        'sources':[{'kind':'catalogue','label':bi('صفحة Corman S.p.A. في كتالوج 2027','Corman S.p.A. in the 2027 catalogue'),'url':'https://www.marcabybolognafiere.com/en/exhibitors/exhibitor-catalogue-2027/exhibitors-info/11385.html?idanagrafica=145070'}]})
    data={'version':1,'checkedOn':'2026-12-12','catalogueURL':CATALOGUE,
        'sourceDocument':'https://engineeringjo-dev.github.io/Fam-Bam/bologna/research/marca-source-2026-12-12.md',
        'sourceNote':bi('هذه قائمة الملف المرفق بعد دمج الأسماء المتكررة، وليست كامل كتالوج المعرض. الشارات تميّز المطابقة الرسمية وإعلان المشاركة عن الأسماء التي وردت بالملف فقط.', 'This is the supplied list with duplicate names merged, not the full fair catalogue. Badges distinguish verified catalogue entries, official participation announcements, and names reported only in the supplied file.'),
        'categories':[{'id':key,'label':bi(ar,en)} for key,ar,en in CATEGORIES],
        'companies':sorted(companies.values(),key=lambda c:(c['rank'],c['name'].lower())),
        'cautions':[
            bi('BIB / Keytools فرصة فعلية للعدد والصحي، لكن المجموعة شبه مهنية؛ اطلبوا كتالوج الأصناف والمواصفات والضمان وبلد التصنيع.', 'BIB / Keytools has a real tools and plumbing range, positioned as semi-professional. Request SKU specifications, warranties and country of manufacture.'),
            bi('Corman في هذا الكتالوج للعناية الشخصية، وليست مورّد زبدة Corman البلجيكي.', 'Corman in this catalogue is a personal-care business, not the Belgian Corman butter supplier.'),
            bi('Hot Form وILIP وSoluzioni Imballaggi Alimentari وTetra Pak شركات تغليف؛ لا نصنفها كمصنّعي دهان بسبب وسم بالكتالوج.', 'Hot Form, ILIP, Soluzioni Imballaggi Alimentari and Tetra Pak supply packaging; a catalogue tag does not make them paint manufacturers.'),
            bi('حلال / كوشر تصنيف مشترك، وليس شهادة حلال لكل الأصناف. ووجود منتج خالٍ من الغلوتين لا يثبت سلامة كل خطوط الإنتاج.', 'Halal/kosher is a combined category, not SKU-level halal certification. A GF product does not establish the status of every production line.'),
            bi('القاعة والجناح تُعرضان فقط عند وجود مصدر حالي؛ أعيدوا مراجعة الكتالوج قبل الزيارة. تحديد يوم بالبرنامج لا يحجز موعداً مع الشركة.', 'Hall and stand are shown only when a current source supports them. Recheck before visiting. Assigning a day does not book an appointment.'),
        ]}
    ids=[c['id'] for c in data['companies']]
    assert len(ids)==len(set(ids)), 'Duplicate company identifiers'
    (ROOT/'marca-exhibitors.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print(json.dumps({'companies':len(ids),'curated':sum(c['curated'] for c in data['companies']),'verified':sum(c['catalogue']['status']=='verified' for c in data['companies'])}))

if __name__=='__main__':main()
