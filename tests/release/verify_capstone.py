"""Independent arithmetic checks for Capstone. No access to private portfolio engines."""
from copy import deepcopy
from datetime import date, timedelta
from itertools import accumulate, product
from math import prod, isclose, sqrt, ceil
from operator import mul
from pathlib import Path
from statistics import fmean, stdev
import json
import random
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
SNAP = json.loads((ROOT/'tracker/performance.json').read_text())
NAMES = [k for k,r in SNAP['series'].items() if r['kind']=='capstone']
BENCH = ['SPY','DIA','QAI','DBMF','BRK.B']
TESTS = ['relative','edge','drawdown']


def compute(values):
    factors=[1+t for t in values]
    levels=list(accumulate(factors,mul,initial=100.))
    highs=list(accumulate(levels,max))
    losses=[100*(q-p)/p for p,q in zip(highs,levels)]
    low=losses.index(min(losses))
    peak=levels.index(highs[low])
    std=stdev(values)
    return dict(total=levels[-1]-100,drawdown=losses[low],peakAt=peak,trough=low,
                worst5=min((prod(factors[i:i+5])-1)*100 for i in range(len(values)-4)),
                volatility=std*sqrt(252)*100,sharpe=None if std<1e-12 else fmean(values)/std*sqrt(252),
                values=levels,drawdowns=losses)


def result(rows,s,details=True):
    cost=s['cost']/2520000
    net=[v-cost-cost*v for _,v,_ in rows]
    idx=[b for _,_,b in rows]
    a,b=compute(net),compute(idx)
    scores=[a['drawdown']-b['drawdown'],a['total']-b['total'],-a['drawdown']]
    rule=TESTS.index(s['test'])
    score=scores[rule]
    met=score<=s['target']+1e-10 if rule==2 else score>=s['target']-1e-10
    if not details:
        return dict(score=score,met=met)
    down=[100*(x-y) for x,y in zip(net,idx) if y<0]
    j=max(range(len(net)),key=lambda i:net[i]-idx[i])
    other=result(rows[:j]+rows[j+1:],s,False)
    return {'from':rows[0][0],'to':rows[-1][0],'count':len(rows),'design':a,'benchmark':b,
            'score':score,'met':met,'lead':scores[1],'improvement':scores[0],
            'downDays':len(down),'downEdge':fmean(down) if down else None,
            'costStress':result(rows,dict(s,cost=s['cost']+100),False),
            'omission':dict(date=rows[j][0],**other)}


def points(key):
    series=[100000]+SNAP['series'][key]['equity']
    return [(y-x)/x for x,y in zip(series,series[1:])]


def cases():
    rng=random.Random(339)
    for i,(slug,bench,test) in enumerate(product(NAMES,BENCH,TESTS)):
        s=dict(slug=slug,bench=bench,source='tracker',test=test,cost=[0,50,175][i%3],
               gap=i%6,reserve=[20,30,41,50][i%4],target=[2,0,10][i%3])
        yield s,list(zip(SNAP['dates'],points(slug),points(bench)))
    for i in range(120):
        n=rng.randint(55,235)
        rows=[[(date(2024,1,2)+timedelta(days=j)).isoformat(),rng.uniform(-.07,.08),rng.uniform(-.04,.05)] for j in range(n)]
        s=dict(slug=rng.choice(NAMES),bench='SPY',source='csv',test=TESTS[i%3],cost=rng.randrange(2001),
               gap=rng.randrange(11),reserve=rng.randrange(20,51),target=rng.uniform(0,25))
        if i%2==0:
            cut=n-ceil(n*s['reserve']/100)
            val=result(rows[cut:],s,False)['score']
            if abs(val)<=100:
                s['target']=val
        yield s,rows


def match(ref,actual,key=''):
    if isinstance(ref,dict):
        assert set(ref)==set(actual),key
        return sum(match(x,actual[k],key+'/'+k) for k,x in ref.items())
    if isinstance(ref,(tuple,list)):
        assert len(ref)==len(actual),key
        return sum(match(a,b,key) for a,b in zip(ref,actual))
    if type(ref) is float:
        assert type(actual) in (int,float) and isclose(ref,actual,abs_tol=1e-8,rel_tol=1e-9),(key,ref,actual)
    else:
        assert ref==actual and (type(ref) is not bool or type(actual) is bool),(key,ref,actual)
    return 1


def expected(s,rows):
    cut=len(rows)-ceil(len(rows)*s['reserve']/100)
    return dict(version='capstone-test/1',settings=s,rows=rows,first=result(rows[:cut-s['gap']],s),
                second=result(rows[cut:],s))


def trade(i,x):
    # Build each exposure independently, including option payoffs by leg,
    # collateral slices by remaining principal, and swaps by cash settlement.
    def call(k):
        return max(x-k,0)
    def put(k):
        return max(k-x,0)
    def senior(loss):
        return 100*(1-min(1,max(0,(30-loss)/15)))
    if i==0:
        debit=call(100)+put(100)-8
        return [debit,-debit,call(105)+put(95)-4]
    if i==1:
        naked=2+.3*x+.5*(-.04)*x**2
        return [naked,naked-.3*x,naked-.3*x-1.5]
    if i==2:
        short=5-put(100)
        return [short,short+put(100)-5,short+put(90)-3]
    if i==3:
        protected=3-x+(0 if x<=8 else (x-8)*4/5)
        return [3-x,protected-6,protected-1]
    if i==4:
        return [(20-x)*(20+x)/40,20-x,25-x]
    if i==5:
        return [call(0)*10-300,put(0)*10-300,600-(call(0)+put(0))*10]
    if i==6:
        return [100-20*max(0,5-x),senior(x),senior(x+10)]
    if i==7:
        return [(ratio*x)**2/16 for ratio in (.60,1,1.40)]
    if i==8:
        return [x-90,call(100)/3,15 if x<=80 else 95-x if x<95 else 115-x if x>115 else 0]
    if i==9:
        return [100-x,6 if x<94 else 100-x if x<100 else 200-2*x,100-x if 80<x<100 else 0]
    if i==10:
        return [x,2*(100+x)-103-100,2*(100+x)-108-100]
    if i==11:
        return [4-.02*x,4-.08*x,(4-.08*x)/2]
    if i==12:
        return [5-.05*x,8-.04*x-2,(8-.04*x-2)/2]
    if i==13:
        return [105*(1-x/100)-100,52.5*(1-x/100)-50,105*(1-(x+10)/100)-100]
    if i==14:
        a,b=[100*(100/v-1) for v in (100+x,100-x)]
        return [a,b,(a+b)/2]
    if i==15:
        return [5-x/20,3.5,3.5-1]
    if i==16:
        return [6-x,6-(x+2),6-(x+2)-5]
    if i==17:
        return [-x,fmean([-x]+[1]*6),.05*(-x)+.95]
    raise AssertionError(i)


def verify():
    assert len(NAMES)==14
    rows=list(cases())
    ranges=[(50,150,1),(-25,25,1),(60,140,1),(0,50,1),(0,80,1),(-200,200,5),(0,50,1),(1,40,1),
            (40,160,1),(60,140,1),(-40,40,1),(-250,250,5),(0,600,10),(0,40,1),(0,30,1),(0,55,1),(0,15,.5),(0,60,1)]
    moves=[[i,lo+k*step] for i,(lo,hi,step) in enumerate(ranges) for k in range(int((hi-lo)/step)+1)]
    script="""
    import fs from 'node:fs';
    import {lock,reveal,fromTracker} from './capstone/experiment.mjs';
    import {stress,shocks} from './capstone/stress.mjs';
    const data=JSON.parse(fs.readFileSync('tracker/performance.json'));
    const {inputs,moves}=JSON.parse(fs.readFileSync(0,'utf8'));
    const runs=await Promise.all(inputs.map(async ([s,raw])=>{
      const rows=s.source==='csv'?raw:fromTracker(data,s.slug,s.bench);
      return reveal(await lock(rows,s),rows);
    }));
    process.stdout.write(JSON.stringify({runs,ranges:shocks.map(s=>[s.min,s.max,s.step]),results:moves.map(m=>stress(...m))}));
    """
    raw={'inputs':[[s,values if s['source']=='csv' else None] for s,values in rows],'moves':moves}
    out=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=ROOT,input=json.dumps(raw).encode()))
    assert len(rows)==len(out['runs']) and len(moves)==len(out['results'])
    match(ranges,out['ranges'])
    checks=points_checked=0
    for (s,values),received in zip(rows,out['runs']):
        ref=expected(s,values)
        checks+=match(ref,received)
        points_checked+=4*(len(values)-s['gap']+2)
    for (i,x),values in zip(moves,out['results']):
        match(trade(i,x),values)
    bad=[('first','design','total'),('second','met'),('second','score'),('first','benchmark','drawdowns',3),
         ('second','design','values',2),('first','costStress','score'),('second','omission','date'),
         ('first','downEdge'),('rows',0,1),('second','design','worst5')]
    reference=expected(*rows[0])
    for keys in bad:
        fake=deepcopy(out['runs'][0]);node=fake
        for key in keys[:-1]:
            node=node[key]
        val=node[keys[-1]]
        node[keys[-1]]=not val if isinstance(val,bool) else 'wrong' if isinstance(val,str) else 12.34
        try:
            match(reference,fake)
        except AssertionError:
            continue
        raise AssertionError(keys)
    for group in range(18):
        ix=next(k for k,move in enumerate(moves) if move[0]==group)
        changed=out['results'][ix][:]
        changed[group%3]+=1
        try:
            match(trade(*moves[ix]),changed)
        except AssertionError:
            continue
        raise AssertionError(group)
    return dict(designs=14,benchmarks=5,rules=3,tracker_cases=210,generated_cases=120,
                ledger_and_result_checks=checks,chart_points=points_checked,shock_settings=len(moves),
                variant_values=3*len(moves),deliberate_errors_detected=len(bad)+18)


if __name__=='__main__':
    report=verify()
    if len(sys.argv)>1:
        Path(sys.argv[1]).write_text(json.dumps(report,indent=2)+'\n')
    print('Capstone independent checks',report)
