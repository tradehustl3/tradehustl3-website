import json
import unittest
from datetime import datetime
from audit import inspect, audit, SITE, ROOT
from reports import classify, a02, a08


class Checks(unittest.TestCase):
    def test_registry(self):
        folder = ROOT / 'docs/compliance'
        rows = json.loads((folder / 'controls.json').read_text())['controls']
        self.assertEqual(len(rows), 10)
        self.assertEqual({r["id"] for r in rows}, {f"ECGF-{group}-{n:03}" for group, count in [("SEO", 3), ("AEO", 5), ("DAT", 2)] for n in range(1, count+1)})
        self.assertEqual({x for r in rows for x in r["legacy_ids"]}, {f"LOCAL-{i:02}" for i in range(1,11)})
        self.assertEqual(len({r['id'] for r in rows}), 10)
        for r in rows:
            for key in ('id', 'owner', 'verification', 'remediation', 'status'):
                self.assertTrue(r[key].strip())
            self.assertIsNotNone(datetime.fromisoformat(r['executed_at']).tzinfo)
            file, anchor = r['evidence'].split('#')
            self.assertIn('## ' + anchor, (folder / file).read_text().lower())

    def test_index(self):
        self.assertEqual(inspect('/', '<main>Body</main>', 'noindex')['issues'], ['canonical', 'indexing'])
        self.assertIn('indexing', inspect('/', '<meta name="robots" content="none">', '')['issues'])

    def test_schema(self):
        html = '<script type="application/ld+json">{"@graph":[{"@type":"Answer","text":"Visible"}]}</script>'
        self.assertIn('schema-Answer', inspect('/', html, '')['issues'])
        self.assertNotIn('schema-Answer', inspect('/', html + 'Visible', '')['issues'])
        self.assertIn('invalid-jsonld', inspect('/', html.replace('@graph"', '@graph'), '')['issues'])

    def test_inventory(self):
        def fetch(path):
            if path == '/robots.txt':
                return 200, 'User-agent: *\nAllow: /\nSitemap: ' + SITE + '/sitemap.xml', ''
            if path == '/sitemap.xml':
                return 200, '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ''.join('<url><loc>'+SITE+p+'</loc><lastmod>2026-01-01</lastmod></url>' for p in
                    ['/', '/resources', '/resources/certifications', '/tools', '/resume-examples']) + '</urlset>', ''
            return 200, f'<link rel="canonical" href="{SITE}{path}">Page' + '<script type="application/ld+json">{"@type":"WebPage"}</script>', ''
        self.assertTrue(audit([], fetch)['ok'])
        self.assertFalse(audit(['/missing'], fetch)['ok'])
        self.assertFalse(audit([], lambda p: (301, '', ''))['ok'])

    def test_bot(self):
        rows = [dict(ClientIP=ip, ClientRequestUserAgent='OAI-SearchBot', synthetic=flag)
                for ip, flag in [('192.0.2.1', True), ('192.0.2.2', False), ('198.51.100.1', False)]]
        self.assertEqual(classify(rows, [{'ipv4Prefix':'192.0.2.0/24'}]),
                         dict(simulation=1, range_match=1, unverified=1))

    def test_unknown(self):
        self.assertIsNone(a08([], {})['ga4']['ecommerce_purchases'])
        self.assertFalse(a08([{'metricValues':[{'value':'0'}]}], {})['ga4']['complete'])
        with self.assertRaises(ValueError):
            a02([], {}, 'test')

    def test_graph_scope(self):
        html = '<script type="application/ld+json">{"@type":"WebPage","url":"https://tradehustl3.com"}</script>'
        self.assertIn('schema-url', inspect('/tools', html, '')['issues'])
        self.assertIn('missing-jsonld', inspect('/resources', 'Heading', '')['issues'])

    def test_inline_brand(self):
        html = '<script type="application/ld+json">{"@type":"Question","name":"What is TRADE HUSTL3?"}</script>What is TRADE <i>HUSTL3</i>?'
        self.assertNotIn('schema-Question', inspect('/help', html, '')['issues'])

    def test_reconcile(self):
        from reconcile import summarize
        report = dict(rowCount=1, metricHeaders=[dict(name='sessions')],
                      dimensionHeaders=[dict(name=k) for k in ['hostName','sessionSourceMedium','sessionDefaultChannelGroup']],
                      rows=[dict(metricValues=[dict(value='3')], dimensionValues=[
                          dict(value=k) for k in ['localhost','(not set)','Unassigned']])])
        event = dict(event_id='private', event_name='purchase')
        result = summarize(report, [event, event, dict(event, synthetic=True)])
        self.assertNotIn('private', str(result))
        self.assertEqual(result['observations']['repeat_id_candidates'], 1)
        self.assertEqual(result['observations']['marked_test_events'], 1)
        self.assertEqual(result['observations']['unassigned_missing_source_weighted'], 3)
        with self.assertRaises(ValueError):
            summarize(dict(report, rowCount=2), [])

    def test_benchmark(self):
        from benchmark import PROMPTS, score
        row = dict(engine='one', version='fixture', group='branded', repeat=1,
                   prompt=PROMPTS['branded'][0], utc='2026-12-16T10:00:00Z', reference='fixture',
                   answer='TRADE HUSTL3', citations=['https://tradehustl3.com.example.org/'])
        result = score([row], '2026-12', ['one', 'two'])['scores']
        self.assertEqual(result['one']['branded']['citations_rate'], 0)
        self.assertEqual(result['one']['branded']['missing'], 5)
        self.assertIsNone(result['two']['nonbranded']['mentions_rate'])
        with self.assertRaises(ValueError):
            score([row, row], '2026-12', ['one', 'two'])
