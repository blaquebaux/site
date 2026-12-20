"""Hand-specified, separate library trades. Check each numeric result in its own units."""
import re
from benchmark import option

def expected():
    values={}
    def record(key,*amounts):
        for j,v in enumerate(amounts):
            if v is not None:values[key,j]=v
    record('eqd_long_call',*(option(s,100)-6 for s in (120,100,85)))
    record('eqd_forward',*(10000*(s-100) for s in (115,100,85)))
    record('eqd_asian',*(option(s,100)-5 for s in (112,100,88)))
    record('eqd_volatility_swap',*((v-20)*100000 for v in (28,20,14)))
    record('eqd_variance_swap',None,(20**2-20**2)*25000,None)
    record('eqd_conditional_var',None,0,0)
    record('eqd_deposit_strategy',*(3+.5*max(0,v) for v in (20,0,-15)))
    for i,high,low,spread in [('eqd_trs',12,-15,100),('com_trs',12,-15,90),('muni_trs',7,-8,70),('mmd_trs',7,-8,50),('trs',8,-10,125)]:
        cost=4+spread/100
        record(i,high-cost,0,low-cost)
    record('irs_swap_spread',40-25,None,10-25)
    for i in ('treasury_lock','mmd_rate_lock'):record(i,40*35000,0,-30*35000)
    record('irs_zero_coupon',None,2.2e6-2.2e6,None)
    record('cap_floor',None,option(4,5)+option(4,3,True),None)
    record('cap_floor_spread',None,None,option(4,4.5)-option(4,6))
    record('fx_outright_forward',*((s-1.105)*1e6 for s in (1.14,1.105,1.07)))
    record('fx_avg_rate_forward',*((s-1.1)*1e6 for s in (1.125,1.1,1.075)))
    for i in ('fx_outright_onshore','ndf','ndf_onshore'):record(i,None,0,None)
    record('fx_one_touch',100000,100000,0)
    record('fx_digital',*(100000*int(s>=1.12) for s in [1.14,1.12,1.09]))
    record('cds_single',-1e7*.018,1e7*.60,None)
    record('cds_index',None,25e6*.01*.6,None)
    record('cds_index_option',*(1e7*(4*max(s-80,0)/10000-.015) for s in [120,80,60]))
    record('com_future',*((s-75)*1000 for s in (82,75,68)))
    record('muni_fees',*(1e8*bp/10000 for bp in (55,45,70)))
    record('deposit',5e6*.05*90/360,None,None)
    record('cost_of_funds',*(4.50+(35+change+20)/100 for change in (0,-15,75)))
    return values

def reconcile(data,rows):
    targets=expected()
    observed={}
    generated={r['id'] for r in rows if r['ref'].get('builderExample')}
    for key,row in data.items():
        if key in generated:continue
        for j,txt in enumerate(row['amounts']):
            if not re.search('[0-9]',txt):continue
            number=txt.replace('−','-').replace('$','').replace(',','')
            value=float(re.match(r'[-+]?\d+(?:\.\d+)?',number)[0])
            observed[key,j]=value*(1e6 if 'mm' in txt else 1e3 if 'k' in txt else 1)
    assert targets.keys()==observed.keys(),set(targets)^set(observed)
    for ref,amt in targets.items():
        assert abs(observed[ref]-amt)<1e-5,(ref,observed[ref],amt)
    print('Library numeric outcomes',len(targets),'+',len(generated)*3,'linked example amounts')
