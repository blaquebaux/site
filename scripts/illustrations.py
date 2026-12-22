"""Deterministic teaching paths. The only inputs are labels, a seed and example dates."""
import argparse
from datetime import date, timedelta
import json
from math import sqrt
from pathlib import Path
from random import Random
from statistics import correlation, linear_regression, pstdev
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'analysis'))
from labs_history import history
from sessions import BASIS

DAY = date(2026, 12, 18)
MODE = 'illustrative-v1'


def generate():
    labels = json.loads((ROOT / 'scripts/example-labels.json').read_text())
    days = [DAY - timedelta(days=i) for i in range(800)]
    days = [d.isoformat() for d in reversed(days) if d.weekday() < 5][-505:]
    rng = Random(20261221)
    def shocks():
        return [(rng.random() + rng.random() + rng.random() - 1.5) * .02 for _ in days[1:]]
    factors = {key: shocks() for key in BASIS}
    market = factors['MKT']
    prices, stats = {}, {}
    for symbol in sorted(labels):
        # Invented sensitivities, unrelated to observed prices or estimates.
        loading = {'AAPL':1.18,'NVDA':1.45,'GLD':.06,'TLT':-.12,'IWM':1.1,'QQQ':1.22}.get(symbol, rng.uniform(.15, 1.4))
        noise = rng.uniform(.45, 1.5)
        returns = [loading*x + noise*y for x,y in zip(market,shocks())]
        if symbol == 'SPY':
            returns = market
        if symbol == 'SPCX':
            returns = returns[-120:]
        path = [100.]
        for change in returns:
            path.append(path[-1]*(1+change))
        prices[symbol] = dict(zip(days[-len(path):], path))
        diff = lambda n: round(path[-1]/path[-n-1]-1,4) if len(path)>n else None
        stats[symbol] = dict(asof=days[-1], px=round(path[-1],4), pairs=len(returns),
            betaSPY=round(linear_regression(market[-len(returns):],returns).slope,2),
            fx={k:round(correlation(v[-len(returns):],returns),3) for k,v in factors.items()},
            r1m=diff(21),r3m=diff(63),r1y=diff(252),vol=round(pstdev(returns[-63:])*sqrt(252),4),
            dd52=round(path[-1]/max(path[-252:])-1,4) if len(path)>=252 else None,
            rsi=None,trend=None,mom=None)
    example = dict(source=MODE, asof=days[-1], method='paired-sessions-v1',
        universe_note='Illustrative data only. All prices and return paths are synthetic. Real tickers identify examples.',
        window_start=days[0],session_count=len(days),excluded={'CRACU':None,'OMH':None},
        macro=0,factors=list(factors),meta=labels,stats=stats,n=len(stats))
    sample = history(prices,days,stats,MODE)
    return {'analysis/data.json':example,'labs/history.json':sample}


def verify(root=ROOT):
    files = generate()
    expected_analysis = files['analysis/data.json']
    for name, expected in files.items():
        if json.loads((root/name).read_bytes()) != expected:
            raise ValueError('Only the generated illustrative dataset may be published: '+name)
    options = json.loads((root/'tracker/options.json').read_bytes())
    if options.get('source') != MODE or any('quote' in c for c in options['chains']):
        raise ValueError('Expected model-only illustrative options')
    if [c.get('symbol') for c in options['chains']] != ['SPY','QQQ','IWM']:
        raise ValueError('Unexpected options examples')
    for chain in options['chains']:
        row = expected_analysis['stats'][chain['symbol']]
        model = chain['model']
        if (model['asOf'],model['spot'],model['vol']) != (row['asof'],row['px'],row['vol']):
            raise ValueError('Option inputs must match the simulated portfolio data')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write',action='store_true')
    if parser.parse_args().write:
        for name, payload in generate().items():
            (ROOT/name).write_text(json.dumps(payload,sort_keys=True,separators=(',',':'))+'\n')
    else:
        verify()
