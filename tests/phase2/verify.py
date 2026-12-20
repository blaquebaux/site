"""Check JS output, Chrome drawing commands, signed amounts and narrative branches."""
from pathlib import Path
from decimal import Decimal
import argparse,json,math,subprocess,sys,gzip,re
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'block_validation'))
from check_browser import flat,surface,heatmap,printed,screen,n
from oracle import study,replay_tool
from statistics import NormalDist
from institutional import concepts as iii_concepts,valuation,ledger

def same(v,w):
    if isinstance(w,(str,bool)) or w is None:
        assert v==w,(v,w)
        return 0
    if isinstance(w,dict):
        assert set(v)==set(w),(set(v),set(w))
        return sum(same(v[k],val) for k,val in w.items())
    if isinstance(w,list):
        assert len(v)==len(w),(len(v),len(w))
        return sum(same(a,b) for a,b in zip(v,w))
    assert math.isclose(v,w,rel_tol=1e-11,abs_tol=1e-7),(v,w)
    return 1

def block_text(key,view,spec,t):
    x,y=view['x'],view['y']
    answer=study(key,x,y,t)
    base=study(key,spec['x']['value'],spec['y']['value'],t)
    for txt,number in zip(view['metrics'][:3],[answer,base,answer-base],strict=True):printed(txt,number)
    assert view['metrics'][3]=='USD' and view['answer'] in view['aria']
    for field in ['answer','total','button']:
        if field in view:printed(view[field],answer)
    for col,total in [(-1,answer),(-2,base)]:
        assert abs(math.fsum(n(row[col]) for row in view['ledger'])-total)<.005001*len(view['ledger'])
    if abs(answer-base)>.005:
        assert ('higher than' if answer>base else 'lower than') in view['delta']
    assert view['parent']==spec['parent']
    note=view['outcome']
    if key in iii_concepts:
        for col,u,v in [(-1,x,y),(-2,spec['x']['value'],spec['y']['value'])]:
            for line,amount in zip(view['ledger'],ledger(key,u,v,t),strict=True):
                printed(line[col],amount)
        printed(note,answer)
        assert ' net. ' in note and len(note)>35
        values=valuation(key,x,y,t)[1]
        amounts=re.findall(r'[+-]?\d+(?:\.\d+)?',note.split(' net. ')[1].replace('−','-').replace('$','').replace(',',''))
        for piece,v in zip(amounts,values,strict=True):printed(piece,v)
        if key=='delivery_choice':
            left,right,price,a,b=map(lambda v:Decimal(str(v)),(x,y,*t[:3]))
            assert ('Deliver A' if left-right<=price*(a-b) else 'Deliver B') in note
        if key=='reverse_convertible':assert ('Conversion applies' if x<t[1] else 'Principal survives') in note
        if key=='convertible_arb':assert ('Conversion wins' in note)==(x*t[1]>y)
        if key=='tranche_hedge':assert ('untouched' if values[0]<=3 else 'exhausted' if values[0]>=10 else 'absorbing') in note
    elif key=='wheel_cycle':
        k,p,h,c,d,count=t
        held=100*count if y<k else 0
        shares=held if x<=h else 0
        events=view['inventory']
        assert len(events)==4 and int(events[1][3])==held and int(events[-1][3])==shares
        printed(events[0][2],100*count*k)
        assert abs(math.fsum(n(e[1]) for e in events)+shares*x-answer)<.021
        assert ('No put assignment' if y>=k else 'still hold' if shares else 'transfers') in note
    elif key.startswith('double_'):
        assert ('short put costs' if x<t[0] else 'short call costs' if x>t[1] else 'expire without') in note
        assert f'with {t[3]} days left' in note
        printed(note.split('marked at ')[1],answer+100*t[-1]*(t[4]+max(0,t[0]-x,x-t[1])))
    elif key=='forward_straddle':
        printed(note,t[0]*y/100)
        assert ('worthless' if x==y*t[0]/100 else 'call pays' if x>y*t[0]/100 else 'put pays') in note
    elif key=='curve_fly':printed(note,x+t[2]*(1-t[1]/100))
    elif key.startswith('curve_'):
        assert (f'changes by {y-x} bp' if x!=y else 'is unchanged') in note
        printed(note.split('position by ')[1],(t[1]-t[0])*(1 if key=='curve_steepener' else -1))
    elif key=='hedged_equity':
        printed(note,t[0]*((1+x/100)*(1+y/100)-1))
        printed(note.split('contributes ')[1],t[0]*t[1]*(t[2]-y)/10000)
        printed(note.split('interaction is ')[1],t[0]*x*y/1e4)
    elif key not in ('spark','clean_spark'):
        printed(note,answer)
        assert ' net. ' in note and len(note)>43
        # Check all changing quantities in the narrative, independent of the net result.
        narrative=note.split(' net. ')[1]
        normals=NormalDist()
        values=[]
        if key=='dispersion':values=[x*x*(100-y)/200,225]
        elif key=='gamma_scalp':
            for spot,days in [(100,30),(x,29)]:
                vol=t[0]/100*math.sqrt(days/365)
                values.append(100*t[-1]*normals.cdf((math.log(spot/100)+vol*vol/2)/vol))
        elif key=='vol_arb':values=[(x+y)*(x-y)]
        elif key=='skew':values=[x-y]
        elif key=='term_vol':values=[math.hypot(x,y)/math.sqrt(2)]
        elif key=='vix_calendar':values=[y-x]
        elif key=='earnings_vol':values=[abs(x),y+t[-1]/(100*t[0])]
        elif key=='tail_hedge':values=[100*t[-1]*(t[0]-y)]
        elif key=='delta_book':values=[100*t[1]*math.erf(t[0]*math.sqrt(30/730)/200)]
        elif key=='swaption_calendar':
            if x:values=[t[0]*(normals.cdf(x/y*math.sqrt(365/90))-(x>0))]
            else:assert 'exercise boundary' in narrative
        elif key=='futures_hedge':values=[t[1]*t[2]-t[0]]
        elif key=='carry_basket':values=[(t[1]+t[2])*t[0]/800]
        elif key=='triangle':values=[x*t[1]]
        elif key=='clean_dark':values=[x-answer/t[3]]
        elif key=='intercommodity':values=[x-y,2]
        elif key=='perp_funding':values=[t[1],x*t[0]*t[1]/10000]
        elif key=='crypto_carry':values=[t[0]*t[1]*t[2]/36500]
        elif key=='crypto_vol':values=[answer+t[0]*t[1]+t[2]+t[3]]
        elif key in ('call_ladder','put_ladder'):
            side=1 if key=='call_ladder' else -1
            assert ('has been crossed' in note)==((x-100)*side>2*t[0])
            values=[100+2*side*t[0]]
        elif key=='capped_put_write':values=[answer-100*t[-1]*(t[0]-max(95-x,0))]
        elif key=='buy_write':values=[max(0,y-t[0])*100*t[-1]]
        elif key=='earnings_calendar':values=[t[1]**2,abs(x-100)]
        elif key in ('sector_hedge','beta_hedge'):values=[t[0]*t[2]/100*(1-t[3]*t[4]/10000 if key=='sector_hedge' else 1)]
        elif key=='equity_roll':values=[t[0]*x/400-y]
        elif key=='dividend_strip':values=[x-50,y-55]
        elif key=='grain_fly':values=[x-(y+t[0])/2]
        elif key=='power_hours':values=[t[0]*t[1]-(24-t[0])*t[2],1]
        else:raise KeyError(key)
        amounts=re.findall(r'[+-]?\d+(?:\.\d+)?',narrative.replace('−','-').replace('$','').replace(',',''))
        for piece,v in zip(amounts,values,strict=True):printed(piece,v)
    else:
        printed(note,x-answer/t[1])
        printed(note.split('margin is ')[1],answer/t[1])

def block_record(row,ui):
    key=row['id']
    spec=row['spec']
    t=[a['value'] for a in spec['terms']]
    err=0
    for x,y,terms,v,parts,events,endmark in row['tests']:
        expected=study(key,x,y,terms)
        if key in iii_concepts:
            same(parts,ledger(key,x,y,terms))
        err=max(err,abs(v-expected))
        for observed in [v,math.fsum(parts)]:
            assert math.isclose(observed,expected,rel_tol=1e-11,abs_tol=1e-5),(key,observed,expected)
        if events:
            assert key=='wheel_cycle'
            same(sum(e[1] for e in events)+endmark,expected)
            same(events[0][2],100*terms[0]*terms[-1])
            same(events[-1][3]*x,endmark)
    record=dict(id=key,name=spec['name'],cases=len(row['tests']),maxError=err,
                start=study(key,spec['x']['value'],spec['y']['value'],t),
                examples=[study(key,x,y,t) for x,y in spec['cases']])
    if ui:
        start=ui['start']
        concepts={'wheel_cycle':'ownership','double_calendar':'short strikes','double_diagonal':'near strikes',
                  'forward_straddle':'reset strike','curve_flattener':'dv01','curve_steepener':'dv01','curve_fly':'weighted wings',
                  'hedged_equity':'interaction','spark':'heat rate','clean_spark':'carbon'}
        concepts.update(dict(dispersion='correlation',gamma_scalp='intermediate',vol_arb='strike',skew='put volatility',term_vol='near volatility',vix_calendar='two points',earnings_vol='premiums',tail_hedge='strike',delta_book='curvature',swaption_calendar='strike',futures_hedge='residual',carry_basket='interest',triangle='cross',clean_dark='coal',intercommodity='corn',perp_funding='funding',crypto_carry='financing',crypto_vol='time value',call_ladder='extra short',put_ladder='extra short',capped_put_write='floor',buy_write='roll cost',earnings_calendar='time value',beta_hedge='sector',sector_hedge='tracking',equity_roll='dividend',dividend_strip='later',grain_fly='wings',power_hours='megawatt'))
        concepts.update(iii_concepts)
        assert concepts[key] in start['chart'].lower()
        assert all(len(v)>30 for v in ui['story'])
        assert 'gold' in ui['other']['axes'].lower() and ('crosshair' if key in ('wheel_cycle','reverse_convertible') else 'height') in start['axes'].lower()
        assert [[v['x'],v['y']] for v in ui['cases']]==spec['cases']
        for snap in [start,*ui['cases']]:block_text(key,snap,spec,t)
        points=flat(row,ui['other'],ui['flat'],study)+flat(row,ui['cases'][-1],ui['edited'],study)
        points+=(heatmap if key in ('wheel_cycle','reverse_convertible') else surface)(row,start,ui['wide'],study)
        record.update(chartChecks=points,commentary=4,view=ui['mode'],note=start['outcome'],risk=ui['story'][2])
    return record

def tool_ui(key,ui,expected,t):
    c=ui['trace']
    points=expected['path']
    assert all(len(v)>30 for v in ui['guide'])
    concepts={'walk':'test dates','members':'final payment','actions':'split','stale':'zero line','drift':'frozen','stress':'larger loss','vintage':'utc'}
    concepts.update(dict(regime='state',crowding='queue',dna='slopes',liquidity='impact',capital='collateral',interaction='turnover',calendar='paired',borrow='fees',rebalance='schedule',events='removed',placebo='peer',threshold='trade count',stops='stop',challenger='traded more',calibration='predicted',chain='fill',monitor='threshold'))
    concepts.update(cascade='sell assets',netting='group',valuation='formula',release='diverged')
    concepts.update(settlement='cutoff',prepayment='gap',dependence='exhausted')
    assert concepts[key] in ui['chart'].lower()
    stats=expected['stats']
    scales={'walk':[100,100,100,1],'vintage':[100,100,100,1],'members':[100,100,100,1],'actions':[100,100,100,1],'stale':[100,100,1,1]}
    for v,a,m in zip(ui['stats'],stats,scales.get(key,[1]*4),strict=True):
        if a is None:assert v in ('No breach','N/A')
        else:printed(v,a*m)
    focus=next(i for i,r in enumerate(expected['table']) if r[0]==t['probability']) if key=='dependence' else len(points)-1
    assert ui['focus'].startswith(points[focus]['label'])
    assert len(ui['cells'])==min(len(expected['table']),20)
    percent_cols={'walk':[5,6,7],'members':[2,3,4,5,6],'actions':[5,6],'vintage':[8,9]}
    for row,values in zip(ui['cells'],expected['table'][:20],strict=True):
        for j,(txt,v) in enumerate(zip(row,values,strict=True)):
            if isinstance(v,str) or v is None:assert txt==('N/A' if v is None else v)
            else:printed(txt,v*(100 if j in percent_cols.get(key,[]) else 1))
    text=ui['note']
    if key in ('walk','actions','members','vintage'):
        for v in stats[:2]:
            assert ('finishes flat' if abs(v)<1e-7 else ('loses ' if v<0 else 'gains ')+f'{abs(100*v):.2f}%') in text
        if abs(stats[2])>1e-7:assert ('above' if stats[2]>0 else 'below') in text
        if key=='walk':assert f'{stats[3]} dates' in text
        if key=='vintage':assert f'{stats[3]} of 6' in text
        if key=='members':assert f"{t['loss']}%" in text
        if key=='actions':assert f"{t['split']}-for-1" in text
    if key=='stale':assert f'longest lasted {stats[2]}' in text and f'{100*stats[1]:.2f}%' in text
    if key=='drift':assert ('still open' if expected['active'] else 'No alert is open') in text and f'{abs(stats[2]):.2f} bp' in text
    if key=='stress':assert ('No tested shock' if stats[0] is None else 'flat index' if stats[0]==0 else str(stats[0])+'% index decline') in text
    # Project the two independently calculated series into the measured viewport.
    values=[row[label] for row in points for label in ('a','b')]
    if key not in ('walk','actions','members','vintage'):values.append(0)
    if key not in ('walk','actions','members','vintage','stress','drift','stale'):
        assert len(text)>65
        amounts=re.findall(r'[+-]?\d+(?:\.\d+)?',text.replace('−','-').replace('$','').replace(',',''))
        assert len(amounts)>=2
        for piece,v in zip(amounts[:2],stats[:2],strict=True):printed(piece,v*(1000 if key=='crowding' else 1))
        if key=='settlement':
            assert ('Closeout on' in text)==(stats[3] is not None)
            if stats[3]:assert 'on '+points[-1]['label'] in text
            assert str(stats[2])+' whole lots' in text
        if key=='prepayment':
            assert ('No borrower' in text)==(stats[0]<.005)
            for num,value in zip(amounts[2:],stats[2:],strict=True):printed(num,value)
        if key=='dependence':
            assert ('undefined' in text)==(stats[3] is None)
            if stats[3] is not None:
                phrase='exhausted' if expected['table'][0][3]>=7000 else 'matches' if abs(stats[3]-t['hedge'])<.005 else 'too small' if stats[3]>t['hedge'] else 'larger'
                assert phrase in text
            printed(amounts[2],stats[2])
        if key=='cascade':
            assert ('covered every call' if stats[3] is None else 'on '+expected['table'][stats[3]-1][0]) in text
            assert ('still owed' in text)==(stats[2]>.005)
        if key=='netting':
            assert max(points,key=lambda p:p['a'])['label']+' accounts for' in text
            assert str(stats[3])+' sets' in text
            assert abs(float(amounts[2])-stats[2])<.050001
        if key=='valuation':
            assert ('exceeds the review threshold' in text)==(abs(stats[2])>t['limit'])
            assert ('manual adjustment' in text)==bool(t['reserve'])
            for v,j in zip(amounts[2:],[5,6],strict=True):printed(v,math.fsum(r[j] for r in expected['table']))
        if key=='release':
            assert ('totals match' in text)==(stats[0]==stats[1])
            for v,j in zip(amounts[2:],[5,6,7],strict=True):printed(v,sum(r[j] for r in expected['table']))
        if key=='crowding':assert ('remain at the end' if stats[1] else 'clears' if stats[0] else 'immediately') in text
        if key=='dna':assert ('original earned more' if stats[0]>stats[1] else 'clone earned more' if stats[0]<stats[1] else 'totals tie') in text
        if key=='liquidity':assert ('takes longer' in text)==(stats[0]>stats[1])
        if key=='capital':assert ('magnifies' in text)==(abs(stats[1])>abs(stats[2]))
        if key=='interaction':assert ('milder' if stats[0]<stats[1] else 'deepen' if stats[0]>stats[1] else 'tie') in text
        if key=='calendar':assert 'for '+str(stats[3])+' more exclusions' in text
        if key=='borrow':assert ('improved this path' if stats[0]>stats[1] else 'reduced the result' if stats[0]<stats[1] else 'match') in text
        if key=='rebalance':assert ('change the outcome' in text)==bool(stats[0])
        if key=='events':assert ('No selected' if not stats[2] else 'lifted' if stats[0]>0 else 'reduced' if stats[0]<0 else 'did not change') in text
        if key=='threshold':assert ('as much as '+str(stats[2])+' bp' if stats[2] else 'range is flat') in text
        if key=='challenger':assert ('challenger earned more' if stats[0]>stats[1] else 'existing rule earned more' if stats[0]<stats[1] else 'results tie') in text
        if key=='regime':assert ('sample minimum' in text)==bool(stats[3])
        if key=='placebo':assert ('Abstain' in text)==(stats[2]==0)
        if key=='stops':assert ('No bar' in text)==(stats[2]==0)
        if key=='chain':assert str(stats[2])+' quote' in text
        if key=='calibration':assert ('scores tie' if abs(stats[0]-stats[1])<1e-10 else 'reduce squared' if stats[0]<stats[1] else 'constant forecast') in text
        if key=='monitor':assert 'False alarms total '+str(stats[2])+'.' in text
    if key in ('stress','drift','monitor'):
        limit=t['floor'] if key=='stress' else -t['limit'] if key=='monitor' else stats[0]-t['limit']
        values.append(limit)
    top=max(values)
    bottom=min(values)
    pad=max(.01,(top-bottom)/10)
    w,h=c['w'],c['h']
    y=lambda a:15+(h-46)*(top+pad-a)/(top-bottom+2*pad)
    x=lambda i:74+(w-89)*(i/(len(points)-1) if len(points)>1 else .5)
    if key=='dependence':
        x=lambda i:74+(w-89)*(float(points[i]['label'])-1)/34
    paths=dict(c['paths'])
    count=0
    for field,color in [('a','#e5c184'),('b','#79d5bc')]:
        if key=='stale' and field=='b':
            flags=[(x(i),y(0)) for i,r in enumerate(points) if r['flag']]
            for pair,coord in zip(c['dots'][:-1],flags,strict=True):count+=screen(pair,coord)
            continue
        for i,(point,row) in enumerate(zip(paths[color],points,strict=True)):count+=screen(point,(x(i),y(row[field])))
    if key in ('stress','drift','monitor'):
        for point,a in zip(paths['#f39983'],[74,w-15],strict=True):count+=screen(point,(a,y(limit)))
    count+=screen(c['dots'][-1],(x(focus),y(points[focus]['a'])))
    return count

def tool_record(row,ui,rows):
    key=row['id']
    tests=charts=0
    for j,c in enumerate(row['cases']):
        expected=replay_tool(key,c['t'],rows[:c['size']])
        tests+=same(c['result'],expected)
        if ui and j<=3:charts+=tool_ui(key,([ui['initial']]+ui['cases'])[j],expected,c['t'])
    record=dict(id=key,name=row['name'],cases=len(row['cases']),numericFields=tests,start=row['cases'][0]['result']['stats'])
    if ui:record.update(chartChecks=charts,commentary=4,view='Shock grid' if key=='stress' else 'Comparison' if key in ('liquidity','threshold','rebalance','calibration','valuation','netting','dependence') else 'Time series',note=ui['initial']['note'],risk=ui['initial']['guide'][2])
    return record

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--browser',type=Path)
    parser.add_argument('--report',type=Path)
    parser.add_argument('--archive',type=Path)
    args=parser.parse_args()
    observed=subprocess.check_output(['node',str(HERE/'collect.mjs')])
    data=json.loads(observed)
    ui=json.loads(args.browser.read_text()) if args.browser else None
    assert len(data['blocks'])==66 and len(data['toolkit'])==31
    if ui:
        assert not ui['errors'] and not ui['mobile']['clips'] and len(ui['mobile']['counts'])==132
        assert len(ui['all'])==66 and len(ui['replay'])==31
    out=[]
    for group in ('blocks','toolkit'):
        for row in data[group]:
            key=row['id']
            record=block_record(row,ui and ui['all'][key]) if group=='blocks' else tool_record(row,ui and ui['replay'][key],data['rows'])
            print(key,record['cases'],record.get('chartChecks',0),record.get('maxError',record.get('numericFields')))
            out.append(record)
    print('BLOCK cases',sum(s['cases'] for s in out[:66]),'Toolkit configurations',sum(s['cases'] for s in out[66:]),'Toolkit numerical fields',sum(s['numericFields'] for s in out[66:]))
    if ui:print('Chart checks',sum(s['chartChecks'] for s in out),'commentary',sum(s['commentary'] for s in out),'phone labels',sum(ui['mobile']['counts']))
    if args.report:args.report.write_text(json.dumps(out,ensure_ascii=False,indent=2))
    if args.archive:args.archive.write_bytes(gzip.compress(observed,mtime=0))
if __name__=='__main__':main()
