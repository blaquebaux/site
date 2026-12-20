from pathlib import Path
from decimal import Decimal as D
from math import erfc,log,exp,fsum,sqrt,isclose,ceil,floor,prod
from statistics import stdev,mean
import json,sys
d=Path(sys.argv[1])
def load(f):return json.loads((d/(f+'.json')).read_text())
def dec(v):return D(str(v))
def close(a,b,tol=1e-7):
    if b is None:return a is None
    return a is not None and isclose(a,float(b),abs_tol=tol,rel_tol=1e-11)
errors=[]; out=[];checks=0
for r in load('books'):
    legs=r['p']['legs'];name=r['name'];tag=(name,r['k'])
    def price(l,s,t,vol,rate):
        if l['kind']=='stock':return s
        k=l['strike'];pv=exp(-rate*t/36500);f=s/pv;sign=1 if l['kind']=='call' else -1
        if t==0 or not s:return pv*max(sign*(f-k),0)
        a=vol/100*sqrt(t/365);x=log(f/k)/a
        c=lambda z:erfc(-z*sign/sqrt(2))/2
        return sign*pv*(f*c(x+a/2)-k*c(x-a/2))
    signed=lambda l:l['side']*l['qty']*(1 if l['kind']=='stock' else 100)
    entry=-sum(signed(l)*dec(l['premium']) for l in legs)
    assert close(r['entry'],entry)
    maxdif=0
    for s,t,v,rate,actual in r['tests']:
        expected=fsum([float(entry)]+[signed(l)*price(l,s,t,v,rate) for l in legs])
        if not close(actual,expected,1e-6):errors.append([tag,s,t,v,rate,actual,expected])
        maxdif=max(maxdif,abs(actual-expected))
    # Independently aggregate cash and physical stock on each open strike interval.
    points=sorted({D(0)}|{dec(l['strike']) for l in legs if l['kind']!='stock'})
    zeros=[];values=[];slope=0
    for i,left in enumerate(points):
        right=points[i+1] if i+1<len(points) else None
        mid=(left+right)/2 if right else left+1
        slope=0;cash=entry
        for l in legs:
            q=signed(l);k=dec(l['strike'])
            if l['kind']=='stock':slope+=q
            elif (mid>k)==(l['kind']=='call'):
                delta=q if l['kind']=='call' else -q
                slope+=delta;cash-=delta*k
        values.append(cash+slope*left)
        if not slope and not cash:a,b=left,right
        elif slope and -cash/slope>=left and (right is None or -cash/slope<=right):a=b=-cash/slope
        else:continue
        if zeros and zeros[-1][1]==a:zeros[-1][1]=b
        else:zeros.append([a,b])
    limits=r['limits'];roots=limits['roots']
    assert slope==limits['slope'] and close(limits['low'],None if slope<0 else min(values)) and close(limits['high'],None if slope>0 else max(values)),tag
    assert len(roots)==len(zeros) and all(close(m,n) for z,y in zip(zeros,roots) for m,n in zip(y,z)),(tag,roots,zeros)
    out.append(dict(template=name,reference=r['standard'],variant=r['k'],marks=len(r['tests']),maxAbsoluteDifference=maxdif))
audit_checks=0
for r in load('audits'):
    rows=r['rows'];fees=r['bps']/10000; t=[v['return']-fees*v.get('turnover',0) for v in rows];n=len(t)
    vals=[D(1)]
    for y in t:vals.append(vals[-1]*(1+dec(y)))
    dd=[float(1-v/max(vals[:i+1])) for i,v in enumerate(vals)]
    worst=max(dd);trough=dd.index(worst);peak=max(i for i in range(trough+1) if vals[i]==max(vals[:trough+1]))
    recovered=next((j for j in range(trough+1,len(vals)) if vals[j]>=vals[peak]),-1) if worst else None
    sd=stdev(t)
    required={'net':vals[-1]-1,'vol':sd*sqrt(252),'sharpe':mean(t)*sqrt(252)/sd if sd else None,'maxLoss':worst,'low':trough,'recovered':recovered}
    for key,value in required.items():
        assert close(r['net'][key],value),(r['i'],key,r['net'][key],value)
        audit_checks+=1
    best=min(5,max(1,n//50),sum(y>0 for y in t));remove=set(sorted(range(n),key=t.__getitem__,reverse=True)[:best])
    req={'tail':mean(sorted(t)[:ceil(n*.05)]),'worst':min(t),'breach':next((k for k,x in enumerate(dd) if x>=r['budget']/100),-1),'outside':sum(x>=r['budget']/100 for x in dd),'noBest':prod(1+y for i,y in enumerate(t) if i not in remove)-1,'first':prod(1+y for y in t[:n//2])-1,'second':prod(1+y for y in t[n//2:])-1}
    for key,value in req.items():
        assert close(r['stats'][key],value),(r['i'],key,value,r['stats'][key])
        audit_checks+=1
    limit=r['stats']['breakEven']
    if limit['status']=='Solved':
        actual=prod(1+v['return']-v['turnover']*limit['bps']/1e4 for v in rows)
        assert close(actual,1,1e-8);checks+=1
tie=load('edges')['training'];assert dec(1.1)**2==dec(1.21)
result={'templates':len(out)//4,'books':len(out),'marks':sum(x['marks'] for x in out),'extraMarks':sum(x['marks'] for x in out if not x['reference']),'largestDifference':max(x['maxAbsoluteDifference'] for x in out),'failures':len(errors),'auditSeries':100,'auditFields':audit_checks,'costRoots':checks,'tie':{'expectedChoice':'Benchmark','observedChoice':tie['windows'][0]['pick'],'expected':-.5,'observed':tie['stats'][0]}}
print(result);print(errors[:3]);(d/'independent.json').write_text(json.dumps(dict(summary=result,books=out,errors=errors),indent=2))

assert not errors and tie["windows"][0]["pick"]=="Benchmark" and tie["stats"][0]==-.5
