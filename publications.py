"""Index monitor-specific article links, without redistributing reviews."""
from refresh import read,write,get,TODAY
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re,sys,time

def links(url):
    return re.findall('<loc>(https://[^<]+)</loc>',get(url))

def articles(host):
    root='https://www.'+host
    pages=sorted(set(u for u in links(root+'/sitemap.xml') if u.startswith(root+'/sitemap-') and re.search(r'20\d\d-\d\d\.xml$',u)),reverse=True)
    out=set()
    for url in pages[:36 if '--backfill' in sys.argv else 2]:
        try:
            time.sleep(.6)
            for u in links(url):
                if u.startswith(root+'/') and '/monitors/' in u or u.startswith(root+'/hardware/gaming-monitors/'):
                    if re.search(r'-review/?$',u) and not re.search(r'arm-|stand-|mount-|light-bar-|tv-review|monitor-lamp',u):
                        out.add(u)
        except Exception as exc:
            print(url,type(exc).__name__,flush=True)
            if getattr(exc,'code',0) in (403,429):break
    return out

def prad():
    return {u for u in links('https://www.prad.de/sitemap_index.xml')
        if re.fullmatch(r'https://www.prad.de/testberichte/[^/]*monitor[^/]*/',u) and not re.search('beamer|tv-|fernseher|halterung|soundbar|monitorarm|lichtleiste|kalibr|projektor',u)}

if __name__=='__main__':
    path='site/publications.json'
    data=read(path) if Path(path).exists() else {}
    with ThreadPoolExecutor(3) as pool:
        jobs={host:pool.submit(articles,host) for host in ['tomshardware.com','pcgamer.com']}
        jobs['prad.de']=pool.submit(prad)
        for host,job in jobs.items():
            try:
                out=job.result()
                if out:data[host]=dict(checked=TODAY,urls=sorted(out.union(data.get(host,{}).get('urls',[]))))
                print(host,len(out),flush=True)
            except Exception as exc: print('Index unavailable',host,type(exc).__name__)
    write(path,data)
