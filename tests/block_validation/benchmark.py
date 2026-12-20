"""Independent cash-flow calculations for the 120 educational examples.

Only Python standard-library arithmetic. No website code or derived values.
Inputs are in display units. The 10 option books below are independently
specified to catch wrong trades, premiums and multipliers as well as prices.
"""
from math import exp, log, sqrt, erfc, fsum, expm1, log1p

# Signed shares, strike (zero means stock), paid/received per share.
BOOKS = {
    'eqd_long_call': [('C',100,100,3.50)],
    'eqd_long_put': [('P',100,100,3.25)],
    'eqd_covered_call': [('S',100,0,100),('C',-100,105,1.75)],
    'eqd_protective_put': [('S',100,0,100),('P',100,95,1.55)],
    'eqd_bull_call_spread': [('C',100,95,6.55),('C',-100,105,1.75)],
    'eqd_bear_put_spread': [('P',100,105,6.25),('P',-100,95,1.55)],
    'eqd_butterfly': [('C',100,95,6.55),('C',-200,100,3.50),('C',100,105,1.75)],
    'eqd_condor': [('C',100,90,10.60),('C',-100,95,6.55),('C',-100,105,1.75),('C',100,110,.65)],
    'eqd_iron_condor': [('P',100,90,.55),('P',-100,95,1.55),('C',-100,105,1.75),('C',100,110,.65)],
    'eqd_put_spread_collar': [('S',100,0,100),('P',100,95,1.55),('P',-100,90,.55),('C',-100,105,1.75)]
}
# Exact expiry bounds and break-even prices from piecewise trade diagrams.
BOUNDS = {
    'eqd_long_call':(-350,None,[103.50]), 'eqd_long_put':(-325,9675,[96.75]),
    'eqd_covered_call':(-9825,675,[98.25]), 'eqd_protective_put':(-655,None,[101.55]),
    'eqd_bull_call_spread':(-480,520,[99.80]), 'eqd_bear_put_spread':(-470,530,[100.30]),
    'eqd_butterfly':(-130,370,[96.30,103.70]), 'eqd_condor':(-295,205,[92.95,107.05]),
    'eqd_iron_condor':(-290,210,[92.90,107.10]),'eqd_put_spread_collar':(-9425,575,[99.25])
}
def positive(x):
    return max(x,0)

def option(price,strike,put=False,days=0,iv=24,rate=4):
    """Discounted forward representation, with normal tails from libm."""
    direction = -1 if put else 1
    pv = exp(-rate * days / 36500)
    fwd = price / pv
    if not days or not price:
        return pv * positive(direction*(fwd-strike))
    sigma = iv/100*sqrt(days/365)
    d = log(fwd/strike)/sigma
    n = lambda v: erfc(-direction*v/sqrt(2))/2
    return pv*direction*(fwd*n(d+sigma/2)-strike*n(d-sigma/2))

def legs(key,x,days,iv=24,rate=4):
    return [q*((x if kind=='S' else option(x,k,kind=='P',days,iv,rate))-entry)
            for kind,q,k,entry in BOOKS[key]]

def benchmark(i,x,y,t=()):
    """Independent expected amount. x, y follow the two labeled controls."""
    if i in BOOKS:
        return fsum(legs(i,x,y,*t))
    a,*rest=t
    if i=='eqd_autocall':
        year2,coupon,floor,barrier=rest
        interest=0
        for level in (y,year2,x):
            if level>=floor: interest+=coupon
            if level>=100: return interest*a/100
        return (interest+(x-100 if x<barrier else 0))*a/100
    if i=='eqd_forward': return (x-y)*a
    if i in ('eqd_trs','com_trs','muni_trs','mmd_trs','trs','cost_of_funds'):
        return a*(100*x-100*y-sum(rest))/10000
    if i in ('eqd_amort_strike_fwd','eqd_accr_strike_fwd'):
        annual,qty=rest
        return qty*(x-a+(1 if i=='eqd_amort_strike_fwd' else -1)*annual*y/4)
    if i in ('eqd_asian','eqd_lookback','eqd_fwd_start_option'):
        cost,qty,put=rest
        if i=='eqd_asian': v=option((x+y)/2,a,put)
        elif i=='eqd_lookback': v=max(option(s,a,put) for s in (x,y))
        else: v=option(x,a*y/100,put)
        return (v-cost)*qty
    if i=='eqd_asr':
        initially,w=rest
        return a/(x+(y-x)*w/100)-initially
    if i=='eqd_cliquet':
        q2,q3,floor,cap,fee=rest
        return a*positive(fsum(sorted([floor,v,cap])[1] for v in [x,y,q2,q3]))/100-fee
    if i=='eqd_volatility_swap': return a*(x-y)
    if i in ('eqd_var_contingent','eqd_conditional_var','eqd_variance_swap'):
        if rest and y>=rest[1]: return 0
        k=rest[0] if rest else y
        return a*(x-k)*(x+k)
    if i=='eqd_bespoke_option':
        barrier,cap,fee,qty=rest
        return qty*((option(x,a)-option(x,a+cap) if y>=barrier else 0)-fee)
    if i=='eqd_deposit_strategy': return a*(rest[0]/100+positive(x)*y/10000)
    if i=='eqd_barrier':
        floor,fee,qty,knock_in,put=rest
        alive=(x>floor and y>floor) != bool(knock_in)
        return qty*((option(x,a,put) if alive else 0)-fee)
    if i=='eqd_calendar_spread':
        days,long_cost,short_income,rate,count,put=rest
        return 100*count*fsum([option(x,a,put,days,y,rate),-option(x,a,put),short_income,-long_cost])
    if i=='fra': return a*(x-rest[0])/(36000/y+x)
    if i in ('irs_vanilla','irs_arrears','irs_onshore','rpa'): return a*y*(x-rest[0])/36000
    if i in ('irs_average','irs_ois','irs_ois_onshore'):
        fixed,d=rest
        earned = (x+y)*d/36000 if i=='irs_average' else expm1(d*(log1p(x/36000)+log1p(y/36000)))
        return a*(earned-fixed*d/18000)
    if i in ('irs_swap_spread','xccy_swap_spread','irs_basis_swap','irs_cms'):
        bp,days=rest
        return a*days/360*((x-y)/100+bp/10000)
    if i=='irs_callable':
        fixed,end,fee=rest
        return -fee if end else a*y*(x-fixed)/100
    if i in ('treasury_lock','mmd_rate_lock'): return (x-a)*100*y
    if i=='irs_zero_coupon': return a*(x*y/100-expm1(y*log1p(rest[0]/100)))
    if i in ('cap_floor','collar','cap_floor_straddle','cap_floor_spread'):
        fee,low,*extra=rest
        if i=='cap_floor_straddle': gap=abs(x-low)
        else:
            high=extra[0]
            if i=='collar': gap=x-sorted([low,x,high])[1]
            if i=='cap_floor': gap=positive(low-x if extra[1] else x-high)
            if i=='cap_floor_spread': gap=min(high-low,positive(high-x if extra[1] else x-low))
        return a*y*gap/36000-fee
    if i in ('irs_swaption','swaption_european','swaption_bermudan','swaption_straddle'):
        strike,cost,*flags=rest
        if i=='swaption_bermudan':
            exercise=x if flags[1] else y
            y=flags[2]
        else: exercise=x
        gap=abs(exercise-strike) if not flags else option(exercise,strike,flags[0])
        return gap*a*y/100-cost
    if i in ('xccy_mtm','xccy_non_mtm','xccy_non_mtm_onshore'):
        foreign,fixed,days=rest
        return (y*(a if i=='xccy_mtm' else foreign*x)-a*fixed)*days/36000
    if i=='xccy_nd':
        k,d=rest
        return a*(1-k/x-y*d/36000)
    if i=='irs_cms_spread_option':
        spread,cost,d=rest
        return a*d*positive((x-y)-spread/100)/36000-cost
    if i=='irs_range_accrual': return a*x*y/36000
    if i in ('inflation_swap','inflation_cap_floor'):
        fixed,*flags=rest
        gap=expm1(log1p(x/100)*y)-expm1(log1p(fixed/100)*y)
        if not flags: return a*gap
        return positive(-gap if flags[0] else gap)*a-flags[1]
    if i in ('fx_spot','fx_spot_onshore'): return x*y+a
    if i in ('fx_outright_forward','fx_outright_onshore','fx_swap','fx_swap_onshore'): return (x-y)*a
    if i in ('ndf','ndf_onshore','ndf_fx_swap','ndf_fx_swap_onshore','fx_nd_option','fx_nd_option_onshore'):
        settlement=lambda spot,k:a*(spot-k) if i.endswith('onshore') else a*(1-k/spot)
        if 'swap' in i: return settlement(x,rest[1])-settlement(y,rest[0])
        if 'option' in i: return positive(settlement(x,y)*(-1 if rest[1] else 1))-rest[0]
        return settlement(x,y)
    if i in ('fx_avg_rate_option','fx_avg_rate_forward'):
        diff=(x+y)/2-rest[0]
        if len(rest)==1: return a*diff
        return a*(positive(diff*(-1 if rest[2] else 1))-rest[1])
    if i=='fx_target_forward':
        k,worse,low=rest
        return a*(x-(k if x>low and y>low else worse))
    if i=='fx_forward_accumulator':
        rate,stop,middle=rest
        obs=[y,middle,x]
        end=next((j for j,v in enumerate(obs) if v>=stop),3)
        return a*fsum(v-rate for v in obs[:end])
    if i=='fx_time_option':
        strike,rate=rest
        return a*(x-strike)*(1+(30-y)*rate/36000)
    if i in ('fx_risk_reversal','fx_strangle','fx_straddle','fx_vanilla','fx_quanto'):
        k=rest[0]
        if i=='fx_straddle': gross=abs(x-k)
        elif i in ('fx_strangle','fx_risk_reversal'):
            gross=positive(x-rest[1])+positive(k-x)*(-1 if i=='fx_risk_reversal' else 1)
        else: gross=option(x,k,rest[1])*(rest[2] if i=='fx_quanto' else 1)
        return (gross-y)*a
    if i=='fx_one_touch':
        payout,cost,no_touch=rest
        untouched=x<a and y<a
        return (payout if untouched==bool(no_touch) else 0)-cost
    if i in ('fx_simple_barrier','fx_double_barrier'):
        k,h,fee,knock_in,put,*lower=rest
        alive=all((lower or [0])[0]<v<h for v in (x,y))
        return (a*option(x,k,put) if alive!=bool(knock_in) else 0)-fee
    if i=='fx_digital':
        cost,below=rest
        return a*int((x<y)==bool(below))-cost
    if i in ('cds_single','cds_loan','credit_linked_note'):
        no_default,*balance=rest
        loss=0 if no_default else (100-x)*100
        return a*(balance or [100])[0]*(loss-y)/1e6*(-1 if i=='credit_linked_note' else 1)
    if i in ('cds_index','cds_bespoke_basket','cds_first_to_default','cds_nth_to_default'):
        fee,*choice=rest
        if i=='cds_index': weights=[.2]*5
        elif i=='cds_bespoke_basket': weights=[choice[0]/100]+[(100-choice[0])/400]*4
        else: weights=[int(j==(choice or [1])[0]) for j in range(1,6)]
        return a*(sum(weights[:int(x)])*(100-y)/100-fee/10000)
    if i in ('cds_tranche','synthetic_cdo'):
        width,charge=rest
        above=positive(x-y)-positive(x-y-width)
        return a*(above/100-width*charge/1e6)*(1 if i=='cds_tranche' else -1)
    if i in ('cds_index_option','credit_spread_option'):
        years,fee,tight=rest
        return a*years*option(x,y,tight)/10000-fee
    if i=='credit_recovery_swap': return 0 if rest[0] else a*(x-y)/100
    if i=='credit_asset_swap': return a*(x+y/100)/100
    if i in ('com_future','com_forward','com_swap'): return a*(y-x if rest[0] else x-y)
    if i in ('com_option','com_asian_option'):
        cost,put,*strike=rest
        return a*(option((x+y)/2 if strike else x,(strike or [y])[0],put)-cost)
    if i in ('com_collar','com_three_way_collar'):
        cap,cost,*sold=rest
        return y*(sorted([a,x,cap])[1]-cost-positive((sold or [0])[0]-x))
    if i=='com_crack_spread': return 3*rest[0]*(14*(2*y+a)-x)
    if i=='com_crush_spread': return (y*.022+a*11-x)*rest[0]
    if i in ('com_calendar_spread','com_basis_swap'): return a*(x-y-rest[0])
    if i=='com_swing_option':
        low,high,available,fee=rest
        return positive(x-a)*min(positive(y-low),high-low,available-low)-fee
    if i=='com_weather_derivative':
        cap,cost,put=rest
        return min(cap,a*option(x,y,put))-cost
    if i=='muni_fees': return x*100*(y+a+rest[0])
    if i=='deposit': return a*x*y/36000
    if i=='interaffiliate_loan': return a*y*(x+rest[0]/100)/400
    raise KeyError(i)
