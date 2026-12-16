"""Audit public server-rendered HTML without loading trackers or following redirects."""
import json
import re
import sys
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree

SITE = 'https://tradehustl3.com'
ROOT = Path(__file__).resolve().parents[2]


class Direct(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def get(path):
    origin = "http://127.0.0.1:5173" if "--candidate" in sys.argv else SITE
    try:
        with build_opener(Direct).open(Request(origin + path, headers={'User-Agent': 'TH3-ECGF/1.0'}), timeout=12) as r:
            return r.status, r.read().decode(), ','.join(r.headers.get_all('X-Robots-Tag', []))
    except HTTPError as e:
        return e.code, '', ''


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical, self.text, self.ld, self.directives = [], [], [], []
        self.skip = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ('script', 'style', 'template'):
            self.skip = tag
            if tag == 'script' and a.get('type') == 'application/ld+json':
                self.skip = 'ld'
                self.ld.append('')
        if tag == 'link' and 'canonical' in (a.get('rel') or '').lower().split():
            self.canonical.append(a.get('href'))
        if tag == 'meta' and (a.get('name') or '').lower() in ('robots', 'googlebot', 'bingbot'):
            self.directives.append(a.get('content') or '')

    def handle_endtag(self, tag):
        if tag == self.skip or (tag == 'script' and self.skip == 'ld'):
            self.skip = None

    def handle_data(self, data):
        if self.skip == 'ld':
            self.ld[-1] += data
        elif not self.skip:
            self.text.append(data)


def nodes(value):
    if isinstance(value, dict):
        yield value
        for child in value.values():
            yield from nodes(child)
    elif isinstance(value, list):
        for child in value:
            yield from nodes(child)


def normalize(value):
    return ' '.join(value.lower().split())


def inspect(path, html, header):
    p = Page()
    p.feed(html)
    errors = []
    if p.canonical != [SITE + path] and not (path == '/' and p.canonical == [SITE]):
        errors.append('canonical')
    if re.search(r'\b(noindex|none)\b', ' '.join([header] + p.directives), re.I):
        errors.append('indexing')
    body = normalize(' '.join(p.text))
    inline = normalize(''.join(p.text))
    if not body:
        errors.append('empty')
    if path == '/resources' and not p.ld:
        errors.append('missing-jsonld')
    for raw in p.ld:
        try:
            doc = json.loads(raw)
            if not isinstance(doc, (dict, list)) or not doc:
                raise ValueError()
            for item in nodes(doc):
                kind = item.get('@type')
                if kind in ('CollectionPage', 'WebPage') and item.get('url') and str(item['url']).rstrip('/') != (SITE + path).rstrip('/'):
                    errors.append('schema-url')
                if kind == 'BreadcrumbList':
                    entries = item.get('itemListElement')
                    if not isinstance(entries, list) or not entries or any(
                        not isinstance(e, dict) or e.get('position') != i or not e.get('name')
                        for i, e in enumerate(entries, 1)
                    ):
                        errors.append('breadcrumb')
                if kind in ('Question', 'Answer', 'Article', 'EducationalOccupationalCredential'):
                    key = {'Answer': 'text', 'Article': 'headline'}.get(kind, 'name')
                    value = item.get(key)
                    if not isinstance(value, str) or not normalize(value) or (normalize(value) not in body and normalize(value) not in inline):
                        errors.append('schema-' + kind)
                if kind == 'Offer' and str(item.get('price')) not in body:
                    errors.append('price')
                if kind == 'FAQPage' and not item.get('mainEntity'):
                    errors.append('empty-faq')
        except ValueError:
            errors.append('invalid-jsonld')
    if path.startswith('/resources/certifications/'):
        if 'reviewed by' not in body or 'last checked' not in body:
            errors.append('review')
    return {'issues': sorted(set(errors)), 'jsonld_blocks': len(p.ld)}


def audit(paths, fetch=get):
    result = {'utc': datetime.now(timezone.utc).isoformat(), 'pages': {}, 'issues': []}
    robots = RobotFileParser()
    expected = set(paths) | {'/', '/resources', '/resources/certifications', '/tools', '/resume-examples'}
    for path in ['/robots.txt', '/sitemap.xml'] + sorted(expected):
        row = result['pages'][path] = {'status': None}
        try:
            status, data, header = fetch(path)
            row['status'] = status
            if status != 200:
                row['issues'] = ['http']
            elif path == '/robots.txt':
                robots.parse(data.splitlines())
                if SITE + '/sitemap.xml' not in (robots.site_maps() or []):
                    result['issues'].append('robots-sitemap')
            elif path == '/sitemap.xml':
                root = ElementTree.fromstring(data)
                urls = [n.text for n in root.findall('{*}url/{*}loc')]
                wanted = {SITE + p for p in expected}
                if root.tag != '{http://www.sitemaps.org/schemas/sitemap/0.9}urlset' or len(root.findall('{*}url')) != len(urls):
                    result['issues'].append('sitemap-format')
                for entry in root.findall('{*}url'):
                    modified = entry.findtext('{*}lastmod')
                    if not modified or datetime.fromisoformat(modified).date() > datetime.now(timezone.utc).date():
                        result['issues'].append('sitemap-lastmod')
                        break
                if set(urls) - {SITE} - wanted or wanted - {SITE + '/'} - set(urls) or not {SITE, SITE+'/'} & set(urls) or len(urls) != len(set(urls)):
                    result['issues'].append('sitemap-inventory')
            else:
                row.update(inspect(path, data, header))
                if robots.last_checked and any(not robots.can_fetch(bot, SITE + path) for bot in ('Googlebot', 'OAI-SearchBot')):
                    row['issues'].append('robots')
        except (OSError, ValueError, ElementTree.ParseError) as exc:
            row['issues'] = [type(exc).__name__]
    result['ok'] = not result['issues'] and not any(r.get('issues') for r in result['pages'].values())
    return result


if __name__ == '__main__':
    inventory = ROOT / 'app/sitemap-lastmod.json'
    paths = json.loads(inventory.read_text())['pages'] if inventory.exists() else json.loads((Path(__file__).with_name('baseline.json')).read_text())
    report = audit(paths)
    print(json.dumps(report, indent=2))
    sys.exit(int(not report['ok']))
