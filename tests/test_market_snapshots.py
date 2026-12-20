import json
from math import erf, log, sqrt, isfinite
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class MarketSnapshots(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT/'analysis/data.json').read_text())

    def test_consistent_coverage(self):
        d = self.data
        self.assertEqual(len(d['stats']), d['n'])
        self.assertEqual(set(d['stats']), set(d['meta']))
        self.assertFalse(set(d['excluded']).intersection(d['stats']))
        self.assertEqual(d['stats']['SPY']['betaSPY'], 1)
        for t, row in d['stats'].items():
            self.assertEqual(row['asof'], d['asof'], t)
            self.assertTrue(60 <= row['pairs'] < d['session_count'], t)
            self.assertTrue(row['px'] > 0 and isfinite(row['betaSPY']), t)
            self.assertEqual(set(row['fx']), set(d['factors']), t)
            self.assertTrue(all(abs(v) <= 1 for v in row['fx'].values()), t)

    def test_model_independently(self):
        options = json.loads((ROOT/'tracker/options.json').read_text())
        for chain in options['chains']:
            m = chain['model']
            source = self.data['stats'][chain['symbol']]
            self.assertEqual((m['asOf'],m['vol'],m['spot']), (source['asof'],source['vol'],source['px']))
            self.assertEqual((m['rate'], m['dividendYield']), (0, 0))
            self.assertEqual([s['days'] for s in m['scenarios']], [7,30,90])
            previous = {}
            for scenario in m['scenarios']:
                spot = source['px']
                sigma = source['vol'] * sqrt(scenario['days']/365)
                def cdf(z):
                    return (1 + erf(z/sqrt(2))) / 2
                last = (0, spot, 0)
                self.assertEqual(len(scenario['rows']), 11)
                for r in scenario['rows']:
                    self.assertEqual(set(r), {'strike','call','put'})
                    k, call, put = r['strike'], r['call'], r['put']
                    d2 = (log(spot/k) - sigma**2 / 2) / sigma
                    d1 = d2 + sigma
                    self.assertAlmostEqual(call, spot*cdf(d1)-k*cdf(d2), delta=.0003)
                    self.assertAlmostEqual(put, k*cdf(-d2)-spot*cdf(-d1), delta=.0003)
                    self.assertAlmostEqual(call-put, spot-k, delta=.00011)
                    self.assertTrue(k>last[0] and max(0,spot-k)-1e-6<=call<=last[1])
                    self.assertTrue(max(last[2],k-spot-1e-6)<=put<=k)
                    self.assertGreaterEqual(call, previous.get(k,0))
                    previous[k] = call
                    last = (k,call,put)
