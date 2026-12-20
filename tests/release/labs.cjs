const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const engines=require('playwright'),name=process.env.TEST_ENGINE||'chromium',base='http://127.0.0.1:8875';
const root=process.env.PUBLIC_BUILD,images=process.env.IMAGE_DIR,offline=process.env.TEST_OFFLINE;
const log={engine:name,offline:!!offline,widths:[1440,1024,1001,980,900,768,660,650,540,390,320],axe:{}};
const file=(source,fn)=>({name:fn,mimeType:fn.endsWith('.csv')?'text/csv':'application/json',
 buffer:Buffer.from(typeof source==='string'?source:JSON.stringify(source))});
(async()=>{
 const b=await engines[name].launch(name==='chromium'?{executablePath:process.env.CHROME_BIN,args:['--disable-gpu']}:name==='webkit'?{executablePath:engines.webkit.executablePath()}:{});
 try{
 const p=await b.newPage({acceptDownloads:true,viewport:{width:1440,height:990},reducedMotion:'reduce'});
 const errors=[];p.setDefaultTimeout(8500);p.on('pageerror',e=>errors.push(e.message));

 await p.route('**/*',r=>{
  const u=new URL(r.request().url());if(u.protocol==='file:')return r.continue();
  if(offline||u.origin!==base){errors.push(u.href);return r.abort()}


  assert.equal(r.request().method(),'GET');
  const f=path.join(root,u.pathname+(u.pathname.endsWith('/')?'index.html':''));
  if(!fs.existsSync(f)){errors.push(u.pathname);return r.abort()}
  return r.fulfill({path:f,...(f.endsWith('mjs')?{contentType:'text/javascript'}:{})});
 });
 const $=id=>p.locator('#'+id),text=id=>$(id).textContent(),click=id=>$(id).click();
 const save=async(id,filename)=>{
  const wait=p.waitForEvent('download');await click(id);
  const download=await wait,content=fs.readFileSync(await download.path(),'utf8');
  if(filename&&process.env.RECORD_LABS)fs.writeFileSync(path.join(process.env.RECORD_LABS,filename),content);
  return download.suggestedFilename().endsWith('.csv')?content:JSON.parse(content);
 };
 const wait=(id,t)=>p.waitForFunction(([id,t])=>document.getElementById(id).textContent.includes(t),[id,t]);
 const shot=async(sel,label)=>{
  if(name==='chromium'&&!offline)await p.locator(sel).screenshot({style:'.bb-site-nav{visibility:hidden!important}',path:path.join(images,'labs-'+label+'.png')});
 };
 const fit=async stage=>{
  for(const width of log.widths){
   await p.setViewportSize({width,height:980});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const issues=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('#study-tests,.lx-layout,.lx-panel,.lx-controls,.lx-cases,#lxChart,#lxTarget,#lxValue')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2).map(n=>[n.className||n.tagName,n.scrollWidth-n.clientWidth]));
   assert.deepEqual(issues,[],stage+' '+width+' '+JSON.stringify(issues));
   if(stage==='practice'){
    const collisions=await p.evaluate(()=>{
     const overlaps=(a,b)=>{
       if(!a||!b)return false;
       const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();
       return Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top)>1&&Math.min(x.right,y.right)-Math.max(x.left,y.left)>1;
     };
     return [...document.querySelectorAll('.labpanel')].filter(panel=>{
       const q=s=>panel.querySelector(s);
       return overlaps(q('.vizlabel'),q('.vizstate'))||overlaps(q('.lx-reading'),q('.legend'))||
        [...panel.querySelectorAll('.statlabel,.barlabel')].some(el=>overlaps(el,q('.lx-reading'))||
          overlaps(el,q('.legend'))||el.scrollWidth>el.clientWidth+2);
     }).map(panel=>panel.id);
    });
    assert.deepEqual(collisions,[],width+' study labels overlap '+collisions);
   }
   if(width===390||width===1440)await shot('#study-tests',stage+'-'+width);
  }
  await p.setViewportSize({width:1440,height:990});
 };
 const scan=async(label,selector)=>{
  if(name!=='chromium'||offline)return;
  if(!await p.evaluate(()=>!!window.axe))await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const issues=await p.evaluate(async sel=>(await axe.run(document.querySelector(sel),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]),selector);
  log.axe[label]=issues.length;assert.deepEqual(issues,[]);
 };
 await p.goto(offline?pathToFileURL(offline).href:base+'/labs/');
 assert.deepEqual(errors,[]);
 await $('lxStudy').waitFor();
 assert.equal(await p.locator('.lx-open').count(),25);
 await click('lxJump');await fit('practice');await scan('practice','#study-tests');
 const load=async data=>{await $('lxFile').setInputFiles(file(data,'local.json'));await p.waitForFunction(()=>document.querySelector('#lxFile').files.length===0)};
 await $('lxValue').fill('');assert.equal(await $('lxLock').isDisabled(),true);
 assert.equal(await $('lxBody').isVisible(),false);
 await $('lxValue').fill('90.1');assert.match(await text('lxError'),/steps/);
 await $('lxValue').fill('55');await $('lxTarget').fill('-7');
 await $('lxTarget').press('Tab');await p.keyboard.press('Enter');
 assert.equal(await $('lxStudy').isDisabled(),true);
 assert.equal(await text('lxTwo'),'Ready');
 const plan=await save('lxSave','Sample-plan.json');
 assert.ok(!plan.check&&!plan.results&&!plan.rows);
 await click('lxReset');await load(plan);await wait('lxTwo','Ready');
 await $('lxLock').press('Enter');assert.equal(await text('lxOne'),'−6.3%');
 assert.equal(await text('lxTwo'),'−9.3%');
 assert.match(await text('lxLive'),/Only the first/);
 await fit('review');
 if(!await $('lxTable').isVisible())await p.locator('#lxDetails summary').click();
 await scan('review','#study-tests');
 const review=await save('lxSave','Sample-review.json');
 assert.equal(review.rows.length,81);
 await click('lxReset');await load({...review,pass:true,results:[123,999]});await wait('lxTwo','−9.3%');
 assert.match(await text('lxLive'),/Only the first/);
 await load({...plan,value:0});await wait('lxStatus','Could not');
 assert.equal(await text('lxTwo'),'−9.3%');
 await click('lxReset');await load('broken');await wait('lxStatus','Could not');
 await click('lxReset');
 const packet=await p.evaluate(()=>{
   const get=id=>document.getElementById(id);
   const tests=[],controls={};
   const data=(id)=>get(id).textContent.trim();
   const change=(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}))};
   for(const o of get('lxStudy').options){
     const id=o.value;
     const panel=get(id+'-explorer');
     const source=panel.querySelector('.finding').textContent;
     panel.querySelector('.lx-open').click();
     if(get('lxStudy').value!==id||get('lxEvidence').hash!=='#research-'+id||
        get('lxStudyLink').hash!=='#'+panel.id)throw Error(id+' navigation');
     if(get('lxChart').querySelectorAll('polyline').length!==1||data('lxTwo')!=='Hidden')throw Error(id+' preview');
     const v=get('lxValue'),t=get('lxTarget'),initial=+v.value;
     for(const x of [+v.max,+v.min,initial]){
       change(v,x);
       if(get('lxLock').disabled||!get('lxChart').getAttribute('aria-label'))throw Error(id+' bounds');
     }
     get('lxLock').click();get('lxLock').click();
     if(!v.disabled||!t.disabled||!get('lxLock').hidden||source!==panel.querySelector('.finding').textContent)throw Error(id+' lock');
     const lines=[...get('lxChart').querySelectorAll('polyline')].map(el=>Array.from(el.points,p=>[p.x,p.y]));
     const dots=[...get('lxChart').querySelectorAll('circle')].map(el=>[+el.getAttribute('cx'),+el.getAttribute('cy')]);
     const rows=[...get('lxTable').tBodies[0].rows].map(row=>Array.from(row.cells,c=>c.textContent));
     const copy=['lxQuestion','lxWhy','lxSetup','lxCheck','lxFormula','lxRange','lxLive'].map(data);
     if(copy.some(v=>v.length<12||/NaN|undefined|Infinity/.test(v)))throw Error(id+' copy');
     tests.push({id,initial,target:+t.value,rows,lines,dots,copy});
     get('lxReset').click();
     if(+v.value!==initial||t.disabled)throw Error(id+' reset');
   }
   const fields={
    baseW:['baseContributionV','trendContributionV','blendScenarioV','brakedScenarioV','scenarioSummaryV'],
    bricsR:['bricsSharpeL','bricsDDL'],bondsO:['bondsGateL'],broadT:[],boomC:['boomCappedL'],benchG:['benchGateL'],
    bullO:['bullSharpeL','bullDDL','bullKeepL'],bridgeO:['bridgeOverlayL'],blackO:['blackSharpeL','blackDDL'],
    brLev:['brLevV'],brEdge:['brEdgeV'],boER:['bounceState'],boH:['boLong','boShort'],bb:['bbRegime'],
    bdView:['bhLbl','govLbl'],brownR:['brownSpread','brownReg'],bottomView:['btLargeL','btSmallL','btMicroL'],
    boreH:['boreBeta','boreAlpha'],bluntS:['bluntSv'],bleedR:['bleedBondL','bleedCommL','bleedBasketL'],beyondH:['beyondMode'],
    apacV:['ap1l','ap2l','ap3l'],bankrollView:['bankrollSpyL','bankrollDivoL','bankrollNaiveL'],boroughTax:['boroughTEY'],
    brierRegime:['brierR2L','brierGateL','brierScoreL'],binnacleBook:['binnacleVolL','binnacleRetL','binnacleDDL'],
    barbellBook:['barbellSharpeL','barbellDDL','barbellCagrL']
   };
   const heights={broadT:['broadTrend','broadVol','broadRegime'],boomC:['boomCapped'],bb:['holdBar','spreadBar','rotateBar'],bottomView:['btMicro'],binnacleBook:['binnacleVol','binnacleRet','binnacleDD']};
   for(const el of document.querySelectorAll('.labpanel input[type=range]')){
     const {id,value}=el,panel=el.closest('.labpanel'),canvas=panel.querySelector('canvas'),out=controls[id]=[];
     for(let v=+el.min;v<=+el.max;v+=Number(el.step||1)){
       change(el,v);
       const label=el.labels[0].textContent.trim();
       if(!panel.classList.contains('base-panel')&&el.getAttribute('aria-valuetext')!==el.labels[0].lastElementChild.textContent)throw Error(id+' spoken setting');
       if(canvas&&(!canvas.getAttribute('aria-label')?.includes(el.labels[0].lastElementChild.textContent)))throw Error(id+' chart description');
       out.push([v,label,...(fields[id]||fields.baseW).map(data),...(heights[id]||[]).map(id=>parseFloat(get(id).style.height))]);
     }
     change(el,value);
   }
   get('baseReset').click();
   return {tests,controls};
 });
 await $('lxStudy').selectOption('brier');
 await $('lxTarget').fill('0.25');await click('lxLock');await click('lxLock');
 await shot('#study-tests','brier-1440');
 await click('lxReset');
 await p.locator('#lxStudyLink').click();
 await p.locator('#brier-explorer').scrollIntoViewIfNeeded();
 await p.waitForFunction(()=>document.querySelector('#brier-explorer').classList.contains('on'));
 await shot('#brier-explorer','scorecard-1440');
 await p.locator('#brier-explorer .lx-open').click();
 assert.equal(await $('lxStudy').inputValue(),'brier');
 log.controls=Object.keys(packet.controls).length;
 log.positions=Object.values(packet.controls).flat().length;
 log.studies=packet.tests.length;
 log.settings=packet.tests.map(t=>t.rows.length).reduce((a,b)=>a+b,0);
 assert.equal(log.controls,30);assert.equal(log.positions,2348);assert.equal(log.studies,25);
 assert.equal(new Set(packet.tests.map(t=>t.copy[1])).size,25);
 assert.deepEqual(errors,[]);
 if(!offline)assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
 const out=path.join(images,'..','labs-'+(offline?'offline':name));
 fs.writeFileSync(out+'-readings.json',JSON.stringify(packet));
 fs.writeFileSync(out+'.json',JSON.stringify(log,null,2)+'\n');
 console.log('Labs workflow passed',JSON.stringify(log));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
