import unittest
from unittest.mock import patch
from refresh import cdw,catalog,usd,registry,dell,store_rows,read,build,update,TODAY
from checks import validate

class ImportTests(unittest.TestCase):
    def test_build(self):
        out=build(catalog(),read('feeds.json'))
        validate(out)
        self.assertEqual(out,read('site/catalog.json'))

    def test_research(self):
        db=read('site/catalog.json')['models']
        by_id={a['id']:a for a in db}
        for a in db:
            for rid in a.get('related',[]):
                candidate=by_id[rid]
                self.assertEqual(candidate['alias'].upper(),a['m'].upper())
                self.assertEqual(candidate['r'],a['r'])
            if 'benchmark' in a:
                date,avg,low=a['benchmark']
                self.assertIn('asin',a)
                self.assertTrue(0<low<=avg)
            for label,value,unit,link in a.get('measure',[]):
                self.assertTrue(label and unit and value>0 and link.startswith('https://'))
        self.assertEqual(by_id['CU34G4H']['ports']['HDMI'],100)
        self.assertFalse(by_id['CU34G4H'].get('measure'))
        self.assertEqual(by_id['AMZG49C7U']['benchmark'][2],499.99)

    def test_price(self):
        for x in (0, -1, 'NaN', 2.50, 170000):
            self.assertRaises(ValueError,usd,x)

    def test_registry(self):
        base=dict(display_type='Monitor',markets='United States',brand_name='Test',
                  native_resolution_pixels='3440 x 1440',screen_size_inches=34,upc='123456789012')
        rows=registry([dict(base,pd_id=str(i),model_number=m) for i,m in enumerate(['S1','S1B'])])
        self.assertEqual(len(rows),2)
        self.assertTrue(all(a['conflict'] for a in rows))

    def test_sku(self):
        v=dict(sku='H27T7P',available=True,price=100,id=1337)
        a=dict(handle='monitor',title='Gaming H27T7P',variants=[v])
        def run(*p):return store_rows(p,'KTC',catalog())
        self.assertEqual(run(a)['H27T7P']['price'],100)
        self.assertFalse(run(dict(a,title='Gaming H27T7P-B')))
        self.assertFalse(run(dict(a,title='Refurbished H27T7P')))
        self.assertFalse(run(dict(a,variants=[dict(v,sku='H27T7P-B')])))
        self.assertRaises(ValueError,run,a,a)
        self.assertIsNone(run(dict(a,variants=[dict(v,available=False)]))['H27T7P']['price'])

    def test_cdw(self):
        page="""itemprop="sku">123< itemprop="mpn">DELL-S3225QS<
        'product_stock_status':'In Stock' 'product_price':'299.99' data-priceValue="0" content="299.99" data-priceValue="299.99">$299.99 """
        self.assertEqual(cdw('S3225QS','model/123',page)['S3225QS']['price'],299.99)
        self.assertRaises(ValueError,cdw,'S3225QS','model/123',page.replace('In Stock','Discontinued'))
        self.assertRaises(ValueError,cdw,'S3225QS','model/123',page.replace('QS<','QS-B<'))

    def test_two_schema_blocks(self):
        source='<script type="application/ld+json">{"@type":"Product","name":"AW3425DWM","sku":"abcd"}</script>'
        offer='<script type="application/ld+json">{"@type":"Product","offers":{"@id":"#abcd","price":249,"priceCurrency":"USD","availability":"https://schema.org/InStock"}}</script>'
        self.assertRaises(ValueError,dell,'AW3425DW','abcd','',source+offer)
        self.assertRaises(ValueError,dell,'AW3425DWM','abcd','',source+offer.replace('USD','CAD'))
        self.assertEqual(dell('AW3425DWM','abcd','',source+offer)['AW3425DWM']['price'],249)

    @patch('refresh.FEEDS',['Demo'])
    def test_history(self):
        state={'Demo':dict(date='2020-01-01',rows={'a':dict(price=100,n=24,mean=4.5)})}
        with patch('refresh.fetch',side_effect=lambda k,m:{'a':dict(price=105,n=26,mean=4.4)}):
            update({},state)
            update({},state)
        with patch('refresh.fetch',return_value={}), patch("builtins.print"):
            update({},state)
        self.assertEqual(state['Demo']['rows']['a']['rating_past'],[['2020-01-01',4.5,24]])
        self.assertFalse(state['Demo']['ok'])
        self.assertEqual(state['Demo']['date'],TODAY)
        self.assertEqual(state['Demo']['rows']['a']['past'],[['2020-01-01',100]])
