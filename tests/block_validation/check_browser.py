"""Interpret the observed drawing commands and UI results against independent cash flows."""
import math,re
from benchmark import benchmark,BOOKS,BOUNDS,legs,option

def n(txt):
    return float(re.search(r'[+-]?[0-9]+(?:\.[0-9]+)?',txt.replace('−','-').replace('$','').replace(',',''))[0])

def expect(test,*message):
    if not test: raise ValueError(' '.join(str(x) for x in message))

def printed(txt,amount):
    expect(abs(n(txt)-amount)<.0050001,'display',txt,amount)

def screen(pt,target):
    expect(math.dist(pt,target)<.015,'canvas',pt,target)
    return 1

def grid(a,div):
    steps=round((a['max']-a['min'])/a['step'])
    return sorted(set(round(a['min']+math.floor(steps*j/div+.5)*a['step'],7) for j in range(div+1)))

def bounds(key):
    strikes=[l[2] for l in BOOKS[key] if l[2]]
    return min(100,*strikes)-30,max(100,*strikes)+30

def flat(r,ui,c,benchmark=benchmark):
    key=r['id']
    x,y=ui['x'],ui['y']
    w,h=c['w'],c['h']
    book=key in BOOKS
    if book:
        lo,hi=bounds(key)
        t=[24,4]
        base=0
        left,right,top,bottom,margin=78,w-18,22,h-48,.12
    else:
        m=r['spec']
        lo,hi=m['x']['min'],m['x']['max']
        t=[q['value'] for q in m['terms']]
        base=m['y']['value']
        left,right,top,bottom,margin=79,w-26,31,h-52,.08
    curves=[(p,base if color=='#79d5bc' else y) for color,p in c['paths'] if len(p)>2]
    if not curves:
        expect(m['x']['discrete'],'missing line')
        pts=c['dots'][:-1]
        size=round((hi-lo)/m['x']['step'])+1
        curves=[(pts[-size:],y)]
        if base!=y:curves.append((pts[:size],base))
    expect(len(curves)==1+int(y!=base),'missing overlay',len(curves),base,y)
    observed=[]
    for pts,fixed in curves:
        # Keep the actual dot value, skipping only the vertical step connector.
        pairs={u:v for u,v in pts}
        expect(abs(min(pairs)-left)<.001 and abs(max(pairs)-right)<.001,'domain endpoints')
        for u,v in pairs.items():
            price=round(lo+(hi-lo)*(u-left)/(right-left),8)
            if not book:expect(abs((price-lo)/m['x']['step']-round((price-lo)/m['x']['step']))<1e-5,'axis step')
            observed.append((v,benchmark(key,price,fixed,t)))
    values=[0]+[v for _,v in observed]
    floor,ceil=min(values),max(values)
    gap=max(.01,margin*(ceil-floor))
    def level(value):
        return bottom-(bottom-top)*(value-floor+gap)/(ceil-floor+2*gap)
    for drawn,desired in observed:
        expect(abs(drawn-level(desired))<.015,'2D ordinate',drawn,level(desired))
    zero=next(p for color,p in c['paths'] if color in ('#a7b3a8','#afb7af'))
    screen(zero[0],(left,level(0)))
    screen(c['dots'][-1],(left+(x-lo)/(hi-lo)*(right-left),level(benchmark(key,x,y,t))))
    return len(observed)+2

def surface(r,u,c,benchmark=benchmark):
    key=r['id']
    x,y=u['x'],u['y']
    if key in BOOKS:
        low,high=bounds(key)
        layers=sorted({45*j/32 for j in range(33)}|{y})
        fractions=[d/45 for d in layers]
        t=[24,4]
        xs=sorted(set([low+(high-low)*j/72 for j in range(73)]+[k for _,_,k,_ in BOOKS[key] if k]+[x]))
        fraction=y/45
    else:
        m=r['spec']
        a,b=m['x'],m['y']
        low,high=a['min'],a['max']
        t=[k['value'] for k in m['terms']]
        xs=sorted(set(grid(a,72)+[x]))
        fraction=(y-b['min'])/(b['max']-b['min'])
        layers=sorted(set(grid(b,32)+[y]))
        fractions=[(d-b['min'])/(b['max']-b['min']) for d in layers]
    matrix=[[benchmark(key,v,d,t) for v in xs] for d in layers]
    cut=[benchmark(key,v,y,t) for v in xs]
    floor=min(0,min(cut),min(map(min,matrix)))
    ceil=max(0,max(cut),max(map(max,matrix)))
    span=max(.01,ceil-floor)
    w,h=c['w'],c['h']
    # Resolve a coordinate into the three projected unit vectors.
    ratio=math.tan(math.radians(32))
    vx=(w-126)*1.85/(1.85+ratio)
    vz=(w-126)-vx
    rise=(h-80)*.48
    up=rise*1.85*ratio/(1+1.85*ratio)
    def project(i,j,val):
        distance=(xs[i]-low)/(high-low)
        return (76+distance*vx+(1-j)*vz,h-55-distance*up-j*(rise-up)-(val-floor)/span*(h-80)*.52)
    tested=0
    paths=dict(c['paths'])
    for color,values,z in [('#e9e2c7',matrix[0],0),('#ffdc8f',cut,fraction)]:
        expect(len(paths[color])==len(xs),'surface input count')
        for i,v in enumerate(values):tested+=screen(paths[color][i],project(i,z,v))
    for q,pt in enumerate(c['mesh']):
        j,i=divmod(q*11,len(xs)-1)
        i,j=len(xs)-2-i,len(layers)-2-j
        tested+=screen(pt,project(i,fractions[j],matrix[j][i]))
    expect(len(c['mesh'])==math.ceil((len(xs)-1)*(len(layers)-1)/11),'mesh sample count')
    tested+=screen(c['dots'][-1],project(xs.index(x),fraction,benchmark(key,x,y,t)))
    return tested

def heatmap(r,u,c,benchmark=benchmark):
    m=r['spec']
    a,b=m['x'],m['y']
    t=[k['value'] for k in m['terms']]
    left,right,top,bottom=79,c['w']-26,31,c['h']-52
    def center(axis,div,point):
        ticks=grid(axis,div)
        frac=(point-axis['min'])/(axis['max']-axis['min'])
        chosen=frac*(len(ticks)-1)
        ticks[math.floor(chosen+.5+1e-9)]=point
        return ticks,(chosen+.5)/len(ticks)
    xs,fx=center(a,72,u['x'])
    ys,fy=center(b,40,u['y'])
    screen(c['dots'][-1],(left+(right-left)*fx,bottom-(bottom-top)*fy))
    values=[benchmark(r['id'],x,y,t) for y in ys for x in xs]
    expect(len(values)==len(c['cells']),'map size')
    scale=max(map(abs,values))
    for k,(v,cell) in enumerate(zip(values,c['cells'])):
        x,y,w,h,rgb=cell
        row,col=divmod(k,len(xs))
        expect(abs((x+w/2-left)/(right-left)*len(xs)-col-.5)<.21,'cell column')
        expect(abs((bottom-y-h/2)/(bottom-top)*len(ys)-row-.5)<.21,'cell row')
        v=0 if abs(v)<1e-8 else v
        intensity=.15+.85*math.sqrt(abs(v)/scale) if v else 0
        offset,delta=((45,65,85),(73,95,123)) if m.get('cost') else ((37,55,58),(49,144,110) if v>=0 else (189,73,46))
        actual=bytes.fromhex(rgb[1:])
        expect(all(abs(actual[j]-offset[j]-delta[j]*intensity)<1.01 for j in range(3)),'map color',v,rgb)
    return len(values)+1

def reference(r,ref,report):
    key=r['id']
    expect(ref['link']==key and len(ref['amounts'])==3,'reference routing or examples')
    expect(all(v in ref['guide'] for v in r['guide'][:3]),'missing reference guidance')
    shapes={'eqd_long_call':'0+','eqd_forward':'+','eqd_long_put':'-0','eqd_covered_call':'+0','eqd_protective_put':'0+','eqd_bull_call_spread':'0+0','eqd_bear_put_spread':'0-0','eqd_butterfly':'0+-0','eqd_condor':'0+0-0','eqd_iron_condor':'0+0-0','eqd_put_spread_collar':'+0+0','cap_floor_straddle':'-+','swaption_straddle':'-+','fx_outright_forward':'+','fx_risk_reversal':'+0+','fx_straddle':'-+','fx_strangle':'-0+','cds_tranche':'0+0','com_future':'+','com_forward':'+','com_collar':'0+0'}
    if key in shapes:
        coords=[]
        for op,xx,yy in re.findall(r'([MLH])(\d+)(?: (\d+))?',ref['path']):
            coords.append((int(xx),int(yy) if yy else coords[-1][1]))
        slopes=''.join('+' if v<y else '-' if v>y else '0' for (x,y),(u,v) in zip(coords,coords[1:]))
        expect(slopes==shapes[key] and all(x<u for (x,y),(u,v) in zip(coords,coords[1:])),'wrong reference shape')
        if key=='eqd_long_call':
            for xy,s in zip(ref['points'],[85,100,120],strict=True):
                expect(abs(xy[0]-(82+(s-70)*610/60))<=.51 and xy[1]==220-6*(option(s,100)-6),'long call diagram')
            expect('$106' in ref['labels'],'break-even')
            for price,amount in zip([120,100,85],ref['amounts']):printed(amount,option(price,100)-6)
    else:
        expect(ref['steps']==r['guide'][3].split('/') and len(ref['steps'])==3,'steps')
    if r['ref'].get('builderExample'):
        for (_,_,v),amt in zip(report['examples'],ref['amounts']):printed(amt,v)
    report['reference']='Expiry diagram' if key=='eqd_long_call' else 'Payoff shape' if key in shapes else 'Settlement sequence'

def verify(rows,report,data):
    from commentary import inspect,readings
    expect(set(readings)==set(data['all'])==set(data['ref'])=={r['id'] for r in rows},'coverage')
    expect(len(data['mobile']['counts'])==240 and not data['mobile']['clips'],'phone canvas labels')
    expect(not data['errors'],'browser errors',data['errors'])
    from reference_values import reconcile
    reconcile(data['ref'],rows)
    issues=[]
    for r,q in zip(rows,report):
        i=r['id']
        try:
            view=data['all'][i]
            ref=data['ref'][i]
            reference(r,ref,q)
            for kind in ['flat','edited','wide']:
                for text,x,y,align,width in view[kind]['texts']:
                    start=x-{'center':.5,'left':0,'right':1}[align]*width
                    expect(start>=-1 and start+width<=view[kind]['w']+1 and 7<=y<=view[kind]['h'],'cropped chart label',text)
            q['chart']=view['mode']
            q['wideChecks']=(surface if q['chart']=='3D surface' else heatmap)(r,view['start'],view['wide'])
            q['curveChecks']=flat(r,view['other'],view['flat'])+flat(r,view['cases'][-1],view['edited'])
            q['guidance']=readings[i][1]
            q['uiChecks']=inspect(r,view,ref,printed,expect)
        except Exception as e:
            import traceback
            q['failures']+=1
            issues.append((i,str(e),traceback.extract_tb(e.__traceback__)[-2].lineno))
    print('Browser anomalies:',len(issues),issues[:9])
    for key in ['wideChecks','curveChecks','uiChecks']:print(key,sum(q.get(key,0) for q in report))
    if issues:raise AssertionError(issues[0])
