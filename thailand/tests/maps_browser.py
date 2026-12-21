"""Offline local QA. Validate all browser-rendered Maps links against the saved place records.
External requests including actual Google route and short-URL resolution are blocked.
Run with python thailand/tests/maps_browser.py with Playwright and Chromium installed.
"""
import os, collections, functools, http.server, json, pathlib, re, threading
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[1]
data = json.loads((root / 'data/trip.json').read_text())
places = data['places']
by_id = {p['id']:p for p in places}
errors, requests = [], collections.Counter()
counts = collections.Counter()
def check(ok, *parts):
    if not ok:
        errors.append(' '.join(map(str, parts)))
def pinned(p):
    return isinstance(p['lat'], (int, float)) and isinstance(p['lng'], (int, float))
def verify(p, links, tag, photo=False):
    where = (p['id'], tag)
    if not links or len(links)!=1:
        check(False, *where, 'expected 1 link', links)
        return
    link = links[0]
    u = urlparse(link['href'])
    check(u.scheme=='https' and link['target']=='_blank' and 'noopener' in link['rel'] and link['text'] and link['shown'], *where, link)
    if u.netloc=='maps.app.goo.gl' and not photo:
        check(link['href']==p.get('mapsUrl') and re.fullmatch('/[a-zA-Z0-9]{8,}', u.path),*where,'unexpected short link',u)
        counts[tag,'short']+=1
        return
    q = parse_qs(u.query)
    check(u.netloc=='www.google.com' and q.get('api')==['1'] and not u.fragment,*where,'wrong domain or API',link)
    name_query = p.get('mapsQuery') or ', '.join(filter(None,[p['name']['en'],p.get('address') or p.get('area'),'Thailand']))
    offshore = p['category']=='island' or p['id']=='bang-mud-floating-restaurant'
    if u.path.rstrip('/')=='/maps/dir':
        kind = 'coordinates'
        dest = q.get('destination',[''])[0]
        check(not photo and not offshore and pinned(p),*where,'unexpected navigation',dest)
    elif u.path.rstrip('/')=='/maps/search':
        dest = q.get('query',[''])[0]
        kind = 'offshore' if offshore and not photo else 'name'
    else:
        check(False,*where,'bad path',link)
        return
    check(dest and not re.search(r'undefined|null|NaN',dest),*where,'malformed target',dest)
    if kind=='name':
        check(dest==name_query,*where,'mismatched query',dest,'expected',name_query)
    else:
        try:
            check([float(x) for x in dest.split(',')]==[p['lat'],p['lng']],*where,'mismatched coordinates',dest)
        except ValueError:
            check(False,*where,'malformed coordinates',dest)
    counts[tag,kind]+=1

def check_ids(rows, ps, tag):
    got = collections.Counter(r.get('id') for r in rows)
    wanted = collections.Counter(p['id'] for p in ps)
    check(got==wanted, tag,'missing',wanted-got,'extra',got-wanted)

# Browser-side snapshotting opens each sheet through the same click handler as a tap.
COLLECT = r"""mode=>{
 const links=(el,sel='a')=>Array.from(el.querySelectorAll(sel),a=>({
   href:a.href, text:a.textContent.trim(), rel:a.rel, target:a.target,
   shown:!!a.getClientRects().length&&getComputedStyle(a).visibility!=='hidden'
 }));
 const inspect=(el, i)=>{
   const opener=el.querySelector('[data-act=open]');
   const id=el.dataset.id||opener?.dataset.id;
   const direct=links(el);
   const title=el.querySelector('h3')?.textContent||opener?.querySelector('span')?.firstChild?.textContent;
   const image=el.querySelector('img')?.getAttribute('src');
   opener?.click();
   const s=document.querySelector('#sheetBody');
   const sheet={open:!document.querySelector('#sheet').hidden, name:s.querySelector('#sheetTitle')?.textContent,
        id:s.querySelector('[data-act=fav]')?.dataset.id,
        pin:s.querySelector('[data-act=pin]')?.dataset.id||null,
        links:links(s,'.actions a'), pic:s.querySelector('.detailMedia img')?.getAttribute('src')};
   document.querySelector('#sheetClose').click();
   return {id,title,direct,image,sheet,idx:i+1};
 };
 const rows=Array.from(document.querySelectorAll(mode==='map'?'#plist .mapItem':'#plist .place'), inspect);
 const pins=Array.from(document.querySelectorAll('.leaflet-marker-icon.numberPin'),m=>{
   const idx=Number(m.textContent);
   m.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));
   const popup=Array.from(document.querySelectorAll('.leaflet-popup .popup')).at(-1);
   return {idx,title:m.title,id:popup?.querySelector('[data-act=open]')?.dataset.id,direct:popup?links(popup):[]};
 });
 return {rows,pins,count:document.querySelector('#count').textContent};
}"""
def audit(page, mode, lang, city, ps):
    out = page.evaluate(COLLECT, mode)
    rows=out['rows']
    head=f'{lang} {city} {mode}'
    check_ids(rows,ps,head)
    n = sum(pinned(p) for p in ps)
    check(re.findall(r'\d+',out['count'])==([str(n)] if mode=='map' else [])+[str(len(ps))],head,'counter',out['count'])
    for row in rows:
        pid=row.get('id')
        p=by_id.get(pid)
        if not p:
            check(False, head,'Unknown place',pid)
            continue
        s=row['sheet']
        title=p['name'][lang]
        img='assets/'+p['photo']+'.webp'
        check(title in (row.get('title') or '') and s.get('name')==title,head,pid,'title mismatch',row.get('title'),s.get('name'))
        check(row.get('image')==img and s.get('pic')==img and (root/img).is_file(),head,pid,'photo mismatch',img)
        check(s.get('open') and s.get('id')==pid and s.get('pin')==(pid if pinned(p) else None),head,pid,'wrong detail or pin button',s)
        verify(p,row['direct'],mode)
        if len(s['links'])!=2:
            check(False,head,pid,'sheet links',s['links'])
        else:
            verify(p,s['links'][:1],mode+'-sheet')
            verify(p,s['links'][1:],mode+'-photos',True)
            check(s['links'][0]['href']==row['direct'][0]['href'] if row['direct'] else False,head,pid,'inconsistent URL')
    if mode=='map':
        check_ids(out['pins'],[p for p in ps if pinned(p)],head+' popup')
        for pin in out['pins']:
            p=by_id.get(pin.get('id'))
            if not p:
                check(False,head,'no popup',pin)
                continue
            check(pin['title']==p['name'][lang] and rows[pin['idx']-1]['id']==p['id'],head,p['id'],'pin title or index')
            verify(p,pin['direct'],'popup')
    print(head,out['count'],'sheets',len(rows),'popups',len(out['pins']),'errors',len(errors),flush=True)

class Local(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def copyfile(self,*a):
        try: super().copyfile(*a)
        except (BrokenPipeError,ConnectionResetError): pass

check(len(places)==len(by_id) and len(places)>=146,'data count',len(places),len(by_id))
with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Local,directory=str(root))) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    origin='http://127.0.0.1:'+str(server.server_port)+'/'
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox'])
    ctx=browser.new_context(service_workers='block',viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    def route(r):
        if r.request.url.startswith(origin):
            return r.continue_()
        requests[urlparse(r.request.url).netloc]+=1
        return r.abort('internetdisconnected')
    ctx.route('**/*',route)
    page=ctx.new_page()
    page.on('pageerror',lambda e:errors.append('JS error '+str(e)))
    page.on('response',lambda r:check(r.status<400,'Bad local response',r.status,r.url))
    page.set_default_timeout(6500)
    page.goto(origin+'#places')
    page.wait_for_selector('#plist .place',state='attached')
    for lang in ('ar','en'):
        if page.locator('html').get_attribute('lang')!=lang:page.locator('#langBtn').tap()
        check(page.locator('html').get_attribute('lang')==lang,lang,'language switch')
        for city in ('phuket','bangkok'):
            ps=[p for p in places if p['city']==city]
            page.locator(f'[data-act=city][data-city={city}]').first.tap()
            audit(page,'places',lang,city,ps)
            page.locator('.find a[href="#map"]').tap()
            page.wait_for_selector('#plist .mapItem',state='attached')
            audit(page,'map',lang,city,ps)
            page.locator('.find a[href="#places"]').tap()
            page.wait_for_selector('#plist .place',state='attached')
            # Confirm matching local image bytes decode successfully even for cards below the fold.
            bad=page.evaluate("""async()=>{const bad=[];const srcs=new Set(Array.from(document.querySelectorAll('#plist img'),img=>img.src));await Promise.all(Array.from(srcs, async src=>{const img=new Image();img.src=src;try{await img.decode()}catch{bad.push(src)}}));return bad}""")
            check(not bad,lang,city,'undecodable',bad)
    browser.close()
    server.shutdown()
print('Links',sum(counts.values()),dict(counts))
print('External requests blocked',requests)
for err in errors[:20]:print('ERROR',err)
if errors: raise SystemExit(f'{len(errors)} issues')
print('PASS all map checks')
