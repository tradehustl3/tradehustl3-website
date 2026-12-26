"""Private read-only reports. Never add the output directory to source control."""
import argparse
import ipaddress
import json
import os
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.request import Request, build_opener
from zoneinfo import ZoneInfo
from audit import Direct


def read(url, token=None, body=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    request = Request(url, None if body is None else json.dumps(body).encode(), headers)
    with build_opener(Direct).open(request, timeout=25) as response:
        return json.load(response)


def window(start, end, zone):
    def stamp(day):
        return datetime.combine(day, datetime.min.time(), ZoneInfo(zone)).isoformat()
    return {'start': stamp(start), 'end': stamp(end + timedelta(days=1))}


def a02(rows, dates, stamp):
    if not rows:
        raise ValueError('no rows')
    return {'contract_version': 'a02-v1', 'run_id': 'ecgf-' + stamp, 'time_window': dates,
            'search_console': [dict(query=r['keys'][0], page=r['keys'][1],
                                    clicks=r['clicks'], impressions=r['impressions'],
                                    ctr=r['ctr'], position=r['position']) for r in rows]}


def a08(rows, dates):
    count = int(rows[0]['metricValues'][0]['value']) if rows else None
    return {'ga4': {'time_window': dates, 'complete': False, 'zero_coverage_verified': False,
                    'ecommerce_purchases': count,
                    'state': 'no_row' if count is None else 'zero' if count == 0 else 'valid'}}


def classify(logs, prefixes):
    networks = [ipaddress.ip_network(p['ipv4Prefix']) for p in prefixes if 'ipv4Prefix' in p]
    if not networks:
        raise ValueError('missing ranges')
    counts = Counter()
    for row in logs:
        if 'OAI-SearchBot' not in row['ClientRequestUserAgent']:
            continue
        ip = ipaddress.ip_address(row['ClientIP'])
        if row.get('synthetic') is True:
            label = 'simulation'
        elif any(ip in net for net in networks):
            label = 'range_match'
        else:
            label = 'unverified'
        counts[label] += 1
    return dict(counts)


def collect(start, end, out, logs=None):
    stamp = datetime.now(timezone.utc).isoformat()
    period = {'startDate': str(start), 'endDate': str(end)}
    summary = {'utc': stamp, 'period': period}
    out.mkdir(mode=0o700, parents=True, exist_ok=False)

    def run(name, fn):
        try:
            data = fn()
            (out / (name + '.json')).write_text(json.dumps(data, indent=2))
            summary[name] = 'collected'
        except Exception as exc:
            summary[name] = 'unavailable/' + type(exc).__name__

    def search():
        data = read('https://www.googleapis.com/webmasters/v3/sites/sc-domain%3Atradehustl3.com/searchAnalytics/query',
                    os.environ['GSC_READ_TOKEN'], dict(period, dimensions=['query', 'page'], rowLimit=25000))
        return a02(data['rows'], window(start, end, 'America/Los_Angeles'), stamp)

    def ga(dimensions, metric):
        prop = int(os.environ['GA4_PROPERTY_ID'])
        data = read(f'https://analyticsdata.googleapis.com/v1beta/properties/{prop}:runReport',
                    os.environ['GA4_READ_TOKEN'], {'dateRanges': [period], 'metrics': [{'name': metric}],
                    'dimensions': [{'name': k} for k in dimensions]})
        if dimensions:
            if not data.get('rows'):
                raise ValueError('no rows')
            return data
        return a08(data.get('rows'), window(start, end, os.environ['GA4_TIMEZONE']))

    def cloudflare():
        query = """query($zone:String!, $start:Date!, $end:Date!) {
          viewer { zones(filter:{zoneTag:$zone}) {
            httpRequests1dGroups(limit:31, filter:{date_geq:$start,date_leq:$end}) {
              dimensions {date} sum {requests} } } } }"""
        data = read('https://api.cloudflare.com/client/v4/graphql', os.environ['CF_READ_TOKEN'],
                    {'query': query, 'variables': {'zone': os.environ['CF_ZONE_ID'],
                                                  'start': str(start), 'end': str(end)}})
        if data.get('errors') or not data['data']['viewer']['zones'][0]['httpRequests1dGroups']:
            raise ValueError('no verified data')
        return data['data']

    run('A02', search)
    run('A08-fragment', lambda: ga([], 'ecommercePurchases'))
    run('channels', lambda: ga(['sessionDefaultChannelGroup', 'sessionSourceMedium', 'hostName'], 'sessions'))
    run('events', lambda: ga(['eventName', 'hostName'], 'eventCount'))
    run('cloudflare', cloudflare)
    if logs:
        def bots():
            with logs.open() as f:
                return classify((json.loads(line) for line in f), read('https://openai.com/searchbot.json')['prefixes'])
        run('bots', bots)
    print(json.dumps(summary, indent=2))
    return all(v == 'collected' for k, v in summary.items() if k not in ('utc', 'period'))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('start', type=date.fromisoformat)
    p.add_argument('end', type=date.fromisoformat)
    p.add_argument('out', type=Path)
    p.add_argument('--logs', type=Path)
    args = p.parse_args()
    if not 0 <= (args.end - args.start).days < 31:
        p.error('Use 1–31 days')
    raise SystemExit(int(not collect(**vars(args))))
