"""Independent references for the extended institutional examples."""
from math import comb, fsum
from decimal import Decimal as D

def operations_tool(key,t):
    rows=[]
    def result(stats,x,y):
        path=[dict(label=str(row[0]),a=row[x],b=row[y]) for row in rows]
        return dict(stats=stats,table=rows,path=path)
    if key=='settlement':
        # Signed running balance and an explicit sale settlement schedule.
        balance=D(t['cash'])
        settlements=[D(0)]*6
        count=days=0
        previous=D(0)
        for i,(dow,mark,call) in enumerate(zip('Mon Tue Wed Thu Fri'.split(),[20000,19800,19000,18000,19200],[5500,12500,4000,6500,2000])):
            euros=16000 if (i,t['delay']) in [(1,0),(3,1)] else 0
            converted=euros*D(str(t['fx']))*D('.995')
            eligible=D(mark)*(100-t['cut'])/100
            margin=max(D(0),18000-eligible)
            movement=margin-previous
            prior=settlements[i]
            needed=max(0,-balance)+call+movement
            balance+=converted+prior-call-movement
            before=balance
            prior_count=count
            while count<22 and before+(count-prior_count)*980<0:
                count+=1
                settlements[i+t['lag']]+=980
            sold=count-prior_count
            balance+=settlements[i]-prior
            days=days+1 if balance<0 else 0
            stop=days>=t['grace']
            values=[euros,converted,eligible,movement,call,prior,sold,balance+needed,needed,max(0,balance),max(0,-balance),settlements[i+1]]
            rows.append([dow,*map(float,values),'Closeout' if stop else 'Unpaid' if days else 'Clear'])
            previous=margin
            if stop:break
        return result([max(r[11] for r in rows),rows[-1][12],count,len(rows) if stop else None],8,9)
    if key=='prepayment':
        # Derive scheduled balances from annuity factors. Survival weights
        # scale the original schedule, avoiding recursive re-amortization.
        r=t['coupon']/1200
        def annuity(n):return fsum((1+r)**(-j) for j in range(1,n+1))
        payment=100000/annuity(120)
        survive=1
        for m in range(1,13):
            refi=max(0,t['market']+(0 if m<=6 else t['shock']/100))
            speed=min(1,(m+t['age'])/30)*min(60,t['speed']+max(0,6*(t['coupon']-refi)))
            retention=((100-speed)/100)**(1/12)
            start=payment*annuity(121-m)*survive
            principal=survive*payment-start*r
            original=payment*annuity(120-m)
            prepay=original*survive*(1-retention)
            survive*=retention
            end=original*survive
            fee=start*min(t['fee']/120000,r)
            rows.append([m,start,refi,speed,100*(1-retention),r*start,principal,prepay,fee,start-end+r*start-fee,end,original])
        interest=payment*12-(100000-rows[-1][-1])
        return result([fsum(a[7] for a in rows),interest-fsum(a[5] for a in rows),end,fsum(a[9] for a in rows)],10,11)
    if key=='dependence':
        # Estimate binary correlation from all four cells of a contingency table.
        # Expected tranche loss is the sum of loss increments times tail probabilities.
        n11=[40,80,136][t['evidence']]
        n10=200-n11
        rho=(n11*(600+n11)-n10**2)/160000
        num=20-t['prior']
        per=50*(100-t['recovery'])
        past=per*(20-num)
        def tranche(i):
            gross=past+i*per
            return max(0,gross-3000)-max(0,gross-10000)
        def expected(p):
            terms=[]
            for i in range(1,num+1):
                tail=fsum(comb(num,j)*p**j*(1-p)**(num-j) for j in range(i,num+1))
                terms.append((tranche(i)-tranche(i-1))*(rho*p+(1-rho)*tail))
            return fsum(terms)
        for z in sorted({1,2,4,6,8,10,15,20,25,30,35,t['probability']}):
            slope=expected((z+.5)/100)-expected((z-.5)/100)
            index=per*num/100
            rows.append([z,100*rho,past,tranche(0),expected(z/100),index*z,index*z*t['hedge']/100,slope,index*t['hedge']/100,100*slope/index if index else None])
        current=next(row for row in rows if row[0]==t['probability'])
        return result([current[4],current[6],100*rho,current[9]],7,8)
    raise KeyError(key)
