"""Build Panel Atlas using only the Python standard library."""
import datetime as dt
import json
import re
import sys
import urllib.request
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse

TODAY = dt.datetime.now(dt.timezone.utc).date().isoformat()
EPA = 'https://data.energystar.gov/resource/qbg3-d468.json?$limit=50000'
DELL = dict(S3225QS='brmt', S3225QC='brvv', U4025QW='bmdp', AW3425DW='brrk', AW3425DWM='bpkx')
STORES = {'INNOCN':'innocn.com', 'KTC':'us.ktcplay.com', 'Pixio':'pixiogaming.com'}
CDW = {'U4025QW':'dell-ultrasharp-u4025qw-led-monitor-curved-40/7873054',
       'PD3205U':'benq-designvue-pd3205u-aqcolor-4k-32-hdr-monitor/7089633'}
FEEDS = ['CDW '+m for m in CDW]+list(STORES)+['Dell '+m for m in DELL]+['ENERGY STAR','MonitorPicks']
def read(p):
    return json.loads(Path(p).read_text(encoding='utf-8-sig'))

def write(p, obj):
    t=Path(p+'.tmp')
    t.write_text(json.dumps(obj, ensure_ascii=False, separators=(',',':')).replace('},{','},\n{')+'\n',encoding='utf8')
    t.replace(p)

def get(url):
    with urllib.request.urlopen(url,timeout=24) as response:
        if urlparse(response.url).hostname != urlparse(url).hostname:
            raise ValueError('different host')
        return response.read(25000000).decode('utf8')

def catalog():
    models={}
    e=read('evidence.json')
    for line in Path('models.tsv').read_text(encoding='utf-8-sig').splitlines()[1:]:
        brand,m,size,res,hz,panel,*listing=line.split()
        assert m not in models and len(listing) in (0,3,6)
        a=models[m]=dict(id=m,b=brand,m=m.replace('_',' '),s=float(size),r=res,h=int(hz),p=panel.replace('+',' + '),
                        links=e['links'].get(m,[]),note=e['notes'].get(m,''),sources=[])
        if listing:
            asin,price,day,*review=listing
            a['asin']=asin
            url='https://www.amazon.com/dp/'+asin
            x=dict(v='Amazon',url=url,date='2026-12-'+day,scope='Listing · variants possible')
            if price!='-':
                x['price']=float(price)
            if review:
                stars,n,pcts=review
                x.update(mean=float(stars),n=int(n),pct=list(map(int,pcts.split('/'))))
            if m=='CU34G4H':
                x['past']=[['2026-12-23',199.99]]
            if m=='AMZG49C7U':
                x['past']=[['2026-12-22',499.99]]
            a['sources'].append(x)
            if m in e['written']:
                a['sources'].append(dict(v='Amazon',url=url,date='2026-12-23',scope='Written reviews · listing or variant filter',counts=e['written'][m],written=True))
            if m=='CU34G4H':
                a['sources'].append(dict(v='Amazon',url=url,date='2026-12-23',scope='Verified purchase subset',counts=[29,2,0,1,2],subset=True))
    for m,v,date,price,counts,url,*end in e['other']:
        models[m]['sources'].append(dict(v=v,url=url,date=date,price=price,counts=counts,scope='Store review counts',end=end[0] if end else None))
    assert (set(e['links'])|set(e['written'])|set(e['notes']))<=models.keys()
    snapshot=read('amazon.json')
    apply_amazon(models,snapshot)
    return models

def apply_amazon(models,snapshot):
    """Keep dated prices without adding the same Amazon voters twice."""
    seen=set()
    for row in snapshot['rows']:
        key=row['id']
        asin=row['asin']
        date=snapshot['date']
        if key in seen:
            raise ValueError('Duplicate observation '+key)
        seen.add(key)
        if 'model' in row:
            if key in models:
                raise ValueError('Duplicate model '+key)
            models[key]=dict(row['model'],id=key,asin=asin,sources=[])
        a=models[key]
        if a['asin']!=asin:
            raise ValueError('ASIN mismatch '+key)
        if 'buyBox' in row:
            box=row['buyBox']
            a['benchmark']=[date,box['mean90'],box['low']]
            if box['days']<90:
                a['note']+=f" Keepa window covers only {box['days']} days."
        old=next((s for s in a['sources'] if s['v']=='Amazon' and not s.get('subset') and not s.get('written')),None)
        x={k:row[k] for k in ('mean','n','price','pct')}
        x.update(v='Amazon',date=date,url='https://www.amazon.com/dp/'+asin,
                 scope=row['seller']+' · New featured offer · Listing ratings may pool variants')
        if old:
            if date<=old['date']:
                raise ValueError('Non-increasing date '+key)
            x['past']=list(old.get('past',[]))
            if old.get('price'):
                x['past'].append([old['date'],old['price']])
            old.update(x)
        else:
            a['sources'].append(x)
    for key,details in snapshot.get('annotations',{}).items():
        models[key]['links'].extend(details['links'])
        models[key]['note']=details['note']

def registry(records):
    out=[]
    for d in records:
        if d.get('display_type')!='Monitor' or 'United States' not in d.get('markets',''):
            continue
        res=re.fullmatch(r'(\d+)\s*[xX×]\s*(\d+)',d.get('native_resolution_pixels','').strip())
        if not res or not d.get('screen_size_inches') or not d.get('model_number'):
            continue
        pid=d['pd_id']
        out.append(dict(id='ES'+pid,b=d['brand_name'],m=d['model_number'],alias=d.get('model_name',''),
                       upc=d.get('upc',''),s=float(d['screen_size_inches']),r='x'.join(res.groups()),
                       p=d.get('panel_type','-'),w=d.get('on_mode_power_watts'),ports=d.get('signal_or_data_interfaces'),
                       certified=d.get('date_certified','')[:10],reg='ENERGY STAR',
                       url='https://www.energystar.gov/productfinder/product/certified-displays/details/'+pid))
    counts=Counter(u for d in out for u in set(re.findall(r'\b\d{8,14}\b',d['upc'])))
    for d in out:
        if any(counts[u]>1 for u in re.findall(r'\b\d{8,14}\b',d['upc'])):
            d['conflict']=True
    return sorted(out,key=lambda x:(x['b'],x['m'],x['id']))

def picks(raw,models):
    rows=[]
    for a in raw['monitors']:
        b,m=a['brand'],a['model']
        if not m or not b or any(x['b'].lower()==b.lower() and x['m'].lower()==m.lower() for x in models.values()):
            continue
        r=re.fullmatch(r'(\d+)\s*[×x]\s*(\d+)',str(a['resolution']))
        if r and a.get('size') and a.get('url','').startswith('https://www.monitorpicks.com/'):
            rows.append(dict(id='MP-'+b+'-'+m,b=b,m=m,s=float(a['size']),r='x'.join(r.groups()),
                             p=a.get('panel') or '-',h=a.get('refresh_rate'),reg='MonitorPicks',url=a['url']))
    return rows

def usd(value):
    p=float(value)
    if not 45<=p<=15000 or round(p,2)!=p:
        raise ValueError('reject price')
    return p

def store_rows(products,brand,models):
    found={}
    for a in products:
        if re.search(r'refurb|open.box|used|bundle|renewed|combo|pre.sale|b.stock|replacement|adapter',a['title']+' '+a['handle'],re.I):
            continue
        for v in a['variants']:
            m=v.get('sku')
            if m not in models or models[m]['b']!=brand or not re.fullmatch('[a-z0-9-]+',a['handle']):
                continue
            if not isinstance(v.get('available'),bool):
                continue
            if brand!='Pixio' and not re.search(r'(?<![\w-])'+re.escape(m)+r'(?![\w-])',a['title'],re.I):
                continue
            if m in found:
                raise ValueError('ambiguous sku')
            found[m]=dict(v=brand,url='https://'+STORES[brand]+'/products/'+a['handle']+'?variant='+str(int(v['id'])),
                          price=usd(v['price']) if v['available'] else None,stock=v['available'])
    return found

def dell(m,sku,url,html):
    x=dict(v='Dell',url=url,scope='Brand ratings · syndication possible')
    identified=False
    for blob in re.findall(r'<script[^>]+ld\+json[^>]*>(.*?)</script>',html,re.S|re.I):
        try:
            a=json.loads(blob)
        except ValueError:
            continue
        if not isinstance(a,dict) or a.get('@type')!='Product':
            continue
        if a.get('name'):
            if not re.search(r'\b'+m+r'\b',a['name'],re.I) or a.get('sku','').lower()!=sku:
                continue
            identified=True
        offer=a.get('offers') or {}
        if not isinstance(offer,dict):
            continue
        if a.get('sku','').lower()==sku and (a.get('aggregateRating') or {}).get('ratingCount'):
            rat=a['aggregateRating']
            x.update(mean=float(rat['ratingValue']),n=int(rat['ratingCount']))
        if offer.get('@id','').lower()=='#'+sku and offer.get('priceCurrency')=='USD':
            status=offer.get('availability','').split('/')[-1]
            if status in ['InStock','OutOfStock','Discontinued']:
                x.update(stock=status=='InStock',price=usd(offer['price']) if status=='InStock' else None)
    if not identified or 'stock' not in x:
        raise ValueError('no exact product')
    return {m:x}

def cdw(m,path,html):
    code=path.split('/')[-1]
    if f'itemprop="sku">{code}<' not in html or not re.search(r'itemprop="mpn">(?:DELL-)?'+re.escape(m)+'<',html):
        raise ValueError('wrong CDW item')
    stock=re.search(r"'product_stock_status':'([^']+)'",html)
    if not stock or stock[1]=='Discontinued':
        raise ValueError('unknown or discontinued')
    values=set(re.findall(r'content="([0-9.]+)" data-priceValue="\1">[$]',html))
    if len(values)!=1:
        raise ValueError('no unambiguous posted price')
    value=values.pop()
    if f"'product_price':'{value}'" not in html:
        raise ValueError('price disagreement')
    return {m:dict(v='CDW',url='https://www.cdw.com/product/'+path,price=usd(value),availability=stock[1])}

def fetch(key,models):
    if key.startswith('CDW '):
        m=key.split()[1]
        return cdw(m,CDW[m],get('https://www.cdw.com/product/'+CDW[m]))
    if key=='ENERGY STAR':
        return registry(json.loads(get(EPA)))
    if key=='MonitorPicks':
        return picks(json.loads(get('https://www.monitorpicks.com/data/monitors.json')),models)
    if key in STORES:
        host='https://'+STORES[key]
        if json.loads(get(host+'/cart.js'))['currency']!='USD':
            raise ValueError('currency')
        return store_rows(json.loads(get(host+'/products.json?limit=250'))['products'],key,models)
    m=key.split()[1]
    sku='210-'+DELL[m]
    url='https://www.dell.com/en-us/shop/cty/apd/'+sku
    return dell(m,sku,url,get(url))

def update(models,state):
    for key in FEEDS:
        old=state.get(key,{})
        try:
            rows=fetch(key,models)
            if not rows or len(rows)<len(old.get('rows',[]))*.75 or (key=='ENERGY STAR' and len(rows)<500):
                raise ValueError('coverage drop')
            if isinstance(rows,dict):
                for m,x in rows.items():
                    prior=old.get('rows',{}).get(m,{})
                    past=prior.get('past',[])
                    if prior.get('price') and old['date']!=TODAY:
                        past=past+[[old['date'],prior['price']]]
                    x['past']=past
                    if prior.get('n'):
                        trail=prior.get('rating_past',[])
                        if old['date']!=TODAY:
                            trail=trail+[[old['date'],prior['mean'],prior['n']]]
                        x['rating_past']=trail
                for m,prior in old.get('rows',{}).items():
                    if m not in rows:
                        past=list(prior.get('past',[]))
                        if prior.get('price') and old['date']!=TODAY:
                            past.append([old['date'], prior['price']])
                        rows[m]=dict(v=prior['v'],url=prior['url'],past=past,missing=True)
            state[key]=dict(date=TODAY,rows=rows,ok=True)
            print(key,len(rows),flush=True)
        except Exception as ex:
            print('::warning::',key,str(ex)[:90],flush=True)
            state[key]={**old,'ok':False}


from resolve import link_market, normalize

def build(models,state):
    extra=[]
    status={}
    for key,feed in state.items():
        rows=feed.get('rows',{})
        status[key]=dict(date=feed.get('date'),ok=feed['ok'],count=len(rows))
        if isinstance(rows,list):
            extra+=rows
        else:
            for m,x in rows.items():
                models[m]['sources'].append(dict(**x,feed=key,failed=not feed['ok'],date=feed['date']))
    research=read('research.json')
    for m,a in models.items():
        for field,value in research.get(m,{}).items():
            if field=='benchmark' and a.get(field) and a[field][0]>=value[0]:
                continue
            a[field]=value
        a['codes']=list(dict.fromkeys(a.get('codes',[])+[s['url'].split('variant=')[1] for s in a['sources'] if 'variant=' in s['url']]))
        a['related']=[r['id'] for r in extra if r.get('alias','').upper()==a['m'].upper()
                      and r['b'].upper()==a['b'].upper() and r['r']==a['r'] and abs(r['s']-a['s'])<0.6]
    audit=link_market(models,read('site/market.json'),read('site/publications.json'),extra)
    assert set(research)<=models.keys()
    return dict(status=status,audit=audit,models=list(models.values())+extra)

if __name__=='__main__':
    db=catalog()
    state=read('feeds.json') if Path('feeds.json').exists() else {}
    if '--refresh' in sys.argv or '--cdw' in sys.argv:
        if '--cdw' in sys.argv:
            FEEDS=['CDW '+m for m in CDW]
        update(db,state)
    out=build(db,state)
    from checks import validate
    validate(out)
    write('site/catalog.json',out)
    if '--refresh' in sys.argv or '--cdw' in sys.argv:
        write('feeds.json',state)
    print(len(out['models']),'records')
