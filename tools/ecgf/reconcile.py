"""Summarize private GA4 extracts without publishing event IDs or source strings."""
from collections import Counter
import json
import sys
from pathlib import Path


def summarize(report, events):
    rows = report['rows']
    meta = report.get('metadata', {})
    if (not rows or len(rows) != report.get('rowCount') or meta.get('subjectToThresholding')
            or meta.get('dataLossFromOtherRow') or meta.get('samplingMetadatas')):
        raise ValueError('Incomplete channel report')
    fields = [h['name'] for h in report['dimensionHeaders']]
    if [h['name'] for h in report['metricHeaders']] != ['sessions']:
        raise ValueError('Expected sessions')
    counts = Counter()
    for row in rows:
        dims = dict(zip(fields, [d['value'] for d in row['dimensionValues']], strict=True))
        n = int(row['metricValues'][0]['value'])
        if dims['sessionDefaultChannelGroup'] == 'Unassigned':
            counts['unassigned_session_rows_weighted'] += n
            if dims['sessionSourceMedium'] in ('(not set)', '(not set) / (not set)'):
                counts['unassigned_missing_source_weighted'] += n
        if dims['hostName'] not in ('tradehustl3.com', 'www.tradehustl3.com'):
            counts['other_host_weighted'] += n
    seen = set()
    total = 0
    for event in events:
        total += 1
        if event.get('synthetic') is True:
            counts['marked_test_events'] += 1
            continue
        key = event.get('event_id')
        if not key:
            counts['missing_event_id'] += 1
        elif (event['event_name'], key) in seen:
            counts['repeat_id_candidates'] += 1
        else:
            seen.add((event['event_name'], key))
    return {'channel_rows': len(rows), 'event_sample_size': total or None, 'observations': dict(counts)}


if __name__ == '__main__':
    with Path(sys.argv[2]).open() as stream:
        print(json.dumps(summarize(json.loads(Path(sys.argv[1]).read_text()),
                                   (json.loads(line) for line in stream))))
