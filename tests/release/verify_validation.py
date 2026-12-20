"""Independent checks for the locked decisions, plotted points, delays and omissions."""
from pathlib import Path
import json
import math
import statistics
import subprocess
import sys
from verify_methods import reference

ROOT = Path(__file__).resolve().parents[2]
# Score index, comparison direction and example target are test expectations,
# deliberately independent of the JavaScript descriptors.
RULES = dict(blind=(0,1,.2), validation=(1,-1,25), mirage=(0,1,.05),
             friction=(1,1,1), ledger=(0,1,1), breakthrough=(0,-1,45),
             sleevemap=(1,1,1.5), stress=(1,1,.05), lookahead=(0,-1,0),
             budget=(1,1,50), plateau=(2,1,50), economic=(1,1,0),
             haircut=(1,1,.25), encompassing=(1,-1,.35), monotone=(1,-1,0),
             attribution=(2,1,.1))
OMIT = {'blind','validation','mirage','friction','sleevemap','stress','lookahead','economic','encompassing','attribution'}
VERDICTS = {(True,True):'Both samples met the target.',(True,False):'Only the first sample met the target.',
            (False,True):'Only the second sample met the target.',(False,False):'Neither sample met the target.'}


def match(a,b):
    if a is None or b is None:
        assert a is b, (a,b)
    else:
        assert math.isclose(a,b,rel_tol=1e-10,abs_tol=1e-9), (a,b)


def expected(key,rows,tune):
    return reference(key,rows,tune)[0][RULES[key][0]]


def passed(x,sign,target):
    return sign*(x-target) >= -1e-10


def check(item):
    d = item['review']
    p = d['plan']
    k, a, b, t = p['id'], p['rows'], d['second'], p['setting']
    idx, sign, target = RULES[k]
    assert p['target'] == target
    before = expected(k,a,t)
    metrics,points = reference(k,b,t)
    after = metrics[idx]
    for field,want in [('baseline',before),('value',after),('change',after-before),('margin',sign*(after-target))]:
        match(d[field],want)
    for field,series in [('metrics',metrics),('rows',points)]:
        got = [r[1] for r in d['result'][field]]
        assert len(got) == len(series)
        for val,want in zip(got,series):
            match(val,want)
    decisions = (passed(before,sign,target),passed(after,sign,target))
    assert (d['before'], d['met']) == decisions
    assert d['verdict'] == VERDICTS[decisions]
    count = 0
    assert ('impact' in item) == (k in OMIT)
    if k in OMIT:
        impact = item['impact']
        values = []
        for i in range(t if k=='validation' else len(a)):
            omit = {i+j*t for j in range(4)} if k=='validation' else {i}
            keep = [r for j,r in enumerate(a) if j not in omit]
            can_score = len(keep)>=2 and (k!='blind' or {r[0] for r in keep}=={0,1})
            v = expected(k,keep,t-1 if k=='validation' else t) if can_score else None
            row = impact['runs'][i]
            assert row['row']==i+1
            match(row['value'],v)
            assert row['flips'] == (None if v is None else passed(v,sign,target)!=decisions[0])
            if v is not None:
                values.append(v)
            count+=1
        assert len(impact['runs'])==count and impact['valid']==len(values)
        match(impact['low'],min(values,default=None))
        match(impact['high'],max(values,default=None))
        assert impact['flips']==sum(passed(v,sign,target)!=decisions[0] for v in values)
        if values:
            match(abs(impact['biggest']['value']-before),max(abs(v-before) for v in values))
    if k=='blind':
        for rows,observed in zip((a,b),item['timing']):
            m,shifts = reference('blind',rows,t)
            match(observed['original'],m[0])
            match(observed['all'],m[1])
            match(observed['doubleCost'],reference('blind',rows,t*2)[0][0])
            assert observed['ties']==sum(math.isclose(z,m[0],rel_tol=0,abs_tol=1e-12) for z in shifts)
            assert observed['atLeast']==sum(z>=m[0]-1e-12 for z in shifts)
            pairs=[(r[1],s[1]) for r,s in zip(rows,rows[1:]) if r[0]]
            assert observed['matched']==len(pairs)
            for name,fn in [('onTime',lambda x,y:x-t/100),('delayed',lambda x,y:y-t/100),('delayChange',lambda x,y:y-x)]:
                match(observed[name],statistics.fmean(fn(*pair) for pair in pairs) if pairs else None)
    return count,len(metrics)+len(points)


def main():
    raw=subprocess.check_output(['node','--input-type=module','-e',"""
    import {methods} from './toolkit/tests/engine.mjs';
    import {criterion,lock,evaluate,influence,omitIds,timing} from './toolkit/tests/validation.mjs';
    const cases=[];
    for(const [id,m] of Object.entries(methods)){
      const c=criterion(id);
      for(const setting of (id==='validation'?[2]:[m.value,m.min,m.max])){
        const p=lock({id,rows:m.example,setting,target:c.target,mode:'practice',source:'Illustrative'});
        const review=evaluate(p);
        const entry={review};
        if(omitIds.has(id))entry.impact=influence(id,p.rows,setting,c.target);
        if(id==='blind')entry.timing=[p.rows,review.second].map(rows=>timing(rows,setting));
        cases.push(entry);
      }
    }
    console.log(JSON.stringify(cases));
    """],cwd=ROOT)
    cases=json.loads(raw)
    assert {r['review']['plan']['id'] for r in cases}==RULES.keys()
    assert len(cases)==46
    checks=[check(r) for r in cases]
    faults=0
    for path,value in [(('review','change'),999), (('review','met'),True), (('review','verdict'),'Accepted'),
                       (('impact','runs',0,'value'),-56), (('timing',1,'delayed'),8),
                       (('review','result','rows',1,1),21)]:
        bad=json.loads(raw)[0]
        node=bad
        for index in path[:-1]:
            node=node[index]
        node[path[-1]]=value
        try:
            check(bad)
        except AssertionError:
            faults+=1
        else:
            raise AssertionError(f'Undetected change in {path}')
    report=dict(methods=len(RULES),comparisons=len(cases),omissions=sum(t[0] for t in checks),
                metrics_and_points=sum(t[1] for t in checks),negative_controls=faults)
    print('Independent validation',report)
    if len(sys.argv)>1:
        Path(sys.argv[1]).write_text(json.dumps(report,indent=2)+'\n')


if __name__=='__main__':
    main()
