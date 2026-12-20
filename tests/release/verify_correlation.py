"""Independent Pearson, risk, and constrained optimum checks using only Python stdlib."""
from copy import deepcopy
from datetime import date, timedelta
from itertools import product
import json
from math import fsum, isclose, sqrt
from pathlib import Path
import random
from statistics import correlation
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]


def solve(a, b):
    # Small dense systems on each possible face of the feasible region.
    rows = [r[:] + [x] for r, x in zip(a, b)]
    for j in range(len(rows)):
        p = max(range(j, len(rows)), key=lambda k: abs(rows[k][j]))
        rows[p], rows[j] = rows[j], rows[p]
        rows[j] = [v / rows[j][j] for v in rows[j]]
        for i, row in enumerate(rows):
            if i != j:
                rows[i] = [v - row[j]*q for v, q in zip(row, rows[j])]
    return [r[-1] for r in rows]


def risk(c, weights):
    return sqrt(fsum(v*w*c[i][j] for i,v in enumerate(weights) for j,w in enumerate(weights)))


def exact(c, cap):
    n = len(c)
    low = .05/n
    if cap == 1/n:
        return [cap]*n
    best, answer = float('inf'), None
    for face in product((low, None, cap), repeat=n):
        free = [i for i,x in enumerate(face) if x is None]
        w = [x or 0 for x in face]
        balance = 1 - sum(w)
        if not free or not len(free)*low-1e-12 <= balance <= len(free)*cap+1e-12:
            continue
        lhs = [[c[i][j] for j in free] + [-1.] for i in free] + [[1.]*len(free)+[0.]]
        rhs = [-sum(v*x for v,x in zip(w,c[i])) for i in free]+[balance]
        for i, value in zip(free, solve(lhs, rhs)):
            w[i] = value
        if min(w) < low-1e-10 or max(w) > cap+1e-10:
            continue
        value = risk(c,w)
        if value < best:
            best, answer = value, w
    assert answer is not None
    return answer


def cases():
    rng = random.Random(9184)
    days = [(date(2025,1,1)+timedelta(days=i)).isoformat() for i in range(37)]
    for n, kind, trial in product(range(1,7), ('measured','mixed','absent'), range(6)):
        series = {'SPY':[rng.randrange(-5000,5000) for _ in days[1:]]}
        positions = []
        for i in range(n):
            symbol = 'S'+str(i)
            positions.append(dict(ticker=symbol,beta=rng.uniform(-3,3),volatility=rng.uniform(.06,.79),weight=1/n))
            if kind=='mixed' and i%2:
                continue
            series[symbol]=[None if (k+i)%15==0 else (1 if i%2 else -1)*x+rng.randrange(-2000,2000)
                            for k,x in enumerate(series['SPY'])]
        sample = dict(version='bb-correlation/1',sessions=days,asof=days[-1],series=series,
                      flagged=[],source='adjusted-closes') if kind!='absent' else None
        portfolio = dict(version='bb-transfer/1',units='portfolio weights and SPY beta',goal='income',
                         asOf=days[-1],generatedUTC='2025-02-07T12:00:00.000Z',label='Recognized holdings',
                         basis='equal',amount=None,records=positions)
        portfolio['from']='Analysis'
        yield [portfolio,sample,[1/n,rng.uniform(1/n,1),1][trial%3],(trial%3)*.5]


def near(a,b):
    assert isclose(a,b,abs_tol=3e-8,rel_tol=1e-8), (a,b)


def verify(case, outcome):
    file, sample, cap, blend = case
    m, r = outcome
    records=file['records']
    n=len(records)
    series=sample['series'] if sample else {}
    dates=[k for k in range(36) if series and all(row[k] is not None for row in series.values())]
    rows={key:[values[k] for k in dates] for key,values in series.items()}
    tickers=[o['ticker'] for o in records]
    assert m['observed']==[t in rows for t in tickers]
    assert m['periods']==[[sample['sessions'][k],sample['sessions'][k+1]] for k in dates]
    assert m['measuredPairs']==sum(m['observed'])*(sum(m['observed'])-1)//2
    loads=[correlation(rows[t],rows['SPY']) if t in rows else min(.8,max(-.8,x['beta']/2)) for t,x in zip(tickers,records)]
    cov=[]
    for i,a in enumerate(tickers):
        row=[]
        for j,b in enumerate(tickers):
            raw=1 if i==j else correlation(rows[a],rows[b]) if a in rows and b in rows else loads[i]*loads[j]
            corr=.9*raw+.1*(i==j)
            near(m['raw'][i][j],raw)
            near(m['matrix'][i][j],corr)
            row.append(corr*records[i]['volatility']*records[j]['volatility'])
        cov.append(row)
    opt=exact(cov,cap)
    for x,y in zip(opt,r['target']):
        near(x,y)
    weights=[1/n+(x-1/n)*blend for x in opt]
    for x,y in zip(weights,r['scenario']['records']):
        near(x,y['weight'])
    for key,w in [('before',[1/n]*n),('after',weights)]:
        near(risk(cov,w),r[key]['volatility'])
        near(sqrt(sum(v*v*cov[i][i] for i,v in enumerate(w))),r[key]['independent'])
        near(-.12*sum(x*y['beta'] for x,y in zip(w,records)),r[key]['shock'])
    near(sum(abs(x-1/n) for x in weights)/2,r['turnover'])


def main():
    inputs=list(cases())
    results=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
    import fs from 'node:fs';
    import {allocation} from './assets/quant/portfolio.mjs';
    import {buildRisk} from './assets/quant/correlation.mjs';
    const rows=JSON.parse(fs.readFileSync(0,'utf8'));
    process.stdout.write(JSON.stringify(rows.map(([file,history,cap,blend])=>{
      const m=buildRisk(file,history);
      return [m,allocation(file,'minimum',cap,blend,-.12,m)];
    })));
    """],cwd=ROOT,input=json.dumps(inputs).encode()))
    assert len(results)==len(inputs)
    for case,result in zip(inputs,results):
        verify(case,result)
    faults=[(0,'raw',0,1),(0,'matrix',1,0),(0,'measuredPairs'),(1,'target',0),
            (1,'after','volatility'),(1,'before','independent'),(1,'scenario','records',0,'weight'),(1,'turnover')]
    for path in faults:
        fake=deepcopy(results[-7])
        node=fake
        for key in path[:-1]:
            node=node[key]
        node[path[-1]]+=.05
        try:
            verify(inputs[-7],fake)
        except AssertionError:
            continue
        raise AssertionError(path)
    report=dict(optimizer_cases=len(inputs),pair_checks=sum(len(x[0]['records'])**2 for x in inputs),
                negative_controls=len(faults),oracle='Python Pearson correlation and exhaustive constrained face enumeration')
    print('Independent correlation checks', report)
    if len(sys.argv)>1:
        Path(sys.argv[1]).write_text(json.dumps(report,indent=2)+'\n')


if __name__=='__main__':
    main()
