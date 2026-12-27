"""Noncommercial US listing audit. Store public facts and URLs only."""
from concurrent.futures import ThreadPoolExecutor
import datetime as dt
import html
import json
import math
import pathlib
import re
import time
from urllib.parse import urlsplit
from refresh import get, read, write, TODAY, usd

PATH='site/market.json'
STAPLES='https://www.staples.com/Computer-Monitors/cat_CL142219'
DELL='https://www.dell.com/en-us/shop/computer-monitors/ar/8605'
RTINGS='https://www.rtings.com/sitemap.xml'

def clean(v):
    return ' '.join(html.unescape(str(v or '')).split())[:180]

def offer(v,sku,brand,model,title,url,p,avg,n):
    if not re.fullmatch(r'[a-zA-Z0-9_-]{2,65}',sku) or urlsplit(url).hostname!=SHOPS.get(v,'www.'+v.lower()+'.com'):
        return
    if re.search(r'refurb|renewed|open.box|\bused\b|monitor (wall mount|mount|arm|stand|riser|shelf|hood|bag|case)|privacy filter|screen protector|monitor desk|desk mount|dual.pack|2.pack|pack of 2',title,re.I):
        return
    if not re.search(r'\bmonitor(s)?\b',title,re.I):
        return
    try:
        x=dict(v=v,sku=sku,b=clean(brand),m=clean(model).upper(),title=clean(title),url=url,price=usd(p),date=TODAY)
        if n and avg and int(n)>0 and 1<=float(avg)<=5:
            x.update(n=int(n),mean=float(avg))
        return x
    except (TypeError,ValueError):
        return

def staples(b):
    content=re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>',b,re.S)
    state=json.loads(content[1])['props']['initialStateOrStore']['searchState']
    out=[]
    for a in state['productTileData']:
        if a.get('isDeliveryInstock') is not True or not a.get('url','').startswith('/'):
            continue
        title=clean(a.get('title'))
        code=clean(a.get('model'))
        end=re.search(r'\(([a-z0-9][a-z0-9.#/_-]{3,40})\)$',title,re.I)
        if end and re.search(r'\d',end[1]) and not re.search(r'hz$|^\d+$',end[1],re.I):
            code=end[1]
        x=offer('Staples',str(a.get('itemId','')),a.get('brandName'),code,title,
                'https://www.staples.com'+a['url'].split('?')[0],a.get('priceValue'),a.get('rating'),a.get('ratingCount'))
        if x:
            counts={d['rating']:d['reviewCount'] for d in a.get('reviewDetails') or []}
            if set(counts)==set(range(1,6)) and all(type(n)==int and n>=0 for n in counts.values()) and sum(counts.values())==x.get('n'):
                x['counts']=[counts[i] for i in range(5,0,-1)]
            out.append(x)
    return int(state['totalCount']),out

def dell(b):
    total=int(re.search(r'class="pageinfo">[\d,]+ to [\d,]+ of ([\d,]+) Results',b)[1].replace(',',''))
    out=[]
    for card in re.findall(r'<article\b.*?</article>',b,re.S):
        a=re.search(r'<h3[^>]*>\s*<a href="([^"]+)" data-metrics="([^"]+)"[^>]*>([^<]+)</a>',card,re.S)
        if not a:continue
        meta=json.loads(html.unescape(a[2]))
        if meta.get('stockstatus')!='available':continue
        title=clean(a[3]).replace('\u200b','')
        model=re.search(r'([a-z]{1,5}\d{3,5}[a-z0-9-]*)$',title,re.I)
        n=re.search(r'itemprop="reviewCount" content="(\d+)"',card)
        stars=re.search(r'itemprop="ratingValue"[^>]*>([\d.]+)<',card)
        p=re.search(r'ps-dell-price-amount">\$([\d,.]+)',card)
        if not p or float(p[1].replace(',',''))!=meta.get('dellprice'):continue
        x=offer('Dell',meta['productid'],'Alienware' if 'Alienware' in title else 'Dell',
                model[1] if model else '',title,html.unescape(a[1]),meta['dellprice'],stars and stars[1],n and n[1])
        if x:out.append(x)
    return total,out

def reviews():
    links=re.findall(r'<loc>(https://www.rtings.com/monitor/reviews/[a-z0-9-]+/[a-z0-9-]+)</loc>',get(RTINGS))
    return sorted(set(u for u in links if '/best/' not in u and '/compare/' not in u))

def scan(v):
    url,query,step,parse=(STAPLES,'?pn=',40,staples) if v=='Staples' else (DELL,'?page=',12,dell)
    result={}
    pages=1
    ok=0
    expected=0
    for i in range(1,31):
        if i>pages:break
        try:
            if i>1:time.sleep(1)
            total,rows=parse(get(url+(query+str(i) if i>1 else '')))
            if i==1:
                expected=total
                pages=math.ceil(total/step)
            for x in rows:result[x['sku']]=x
            ok+=1
        except Exception as exc:
            print(v,i,type(exc).__name__,getattr(exc,'code',''),flush=True)
            if getattr(exc,'code',0) in (403,429):break
    return dict(expected=expected,planned=pages,pages=ok,accepted=len(result),checked=TODAY),result

def merge(old,fresh,complete):
    merged={}
    for sku,x in fresh.items():
        prior=old.get(sku,{})
        if prior.get('m') and (x['m'],x['b'])!=(prior['m'],prior['b']):
            continue
        past=prior.get('past',[])
        if prior and prior['date']<TODAY:
            past=past+[[prior['date'],prior['price'],prior.get('n')]]
        merged[sku]={**x,'past':past}
    for sku,x in old.items():
        if sku not in merged:
            merged[sku]={**x,'missing':True if complete or sku in fresh else x.get('missing',False),'unchecked':True}
    return merged


SHOPS={'INNOCN':'innocn.com','KTC':'us.ktcplay.com','Pixio':'pixiogaming.com',
       'Deco Gear':'www.decogear.com','Mobile Pixels':'www.mobilepixels.us',
       'Z-Edge':'www.z-edge.com','KOORUI':'www.koorui.net'}
def shop(v):
    root='https://'+SHOPS[v]
    if json.loads(get(root+'/cart.js')).get('currency')!='USD':
        raise ValueError('currency')
    products=json.loads(get(root+'/products.json?limit=250'))['products']
    out={}
    for a in products:
        title=clean(a.get('title'))
        if not re.fullmatch('[a-z0-9-]+',a['handle']) or re.search(
            r'combo|riser|shelf|bundle|standalone|replacement|hdmi cable|pre.?sale|adapter|backpack|screen protector|headphone|dock station|hood for|monitor light|repair|warranty|accessor|extender|triple screen|refurb|mounting|stand for|monitor stand|limited to|open.box|dual monitor|portable case|travel bag|camera|laptop stand|gift card|-\b(?:eu|jp|uk|ca)\b',title+' '+a['handle'],re.I):
            continue
        for variant in a['variants']:
            if variant.get('available') is not True: continue
            if re.search(r'with arm|mount|combo|bundle|refurb|open box|pack|with stand|dual monitor|[^a-z](?:eu|uk|jp|ca)\b',variant['title'],re.I):continue
            sku=str(int(variant['id']))
            code=clean(variant.get('sku'))
            t=title+(' · '+clean(variant['title']) if variant['title']!='Default Title' else '')
            x=offer(v,sku,v,code,t,root+'/products/'+a['handle']+'?variant='+sku,variant['price'],None,None)
            if x:out[sku]=x
    if not out:raise ValueError('no matches')
    return dict(expected=None,planned=1,pages=1,accepted=len(out),checked=TODAY),out

def dispatch(v):
    try:
        return shop(v) if v in SHOPS else scan(v)
    except Exception as exc:
        print(v,type(exc).__name__)
        return dict(expected=0,planned=1,pages=0,accepted=0,checked=TODAY),{}

def main():
    data=read(PATH) if pathlib.Path(PATH).exists() else dict(stores={},status={},reviews=[])
    with ThreadPoolExecutor(3) as pool:
        jobs={v:pool.submit(dispatch,v) for v in ('Dell','Staples',*SHOPS)}
        try:
            links=reviews()
            if len(links)>=max(300,len(data['reviews'])*.9):
                data.update(reviews=links,reviewDate=TODAY)
        except Exception as exc:print('Review index',type(exc).__name__)
        for v,job in jobs.items():
            status,rows=job.result()
            old=data['stores'].get(v,{})
            complete=status['pages']==status['planned'] and len(rows)>=max(1,(status['expected'] or 0)*.5)
            data['status'][v]={**status,'complete':complete}
            data['stores'][v]=merge(old,rows,complete)
            print(v,status,flush=True)
    print(len(data['reviews']),'review links')
    write(PATH,data)
if __name__=='__main__':main()
