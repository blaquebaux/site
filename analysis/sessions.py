"""Session windows and an independent scalar check of the vectorized estimates."""
from datetime import date, timedelta
from math import isfinite
from statistics import correlation, linear_regression, pstdev

METHOD = 'paired-sessions-v1'
MIN_PAIRS = 60
BASIS = {
    'MKT': ('SPY',), 'RATES': ('TLT',), 'CREDIT': ('HYG', 'IEF'),
    'COMMOD': ('DBC',), 'GOLD': ('GLD',), 'MOM': ('MTUM', 'SPY'),
    'VALUE': ('VLUE', 'SPY'), 'LOWVOL': ('USMV', 'SPY'), 'REALEST': ('VNQ', 'SPY'),
    'INTL': ('EFA', 'SPY'), 'EM': ('VWO', 'SPY'), 'CRYPTO': ('BTC',), 'VOL': ('VIXM',)
}


def window(benchmark, cutoff):
    end = max(date.fromisoformat(d) for d in benchmark if d <= cutoff.isoformat())
    if (cutoff - end).days > 6:
        raise ValueError('No recent completed SPY session')
    return (end - timedelta(days=759)).isoformat(), end.isoformat()


def clean(prices, start, end):
    return {d: p for d, p in prices.items()
            if start <= d <= end and isinstance(p, (int, float)) and isfinite(p) and p > 0}


def audit(prices, stats, dates):
    """Rebuild paired observations from raw endpoints without NumPy or filled returns."""
    if not stats or stats['SPY']['betaSPY'] != 1 or stats['SPY']['fx']['MKT'] != 1:
        raise ValueError('Benchmark self-check failed')
    needed = set().union(*BASIS.values())
    factors = {}
    for a, b in zip(dates, dates[1:]):
        if all(a in prices[t] and b in prices[t] for t in needed):
            changes = {t: prices[t][b] / prices[t][a] - 1 for t in needed}
            factors[a, b] = {k: changes[v[0]] - (changes[v[1]] if len(v) > 1 else 0)
                             for k, v in BASIS.items()}
    for t, row in stats.items():
        p = prices[t]
        pairs = [(a, b) for a, b in factors if a in p and b in p]
        y = [p[b] / p[a] - 1 for a, b in pairs]
        x = [factors[pair]['MKT'] for pair in pairs]
        last = p[dates[-1]]
        expected = dict(pairs=len(y), asof=dates[-1], px=round(last, 6 if last < 1 else 2),
                        betaSPY=round(linear_regression(x, y).slope, 2))
        for k, n in [('r1m', 21), ('r3m', 63), ('r1y', 252)]:
            old = p.get(dates[-1-n]) if len(dates) > n else None
            expected[k] = round(last / old - 1, 4) if old else None
        for key, value in expected.items():
            if row[key] != value:
                raise ValueError(f'{t}: {key} audit failed')
        # Check every market correlation and all factors on the reference instruments.
        for key in BASIS if t in needed | {'QQQ', 'IWM'} else ('MKT',):
            values = [factors[pair][key] for pair in pairs]
            if abs(row['fx'][key] - correlation(values, y)) > 0.000500001:
                raise ValueError(f'{t}: {key} audit failed')
        if t in ('SPY', 'QQQ', 'IWM'):
            v = pstdev(p[b] / p[a] - 1 for a, b in zip(dates[-64:], dates[-63:]))
            if row['vol'] != round(v * 252**0.5, 4):
                raise ValueError(f'{t}: model input volatility audit failed')
    print(f'Independent scalar checks passed for {len(stats)} instruments through {dates[-1]}')
