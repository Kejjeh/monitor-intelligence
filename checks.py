import re
import datetime as dt
def validate(out):
    rows=out['models']
    assert len({x['id'] for x in rows})==len(rows)>=60
    ids=[x['asin'] for x in rows if x.get('asin')]
    assert len(set(ids))==len(ids)
    for x in rows:
        assert re.fullmatch(r'\d+x\d+',x['r']) and 5<x['s']<150,x
        if x.get('asin'):
            assert re.fullmatch('[A-Z0-9]{10}',x['asin']),x
        for _,_,url in x.get('links',[]):
            assert url.startswith('https://')
        for v in x.get('sources',[]):
            dt.date.fromisoformat(v['date'])
            assert v['url'].startswith('https://')
            if v.get('price') is not None:
                assert 45<=v['price']<=15000
            if 'mean' in v:
                assert 1<=v['mean']<=5 and v['n']>0
            if 'pct' in v:
                assert len(v['pct'])==5 and min(v['pct'])>=0 and 98<=sum(v['pct'])<=102
            if 'counts' in v:
                assert len(v['counts'])==5 and min(v['counts'])>=0 and sum(v['counts'])>0
            dates=[d for d,p in v.get('past',[]) if p>0]
            assert dates==sorted(set(dates)) and all(d<v['date'] for d in dates)
