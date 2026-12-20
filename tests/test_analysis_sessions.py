import unittest
from datetime import date, timedelta
from analysis.sessions import BASIS, audit, clean, window


class Sessions(unittest.TestCase):
    def test_non_trading_days(self):
        dates = ['2026-12-18', '2026-12-21']
        for d in (18, 19, 20):
            self.assertEqual(window(dates, date(2026, 12, d)), ('2024-11-19', '2026-12-18'))
        with self.assertRaises(ValueError):
            window(dates, date(2027, 1, 1))

    def test_unusable_prices(self):
        self.assertEqual(clean({'a': 1, 'b': 2, 'c': 0, 'd': float('nan'), 'e': 3}, 'b', 'd'), {'b': 2})

    def test_independent_check_rejects_missing_pairs_and_wrong_beta(self):
        dates = [(date(2025, 1, 1) + timedelta(days=i)).isoformat() for i in range(80)]
        prices = {t: dict(zip(dates, range(10+i, 90+i)))
                  for i, t in enumerate(sorted(set().union(*BASIS.values())))}
        spy = prices['SPY']
        del prices['BTC'][dates[4]]
        from statistics import pstdev, correlation
        def ret(t, i):
            return prices[t][dates[i]] / prices[t][dates[i-1]] - 1
        indices = [i for i in range(1, 80) if i not in (4, 5)]
        mkt = [ret('SPY', i) for i in indices]
        fx = {k: round(correlation(mkt, [ret(v[0], i) - (ret(v[1], i) if len(v)>1 else 0)
                                      for i in indices]), 3) for k, v in BASIS.items()}
        row = dict(pairs=77, asof=dates[-1], px=spy[dates[-1]], betaSPY=1, fx=fx,
                   r1m=round(spy[dates[-1]]/spy[dates[-22]]-1, 4),
                   r3m=round(spy[dates[-1]]/spy[dates[-64]]-1, 4), r1y=None,
                   vol=round(pstdev(ret('SPY', i) for i in range(17,80))*252**0.5, 4))
        audit(prices, {'SPY':row}, dates)
        for field, value in [('pairs', 79), ('betaSPY', 1.01), ('r3m', 0)]:
            with self.assertRaises(ValueError):
                audit(prices, {'SPY':{**row, field:value}}, dates)
