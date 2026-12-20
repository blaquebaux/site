"""Run with python3 -B validate.py [--output evidence.json] [--browser observations.json]."""
import argparse, csv, gzip, json, math, subprocess
from pathlib import Path
from benchmark import benchmark, BOOKS, BOUNDS, legs
HERE=Path(__file__).resolve().parent

def compare(actual, expected):
    return math.isclose(actual,expected,abs_tol=.00001,rel_tol=1e-11)

def calculate(r,ledger=None):
    i=r['id']
    errors=[]
    largest=0
    def check(ok,label):
        if not ok: errors.append(label)
    def case(x,y,t,v,parts=None):
        nonlocal largest
        desired=benchmark(i,x,y,t)
        diff=abs(desired-v)
        largest=max(largest,diff)
        if ledger is not None:
            ledger.writerow([i,x,y,json.dumps(t,separators=(',',':')),desired,v,diff,compare(v,desired)])
        check(compare(v,desired),f'{x}, {y}, {t}: expected {desired} observed {v}')
        if parts is not None:
            check(compare(math.fsum(parts),desired),f'components at {x}, {y}')
            if i in BOOKS:
                check(all(compare(l,m) for l,m in zip(legs(i,x,y,*t),parts,strict=True)),f'leg at {x}, {y}')
    for args in r['tests']:case(*args)
    if i in BOOKS:
        book=r['book']
        t=[book['iv'],book['rate']]
        check([(l['kind'][0].upper(),l['side']*l['qty']*(1 if l['kind']=='stock' else 100),l['strike'],l['premium']) for l in book['legs']]==BOOKS[i],'position')
        low,high,be=BOUNDS[i]
        for k,ref in [('low',low),('high',high)]:
            v=r['limits'][k]
            check(v==ref if None in (v,ref) else compare(v,ref),k)
        roots=r['limits']['roots']
        check(len(roots)==len(be) and all(compare(x,p) and compare(y,p) for (x,y),p in zip(roots,be)),f'break-even {roots} vs {be}')
        x,y=book['price'],book['left']
        unit='USD'
    else:
        s=r['spec']
        t=[a['value'] for a in s['terms']]
        x,y=s['x']['value'],s['y']['value']
        unit={'eqd_asr':'shares','xccy_non_mtm_onshore':'CCY A'}.get(i,'LCY' if i in ('irs_onshore','irs_ois_onshore','fx_spot_onshore','fx_outright_onshore','fx_swap_onshore','fx_nd_option_onshore','ndf_onshore','ndf_fx_swap_onshore') else 'USD')
        check(unit==s['unit'],'currency')
    check(len(r['examples'])==3,'examples')
    for u,v,answer in r['examples']:case(u,v,t,answer)
    result={'id':i,'asset':r['asset'],'name':r['name'],'cases':len(r['tests'])+3,'unit':unit,'default':benchmark(i,x,y,t),'examples':[[u,v,benchmark(i,u,v,t)] for u,v,_ in r['examples']],'maxError':largest,'failures':len(errors),'sampleErrors':errors[:3]}
    if errors:print(i,len(errors),errors[:2],largest)
    return result

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--output',type=Path)
    parser.add_argument('--browser',type=Path)
    parser.add_argument('--ledger',type=Path,help='Per-case comparisons as gzip-compressed CSV')
    args=parser.parse_args()
    data=json.loads(subprocess.check_output(['node',str(HERE/'collect.mjs')]))
    rows=data['rows']
    assert len(rows)==len({r['id'] for r in rows})==120
    if args.ledger:
        with gzip.open(args.ledger,'wt',encoding='utf-8',newline='') as f:
            ledger=csv.writer(f)
            ledger.writerow(['strategy','x','y','terms','python_expected','javascript_observed','absolute_difference','within_tolerance'])
            report=[calculate(r,ledger) for r in rows]
    else:
        report=[calculate(r) for r in rows]
    print('Rounding:',data['rounding'])
    print(len(report),'entries,',sum(q['cases'] for q in report),'cases,',sum(q['failures'] for q in report),'failed assertions. Max abs difference',max(q['maxError'] for q in report))
    if args.browser:
        from check_browser import verify
        verify(rows,report,json.loads(args.browser.read_text()))
    if args.output:args.output.write_text(json.dumps(report,ensure_ascii=False,indent=1))
    assert data['rounding']==['−$0.01','$0.00','$0.00','$0.01']
    assert all(q['failures']==0 for q in report)

if __name__=='__main__':main()
