"""Exercise both directions of the Analysis/Labs boundary without network access."""
import copy
import hashlib
from io import BytesIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse
from zipfile import ZipFile

from analysis.market_pair import eligible, reuse_reviewed, unit_closes, validate_pair
from scripts import review_refresh

ROOT = Path(__file__).resolve().parents[1]


class MarketPair(unittest.TestCase):
    def test_reviewed_session_is_idempotent_and_older_benchmark_fails(self):
        analysis = json.loads((ROOT/'analysis/data.json').read_bytes())
        sample = json.loads((ROOT/'labs/history.json').read_bytes())
        validate_pair(analysis, sample)
        self.assertTrue(reuse_reviewed(ROOT, analysis['asof']))
        self.assertFalse(reuse_reviewed(ROOT, '2099-12-31'))
        with self.assertRaisesRegex(ValueError, 'older'):
            reuse_reviewed(ROOT, '2000-01-01')

    def test_same_issuer_does_not_make_securities_interchangeable(self):
        self.assertTrue(eligible('OMH', '2026-12-07'))
        self.assertFalse(eligible('OMH', '2026-12-08'))
        self.assertTrue(eligible('OMSW', '2026-12-08'))
        self.assertFalse(eligible('CRACU', '2026-12-18'))
        self.assertTrue(eligible('CRACU', '2026-12-21'))
        for symbol in ('CRAC', 'CRACW', 'CRACR'):
            self.assertTrue(eligible(symbol, '2026-12-18'))

    def test_unit_retry_never_combines_results_or_uses_a_different_symbol(self):
        calls = []
        def fetch(url):
            calls.append(parse_qs(urlparse(url).query))
            day = '2026-12-17' if len(calls) == 1 else '2026-12-21'
            return {'bars': {'CRACU': [{'t': day+'T05:00:00Z', 'c': 11}]}}
        self.assertEqual(unit_closes(fetch, '2024-12-01', '2026-12-21'), {'2026-12-21':11})
        self.assertEqual(len(calls), 2)
        for params in calls:
            self.assertEqual(params['start'], ['2025-11-07'])
            self.assertEqual(params['symbols'], ['CRACU'])
            self.assertEqual(params['asof'], ['-'])
        self.assertEqual(unit_closes(lambda _: {'bars':{}}, '2024-12-01', '2026-12-21'), {})
        for bad in [{'bars':{'CRAC':[]}}, {'bars':{'CRACU':[{'t':'2025-11-06','c':10}]}},
                    {'bars':{}, 'next_page_token':'partial'}]:
            with self.assertRaises(ValueError):
                unit_closes(lambda _: bad, '2024-12-01', '2026-12-21')

    def test_orphans_rejected_before_staging_and_collection_even_for_newer_date(self):
        # Use a future, internally consistent reduced sample so the same-date guard
        # cannot mask a missing cross-file membership check.
        h = json.loads((ROOT/'labs/history.json').read_bytes())
        h['series'] = {'SPY':h['series']['SPY']}
        h['flagged'] = ['FLAG']
        day = '2099-01-05'
        h['asof'] = h['sessions'][-1] = day
        a = dict(asof=day,source=h['source'],n=2,meta={'SPY':{},'FLAG':{}},excluded={},
                 stats={t:dict(asof=day) for t in ('SPY','FLAG')})
        validate_pair(a, h)
        for fault in ('measured', 'flagged', 'overlap', 'date', 'row', 'interval', 'duplicate', 'norm'):
            market, sample = copy.deepcopy((a,h))
            if fault=='measured':sample['series']['CRACU']=sample['series']['SPY']
            if fault=='flagged':sample['flagged'].append('OMH')
            if fault=='overlap':sample['flagged'].append('SPY')
            if fault=='date':sample['asof']='2099-01-04'
            if fault=='row':market['stats']['FLAG']['asof']='2099-01-04'
            if fault=='interval':sample['series']['SPY'].pop()
            if fault=='duplicate':sample['flagged'].append('FLAG')
            if fault=='norm':sample['series']['SPY']=[0]*len(sample['series']['SPY'])
            with self.subTest(fault=fault), TemporaryDirectory() as folder:
                root = Path(folder)
                files = {'analysis/data.json':json.dumps(market).encode(),
                         'labs/history.json':json.dumps(sample).encode()}
                for name,body in files.items():
                    (root/name).parent.mkdir()
                    (root/name).write_bytes(body)
                dest = root/'stage'
                with patch.object(review_refresh,'ROOT',root), self.assertRaises(ValueError):
                    review_refresh.stage('analysis-data',dest,'fixture')
                self.assertFalse(dest.exists())
                stream = BytesIO()
                hashes = {n:hashlib.sha256(raw).hexdigest() for n,raw in files.items()}
                with ZipFile(stream,'w') as z:
                    for name,body in files.items():z.writestr(name,body)
                    z.writestr('refresh.json',json.dumps(dict(group='analysis-data',commit='fixture',files=hashes)))
                with self.assertRaises(ValueError):
                    review_refresh.read_snapshot('analysis-data',stream.getvalue(),'fixture')
