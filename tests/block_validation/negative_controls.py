"""Perturb captured output in memory and prove the independent comparisons reject it."""
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
import json,subprocess,sys
from validate import calculate,HERE
from check_browser import verify
capture=json.loads(Path(sys.argv[1]).read_text())
rows=json.loads(subprocess.check_output(['node',str(HERE/'collect.mjs')]))['rows']
def reject(name,edit):
    target,key,value=edit
    saved=target[key]
    target[key]=value
    try:
        with redirect_stdout(StringIO()):
            results=[calculate(r) for r in rows]
            if not any(q['failures'] for q in results):
                try:verify(rows,results,capture)
                except (AssertionError,ValueError):pass
                else:raise RuntimeError('Missed fault: '+name)
        print('Rejected',name)
    finally:target[key]=saved

verify(rows,[calculate(r) for r in rows],capture)
d=capture['all']
test=next(r for r in rows if r['id']=='irs_vanilla')['tests'][0]
reject('reversed swap payment',(test,3,-test[3]))
reject('wrong chart height',(d['eqd_calendar_spread']['wide']['mesh'][0],1,900))
reject('incorrect map cell',(d['eqd_barrier']['wide']['cells'][0],4,'#ffffff'))
reject('incorrect 2D point',(d['eqd_condor']['flat']['dots'][-1],0,-100))
reject('wrong trigger wording',(d['cds_nth_to_default']['cases'][0],'outcome','The required event occurred. Only one loss settles.'))
reject('incorrect reference amount',(capture['ref']['treasury_lock']['amounts'],0,'+$14mm'))
reject('bad units',(d['eqd_asr']['start']['metrics'],3,'USD'))
