"""Reprice from specifications and a pinned copy of the fictional input records."""
from benchmark import option
from statistics import NormalDist,mean,stdev,linear_regression
from math import sqrt,log,ceil
from itertools import accumulate
from datetime import datetime,timezone
from zoneinfo import ZoneInfo
from pathlib import Path
import json
N=NormalDist()
data=json.loads(Path(__file__).with_name('panel.json').read_text())
D=data['daily']

def cross(k,x,y,t):
    def straddle(s,d,v):
        return sum(option(s,100,p,d,v,0) for p in [True,False])
    if k=='dispersion':
        return t[0]*(x*x*(100-y)/200-225)-t[1]
    if k=='gamma_scalp':
        v,b,q=t
        def hedge(s,days):
            sigma=v*sqrt(days/365)/100
            return -N.cdf((log(s/100)+sigma**2/2)/sigma)
        h,g=hedge(100,30),hedge(x,29)
        # Cash account for stock purchases, rebalance and terminal sale.
        flows=[-100*h,(h-g)*x,g*y]
        return 100*q*(option(y,100,False,28,v,0)-option(100,100,False,30,v,0)+sum(a-abs(a)*b/10000 for a in flows))
    if k=='vol_arb':return (x-y)*(x+y)*t[0]-t[1]
    if k=='skew':return (option(100,90,True,30,x,0)-option(100,110,False,30,y,0)-t[0])*100*t[1]
    if k=='term_vol':return ((y*y-x*x)/2-141)*t[0]-t[1]
    if k=='vix_calendar':return (y-x-2)*t[0]-t[1]
    if k=='earnings_vol':return 100*t[0]*(abs(x)-y)-t[1]
    if k=='tail_hedge':return (max(t[0],x)-100-y)*100*t[1]
    if k=='delta_book':
        v,q,c=t
        delta=2*N.cdf(v*sqrt(30/365)/200)-1
        return 100*q*(straddle(x,29,y)-straddle(100,30,v)-delta*(x-100))-c
    if k=='swaption_calendar':
        # Long time value is the opposite out-of-money option under symmetry.
        dist=NormalDist(0,y*sqrt(90/365))
        return t[0]*(dist.variance*dist.pdf(abs(x))-abs(x)*dist.cdf(-abs(x)))-t[1]-t[2]
    if k=='futures_hedge':return y*t[1]*t[2]-x*t[0]-t[3]
    if k=='carry_basket':return t[0]*(x+y+(t[1]+t[2])/4)/200-t[3]
    if k=='triangle':return t[0]*(y/t[1]/x-1)-t[2]
    if k=='clean_dark':return (x-y*t[0]-t[1]*t[2])*t[3]-t[4]
    if k=='intercommodity':return (x-y-2)*t[0]-t[1]
    if k=='perp_funding':return t[0]*(x*t[1]-y*100)/10000-sum(t[2:])
    if k=='crypto_carry':return t[0]*(x-y-t[1]*t[2]/365)/100-sum(t[3:])
    if k=='crypto_vol':
        return (2*option(x,100,x>=100,28,y,0)-t[0])*t[1]-sum(t[2:])
    if k in ['call_ladder','put_ladder']:
        w,q=t
        d=(x-100)*(1 if k=='call_ladder' else -1)
        return 100*q*(min(max(d,0),w)-max(d-2*w,0)-y)
    if k=='capped_put_write':return 100*t[2]*(t[0]-y-max(0,95-max(x,t[1])))
    if k=='buy_write':return 100*t[3]*(2*(min(x,t[0])-100)+t[1]+t[2]-max(y-t[0],0))
    if k=='earnings_calendar':return 100*t[2]*(option(x,100,x>=100,30,y,0)-t[0])
    if k in ('sector_hedge','beta_hedge'):
        a,b,w,h,*rest=t
        r,c=rest if k=='sector_hedge' else (0,rest[0])
        return a/100*(b*(1-h/100)*x+w/100*(1-(r*h/10000 if k=='sector_hedge' else 0))*y)-c
    if k=='equity_roll':return t[2]*(t[0]*x/400-y-t[1])-t[3]
    if k=='dividend_strip':
        d=100/(100+t[1])
        return t[0]*d*((x-50)+d*(y-55))-t[2]
    if k=='grain_fly':return t[1]*(y+t[0]-2*x)-t[2]
    if k=='power_hours':return t[0]*(x-80)*t[1]+(24-t[0])*(40-y)*t[2]-t[3]
    raise KeyError(k)

def lab(k,t):
    def done(stats,a,b,keep=lambda r:True):
        return dict(table=rows,stats=stats,path=[dict(label=str(r[0]),a=r[a],b=r[b]) for r in rows if keep(r)])
    rows=[]
    market=[r['market'] for r in D]
    pnl=[r['pnl'] for r in D]
    days=[r['date'] for r in D]
    if k=='regime':
        high=[r['stress']>=t['cut'] for r in D]
        for i,r in enumerate(D):
            a=sum(p for j,p in enumerate(pnl[:i+1]) if high[j])
            rows.append([r['date'],r['stress'],'High' if high[i] else 'Low',r['pnl'],a,sum(pnl[:i+1])-a])
        return done(rows[-1][-2:]+[sum(high),sum(high.count(v)<t['minimum'] for v in [True,False])],4,5)
    if k=='crowding':
        sales=dict(zip(range(0,16,4),[400,650,280,520]))
        def queue(i,delay):
            # Unmet orders equal maximum cumulative excess over any trailing interval.
            return max(sum(sales.get(j-delay,0)*t['exit']/100+(120 if j==4 else 0)-t['cap'] for j in range(start,i+1)) for start in range(i+2))
        for i,d in enumerate(days):
            j=i-t['lag']
            h=sales.get(j,0)
            rows.append([d,days[j] if h else None,h,h*t['exit']/100,queue(i,t['lag']),queue(i,0)])
        qs=[r[4] for r in rows]
        return done([max(qs),qs[-1],sum(q>1e-9 for q in qs),t['lag']],4,5)
    if k=='dna':
        n=t['train']
        beta=linear_regression(market[:n],pnl[:n]).slope
        for i in range(n,len(D)):
            v=beta*market[i]-t['cost']
            rows.append([days[i],market[i],pnl[i],v,pnl[i]-v,sum(pnl[n:i+1]),beta*sum(market[n:i+1])-(i-n+1)*t['cost']])
        return done(rows[-1][-2:]+[beta,stdev(r[4] for r in rows)],5,6)
    if k=='liquidity':
        for p in range(1,t['cap']+1):
            v=t['volume']*p
            imp=sqrt(3600*p/t['volume'])
            rows.append([p,v/10,ceil(t['size']*10/v),ceil(t['size']/(10*p)),imp,25000*t['size']*imp/10000])
        return done(rows[-1][2:],2,3)
    if k=='capital':
        for d,n in zip(days,accumulate(pnl)):
            rows.append([d,n*10,n/t['cash'],n/t['margin'],n/(t['margin']+t['addon'])])
        return done(rows[-1][2:]+[sum(pnl)*10],3,4)
    if k=='interaction':
        w=t['weight']/100
        for r in D:
            m=r['market']
            sleeve=(t['beta']-.5)*m+.5*r['pnl']
            old=m-t['cost']/50
            turn=.15 if r['score']>0 else .05
            new=old+w*(sleeve-turn*t['cost']-old)
            rows.append([r['date'],sleeve,new,old,new+sum(v[2] for v in rows),old+sum(v[3] for v in rows),2+(turn*100-2)*w,2])
        return done([-mean(sorted(v[j] for v in rows)[:3]) for j in (2,3)]+[1+(t['beta']-1)*w,mean(v[6]-2 for v in rows)],4,5)
    if k=='calendar':
        for d,l,n in data['calendar']:
            def utc(value,zone):
                if value is None:return
                local=datetime.fromisoformat('2025-'+d).replace(hour=int(value),minute=int((value%1)*60),tzinfo=ZoneInfo(zone))
                u=local.astimezone(timezone.utc)
                return u.hour+u.minute/60
            a,b=utc(l,'Europe/London'),utc(n,'America/New_York')
            ready=a+t['delay']/60 if a else None
            decision=b-t['lead']/60 if b else None
            flag='Closed' if not (a and b) else 'Late' if ready>decision else 'Ready'
            rows.append([d,a,b,ready,decision,flag])
        states=[r[-1] for r in rows]
        j=states.count('Ready')
        return done([j,len(states)-j,states.count('Closed'),states.count('Late')],3,4,lambda r:r[-1]!='Closed')
    if k=='borrow':
        a=b=0
        for r in D:
            f=t['fee']+t['spike']*(r['stress']>=30)
            qty=t['size']*1000
            active=r['locate']==1
            fee=qty*f/36000 if active else 0
            v=qty*r['market']/10000
            b-=v
            if active:a-=v+fee
            rows.append([r['date'],['Denied','Located','Recalled'][r['locate']],0 if active else qty,f,fee,a,b])
        return done([a,b,sum(r[2] for r in rows),sum(r[4] for r in rows)],5,6)
    if k in ['rebalance','threshold']:
        for offset in range(t.get('period',21)):
            dates=[]
            entry=t.get('entry',0)+offset-10
            low=entry-t.get('gap',0)
            position=[False]
            for i,r in enumerate(D):
                flag=position[-1]
                if k=='rebalance':
                    if i in range(offset,len(D),t['period']):
                        dates.append(days[i][-2:])
                        flag=r['score']>0
                elif r['score']>=entry or r['score']<=low:flag=r['score']>=entry
                position.append(flag)
            trades=2*sum(a and not b for a,b in zip(position[1:],position))
            gross=sum(a for a,h in zip(market,position[1:]) if h)
            net=gross-t['cost']*trades
            if k=='threshold':rows.append([entry,low,trades,gross,net,net-rows[-1][4] if rows else None])
            else:rows.append([offset,', '.join(dates),trades,gross,gross-net,net])
        if k=='threshold':return done([rows[10][4],rows[10][2],max(abs(r[5]) for r in rows[1:]),sum(a[2]!=b[2] for a,b in zip(rows,rows[1:]))],4,3)
        nets=[r[5] for r in rows]
        return done([max(nets)-min(nets),nets[0],min(nets),max(nets)],5,3)
    if k=='events':
        e={i:(name,h) for i,name,h in data['events']}
        use=[i for i,(name,h) in e.items() if not t['kind'] or name==['','Earnings','Macro','Index'][t['kind']]]
        selected=[i for i in use if e[i][1]<=t['hour']]
        for i,d in enumerate(days):
            gain=sum(pnl[j] for j in selected if j<=i)
            rows.append([d,*e.get(i,('None',None)),'Yes' if i in selected else 'No',gain,sum(pnl[:i+1])-gain,sum(pnl[:i+1])])
        return done(rows[-1][4:6]+[len(selected),len(use)-len(selected)],4,5)
    if k=='placebo':
        a=b=n=0
        for i,d in enumerate(days):
            sector=['Tech','Banks'][i%2]
            beta=1.6 if (i+1)%7==0 else 1
            peers=[(j,x,y,z) for j,(s,x,y,z) in enumerate(data['peers'],1) if sector==s and round(abs(x-beta),4)<=t['band'] and abs(y-20)<=t['turn']]
            draw=t['seed']*pow(16807,i+1,2147483647)%2147483647
            if peers:
                j,x,y,z=peers[len(peers)*draw//2147483647]
                a+=pnl[i]
                b+=market[i]*x+z
                n+=1
            else:j=x=y=None
            rows.append([d,sector,beta,20,len(peers),j,x,y,a,b])
        return done([a,b,n,len(D)-n],8,9)
    if k=='stops':
        a=b=n=0
        for i,(hi,lo,cl) in enumerate(zip([105,102,106,101,107,103,104,102],[96,96,98,98,93,99,95,98],[101,98,104,100,99,101,100,101])):
            fills=[]
            if hi>=100+t['target']:fills.append(t['target'])
            if lo<=100-t['stop']:fills.append(-t['stop']-t['slip'])
            n+=len(fills)==2
            reason='Unresolved' if len(fills)==2 else 'Close' if not fills else 'Target' if fills[0]>0 else 'Stop'
            a+=min(fills or [cl-100])
            b+=max(fills or [cl-100])
            rows.append([days[i],100,hi,lo,cl,reason,a,b])
        return done([a,b,n,b-a],6,7)
    if k=='challenger':
        holdings=[[0]+v+[0] for v in [[int(r['score']>=t['cut']) for r in D[10:]],[r['baseline'] for r in D[10:]]]]
        for i,d in enumerate(days[10:],1):
            net=[h[i]*market[i+9]-t['cost']*(abs(h[i]-h[i-1])+(h[i] if i==11 else 0)) for h in holdings]
            rows.append([d,*(h[i] for h in holdings),market[i+9],*net,*(z+sum(r[j] for r in rows) for j,z in enumerate(net,4))])
        a,b=rows[-1][-2:]
        return done([a,b,sum(abs(x-y) for x,y in zip(*holdings)),a-b],6,7)
    if k=='calibration':
        base=mean(x>0 for x in market[:10])
        pairs=[((r['probability']*(100-t['shrink'])+base*100*t['shrink'])/10000,int(r['market']>0)) for r in D[10:]]
        n=t['bins']
        for i in range(n):
            obs=[(x,y) for x,y in pairs if i/n<=x<(i+1)/n]
            lbl=lambda j:f'{100*j/n:.3f}'.rstrip('0').rstrip('.')
            count=sum(y for _,y in obs)
            rows.append([lbl(i)+'–'+lbl(i+1),len(obs),100*mean(x for x,_ in obs) if obs else None,100*count/len(obs) if obs else None,count])
        return done([mean((x-y)**2 for x,y in pairs),mean((base-y)**2 for x,y in pairs),100*base,len(pairs)],3,2,lambda r:r[1])
    if k=='chain':
        cash=[0,0]
        previous=[0,0]
        last=3
        for day,s,k0,bid,ask,age,fair,fill in data['chain']:
            strike=100 if day<7 else 50
            qty=1 if day<7 or day==10 else 0 if day==11 else 2
            source='Intrinsic' if day==11 else 'Missing' if k0!=strike else 'Stale' if age>t['age'] else 'Mid'
            if source in ['Missing','Stale']:
                price=fair if t['model'] else rows[-1][8]*strike/rows[-1][7]
                source+=' · model' if t['model'] else ' · carry'
            else:price=max(0,s-50) if day==11 else mean([bid,ask])
            assumed={3:ask,10:bid}.get(day)
            side={3:-1,10:1}.get(day,0)
            for j,v in enumerate([fill,assumed]):
                if cash[j]<0:cash[j]*=1+(day-last)*t['rate']/36500
                if side:cash[j]+=side*v*100-t['fee']
                if day==11:cash[j]+=100*max(s-strike,0)
            mark=qty*100*price
            equity=[c+mark for c in cash]
            rows.append([day,s,k0,bid,ask,age,source,strike,price,{3:'Buy',7:'Split',10:'Sell',11:'Settle'}.get(day,'Hold'),fill,assumed,qty,*cash,mark,*equity,*[v-u for v,u in zip(equity,previous)]])
            previous=equity
            last=day
        return done([*cash,1+int(t['age']<45),0],16,17)
    if k=='monitor':
        original=pnl[:t['asof']]
        revised=original[:]
        updates={}
        for idx,release,change in data['revisions']:
            if release<len(original):revised[idx]+=change;updates[idx]=days[release]
        state=[[],[]]
        gaps=[[],[]]
        for j,series in enumerate([original,revised]):
            for i in range(5+t['window'],len(original)+1):
                gap=mean(series[i-t['window']:i])-mean(pnl[:5])
                on=gap<=-t['limit']
                prior=bool(gaps[j] and gaps[j][-1]<=-t['limit'])
                state[j].append([['Quiet','Alert'],['Clear','Open']][prior][on])
                gaps[j].append(gap)
        for i,(a,b) in enumerate(zip(*state)):
            idx=i+4+t['window']
            future=original[idx+1:idx+3]
            result='' if a!='Alert' else 'Pending' if len(future)<2 else 'Confirmed' if mean(future)<mean(pnl[:5]) else 'False alarm'
            rows.append([days[idx],original[idx],revised[idx],updates.get(idx),gaps[0][i],gaps[1][i],a,b,result])
        return done([s.count('Alert') for s in state]+[sum(r[-1]==v for r in rows) for v in ['False alarm','Pending']],4,5)
    raise KeyError(k)
