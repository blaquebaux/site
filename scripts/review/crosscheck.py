"""Recompute each submitted illustration from the separate Python implementation."""
import json, sys, math
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tests'/'phase2'))
from institutional import valuation,ledger,institutional_tool
from operations import operations_tool

def compare(a,b):
    if isinstance(b,dict):
        if set(a)!=set(b):raise ValueError('schema')
        for key in b:compare(a[key],b[key])
    elif isinstance(b,list):
        for x,y in zip(a,b,strict=True):compare(x,y)
    elif isinstance(b,(float,int)):
        if type(a) not in (int,float) or not math.isclose(a,b,abs_tol=1e-7,rel_tol=1e-11):raise ValueError('value')
    elif a!=b:raise ValueError('label')

def check(s):
    k,t=s['id'],s['inputs']
    if s['app']=='BLOCK':
        args=(k,t['x'],t['y'],t['terms'])
        compare(s['result']['value'],valuation(*args)[0])
        compare(list(s['result']['parts'].values()),ledger(*args))
    else:
        fn=operations_tool if k in ('settlement','prepayment','dependence') else institutional_tool
        compare(s['result'],fn(k,t))
if __name__=='__main__':
    check(json.loads(sys.stdin.readline()))
    print('matched')
