"""Score private monthly answer samples without copying their text into reports."""
import json
import re
import sys
from datetime import datetime
from pathlib import Path
from urllib.parse import urlsplit

PROMPTS = json.loads((Path(__file__).resolve().parents[2] / 'docs/compliance/benchmarks.json').read_text())


def score(rows, month, engines):
    if len(engines) < 2 or len(set(engines)) != len(engines):
        raise ValueError('Provide at least two distinct engine names')
    scores = {engine: {group: dict(completed=0, missing=3*len(PROMPTS[group]), mentions=0, citations=0)
                       for group in ('branded', 'nonbranded')} for engine in engines}
    seen, versions = set(), {}
    for row in rows:
        engine, group, prompt = row['engine'], row['group'], row['prompt']
        stamp = datetime.fromisoformat(row['utc'])
        key = engine, group, prompt, row['repeat']
        if (stamp.utcoffset() is None or stamp.utcoffset().total_seconds() or stamp.strftime('%Y-%m') != month
                or engine not in scores or group not in scores[engine] or prompt not in PROMPTS[group]
                or row['repeat'] not in (1, 2, 3) or key in seen or not row['answer'].strip()
                or not row['reference'] or not row['version'] or not isinstance(row['citations'], list)
                or versions.setdefault(engine, row['version']) != row['version']):
            raise ValueError('Duplicate or incompatible observation')
        seen.add(key)
        bucket = scores[engine][group]
        bucket['completed'] += 1
        bucket['missing'] -= 1
        bucket['mentions'] += bool(re.search(r'\btrade\s*hustl3\b', row['answer'], re.I))
        bucket['citations'] += any(u.scheme == 'https' and u.hostname in ('tradehustl3.com','www.tradehustl3.com')
                                   for u in map(urlsplit, row['citations']))
    for groups in scores.values():
        for bucket in groups.values():
            for metric in ('mentions', 'citations'):
                bucket[metric + '_rate'] = bucket[metric] / bucket['completed'] if bucket['completed'] else None
    return dict(month=month, versions=versions, benchmark=PROMPTS['version'], scores=scores)


if __name__ == '__main__':
    with Path(sys.argv[1]).open() as source:
        print(json.dumps(score((json.loads(line) for line in source), sys.argv[2], sys.argv[3:]), indent=2))
