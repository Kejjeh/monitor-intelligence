import unittest
from resolve import link_market, normalize, specs
from refresh import read

class Matching(unittest.TestCase):
    def test_suffix(self):
        self.assertEqual(normalize('Dell','DELL-S2725QS'),('dell','S2725QS'))
        self.assertNotEqual(normalize('LG','34-B'),normalize('LG','34-W'))
        db={'a':dict(m='AW3425DW',b='Alienware',links=[])}
        base='https://www.rtings.com/monitor/reviews/dell/alienware-aw3425dw'
        result=link_market(db,dict(stores={},reviews=[base,base+'m',base+'-b']))
        self.assertEqual(list(result['reviews'].values()),['a','No exact link','No exact link'])

    def test_specs(self):
        def product(title):
            return specs(dict(b='Brand',m='ABC27',title=title))
        self.assertIsNone(product('34" 4K UWQHD monitor'))
        self.assertIsNone(product('27" 4K 320Hz monitor')[2])
        self.assertEqual(product('34" WQHD 165Hz monitor'),(34,'3440x1440',165,'-'))

    def test_accounting(self):
        data=read('site/market.json')
        audit=read('site/catalog.json')['audit']
        self.assertEqual(set(audit['offers']),{k+':'+sku for k,v in data['stores'].items() for sku in v})
        urls=set(data['reviews'])
        for feed in read('site/publications.json').values():
            urls.update(feed['urls'])
        self.assertEqual(set(audit['reviews']),urls)

    def test_pooling(self):
        rows={k:dict(v='Staples',b='Brand',m=k,sku=k,title=k+' 27" QHD 120Hz monitor',
                     date='2026-12-01',price=120,n=25,mean=5,counts=[25,0,0,0,0],url='https://example.org/'+k)
              for k in ('ABC27','ABC28')}
        db={}
        audit=link_market(db,dict(stores={'Staples':rows},reviews=[]))
        self.assertEqual(len(audit['pooled']),2)
        for model in db.values():
            self.assertNotIn('mean',model['sources'][0])
