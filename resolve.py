"""Strict, offline joins. Preserve part-number punctuation and revision suffixes."""
import re
from collections import defaultdict
from urllib.parse import urlsplit

# First-party variant descriptions checked Dec 26, 2026. Keep the variant ID
# in the key so a changed SKU cannot inherit these display specifications.
DETAILS = {
    'DGPRO45': ('53123026125031',45,'5120x1440',165,'VA'),
    'DGPR40KCOE': ('53184703365351',40,'5120x2160',120,'IPS'),
    'DGER49XCOE': ('53040601432295',49,'5120x1440',165,'-'),
    'DGQX49COE': ('53026306195687',49,'5120x1440',144,'OLED'),
    'DGPRO40': ('52092609331431',40,'5120x2160',120,'IPS'),
    'DGEVOLUTION495K': ('52092654158055',49,'5120x1440',165,'-'),
    'DGMONZA495KEDGEWALM': ('52092692300007',49,'5120x1440',120,'-'),
    'EGDGVIEW401': ('48052681310439',40,'5120x2160',75,'IPS'),
    'EGDGVIEW495K': ('44759498916071',49,'5120x1440',120,'-'),
    'UG40P-SP': ('49561709904110',40,'5120x2160',180,'-'),
}

def normalize(brand,model):
    code=' '.join(model.upper().split())
    if brand.lower()=='dell':
        code=code.removeprefix('DELL-')
    return brand.lower(),code

def specs(x,registry=None):
    t=x['title'].upper()
    detail=DETAILS.get(x['m'])
    if detail and detail[0]==str(x['sku']):
        return detail[1:]
    size=re.search(r'(?<![\d.])(\d{2}(?:\.\d+)?)\s*(?:["”″]|-?INCH\b)',t)
    if not size:
        return
    s=float(size[1])
    if not 10<=s<=100:
        return
    rates=re.findall(r'(?<![\d.])(\d{2,3})\s*HZ\b',t)
    h=int(rates[0]) if len(set(rates))==1 else None
    if s<=32 and '4K' in t and (h or 0)>180:
        h=None
    panel=re.search(r'\b(QD-OLED|OLED|IPS|VA|TN)\b',t)
    resolutions=set(re.findall(r'\b(\d{4})\s*[X×]\s*(\d{3,4})\b',t))
    matches=(registry or {}).get(normalize(x['b'],x['m']),set())
    if len(resolutions)>1:
        return
    if resolutions:
        r='x'.join(next(iter(resolutions)))
    elif re.search(r'\b(5K2K|WUHD)\b',t):
        r='5120x2160'
    elif re.search(r'\b(DQHD|DUAL QHD)\b',t):
        r='5120x1440'
    elif s==27 and re.search(r'\b5K\b',t):
        r='5120x2880'
    elif len(matches)==1 and abs(next(iter(matches))[0]-s)<1 and not re.search(r'\b(?:FHD|4K|QHD|UHD|WQHD|UWQHD|1080P)\b',t):
        s,r=next(iter(matches))
    elif re.search(r'\b(4K|UHD|DUAL)\b',t) and s>=33 and s!=43:
        return
    elif re.search(r'\b(UWQHD|WQHD|QHD)\b',t) and s==34:
        r='3440x1440'
    elif s>=34 and s!=43:
        return
    elif re.search(r'\b(4K|UHD)\b',t):
        r='3840x2160'
    elif re.search(r'\b(QHD|WQHD)\b',t):
        r='2560x1440'
    elif re.search(r'\b(FHD|FULL HD|1080P)\b',t):
        r='1920x1080'
    else:
        return
    return s,r,h,panel[1] if panel else '-'

def link_market(models,market,pubs=None,extra=()):
    audit={'offers':{},'reviews':{}}
    registry=defaultdict(set)
    hist=defaultdict(set)
    audit['pooled']=[]
    for row in extra:
        if row.get('alias'):
            registry[normalize(row['b'],row['alias'])].add((row['s'],row['r']))
    known={normalize(a['b'],a['m']):a for a in models.values()}
    groups=defaultdict(list)
    for vendor,store in market['stores'].items():
        for sku,x in store.items():
            key=normalize(x['b'],x['m'])
            ref=vendor+':'+str(sku)
            code=key[1]
            if x.get('unchecked') or x.get('missing'):
                audit['offers'][ref]='Historical'
            elif not re.search(r'\d',code) or len(code)<4 or code=='40B2U' or (
                vendor in ('Dell','Staples') and not re.search(
                    r'(?<![A-Z0-9])'+re.escape(code)+r'(?![A-Z0-9#.-])',x['title'],re.I)):
                audit['offers'][ref]='Check identity'
            else:
                if x.get('counts') and sum(x['counts'])>=10:
                    hist[vendor,tuple(x['counts'])].add(key)
                groups[key].append((ref,x))
    for key,group in sorted(groups.items()):
        a=known.get(key)
        facts={z for _,x in group if (z:=specs(x,registry))}
        conflict=len({(s,r) for s,r,h,p in facts})>1
        if not a and facts and not conflict:
            s,r,h,p=sorted(facts,key=str)[0]
            if len(facts)>1:
                h,p=None,'-'
            uid='US-'+key[0].replace(' ','-')+'-'+key[1]
            a=dict(id=uid,b=group[0][1]['b'],m=key[1],s=s,r=r,h=h,p=p,
                   links=[],sources=[],codes=[],related=[],market=True,
                   note='Retail specifications. Verify variant and input timings with the seller.')
            models[uid]=known[key]=a
        vendors=defaultdict(list)
        for ref,x in group:
            z=specs(x,registry)
            if conflict or (a and z and (abs(z[0]-a['s'])>1 or z[1]!=a['r'])):
                audit['offers'][ref]='Check specifications'
            elif not a:
                audit['offers'][ref]='Incomplete specifications'
            else:
                audit['offers'][ref]=a['id']
                if len(hist[x['v'],tuple(x.get('counts',[]))])>1:
                    audit['pooled'].append(ref)
                vendors[x['v']].append(x)
                if str(x['sku']) not in a['codes']:
                    a['codes'].append(str(x['sku']))
        for vendor,offers in vendors.items():
            # Never count multiple pages at one store as separate votes.
            latest=max(x['date'] for x in offers)
            x=min((x for x in offers if x['date']==latest),key=lambda x:(x['price'],x['url']))
            old=next((s for s in a['sources'] if s['v']==vendor and s.get('feed')),None)
            if old and not old.get('failed') and (old['date']>latest or
                    old['date']==latest and (old.get('price') or float('inf'))<=x['price']):
                continue
            s={k:x[k] for k in ('v','url','price','n','mean','counts','date') if k in x}
            if len(hist[vendor,tuple(x.get('counts',[]))])>1:
                for field in ('mean','n','counts'):
                    s.pop(field,None)
                a['note']+=' Repeated star distribution across models excluded from score.'
            s.update(feed=vendor+' category',scope='Store listing · may include variants',
                     past=[[d,p] for d,p,n in x.get('past',[])])
            if old:
                a['sources'].remove(old)
            a['sources'].append(s)
    urls={u:'RTINGS' for u in market['reviews']}
    for host,feed in (pubs or {}).items():
        urls.update({u:host for u in feed['urls']})
    by_url=defaultdict(set)
    patterns=[]
    targets=dict(models)
    for row in extra:
        if row.get('alias') and normalize(row['b'],row['alias']) not in known and row['alias']==row['m']:
            targets[row['id']]=row
    for uid,a in targets.items():
        for _,_,url in a.get('links',[]):
            by_url[url.rstrip('/')].add(uid)
        brand,code=normalize(a['b'],a['m'])
        b=re.escape(brand.replace(' ','-'))
        m=re.escape(code.lower().replace(' ','-'))
        if len(code)>=5 and re.search(r'\d',code):
            patterns.append((uid,re.compile(r'(?:^|[/-])'+b+r'(?:[/-][a-z0-9]+){0,5}[/-]'+m+
                 r'(?=$|/|,|\.html?$|-(?:review|test|monitor|gaming|oled|curved|ips|ultrawide|[0-9]+hz)(?:-|$|/))')))
    for url,label in urls.items():
        path=urlsplit(url).path.lower().rstrip('/')
        ids=by_url[url.rstrip('/')] or {uid for uid,pattern in patterns if pattern.search(path)}
        if len(ids)!=1:
            audit['reviews'][url]='Ambiguous' if ids else 'No exact link'
            continue
        uid=next(iter(ids))
        audit['reviews'][url]=uid
        if not by_url[url.rstrip('/')]:
            targets[uid].setdefault('links',[]).append(['Test' if label=='RTINGS' else 'Review link',label,url])
    return audit
