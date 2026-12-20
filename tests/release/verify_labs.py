"""Reprice each teaching example from its stated inputs, then check actual browser observations."""
from pathlib import Path
from statistics import mean
from math import sqrt, isclose
from copy import deepcopy
import json
import re
import sys


def valuation(key, x):
    w = x/100
    c = 1-w
    def blend(a, b):
        return a*w+b*c
    if key == 'base':
        return blend(-18, 8), blend(-12, -6)
    if key == 'brics':
        return [blend(r, 0) for r in (-7, 9)]
    if key == 'bonds':
        return [blend(r, -12) for r in (5, -8)]
    if key == 'broad':
        return [realized * min(100, x*6.25)/100 for realized in (18, 32)]
    if key == 'boom':
        return [r*(25-max(25-x, 0))/100 for r in (-20, -45)]
    if key == 'benchmark':
        return [w*m-c*.30-m for m in (-8, 6)]
    if key == 'bull':
        return [-12+h*w-w for h in (15, -4)]
    if key == 'bridgewater':
        # Orthogonal shocks reproduce the covariance without using a covariance matrix.
        return [sqrt((20*w+10*r*c)**2+(10*c*sqrt(1-r*r))**2) for r in (-.3, .8)]
    if key == 'blackstone':
        return [blend(-8*1.5+credit, 0) for credit in (0, -10)]
    if key == 'brash':
        return [(100+move)*x+100*(1-x)+min(0, 1-x)*cost-100 for move, cost in ((6, 2), (-16, 4))]
    if key == 'bounce':
        return [0 if x >= .35 else spread-.4 for spread in (1.1, -1.3)]
    if key == 'blue':
        return blend(14, -6), blend(-12, 10)
    if key == 'bitdollar':
        return [r*w-.5*w for r in (-30, 25)]
    if key == 'brown':
        return [long*w-short*w-w for long, short in ((9, 3), (2, 11))]
    if key == 'bottom':
        return [(gross-x)/100 for gross in (180, 60)]
    if key == 'bore':
        return [abs(.20*shock-.24*shock*x/100) for shock in (10, 20)]
    if key == 'blunt':
        return [(gross-10-x)/100 for gross in (120, 50)]
    if key == 'bleed':
        return [(40*b+30*g+20*d+10*(v-x))/100 for b,g,d,v in ((8,4,-12,50),(-15,3,18,8))]
    if key == 'beyond':
        position = int(x >= 20)-int(x <= 10)
        return [position*s-.2*abs(position) for s in (2, -1)]
    if key == 'apac':
        return [blend(8-1, 108*(1+r)-100) for r in (-.1, .07)]
    if key == 'bankroll':
        return [blend(min(price,105)+2,price)-price for price in (103,114)]
    if key == 'borough':
        return [2.1-gross+gross*w for gross in (3.2, 4)]
    if key == 'brier':
        return [mean((int(i < hits)-w)**2 for i in range(10)) for hits in (7,4)]
    if key == 'binnacle':
        return [100*(1-x*r)/(1-15*r) for r in (.01,-.01)]
    if key == 'barbell':
        return [blend(r,2) for r in (24,-36)]
    raise AssertionError(key)


# Minimum, maximum, step and inclusive threshold, specified independently of the JS catalog.
specs = {
    'base':(10,90,1,-7), 'brics':(0,100,5,-5), 'bonds':(0,100,5,-6),
    'broad':(5,18,1,15), 'boom':(5,30,1,-4), 'benchmark':(0,100,5,0),
    'bull':(0,100,5,-8), 'bridgewater':(0,100,5,11), 'blackstone':(0,100,5,-9),
    'brash':(.5,6,.1,-20), 'bounce':(.05,.8,.01,0), 'blue':(0,100,5,0),
    'bitdollar':(0,100,5,-10), 'brown':(0,100,5,0), 'bottom':(0,300,5,0),
    'bore':(0,100,1,.25), 'blunt':(0,150,5,0), 'bleed':(0,40,1,0),
    'beyond':(2,80,1,0), 'apac':(0,100,5,3), 'bankroll':(0,100,5,0),
    'borough':(0,50,1,0), 'brier':(0,100,5,.25), 'binnacle':(0,20,1,95),
    'barbell':(0,100,5,-4)
}


def number(s):
    return float(re.search(r'[-+]?\d+(?:\.\d+)?',s.replace('−','-')).group())


def near(x,y,tol=.000501):
    assert isclose(x,y,abs_tol=tol), (x,y)


def check_study(t):
    key = t['id']
    start, end, step, threshold = specs[key]
    assert t['target'] == threshold
    settings = [round(start+i*step,5) for i in range(1+round((end-start)/step))]
    outcomes = [valuation(key, x) for x in settings]
    upper = key in ('broad','bridgewater','brier','bore')
    scale = [threshold]+[y for pair in outcomes for y in pair]
    top, bottom = max(scale), min(scale)
    a,b = t['lines']
    assert len(a) == len(b) == len(t['rows']) == len(settings)
    assert len(t['dots']) == 2
    assert a[-1][0] > a[0][0] >= 0
    passes = []
    for i,(x,expected,row) in enumerate(zip(settings,outcomes,t['rows'])):
        near(number(row[0]),x)
        ok = max(expected)<=threshold+1e-8 if upper else min(expected)>=threshold-1e-8
        passes.append(ok)
        assert row[-1] == ('Yes' if ok else 'No'), (key,x,row,expected)
        for j, y in enumerate(expected):
            near(number(row[j+1]), y)
            xp,yp = t['lines'][j][i]
            near(xp, a[0][0]+(x-start)*(a[-1][0]-a[0][0])/(end-start))
            near(yp, 159-142*(y-bottom)/(top-bottom))
            if x == t['initial']:
                near(xp,t['dots'][j][0])
                near(yp,t['dots'][j][1])
    assert t['initial'] in settings
    assert ('No tested setting' in t['copy'][5]) == (not any(passes))
    assert ('Both meet' in t['copy'][6]) == passes[settings.index(t['initial'])]
    return len(settings)


def check_original(k,v,label,*d):
    d=list(d)
    n=lambda i:number(d[i])
    def nums(*expected):
        for i,value in enumerate(expected):
            near(n(i),value)
    if k in ('baseW','baseShock','trendShock','brake'):
        inp = dict(baseW=55,baseShock=-18,trendShock=8,brake=0)
        inp[k] = v
        a=inp['baseW']*inp['baseShock']/100
        b=(100-inp['baseW'])*inp['trendShock']/100
        net=(a+b)*(100-inp['brake'])/100
        for i,r in enumerate((a,b,a+b,net,net)):
            near(n(i),r,.050001)
    elif k=='bricsR': nums(*[(.48,-35),(.51,-20)][v])
    elif k=='bondsO': assert ('41% lower' if v else 'raw risk') in d[0]
    elif k=='broadT':
        assert d==[80,min(80,5*v),max(80-5*v,0)]
    elif k=='boomC':
        nums(min(25,v))
        near(d[1],min(25,v)*80/25)
    elif k=='benchG': nums([.87,1.11][v])
    elif k=='bullO': nums(*[(.96,-35,100),(1.04,-30,90)][v])
    elif k=='bridgeO': assert ('exploratory' if v else 'off') in d[0]
    elif k=='blackO': nums(*[(.76,-45),(.95,-31)][v])
    elif k in ('brLev','brEdge','bluntS'): nums(v/100)
    elif k=='boER': assert ('ACTIVE' if v<35 else 'FLAT') in d[0]
    elif k=='boH': assert d==[f'{v}d losers / long',f'{v}d winners / short']
    elif k=='bb':
        assert ('growth' if v<0 else 'inflation' if v>0 else 'neutral') in d[0]
        assert d[1:]==[72,73,85]
    elif k=='bdView': nums(*[(-76,-12),(.29,.72)][v])
    elif k=='brownR':
        assert d[0]==('−35%' if v<0 else '+40%' if v>0 else 'N/A')
    elif k=='bottomView':
        if v: nums(.88,.58,.55)
        else:
            nums(.52,.45)
            assert 'unreliable' in d[2] and d[3]==0
    elif k=='boreH':
        beta = .2*(1-v/100)-.04*v/100
        near(n(0),beta,.000051)
        assert ('full hedge' if v==100 else 'Negative' if beta<0 else 'Positive') in d[1]
    elif k=='bleedR':
        if v: nums(-29,21,-7)
        else: assert n(0)==14 and 'mixed' in d[1] and n(2)==15
    elif k=='beyondH': assert ('reversal' if v<=10 else 'momentum' if v>=20 else 'transition') in d[0]
    elif k=='apacV':
        if v:
            nums(138,367,138-367)
            assert d[2].endswith('pp')
        else: nums(.30,-.23,-.04)
    elif k=='bankrollView':
        nums(*[(1.06,1.18),(-24,-14)][v])
        assert ('−19 to −25%' if v else '0.7–1.0') in d[2]
    elif k=='boroughTax': near(n(0)*(100-v)/100,2.1,.005001)
    elif k=='brierRegime':
        nums([97.9,65.2,0][v],[.001,.001,.68][v],[.228,.238,.268][v])
        assert ('<' in d[1]) == (v<2)
    elif k=='binnacleBook':
        vals=[(0,0,0),(9.2,1.1,-21),(9.8,6.2,-21),(24.5,15.4,-48)][v]
        nums(*vals)
        for h,r in zip(d[3:],vals):near(h,abs(r)*1.8)
    elif k=='barbellBook': nums(*[(.93,-21,9.7),(1.58,-4,4.2),(.98,-25,13.1)][v])
    else: raise AssertionError(k)


def verify(packet):
    controls,tests=packet['controls'],packet['tests']
    assert {t['id'] for t in tests} == specs.keys() and len(tests)==25
    count=sum(check_study(t) for t in tests)
    assert count==911
    for k,rows in controls.items():
        assert len(set(row[1] for row in rows))>1
        assert [r[0] for r in rows] == list(range(rows[0][0],rows[-1][0]+1))
        for row in rows:check_original(k,*row)
    total=sum(map(len,controls.values()))
    assert len(controls)==30 and total==2348
    for t in tests:
        for fault in ('table','chart','rule'):
            bad=deepcopy(t)
            if fault=='table':bad['rows'][0][2]='999%'
            if fault=='chart':bad['lines'][0][1][1]+=4
            if fault=='rule':bad['rows'][0][-1]='invalid'
            try:check_study(bad)
            except AssertionError:continue
            raise AssertionError((fault,t['id']))
    return dict(studies=len(tests),settings=count,scenario_values=2*count,chart_points=2*count,
                selection_markers=2*len(tests),slider_positions=total,controls=len(controls),
                deliberate_errors_rejected=3*len(tests))


if __name__=='__main__':
    report=verify(json.loads(Path(sys.argv[1]).read_text()))
    if len(sys.argv)>2:Path(sys.argv[2]).write_text(json.dumps(report,indent=2)+'\n')
    print('Labs independent checks',report)
