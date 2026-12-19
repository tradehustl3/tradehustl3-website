"""Offline integration test against a trusted local th3-bridge-deploy checkout."""
import sys
from pathlib import Path
from reports import a02, a08


def verify(root):
    sys.path[:0] = [str(root), str(root / 'agents/a08_measurement_cost')]
    from agents.a02_search_opportunity.contract import validate_input, build_evidence_catalog
    from test_contract import payload
    from contract import validate_input as validate_measurement
    fixture = payload()
    dates = fixture['time_window']
    search = a02([dict(keys=['hvac', 'https://tradehustl3.com/'], clicks=1,
                       impressions=2, ctr=.5, position=3)], dates, 'fixture')
    if not build_evidence_catalog(validate_input(search)):
        raise ValueError('A02 evidence catalog is empty')
    for rows, expected in [([], None), ([{'metricValues': [{'value': '0'}]}], 0),
                           ([{'metricValues': [{'value': '4'}]}], 4)]:
        fixture.update(a08(rows, dates))
        ga = validate_measurement(fixture)['ga4']
        if ga['complete'] or ga['ecommerce_purchases'] != expected:
            raise ValueError('A08 coverage or count mismatch')
    print('A02 catalog and A08 absent, zero and nonzero cases passed')


if __name__ == '__main__':
    verify(Path(sys.argv[1]).resolve(strict=True))
