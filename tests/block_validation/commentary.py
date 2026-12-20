"""Editorial expectations and independently computed assertions for browser text."""
from benchmark import BOOKS, BOUNDS, legs, benchmark, option
import math, re

# A required concept in the chart guide and the financial interpretation
# checked for the default configuration. These are not read from site copy.
readings={}
def add(ids,concept,note):
    for i in ids.split():
        assert i not in readings
        readings[i]=(concept,note)
add('eqd_long_call','worthless','The $100 call needs $103.50 to recover its $3.50 premium. The separate reference has a $6 premium.')
add('eqd_long_put','fall','A decline to $96.75 covers the premium. The gain stops at zero stock price.')
add('eqd_covered_call','ceiling','Shares offset the written call above $105. The covered position still has stock downside.')
add('eqd_protective_put','flat','Below $95 the purchased put offsets the stock loss. The floor includes the premium.')
add('eqd_bull_call_spread','rises','The purchased call gains between $95 and $105. The sold call caps that gain.')
add('eqd_bear_put_spread','left','A decline through the two strikes helps the spread only until $95.')
add('eqd_butterfly','peak','The two middle calls put the maximum at $100. Both wings lose the $130 debit.')
add('eqd_condor','plateau','Four calls give a flat $205 peak and two $295 losses at the outer strikes.')
add('eqd_iron_condor','flat top','The $210 credit is retained from $95 through $105. Each wing limits expiry loss to $290.')
add('eqd_put_spread_collar','cushion','The put spread offsets only $5 of downside. Losses resume below $90. The short call caps the upside.')
add('eqd_autocall','earlier call','An early call ends coupon accrual. Maturity losses apply only to surviving notes.')
add('eqd_forward','agreed price','Each $1 above the delivery price benefits the buyer by the number of shares.')
add('eqd_trs','financing','The receiver gets dividends and price change once, then pays funding. A negative return increases the obligation.')
add('eqd_amort_strike_fwd','scheduled date','The declining strike lowers the price owed at subsequent delivery dates.')
add('eqd_accr_strike_fwd','higher strike','Increasing the delivery strike reduces the buyer’s gain for the same stock price.')
add('eqd_asian','average','Both closes have equal weight. A move in the final observation changes the average by half as much.')
add('eqd_asr','shares','The budget divided by the weighted share price sets the final share count. A negative adjustment means excess delivery.')
add('eqd_fwd_start_option','sets the strike','The start price sets the strike before the expiry test. The premium is still payable.')
add('eqd_cliquet','each quarter','Each quarter is clipped individually. The annual floor applies before the premium.')
add('eqd_var_contingent','strictly below','An observation exactly on the stated barrier leaves the exchange inactive.')
add('eqd_volatility_swap','volatility','Each additional volatility point has a constant monetary value.')
add('eqd_variance_swap','square','The exchange uses the difference of squares. Doubling volatility quadruples its square.')
add('eqd_bespoke_option','activation','The interim test gates a capped call. A failed test still costs the premium.')
add('eqd_conditional_var','put strike','Only an in-the-money put activates the variance exchange. Equality fails the test.')
add('eqd_deposit_strategy','base interest','A falling index leaves only base interest if the bank pays. The income excludes principal.')
add('eqd_barrier','barrier','A touch at either observed close counts. A move between observations can be missed.')
add('eqd_calendar_spread','time value','The short option settles at the first expiry. The later option still depends on implied volatility.')
add('eqd_lookback','highest or lowest','Only the two stated closes can set the best price. Continuous extrema are excluded.')
add('fra','fixing','The advance payment discounts the rate difference over the selected number of days.')
add('irs_vanilla','fixed','The fixed payer receives a positive coupon when the fixing exceeds the fixed rate.')
add('irs_average','average','Two equal observation windows give the arithmetic mean, then the day fraction scales payment.')
add('irs_swap_spread','signed','An adjustment of minus 25 bp cancels a 25 bp market gap in the library example.')
add('irs_callable','terminate','Termination removes later payments. The comparison includes the chosen exit charge.')
add('irs_arrears','end-of-period','The final rate determines interest for the period that just ended.')
add('irs_ois','overnight','Compounding daily rates differs from applying their average as simple interest.')
add('irs_ois_onshore','compounded','Repeated rates compound in two windows. The output is local cash with a simplified calendar.')
add('treasury_lock mmd_rate_lock','benchmark|yield','The borrower receives when yields rise. Position DV01 already includes size. A 40 bp rise at $35,000 per bp gives $1.4 million.')
add('irs_zero_coupon','compounded','The fixed interest bill compounds. The chart totals receipts across dates without discounting.')
add('irs_onshore','local','The fixed payer receives the local rate difference scaled to one accrual period.')
add('cap_floor','upper strike','Selecting a cap or floor changes the active strike and the side that pays.')
add('collar','hedge alone','Only the hedge is plotted. Selling the floor produces a payment due below the lower strike.')
add('cap_floor_straddle','floor','A fixing at the common strike loses the premium. Both sides can generate exercise value.')
add('cap_floor_spread','gap','Both purchased and sold options pay beyond the far strike, limiting the benefit to the strike gap.')
add('irs_swaption','payer','A payer benefits from a higher swap rate. The annuity scales the gap to exercise cash.')
add('swaption_european','exercise date','One exercise date matters. Positive exercise value can be smaller than the premium.')
add('swaption_bermudan','chosen date','Only the chosen exercise opportunity enters the example. No perfect foresight or optimal stopping is assumed.')
add('swaption_straddle','common strike','The holder can benefit from either direction. Absolute rate difference is converted to money before deducting premium.')
add('xccy_mtm','resets','The foreign principal resets inversely to FX. The translated interest stays flat, while the required balance changes.')
add('xccy_non_mtm','translate','Fixed foreign principal leaves the translated coupon exposed to FX.')
add('xccy_swap_spread','spread','Both rates use the same units. The signed spread changes the zero-payment level.')
add('xccy_non_mtm_onshore','currency','The payment is in currency A. The foreign coupon is translated once.')
add('xccy_nd','fixing','The fixing determines the dollar settlement. The dollar interest charge is deducted separately.')
add('irs_basis_swap','both rates','Equal shifts leave the rate gap unchanged. A move in one reference changes the payment.')
add('irs_cms','long-term','The long fixing is received against the short rate. Equal shifts leave the net coupon unchanged.')
add('irs_cms_spread_option','contract order','Only the positive gap above the strike is paid on the stated accrual basis.')
add('irs_range_accrual','eligible','A full 90 eligible days gives one quarter of the annual coupon on the 360-day basis.')
add('inflation_swap','compounded','Compare the two compounded growth factors at the end of the term.')
add('inflation_cap_floor','covered side|cumulative','Only the elected side of the cumulative gap pays. The premium remains due.')
add('fx_spot fx_spot_onshore','transfer fee','The amount is the purchase cost including a flat fee. A higher cost is unfavorable to the buyer.')
add('fx_outright_forward fx_outright_onshore','locked|agreed','The held currency becomes more expensive as the quote rises. A favorable lock lowers purchase cost.')
add('fx_avg_rate_forward fx_avg_rate_option','average','Both observations enter the average. The forward is binding. The option can expire unused.')
add('fx_target_forward','earlier touch','A touch changes the purchase rate for the fixed amount. Identical final rates can give different costs.')
add('fx_forward_accumulator','first stop','The first touch cancels that purchase and all later ones, even after reversal.')
add('fx_swap fx_swap_onshore','far','The return exchange reverses the initial purchase. Net quote cash omits borrowing costs and the other currency.')
add('fx_time_option','timing','The chosen day changes remaining financing time while the purchase rate stays fixed.')
add('fx_risk_reversal','sold put','The sold put costs money below its strike. The purchased call helps above the higher strike.')
add('fx_straddle','common strike','A finish at the common strike loses the combined premium.')
add('fx_strangle','flat center','The flat central band loses both premiums. Only a sufficiently large move covers the cost.')
add('fx_one_touch','either observation','A touch at either observed date is sufficient. Selecting no-touch reverses the payment condition.')
add('fx_simple_barrier fx_double_barrier','barrier|boundaries','Check the monitored prices before exercise. Touching a boundary counts and can cancel the payout.')
add('fx_digital','equality','Equality pays only on the at-or-above side. Larger favorable moves give no extra payout.')
add('fx_vanilla','premium','A favorable exchange difference must recover the per-euro premium before there is a profit.')
add('fx_quanto','conversion','The fixed conversion multiplier applies to the exercise amount only. This is a simplified settlement.')
add('fx_nd_option fx_nd_option_onshore','fixing','Exercise uses a favorable fixing difference. Dollar settlement divides by the fixing. Local settlement does not.')
add('ndf ndf_onshore','fixing','Both gains and losses settle. The USD conversion uses the fixing, while the local difference is already in local units.')
add('ndf_fx_swap ndf_fx_swap_onshore','near|both local dates','The two trades have opposite orientations. Their payments can have the same sign.')
add('cds_single','recovery','A qualifying default triggers protection on the unrecovered balance. No default leaves the fee.')
add('cds_index','surviving|future premium','Five equal names are modeled. Each default removes one fifth of the starting balance.')
add('cds_index_option credit_spread_option','strike','The annuity converts spread points to cash. Deduct the premium after conversion.')
add('rpa','fixed','The illustrated fixed payer receives the floating rate less the fixed rate over one period.')
add('trs','financing','A positive bond coupon alone may not cover depreciation and financing.')
add('cds_tranche','layer','Protection starts above attachment and stops growing at detachment. The annual fee is on layer principal.')
add('cds_bespoke_basket','weights','The larger designated name defaults first. The remaining four share the balance equally.')
add('cds_first_to_default','first','Only the first qualifying default pays. More defaults do not increase this payoff.')
add('cds_nth_to_default','trigger','The default count must reach the trigger. Recovery changes payment size and later defaults add nothing.')
add('cds_loan','loan balance','Only outstanding principal determines the assumed annual fee and the loss after recovery.')
add('credit_recovery_swap','realized recovery','The receiver benefits from higher recovery only after the credit event.')
add('credit_linked_note','principal','The investor receives a coupon but bears the loss of principal after default.')
add('synthetic_cdo','upper boundary','The investor earns the coupon and absorbs the loss within the layer. Its sign reverses the protection purchase.')
add('credit_asset_swap','bond coupon','The bond coupon offsets the fixed swap payment. The remaining interest is floating plus spread.')
add('com_future','long futures','Daily variation sums to the entry-to-settlement change. Interim margin needs remain outside the total.')
add('com_trs','financing','The contract receives index total return and pays financing. A commodity spot quote alone is insufficient.')
add('com_forward','delivery price','The buyer gains above the agreed price. The seller gains below it.')
add('com_swap','receiving floating','The floating receiver benefits when the period average exceeds the fixed price.')
add('com_option','volume','The favorable move times barrels is reduced by premium on the same quantity.')
add('com_collar','physical','Physical sale proceeds flatten outside both strikes before production costs.')
add('com_three_way_collar','exposure resumes','Below the lower sold put the producer loses another dollar per barrel for each dollar decline.')
add('com_crack_spread','crude','The three-barrel calculation converts two gasoline barrels and one distillate barrel at 42 gallons each.')
add('com_crush_spread','meal','One bushel yields 44 lb of meal and 11 lb of oil here. Convert the short-ton quote before adding products.')
add('com_calendar_spread','sold month','The model compares the near-minus-far gap with the initial gap, not either outright price.')
add('com_basis_swap','benchmark','The local price less the benchmark is measured against the contracted gap.')
add('com_asian_option','average','Two oil observations set the average before the option test. The premium applies to every barrel.')
add('com_swing_option','volume','The minimum is already committed. Demand, the maximum and remaining allowance limit additional purchases.')
add('com_weather_derivative','trigger','Only excess degree days on the chosen side count. The contract limits the payment before premium.')
add('muni_trs','financing','A municipal bond coupon is only part of total return. A negative return and financing both cost the receiver.')
add('mmd_trs','benchmark','A hypothetical return is supplied directly. A municipal yield by itself cannot give bond total return.')
add('muni_fees','issue size','At 55 bp a $100 million issue costs $550,000. No separate underwriting fee is assumed.')
add('deposit','interest','The chart excludes principal. At 5% over 90 days on ACT/360, $5 million earns $62,500.')
add('interaffiliate_loan','quarters','The borrower owes the quarterly base interest plus the transfer spread on unchanged principal.')
add('cost_of_funds','funding','Subtract the base rate and two add-ons before interpreting the remaining margin. Other expenses can still erase it.')

def inspect(r,view,ref,printed,expect):
    i=r['id']
    book=i in BOOKS
    props=view['start']
    expect(all(len(text)>17 for text in view['story']),'missing what, when, risk or assumption')
    expect(re.search(readings[i][0],props['chart'],re.I),'chart concept missing')
    expect('undefined' not in str(view['story']) and 'NaN' not in str(view),'broken text')
    expect('gold' in view['other']['axes'].lower(),'2D explanation')
    expected_mode='crosshair' if view['mode']=='Scenario map' else 'height'
    expect(expected_mode in props['axes'].lower(),'wide explanation')
    t=[24,4] if book else [q['value'] for q in r['spec']['terms']]
    if i in ('eqd_conditional_var','eqd_var_contingent'):
        expect(r['spec']['y']['unit']=='%' and '%' in r['spec']['terms'][2]['label'] and '100%' in view['story'][-1],'normalized index')
    if book:
        a,b,roots=BOUNDS[i]
        cash,high,low,be=props['metrics']
        printed(cash,-sum(q*z for _,q,_,z in BOOKS[i]))
        printed(low,a)
        if b is None:expect(high=='Unbounded','missing unbounded warning')
        else:printed(high,b)
        for price,label in zip(roots,be.split(' · '),strict=True):printed(label,price)
        printed(view['story'][3],-a)
    else:
        expect(props['metrics'][-1]==r['spec']['unit'],'unit')
        for k in ['x','y']:
            expect(r['spec'][k]['label'].lower() in props['axes'].lower(),'wrong axis',k)
        for x in [view['other'],*view['cases']]:
            expect(r['spec']['x']['label'].lower() in x['axes'].lower(),'2D axis')
    for j,ui in enumerate([props,*view['cases'],*view['variants']]):
        terms=t.copy()
        if 'term' in ui:terms[ui['term']]=1
        x,y=ui['x'],ui['y']
        expected=benchmark(i,x,y,terms)
        printed(ui['answer'],expected)
        if 'button' in ui:
            printed(ui['button'],expected)
            expect([x,y]==r['examples'][j-1][:2],'example inputs')
        expect(ui['answer'] in ui['aria'] or ui['answer'] in ui['aria'].replace('-','−'),'accessible result')
        note=ui['outcome']
        expect(len(note)>15 and len(ui['delta'])>12,'empty explanation')
        if book:
            printed(ui['total'],benchmark(i,x,0,terms))
            expect(('gain of' if expected>0 else 'loss of') in note,'P&L direction')
            expect(f'${abs(expected):,.2f}' in note,'P&L amount')
            for leg,row in zip(legs(i,x,y),ui['ledger'],strict=True):printed(row[-1],leg)
            continue
        printed(ui['total'],expected)
        start=benchmark(i,props['x'],props['y'],terms)
        for text,number in zip(ui['metrics'],[expected,start,expected-start]):printed(text,number)
        if abs(expected-start)>.005:
            expect(('higher' if expected>start else 'lower')+' than the starting case' in ui['delta'],'narrative direction')
            printed(ui['delta'],abs(expected-start))
        if r['spec'].get('cost'):expect('greater cost' in ui['delta'],'cost orientation')
        for col,amt in [(-1,expected),(-2,start)]:
            from check_browser import n
            expect(abs(sum(n(line[col]) for line in ui['ledger'])-amt)<.005001*len(ui['ledger']),'visible components')
        # Independently recompute the state, numeric qualifier or branch in the sentence.
        def says(s):expect(s.lower() in note.lower(),'narrative',s,note)
        a=terms[0]
        if i=='eqd_autocall':
            values=[y,terms[1],x]
            last=0 if y>=100 else 1 if values[1]>=100 else 2
            says(str(sum(v>=terms[3] for v in values[:last+1]))+' coupon')
            says('Called in year '+str(last+1) if last<2 else 'final close' if x<terms[-1] else 'principal intact')
        elif i=='eqd_forward':says('below the market' if x>y else 'neither side owes' if x==y else 'more than')
        elif i in ('eqd_trs','com_trs','muni_trs','mmd_trs','trs'):
            says(f'{y+terms[1]/100:.2f}%')
            says('falls short' if expected<0 else 'covers')
        elif i in ('eqd_amort_strike_fwd','eqd_accr_strike_fwd'):says(f'${x-expected/terms[2]:.2f}')
        elif i=='eqd_asian':says(f'${(x+y)/2:.2f}')
        elif i=='eqd_asr':says('exceeded' if expected<0 else 'extra shares')
        elif i=='eqd_fwd_start_option':says(f'${a*y/100:.2f}')
        elif i=='eqd_cliquet':
            for rate in [y,*terms[1:3],x]:says(f'{min(terms[4],max(rate,terms[3])):.2f}%')
        elif i in ('eqd_volatility_swap','eqd_variance_swap'):says(f'{x:.2f}% against {y:.2f}%')
        elif i in ('eqd_conditional_var','eqd_var_contingent'):says('trigger was met' if y<terms[-1] else 'trigger was not met')
        elif i=='eqd_bespoke_option':says('passed' if y>=terms[1] else 'failed')
        elif i=='eqd_deposit_strategy':says(f'{max(0,x)*y/100:.2f}%')
        elif i=='eqd_barrier':
            hit=min(x,y)<=terms[1]
            says('barrier touched' if hit else 'no observed touch')
            if hit!=bool(terms[4]):says('knock-out ended' if hit else 'never activated')
            elif option(x,a,terms[5]):says(f'${option(x,a,terms[5]):.2f} per share')
            else:says('put needs a price below' if terms[5] else 'call needs a price above')
        elif i=='eqd_calendar_spread':says(f'${option(x,a,terms[6],terms[1],y,terms[4]):.2f}')
        elif i=='eqd_lookback':says(f'${(min if terms[3] else max)(x,y):.2f}')
        elif i=='fra':says(f'{(x-terms[1])*100:.1f} basis points')
        elif i in ('irs_arrears','irs_vanilla','irs_onshore','rpa'):says('floating receipt exceeds' if expected>0 else 'fixed payment exceeds' if expected<0 else 'cancel')
        elif i in ('irs_average','irs_ois','irs_ois_onshore'):says(f'{expected/a*100+terms[1]*terms[2]/180:.4f}%')
        elif i in ('irs_swap_spread','irs_basis_swap','irs_cms','xccy_swap_spread'):says(f'{100*(x-y)+terms[1]:.1f} basis points')
        elif i=='irs_callable':says('ends now' if terms[2] else 'continuing')
        elif i in ('treasury_lock','mmd_rate_lock'):says(f'{(x-a)*100:.1f} basis points')
        elif i=='irs_zero_coupon':says(f'{y} years')
        elif i in ('cap_floor','collar','cap_floor_straddle','cap_floor_spread'):
            gross=expected+terms[1]
            says('adds cash' if gross>.00001 else 'sold floor' if gross<-.00001 else 'no net payment')
        elif i.startswith('swaption_') or i=='irs_swaption':
            rate=y if i=='swaption_bermudan' and not terms[4] else x
            says(f'{rate:.2f}%')
            if expected==-terms[2]:says('no exercise payment')
            else:says('exceeds the premium' if expected>0 else 'falls short' if expected<0 else 'exactly covers')
        elif i.startswith('xccy_') and i!='xccy_nd':says(f'{a/x if i=="xccy_mtm" else terms[1]:.2f}')
        elif i=='xccy_nd':says(f'{x:.3f} local')
        elif i=='irs_cms_spread_option':says(f'{100*(x-y):.1f} bp')
        elif i=='irs_range_accrual':says(f'{100*x/90:.2f}%')
        elif i.startswith('inflation_'):says(f'{100*((1+x/100)**y-1):.2f}%')
        elif i.startswith('fx_spot'):says(f'{x:.4f}')
        elif i.startswith('fx_outright'):says('saves' if x>y else 'above' if x<y else 'agree')
        elif i.startswith('fx_avg_rate'):says(f'{(x+y)/2:.4f}')
        elif i=='fx_target_forward':says('barrier was hit' if min(x,y)<=terms[3] else 'barrier held')
        elif i=='fx_forward_accumulator':
            obs=[y,terms[3],x]
            says(f'{next((p for p,v in enumerate(obs) if v>=terms[2]),3)} of 3')
        elif i.startswith('fx_swap'):says(f'{x-y:.4f}')
        elif i=='fx_time_option':says(f'{30-y} days')
        elif i in ('fx_strangle','fx_straddle','fx_risk_reversal','fx_vanilla','fx_quanto'):
            k=terms[1]
            if i in ('fx_vanilla','fx_quanto'):says('has exercise value' if option(x,k,terms[2]) else 'expires unused')
            else:says('the call pays' if x>(k if i=='fx_straddle' else terms[2]) else ('liability' if i=='fx_risk_reversal' else 'put pays') if x<k else 'no exercise value')
        elif i=='fx_one_touch':says('pays the fixed' if (max(x,y)>=a)!=bool(terms[3]) else 'premium is lost')
        elif i in ('fx_simple_barrier','fx_double_barrier'):
            hit=max(x,y)>=terms[2] or (len(terms)>6 and min(x,y)<=terms[6])
            says('eligible' if hit==bool(terms[4]) else 'cancels')
        elif i=='fx_digital':says('qualified' if (x<y)==bool(terms[2]) else 'missed')
        elif i.startswith('ndf_fx_swap'):says('near leg sells dollars')
        elif i in ('ndf','ndf_onshore','fx_nd_option','fx_nd_option_onshore'):
            says('local currency' if i.endswith('onshore') else 'dollar settlement')
            says('above' if x>y else 'below' if x<y else 'equals')
        elif i in ('cds_single','cds_loan','credit_linked_note'):says('no qualifying' if terms[1] else f'{100-x:.2f}%')
        elif i in ('cds_index','cds_bespoke_basket'):
            weight=20*x if i=='cds_index' else 0 if not x else terms[2]+(100-terms[2])*(x-1)/4
            says(f'{weight:.2f}%')
        elif i in ('credit_spread_option','cds_index_option'):says(f'{option(x,y,terms[3]):.1f} bp')
        elif i in ('cds_first_to_default','cds_nth_to_default'):says('event occurred' if x>=(1 if len(terms)==2 else terms[2]) else 'not been reached')
        elif i in ('cds_tranche','synthetic_cdo'):says(f'{min(100,max(0,100*(x-y)/terms[1])):.2f}%')
        elif i=='credit_recovery_swap':says('no credit event' if terms[1] else f'{x-y:.2f} percentage')
        elif i=='credit_asset_swap':says(f'{x+y/100:.2f}%')
        elif i in ('com_future','com_forward','com_swap'):says('loses' if expected<0 else 'receives' if expected>0 else 'no payment')
        elif i in ('com_option','com_asian_option'):says(f'${x if i=="com_option" else (x+y)/2:.2f}')
        elif i in ('com_collar','com_three_way_collar'):says(f'${expected/y:.2f}')
        elif i=='com_crack_spread':says(f'${expected/3/terms[1]:.2f}')
        elif i=='com_crush_spread':says(f'${expected/terms[1]+x:.2f}')
        elif i in ('com_calendar_spread','com_basis_swap'):says(f'${x-y:.2f}')
        elif i=='com_swing_option':says(f'{min(y,terms[2],terms[3])-terms[1] if x>a else 0} extra')
        elif i=='com_weather_derivative':says(f'{int(option(x,y,terms[3]))} degree days')
        elif i=='muni_fees':says(f'{sum(terms)+y:.1f} bp')
        elif i=='deposit':says(f'${a+expected:.2f}')
        elif i=='interaffiliate_loan':says(f'{x+terms[1]/100:.2f}%')
        elif i=='cost_of_funds':says(f'{expected*10000/a:.1f} bp')
        else:raise ValueError('missing commentary rule '+i)
    return 1+len(view['cases'])+len(view['variants'])
