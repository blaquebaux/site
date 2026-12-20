"""Independent Python expectations for the metrics and plotted values of all teaching tests."""
import itertools
import json
import math
import statistics as st
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
avg = st.fmean


def reference(key, rows, t):
    n = len(rows)
    cols = list(zip(*rows))
    x = cols[0]
    if key == 'blind':
        r = cols[1]
        # Rotate the flags instead of moving the observations.
        v = [avg(y for f, y in zip(x[-j:] + x[:-j], r) if f) - t/100 for j in range(n)]
        return [v[0], avg(r)-t/100, 100*sum(z >= v[0]-1e-12 for z in v)/n, sum(x)], v
    if key == 'validation':
        v = []
        for blocks in itertools.combinations(range(4), 2):
            train = [avg(a for i,a in enumerate(c) if i//t in blocks) for c in cols]
            test = [avg(a for i,a in enumerate(c) if i//t not in blocks) for c in cols]
            v.append(test[train.index(max(train))] - st.median(test))
        k = sum(z < -1e-10 for z in v)
        return [k, 100*k/6, 3], v
    if key == 'mirage':
        y, a, b = cols
        aa, bb, ab = st.variance(a), st.variance(b), st.covariance(a,b)
        ya, yb = st.covariance(y,a), st.covariance(y,b)
        det = aa*bb - ab*ab
        slopes = [(0,0), (ya/aa,0), (0,yb/bb), ((ya*bb-yb*ab)/det,(yb*aa-ya*ab)/det)]
        v = [avg(y)-i*avg(a)-j*avg(b)-t for i,j in slopes]
        return [min(v), max(v), 4], v
    if key == 'friction':
        v = [g-b-100*s*t*math.sqrt(q/d) for g,q,d,s,b in rows]
        return [sum(z>1e-10 for z in v), min(v)], v
    if key == 'ledger':
        p = sorted(x)
        k = max([0]+[i for i,a in enumerate(p,1) if 100*n*a <= i*t+1e-12])
        return [k, p[k-1] if k else None], [i*t/n-100*a for i,a in enumerate(p,1)]
    if key == 'breakthrough':
        def weights(strength):
            a = [(100-strength+strength*e/100)/s for s,e in rows]
            return [100*z/sum(a) for z in a]
        v = weights(t)
        return [max(v), sum(max(0,b-a) for a,b in zip(weights(0),v))], v
    if key == 'sleevemap':
        c = st.correlation(x,cols[1])
        v = [b+t*(a-b)/100 for a,b,_ in rows]
        return [c, 4/((1+c)**2+(1-c)**2), 100*st.correlation(cols[2],v)**2], v
    if key == 'stress':
        out = [a for a,b in rows if b<t]
        drag = sum(out)/n
        return [len(out), -drag], [avg(x), avg(x)-drag, avg(x)-2*drag]
    if key == 'lookahead':
        v = [b-a for a,b in rows]
        return [sum(abs(a)>t+1e-12 for a in v), max(map(abs,v))], v
    if key == 'budget':
        v = [a/b for a,b in rows]
        return [sum(a<t for a in v), min(v)], v
    if key == 'plateau':
        i = x.index(max(x))
        outside = [j for j,z in enumerate(x) if x[i]-z>t+1e-12]
        w = min([n]+[j for j in outside if j>i])-max([-1]+[j for j in outside if j<i])-1
        return [i+1, w, 100*w/n], x
    if key == 'economic':
        m = avg(x)-avg(cols[1])
        return [m, m-t], [a-b for a,b in rows]
    if key == 'haircut':
        v = [a-math.sqrt(2*math.log(t))/math.sqrt(years) for a,years in rows]
        return [sum(z>0 for z in v), max(v)], v
    if key == 'encompassing':
        errors = [(a-y,a-y+t*(b-a)/100) for y,a,b in rows]
        return [math.hypot(*seq)/math.sqrt(n) for seq in zip(*errors)], [(a-b)*(a+b) for a,b in errors]
    if key == 'monotone':
        v = [max([t,*cols[1][:i]]) for i in range(1,n+1)]
        return [v[-1], sum(a>b for a,b in zip(v,cols[1]))], v
    if key == 'attribution':
        m = avg(cols[-1])-t/100
        return [avg(x), m, m-avg(x)], [avg(b-a for a,b in zip(u,v)) for u,v in itertools.pairwise(cols)]+[-t/100]
    raise AssertionError(key)


def main():
    observed = json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
      import {methods,run} from './toolkit/tests/engine.mjs';
      const out=[];
      for(const [id,m] of Object.entries(methods)){
        for(const [i,t] of [m.value,m.min,m.max].entries()){
          const a=structuredClone(m.example);
          if(id==='validation'&&i){a.splice(4);if(i===2)a.reverse()}
          else if(i && id!=='monotone')a.reverse();
          if(id==='monotone'&&i)a[1][1]=.85;
          const setting=id==='validation'&&i?1:t;
          out.push({id,a,setting,...run(id,a,setting)});
        }
      }
      console.log(JSON.stringify(out));
    """],cwd=ROOT))
    assert len(set(d['id'] for d in observed))==16
    checks = 0
    for item in observed:
        want = reference(item['id'],item['a'],item['setting'])
        for field,expected in zip(('metrics','rows'),want):
            actual = [a[1] for a in item[field]]
            assert len(actual)==len(expected)
            for a,b in zip(actual,expected):
                assert (a==b if b is None else math.isclose(a,b,abs_tol=1e-9,rel_tol=1e-11)), (item['id'],item['setting'],field,a,b)
                checks+=1
    print(f"{len(observed)} independent cases for 16 methods, {checks} metrics and chart values passed")


if __name__=='__main__':
    main()
