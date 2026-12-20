"""Independent Python reference for the Phase II and III research examples."""
import math
from decimal import Decimal
from datetime import datetime
from itertools import groupby
from statistics import mean,stdev
from benchmark import option
from extended import cross,lab
from operations import operations_tool
from institutional import concepts,valuation,institutional_tool

def study(key,x,y,t):
    if key=='wheel_cycle':
        k,p,h,c,d,n=t
        basis=k-c-d-p
        return 100*n*(min(h,x)-basis if y<k else p)
    if key in ('double_calendar','double_diagonal'):
        low,high,w,days,debit,rate,n=t
        remaining=option(x,low-w,True,days,y,rate)+option(x,high+w,False,days,y,rate)
        return 100*n*(remaining-debit-max(0,low-x,x-high))
    if key=='forward_straddle':
        ratio,c,n=t
        return n*(abs(100*x-y*ratio)-100*c)
    if key in ('curve_steepener','curve_flattener'):
        a,b,c=t
        return ((y-x)*b+(b-a)*x)*(1 if key=='curve_steepener' else -1)-c
    if key=='curve_fly':
        a,w,extra,c=t
        return a*(x-y+extra*(1-w/100))-c
    if key=='hedged_equity':
        a,h,f,c=t
        # Sell the hedged amount at the forward rate, translate the rest at terminal spot.
        return a*((1+(x-h)/100)*(1+y/100)+h/100*(1+f/100)-1)-c
    if key in ('spark','clean_spark'):
        h,q,c,*carbon=t
        return q*(x-c-h*y-(math.prod(carbon) if carbon else 0))
    if key in concepts:return valuation(key,x,y,t)[0]
    return cross(key,x,y,t)

def growth(values):
    return math.expm1(math.fsum(math.log1p(r) for r in values))
def linked(pairs):
    a,b=[],[]
    p=[dict(label='Start',a=100,b=100)]
    for date,left,right in pairs:
        a.append(left)
        b.append(right)
        p.append(dict(label=date,a=100*(1+growth(a)),b=100*(1+growth(b))))
    return p,growth(a),growth(b)

def replay_tool(key,t,rows):
    if key in ('settlement','prepayment','dependence'):return operations_tool(key,t)
    if key in ('cascade','netting','valuation','release'):return institutional_tool(key,t)
    n=len(rows)
    labels=[r['date'] for r in rows]
    values=[r['return'] for r in rows]
    table=[]
    path=[]
    if key=='walk':
        a=[r['return']-t['cost']*r['turnover']/1e4 for r in rows]
        b=[r['benchmark'] for r in rows]
        pairs=[]
        windows=[]
        start=0
        def dates(j,k):
            return labels[j]+' to '+labels[k-1] if j<k else 'None'
        while start+t['train']+t['gap']<n:
            stop=start+t['train']
            first=stop+t['gap']
            last=min(n,first+t['test'])
            following=min(n,last+t['wait'])
            train=[growth(v[start:stop]) for v in (a,b)]
            # Rebuild the training decision independently in decimal arithmetic.
            wealths=[math.prod(1+Decimal(str(r)) for r in v[start:stop]) for v in (a,b)]
            winner=wealths[0]-wealths[1]>max(wealths)*Decimal(4*(stop-start))*Decimal(2)**-52
            pick='Portfolio' if winner else 'Benchmark'
            chosen=a if winner else b
            pairs.extend((labels[j],chosen[j],b[j]) for j in range(first,last))
            windows.append(dict(lo=start,hi=stop,start=first,end=last,next=following,pick=pick,net=train))
            table.append([dates(start,stop),dates(stop,first),dates(first,last),dates(last,following),pick,max(train),growth(chosen[first:last]),growth(b[first:last])])
            start=following-t['gap']-t['train']
        path,u,v=linked(pairs)
        assert len({d for d,_,_ in pairs})==len(pairs)
        return dict(path=path,table=table,windows=windows,stats=[u,v,u-v,len(pairs)],
                    skipped=n-windows[0]['start']-len(pairs),partial=last-first<t['test'])
    if key=='stale':
        streak=0
        for zero,group in groupby(enumerate(values),key=lambda p:p[1]==0):
            data=list(group)
            if zero:
                table.append([labels[data[0][0]],labels[data[-1][0]],len(data),'Investigate' if len(data)>=t['run'] else 'Below threshold'])
            for count,(idx,v) in enumerate(data,1):
                path.append(dict(label=labels[idx],a=abs(100*v),b=0,flag=zero and count>=t['run']))
        k=t['block']
        blocks=[growth(values[j:j+k]) for j in range(0,n-k+1,k)]
        stats=[stdev(values)*math.sqrt(252),stdev(blocks)*math.sqrt(252/k) if len(blocks)>=2 else None,
               max([v[2] for v in table]+[0]),sum(v[2]>=t['run'] for v in table)]
        return dict(path=path,table=table,stats=stats,blocks=n//k,remaining=n%k)
    if key=='drift':
        base=mean(values[:t['base']])*10000
        for j in range(t['base'],n-t['span']+1):
            path.append(dict(label=labels[j+t['span']-1],a=mean(values[j:j+t['span']])*10000,b=base))
        hits=0
        for hit,group in groupby(enumerate(path),key=lambda z:z[1]['a']<=base-t['limit']+1e-9):
            g=list(group)
            if hit:
                k=g[-1][0]+1
                table.append([g[0][1]['label'],path[k]['label'] if k<len(path) else 'Open',base-g[0][1]['a'],len(g)])
                hits+=len(g)
        last=path[-1]['a']
        return dict(path=path,table=table,stats=[base,last,base-last,len(table)],hits=hits,active=bool(table and table[-1][1]=='Open'))
    if key=='stress':
        cost=t['hedge']*t['cost']/10000
        slope=t['beta']-t['hedge']/100
        intercept=cost-t['basis']
        crossing=0 if intercept>=t['floor'] else math.ceil((t['floor']-intercept)/slope-1e-10) if slope>1e-12 else None
        if crossing is not None and crossing>t['cap']:crossing=None
        for z in range(t['cap']+1):
            u=intercept+z*slope
            v=z*t['beta']-t['basis']
            path.append(dict(label=str(z)+'%',a=u,b=v))
            table.append([z,v,z*t['hedge']/100,cost,u,'Breach' if u>=t['floor']-1e-10 else 'Below target'])
        return dict(path=path,table=table,stats=[crossing,max(intercept,u),v,len(path)])
    if key not in ['members','vintage','actions']:return lab(key,t)
    # Frozen events are specified here separately, including the two distinct clocks.
    dates=['2025-03-'+d for d in ('03','04','05','06','07','10')]
    A=[.02,.03,-.05,-.04,.05,.02]
    B=[.01,-.01,.02,.01,-.01,.01]
    pairs=[]
    missed=count=0
    for i,d in enumerate(dates):
        if key=='vintage':
            h=[12,15,14,13,16,10][i]
            stamp=d+'T%02d:00:00Z'%h
            choice=d+'T%02d:00:00Z'%t['cutoff']
            revised='2025-04-0'+str(i+1)+'T12:00:00Z'
            eligible=datetime.fromisoformat(stamp)<=datetime.fromisoformat(choice)
            assert choice<revised
            old=[.4,-.2,.3,-.1,.1,.3][i]
            new=[.3,.5,-.3,-.2,.6,.4][i]
            left=eligible and old>t['threshold']
            right=new>t['threshold']
            count+=left!=right
            missed+=not eligible
            a,b=A[i]*left,A[i]*right
            table.append([d,choice,stamp,old,revised,new,'Unreleased' if not eligible else 'Invest' if left else 'Cash','Invest' if right else 'Cash',a,b])
        elif key=='members':
            c=[.04,-.03,-.06,t['loss']/100,None,None][i]
            b=mean([A[i],B[i]])
            a=mean([A[i],B[i],c]) if i<4 else b
            count=4
            table.append([d,'A, B, C' if i<4 else 'A, B',A[i],B[i],c,a,b])
        elif key=='actions':
            count=t['split']
            series=[100,101,102,104,103,105,106]
            cash=t['dividend'] if i==4 else 0
            before=series[i]/(count if i>2 else 1)
            end=series[i+1]/(count if i>=2 else 1)
            a=(series[i+1]-series[i]+cash*count)/series[i]
            b=(end-before)/before
            table.append([d,before,end,count if i==2 else 1,cash,a,b])
        else: raise KeyError(key)
        pairs.append((d,a,b))
    path,a,b=linked(pairs)
    return dict(path=path,table=table,stats=[a,b,a-b,count],missed=missed)
