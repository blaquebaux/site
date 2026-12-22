from datetime import date, timedelta
import json
import math
from pathlib import Path
from statistics import correlation
import unittest

from analysis.labs_history import history, SCALE

ROOT = Path(__file__).resolve().parents[1]


class LabsHistory(unittest.TestCase):
    def test_release_snapshot(self):
        d = json.loads((ROOT/'labs/history.json').read_text())
        a = json.loads((ROOT/'analysis/data.json').read_text())
        self.assertEqual(d['version'], 'bb-correlation/1')
        self.assertEqual(d['source'], 'illustrative-v1')
        self.assertEqual(a['source'], d['source'])
        self.assertEqual(d['asof'], a['asof'])
        self.assertEqual(d['asof'], d['sessions'][-1])
        self.assertEqual(sorted(set(d['sessions'])), d['sessions'])
        self.assertTrue(21 <= len(d['sessions']) <= 64)
        self.assertFalse(set(d['flagged']) & set(d['series']))
        self.assertLessEqual(set(d['series']) | set(d['flagged']), set(a['stats']))
        self.assertIn('SPY',d['series'])
        for name, row in d['series'].items():
            self.assertEqual(len(row),len(d['sessions'])-1,name)
            finite=[x for x in row if x is not None]
            self.assertGreaterEqual(len(finite),20,name)
            self.assertTrue(all(type(x) is int for x in finite))
            self.assertLessEqual(abs(sum(finite)),len(finite)/2,name)
            self.assertAlmostEqual(math.hypot(*finite),SCALE,delta=4,msg=name)

    def test_intervals_and_adjustment_guard(self):
        days = [(date(2025,1,1)+timedelta(days=i)).isoformat() for i in range(88)]
        prices = dict(zip(days, [101+i%8 for i in range(88)]))
        x = {'SPY':prices,'GAP':dict(prices),'SHORT':dict(list(prices.items())[-20:]),
             'FLAT':dict.fromkeys(days,101),'HALF':dict(prices),'NEAR':dict(prices)}
        del x['GAP'][days[-9]]
        for t,v in [('HALF',.435),('NEAR',.4349)]:
            x[t]={d:.29 for d in days}
            x[t][days[-1]]=v
        d=history(x,days,x,'adjusted-closes')
        self.assertEqual(d['sessions'],days[-64:])
        self.assertEqual(d['flagged'],['HALF'])
        self.assertEqual(set(d['series']),{'SPY','GAP','NEAR'})
        gap=d['series']['GAP']
        self.assertEqual([i for i,v in enumerate(gap) if v is None],[54,55])
        idx=[(a,b) for a,b in zip(days[-64:],days[-63:]) if days[-9] not in (a,b)]
        raw=[(prices[b]-prices[a])/prices[a] for a,b in idx]
        self.assertGreater(correlation(raw,[v for v in gap if v is not None]),.999999999)
        for sessions in [days[:20],days+days[-1:],list(reversed(days))]:
            with self.assertRaises(ValueError):
                history(x,sessions,x,'adjusted-closes')
