import unittest
from acquire import read,merge,offer,TODAY,SHOPS
from refresh import link_market,catalog
from urllib.parse import urlsplit

class MarketChecks(unittest.TestCase):
    def test_public_rows(self):
        market=read('site/market.json')
        for vendor,rows in market['stores'].items():
            for sku,row in rows.items():
                self.assertEqual((vendor,sku),(row['v'],row['sku']))
                self.assertEqual(urlsplit(row['url']).hostname,SHOPS.get(vendor,'www.'+vendor.lower()+'.com'))
                self.assertTrue(45<=row['price']<=15000)
                if 'counts' in row:
                    self.assertEqual(sum(row['counts']),row['n'])
                dates=[d for d,p,n in row['past']]
                self.assertEqual(sorted(set(dates)),dates)
                self.assertTrue(all(d<row['date'] for d in dates))
        for url in market['reviews']:
            self.assertRegex(url,'^https://www.rtings.com/monitor/reviews/')
        for host,feed in read('site/publications.json').items():
            self.assertIn(host,['tomshardware.com','pcgamer.com','prad.de'])
            for url in feed['urls']:
                self.assertEqual(urlsplit(url).hostname,'www.'+host)

    def test_updated_and_missing(self):
        x=dict(price=199,n=100,date='2020-01-01',b='AOC',m='CU34G4H')
        y=dict(x,price=179,date=TODAY,n=103)
        row=merge({'a':x},{'a':y},True)
        self.assertEqual(merge(row,{'a':y},True)['a']['past'],[['2020-01-01',199,100]])
        self.assertTrue(merge(row,{},False)['a']['unchecked'])
        self.assertTrue(merge(row,{},True)['a']['missing'])
        self.assertTrue(merge(row,{'a':dict(y,m='CU34G4')},True)['a']['unchecked'])

    def test_accessory(self):
        for t in ('Monitor Wall Mount Arm','Refurbished Monitor','Monitor Stand'):
            self.assertIsNone(offer('Staples','100','AOC','abc',t,'https://www.staples.com/abc',100,None,None))

    def test_variant_collision(self):
        models=catalog()
        source=dict(m='AW3425DW',b='Alienware',title='Alienware AW3425DWM')
        link_market(models,dict(stores={'Staples':{'wrong':source}},reviews=[]))
        self.assertFalse(any(s['v']=='Staples' for s in models['AW3425DW']['sources']))
