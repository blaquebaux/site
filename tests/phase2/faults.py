"""Prove the review fails on known errors, without editing application inputs."""
import sys
from verify import json,HERE,Path,subprocess,block_record,tool_record
observed=json.loads(subprocess.check_output(['node',str(HERE/'collect.mjs')]))
capture=json.loads(Path(sys.argv[1]).read_text())
blocks={r['id']:r for r in observed['blocks']}
toolkit={r['id']:r for r in observed['toolkit']}
def check(k):
    if k in blocks:return block_record(blocks[k],capture['all'][k])
    return tool_record(toolkit[k],capture['replay'][k],observed['rows'])
def inject(name,k,target,field,value):
    check(k)
    prev=target[field]
    assert prev!=value
    try:
        target[field]=value
        try:check(k)
        except (AssertionError,ValueError):print('Detected',name)
        else:raise RuntimeError('Missed '+name)
    finally:target[field]=prev
a=capture['all']
b=capture['replay']
inject('assignment reversed','wheel_cycle',a['wheel_cycle']['cases'][0],'outcome','No put assignment.')
inject('missing shares','wheel_cycle',a['wheel_cycle']['start']['inventory'][3],3,'0')
inject('incorrect surface height','double_diagonal',a['double_diagonal']['wide']['mesh'][0],1,-200)
inject('wrong map shade','wheel_cycle',a['wheel_cycle']['wide']['cells'][0],4,'#ffffff')
inject('incorrect curve marker','curve_fly',a['curve_fly']['edited']['dots'][-1],0,0)
inject('incorrect hedge cash','hedged_equity',blocks['hedged_equity']['tests'][0],3,777)
inject('missing carbon cost','clean_spark',blocks['clean_spark']['tests'][0][4],3,0)
inject('training overlaps test','walk',toolkit['walk']['cases'][0]['result']['windows'][0],'hi',64)
inject('revised data used too early','vintage',b['vintage']['initial']['cells'][1],6,'Invest')
inject('lost delisting','members',b['members']['initial']['cells'][3],4,'0%')
inject('incorrect wealth chart','actions',b['actions']['initial']['trace']['paths'][0][1][2],1,-1)
inject('repeated drift alert','drift',b['drift']['initial']['stats'],3,'4')
inject('false breach','stress',b['stress']['cases'][1],'note','The target was breached.')
inject('altered run length','stale',b['stale']['initial']['stats'],2,'55')
inject('missing split inventory','chain',toolkit['chain']['cases'][0]['result']['table'][4],12,1)
inject('invented fill on missing strike','chain',b['chain']['initial']['cells'][3],11,'1.20')
inject('unavailable correction applied','monitor',toolkit['monitor']['cases'][1]['result']['table'][1],2,1234)
inject('incorrect London clock','calendar',b['calendar']['initial']['cells'][2],1,'16.5')
inject('false certainty on stop order','stops',b['stops']['initial'],'note','No bar touched both triggers.')
inject('incorrect peer credit','placebo',toolkit['placebo']['cases'][0]['result']['stats'],1,999)
inject('lost hedge reset','gamma_scalp',blocks['gamma_scalp']['tests'][0],3,1)
inject('wrong funded spread','perp_funding',a['perp_funding']['cases'][2],'outcome','$0.01 net. The funding covers every change in the basis.')
inject('reversed cross rate','triangle',blocks['triangle']['tests'][1],3,10)
inject('swapped ladder view','put_ladder',a['put_ladder']['start'],'chart','Illustration')
inject('missed cash shortfall','cascade',toolkit['cascade']['cases'][0]['result']['table'][1],8,0)
inject('unauthorized netting','netting',toolkit['netting']['cases'][0]['result']['table'][1],7,0)
inject('lost manual adjustment','valuation',toolkit['valuation']['cases'][0]['result']['stats'],3,0)
inject('misattributed rule change','release',toolkit['release']['cases'][0]['result']['table'][0],6,0)
inject('wrong delivery decision','delivery_choice',a['delivery_choice']['start'],'outcome',a['delivery_choice']['start']['outcome'].replace('Deliver ','Omit '))
inject('reversed barrier map','reverse_convertible',a['reverse_convertible']['wide']['cells'][0],4,'#ffffff')
inject('incorrect repo surface','repo',a['repo']['wide']['mesh'][0],1,-200)
inject('wrong tranche loss','tranche_hedge',blocks['tranche_hedge']['tests'][-1],3,123456)

# Total and displayed net are unchanged. The check must still catch switched legs.
parts=blocks['bond_cds']['tests'][0][4]
inject('offsetting default legs swapped','bond_cds',blocks['bond_cds']['tests'][0],4,parts[:3]+parts[3:5][::-1]+parts[5:])
inject('wrong concentration share','netting',b['netting']['initial'],'note',b['netting']['initial']['note'].replace('48.3%', '18.3%'))
inject('late cash counted at trade date','settlement',toolkit['settlement']['cases'][0]['result']['table'][1],8,19000)
inject('incorrect cure after closeout','settlement',b['settlement']['initial'],'note',b['settlement']['initial']['note'].replace('Closeout on','No breach by'))
inject('early principal applied before amortization','prepayment',toolkit['prepayment']['cases'][0]['result']['table'][5],7,55555)
inject('incorrect mortgage curve','prepayment',b['prepayment']['initial']['trace']['paths'][0][1][3],1,0)
inject('wrong pairwise dependence','dependence',toolkit['dependence']['cases'][0]['result']['stats'],2,75)
inject('incorrect hedge direction','dependence',b['dependence']['initial'],'note',b['dependence']['initial']['note'].replace('too small','too large'))
