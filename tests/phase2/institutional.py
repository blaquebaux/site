"""Independent cash flow and path checks for the Phase III simulations.
The calculations use explicit contract terms and no JS result or ledger fields.
"""
from math import exp,fsum,sqrt

concepts=dict(correlation_swap='fixed level',corridor_variance='eligible days',forward_variance='near implied',bond_cds='recovery',capital_structure='stock price',
    credit_curve='parallel',convertible_arb='conversion',convertible_hedge='reset',treasury_basis='invoice',delivery_choice='switch',repo='top-up',
    reverse_repo='coverage',stock_lending='replacement',box_financing='loan',muni_relative='treasury',tender_bond='senior',muni_curve='spread',
    reverse_convertible='barrier',buffered_note='buffer',protected_note='floor',worst_basket='stronger',inflation_be='hurdle',inflation_curve='timing',
    mortgage_roll='principal',mortgage_convexity='payer',cds_constituents='settlement',tranche_hedge='index hedge')

def valuation(k,x,y,t):
    """Return terminal amount and the separately derived narrative measurements."""
    if k=='correlation_swap':return (x-y)*t[0]-t[1],[x-y]
    if k=='corridor_variance':
        strike,m,c=t
        days=round(y/5)
        return m*(sum([x*x]*days)/20-strike**2)-c,[days,20]
    if k=='forward_variance':
        k2=2*t[0]**2-y**2
        return (x*x-k2)*t[1]-t[2],[sqrt(k2)]
    if k=='bond_cds':
        face,f,r,a,c=t
        earned=(x-y-f)/10000
        recovery=(r-a)*face/100
        return face*earned+recovery-c,[x-y-f,recovery]
    if k=='capital_structure':
        n,h,r,c=t
        short=n*h/100
        return n*(y/100-1)-short*(x+r)/100-c,[-short*x/100]
    if k=='credit_curve':
        a,b,p,c=t
        return b*(y-x)+(b-a)*x-p-c,[b-a]
    if k=='convertible_arb':
        p,m,h,r=t
        return max(y,x*m)+h*(100-x-r)-p,[x*m]
    if k=='convertible_hedge':
        a,b,r,f=t
        cash=[100*a,x*(b-a),-y*b]
        return fsum(v-abs(v)*f/1e4 for v in cash)-(a*100+b*x)*r/1200,[b-a]
    if k=='treasury_basis':
        n,a,i,c=t
        basis=x-y*a
        return (i-basis)*n/100-c,[basis]
    if k=='delivery_choice':
        p,a,b,n=t
        return max(0,x-y+p*(b-a))*n/100,[min(x-a*p,y-b*p)]
    if k in ('repo','reverse_repo'):
        n,h,d,r,w,c=t
        cash=n*(100-h)/100
        proceeds=n*(100+y)/100
        due=cash*(1+(x*d+r*w)/36000)
        if k=='repo':return proceeds-n-(due-cash)-c,[max(0,-y*cash/100)]
        return min(due,proceeds)-cash-c,[max(0,due-proceeds)]
    if k=='stock_lending':
        n,b,d,f,c=t
        extra=max(0,n*(1+x/100)*(1+f/10000)-n*(1+b/100))
        return n*y*d/36000-c-extra,[extra]
    if k=='box_financing':
        w,d,c=t
        loan=x-c
        return loan*(1+y*d/36000)-w,[(w-loan)*36000/(loan*d)]
    if k=='muni_relative':
        a,b,i,c=t
        return i-c+b*(y-x)+(b-a)*x,[b-a]
    if k=='tender_bond':
        n,h,r,c=t
        initial=n*(1-h/100)
        assets=max(0,n*(x+r)/100-c)
        senior=n*h*(100+y)/10000
        returned=assets-min(assets,senior)
        return returned-initial,[returned,max(0,senior-assets)]
    if k=='muni_curve':
        a,b,z,c=t
        return b*(y+z)-a*x-c,[y+z-x]
    if k=='reverse_convertible':
        n,b,r=t
        redemption=n if x>=b else x*n/100
        return (redemption+n*y/100)*r/100-n,[redemption]
    if k in ('buffered_note','protected_note'):
        n,h,*buffer=t
        principal=n*(1+min(0,x+(buffer or [100])[0])/100)
        promise=principal+n*h*max(0,x)/10000
        return promise*y/100-n,[promise,promise*(100-y)/100]
    if k=='worst_basket':
        n,c,b,r=t
        impairment=n*max(0,-x-b,-y-b)/100
        return (n*(1+c/100)-impairment)*r/100-n,[min(x,y),impairment]
    if k=='inflation_be':
        n,i,l,s=t
        credited=i+(l+s)/100
        return (credited-(x-y))*n/100,[x-y,credited]
    if k=='inflation_curve':
        a,b,l,s,c=t
        return (y+s)*b-(x+l)*a-c,[b*s-a*l]
    if k=='mortgage_roll':
        n,c,r,d,f=t
        left=n*(100-y)/100
        carry=(n+left)*(r-c)/2400
        return left*(100*x-d)/1e4+carry-f,[left]
    if k=='mortgage_convexity':
        d,g,k0,m,p=t
        swap=m*max(x-k0,0)-p
        return swap-(x*d+x**2*g)*(100-y)/100,[swap]
    if k=='cds_constituents':
        i,s,w,r,a,c=t
        basis=100000*w/100*(r-a)/100
        return (i*x-s*y)*(100-w)/100+basis-c,[basis,100-w]
    if k=='tranche_hedge':
        n,r,h,p=t
        survivors=(100-x)*(100-y)/10000
        loss=round((1-survivors)*(100-r),12)
        layer=max(0,loss-3)-max(0,loss-10)
        return p+n*(h*loss/10000-layer/100),[loss]
    raise KeyError(k)

def institutional_tool(k,t):
    table=[]
    def finish(stats,a,b):
        return dict(stats=stats,table=table,path=[dict(label=str(row[0]),a=row[a],b=row[b]) for row in table])
    if k=='cascade':
        cash=t['cash']
        backlog=posted=0
        bills,bonds=12000,14000
        for i,(day,loss,call) in enumerate(zip(['Mon','Tue','Wed','Thu','Fri'],[0,2,5,10,7],[2000,6000,10500,8500,-3000])):
            pledge=100000-10*t['scale']*loss
            collateral=pledge*(100-t['cut'])/100
            new=max(88000-collateral,0)
            increase=new-posted
            variation=call*t['scale']/100
            receipt=7500 if (t['fail'],i) in [(0,1),(1,3)] else 0
            required=increase+variation
            before=cash+receipt-min(0,required)
            due=backlog+max(0,required)
            gap=max(0,due-before)
            liquid=min(bills*.99,gap)
            secondary=min(bonds*.92,max(0,gap-liquid))
            bills-=liquid/.99
            bonds-=secondary/.92
            balance=before-due+liquid+secondary
            cash=max(balance,0)
            backlog=max(-balance,0)
            table.append([day,pledge,collateral,increase,variation,receipt,before,due,gap,liquid/.99,secondary/.92,liquid+secondary,cash,backlog])
            posted=new
        return finish([max(r[8] for r in table),26000-bills-bonds,backlog,next((i+1 for i,r in enumerate(table) if r[8]>1e-5),None)],6,7)
    if k=='netting':
        records=[
            ('A','North','N1',['Confirmed','Disputed','Missing'][t['state']],90,70,.8,18),
            ('B','North','N2','Disputed',32,44,-.4,12),('C','East','E1','Confirmed',46,21,-.9,15),
            ('D','East','E1','Missing',16,35,.4,10),('E','West','W1','Confirmed',31,9,.5,8),
            ('F','West','W1','Confirmed',8,30,.15,5)]
        groups={}
        for name,g,e,status,a,b,dx,h in records:
            positive=1000*(a+t['move']*dx)
            coll=h*10*(100-t['cut']) if status=='Confirmed' else 0
            net=max(0,positive-b*1000-coll) if status=='Confirmed' else positive
            table.append([name,g,e,status,positive,b*1000,coll,net])
            pair=groups.setdefault(g,[0,0])
            pair[0]+=net
            pair[1]+=positive
        for row in table:row.extend(groups[row[1]])
        totals=list(zip(*groups.values()))
        net=sum(totals[0])
        return dict(table=table,stats=[net,sum(totals[1]),100*max(totals[0])/net,2+int(t['state']!=0)],
                    path=[dict(label=g,a=v,b=w) for g,(v,w) in groups.items()])
    if k=='valuation':
        for years,n,coupon in [(1,10,300),(2,12,325),(3,15,350),(5,18,400),(7,25,425),(10,20,450)]:
            face=n*1000
            y=coupon+t['shift']
            desk=face*(10000/(10000+coupon))**years
            mid=face*(10000/(10000+y))**years
            reserve=t['reserve']*n/100
            v=face/exp(y*years/1e4)+reserve
            table.append([years,face,coupon/100,y/100,desk,mid-desk,v-reserve-mid,reserve,v,v-desk])
        a,b=[fsum(r[j] for r in table) for j in [8,4]]
        return finish([a,b,a-b,t['reserve']],8,4)
    if k=='release':
        signals=[44,64,35,57,31,75]
        returns=[80,-50,30,110,-95,20]
        adjusted=[80,-70,30,110,-55,5] if t['patch'] else returns
        def run(cut,fee,series):
            return [(r-fee)*int(score>=cut) for score,r in zip(signals,series)]
        old=run(40,5,returns)
        revised=run(40,5,adjusted)
        code=run(t['cut'],5,adjusted)
        new=run(t['cut'],t['fee'],adjusted)
        for j,day in enumerate(['03-03','03-04','03-05','03-06','03-07','03-10']):
            table.append([day,signals[j],returns[j],adjusted[j],old[j],revised[j]-old[j],code[j]-revised[j],new[j]-code[j],new[j],sum(new[:j+1]),sum(old[:j+1])])
        return finish([sum(new),sum(old),sum(new)-sum(old),0],9,10)
    raise KeyError(k)

def ledger(key,x,y,t):
    """Rebuild each signed row in display order, including offsetting legs."""
    if key=='correlation_swap':
        m,c=t
        return [m*x,-m*y,-c]
    if key=='corridor_variance':
        k,m,c=t
        return [m*sum([x*x]*round(y/5))/20,-m*k**2,-c]
    if key=='forward_variance':
        v,m,c=t
        return [m*x**2,-m*2*v**2,m*y**2,-c]
    if key=='bond_cds':
        par,f,r1,r2,c=t
        bp=par/10000
        return [bp*x,-bp*y,-bp*f,par*r1/100-par,par-par*r2/100,-c]
    if key=='capital_structure':
        n,h,r,c=t
        shares=n*h/10000
        return [n*y/100-n,-shares*x,-shares*r,-c]
    if key in ('credit_curve','muni_relative','muni_curve'):
        a,b,z,c=t
        change={'credit_curve':-z,'muni_relative':z,'muni_curve':b*z}[key]
        return [-a*x,b*y,change,-c]
    if key=='convertible_arb':
        p,m,h,r=t
        return [y,max(x*m,y)-y,-p,h*100-h*x,-h*r]
    if key=='convertible_hedge':
        a,b,r,c=t
        values=[a*100,b*x]
        turnover=sum(map(abs,[values[0],x*(b-a),b*y]))
        return [values[0]-a*x,values[1]-b*y,-sum(values)*r/1200,-turnover*c/10000]
    if key=='treasury_basis':
        q,k,i,c=t
        return [q/100*k*y,-q/100*x,q/100*i,-c]
    if key=='delivery_choice':
        f,a,b,n=t
        costs=[n*(cash-f*factor)/100 for cash,factor in [(x,a),(y,b)]]
        return [costs[0],-min(costs)]
    if key in ('repo','reverse_repo'):
        n,h,d,r,w,c=t
        advance=n-n*h/100
        i=advance*d*x/36000
        j=advance*w*r/36000
        if key=='repo':return [n*y/100,-i,-j,-c]
        return [i,j,min(0,n*(1+y/100)-(advance+i+j)),-c]
    if key=='stock_lending':
        n,b,d,f,c=t
        collateral=n*(100+b)/100
        stock=n*(100+x)/100
        return [n*d*y/36000,min(0,collateral-(stock+stock*f/10000)),-c]
    if key=='box_financing':
        w,d,c=t
        return [x-c,(x-c)*d*y/36000,-w]
    if key=='tender_bond':
        n,h,r,c=t
        debt=n*h/100
        residual=n*x/100+n*r/100-c-debt-debt*y/100
        return [max(0,residual),debt-n]
    if key in ('reverse_convertible','buffered_note','protected_note','worst_basket'):
        if key=='reverse_convertible':
            n,k,r=t
            flows=[0 if x>=k else n*x/100-n,n*y/100]
        elif key=='worst_basket':
            n,c,b,r=t
            flows=[n*c/100,n*min(0,b+x,b+y)/100]
        else:
            n,h,*b=t
            r=y
            flows=[n*max(0,x)*h/10000,n*min(0,x+(b or [100])[0])/100]
        gross=n+sum(flows)
        return flows+[gross*r/100-gross]
    if key=='inflation_be':
        n,i,l,s=t
        return [n*y/100-n*x/100,n*i/100,n*l/10000,n*s/10000]
    if key=='inflation_curve':
        a,b,l,s,c=t
        return [-x*a,y*b,-a*l,b*s,-c]
    if key=='mortgage_roll':
        n,c,r,d,f=t
        balance=n-n*y/100
        accrual=(n+balance)/2400
        return [balance*x/100,accrual*r,-accrual*c,-balance*d/10000,-f]
    if key=='mortgage_convexity':
        d,g,k,m,p=t
        fraction=(100-y)/100
        return [-fraction*d*x,-fraction*g*x**2,m*max(x-k,0),-p]
    if key=='cds_constituents':
        i,s,w,r,a,c=t
        defaulted=1000*w
        remaining=(100000-defaulted)/100000
        return [remaining*i*x,-remaining*s*y,defaulted*(100-a)/100,-defaulted*(100-r)/100,-c]
    if key=='tranche_hedge':
        n,r,h,p=t
        defaulted=1-(100-x)*(100-y)/10000
        losses=n*defaulted*(100-r)/100
        return [p,-max(0,min(n*.10,losses)-n*.03),h*losses/100]
    raise KeyError(key)
