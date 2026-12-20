const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const engines=require('playwright'),name=process.env.TEST_ENGINE||'chromium',base='http://127.0.0.1:8875';
const root=process.env.PUBLIC_BUILD,images=process.env.IMAGE_DIR,offline=process.env.TEST_OFFLINE;
const raw=json=>JSON.parse(fs.readFileSync(path.join(root,json)));
const tracker=raw('tracker/performance.json'),registry=raw('research-registry.json').entries.filter(e=>e.category==='capstone');
const log={engine:name,offline:!!offline,widths:[1440,1024,900,768,390,320],axe:{},tracker:0,alternatives:0,variants:0};
const file=(source,fn)=>({name:fn,mimeType:fn.endsWith('.csv')?'text/csv':'application/json',
 buffer:Buffer.from(typeof source==='string'?source:JSON.stringify(source))});
const near=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y);
(async()=>{
 const b=await engines[name].launch(name==='chromium'?{executablePath:process.env.CHROME_BIN,args:['--disable-gpu']}:name==='webkit'?{executablePath:engines.webkit.executablePath()}:{});
 try{
 const p=await b.newPage({acceptDownloads:true,viewport:{width:1440,height:990},reducedMotion:'reduce'});
 const errors=[],requests=[];p.setDefaultTimeout(8500);p.on('pageerror',e=>errors.push(e.message));
 let down=false;
 await p.route('**/*',r=>{
  const u=new URL(r.request().url());if(u.protocol==='file:')return r.continue();
  if(offline||u.origin!==base){errors.push(u.href);return r.abort()}
  if(down&&u.pathname==='/tracker/performance.json')return r.abort();
  requests.push(u.href);
  assert.equal(r.request().method(),'GET');
  const f=path.join(root,u.pathname+(u.pathname.endsWith('/')?'index.html':''));
  if(!fs.existsSync(f)){errors.push(u.pathname);return r.abort()}
  return r.fulfill({path:f,...(f.endsWith('mjs')?{contentType:'text/javascript'}:{})});
 });
 const $=id=>p.locator('#'+id),text=id=>$(id).textContent(),click=id=>$(id).click();
 const save=async(id,filename)=>{
  const wait=p.waitForEvent('download');await click(id);
  const download=await wait,content=fs.readFileSync(await download.path(),'utf8');
  if(filename&&process.env.RECORD_CAPSTONE)fs.writeFileSync(path.join(process.env.RECORD_CAPSTONE,filename),content);
  return download.suggestedFilename().endsWith('.csv')?content:JSON.parse(content);
 };
 const wait=(id,t)=>p.waitForFunction(([id,t])=>document.getElementById(id).textContent.includes(t),[id,t]);
 const shot=async(sel,label)=>{
  if(name==='chromium'&&!offline)await p.locator(sel).screenshot({style:'.bb-site-nav{visibility:hidden!important}',path:path.join(images,'capstone-'+label+'.png')});
 };
 const fit=async stage=>{
  for(const width of log.widths){
   await p.setViewportSize({width,height:980});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const issues=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('#test-design,.ct-output,.ct-input,.ct-chart,.ct-bar,#ctPeriods,.cf-card,.lb-row,#ctShock')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+2).map(n=>[n.className||n.tagName,n.scrollWidth-n.clientWidth]));
   assert.deepEqual(issues,[],stage+' '+width+' '+JSON.stringify(issues));
   if(width===390||width===1440)await shot('#test-design',stage+'-'+width);
  }
  await p.setViewportSize({width:1440,height:990});
 };
 const scan=async(label,selector)=>{
  if(name!=='chromium'||offline)return;
  if(!await p.evaluate(()=>!!window.axe))await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const issues=await p.evaluate(async sel=>(await axe.run(document.querySelector(sel),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary])]),selector);
  log.axe[label]=issues.length;assert.deepEqual(issues,[]);
 };
 await p.goto(offline?pathToFileURL(offline).href:base+'/capstone/');
 await p.locator('#ctLock:enabled').waitFor();
 assert.equal(await $('ctSlug').inputValue(),'breakthrough');assert.match(await text('ctMode'),/simulated/);
 await fit('setup');await scan('setup','#test-design');
 await $('ctLock').press('Enter');
 assert.ok(await $('ctSettings').evaluate(e=>e.disabled));assert.ok(await $('ctSecond').isDisabled());
 assert.ok(await $('ctSave').isHidden());assert.ok(await $('ctAll').isHidden());assert.match(await text('ctPeriods'),/Hidden until reveal/);
 await scan('locked','#test-design');
 const plan=await save('ctPlan','Example-plan.json');
 assert.equal(plan.early.length+plan.remainingDates.length,tracker.dates.length);
 assert.ok(!('second' in plan)&&!('rows' in plan)&&plan.remainingDates.every(d=>typeof d==='string'));
 await click('ctReset');await $('ctReview').setInputFiles(file(plan,'plan.json'));await wait('ctStatus','Plan restored');
 assert.ok(await $('ctSecond').isDisabled());assert.ok(await $('ctSave').isHidden());
 await $('ctReveal').press('Enter');
 const saved=await save('ctSave','Example-review.json');
 assert.equal(saved.rows.length,tracker.dates.length);
 assert.equal(saved.first.count+saved.second.count+saved.settings.gap,saved.rows.length);
 assert.equal(saved.first.from,tracker.start);assert.equal(saved.second.to,tracker.asof);
 await $('ctView').selectOption('drawdowns');await fit('review');
 await p.locator('#ctAll summary').click();assert.equal(await p.locator('#ctAllRows tr').count(),14);
 assert.ok((await text('ctAllNote')).includes('of 14 designs'));
 log.comparison=await p.locator('#ctAllRows tr').evaluateAll(rows=>rows.map(n=>[...n.children].map(c=>c.textContent)));
 await shot('#ctAll','all');
 await p.locator('#ctFigures summary').click();await p.locator('#ctSensitivity summary').click();
 assert.match(await text('ctChecks'),new RegExp(saved.second.omission.date));await scan('results','#test-design');
 const scale=await p.evaluate(()=>{
  const svg=document.querySelector('#ctPlot svg');
  return {coords:[...svg.querySelectorAll('polyline')].map(n=>[...n.points].map(p=>[p.x,p.y])),w:svg.viewBox.baseVal.width,h:svg.viewBox.baseVal.height};
 });
 const paths=[saved.second.benchmark.drawdowns,saved.second.design.drawdowns],min=Math.min(...paths.flat()),lo=min-Math.max(.1,-.09*min);
 paths.forEach((row,j)=>{assert.equal(scale.coords[j].length,row.length);row.forEach((v,i)=>{
  const [x,y]=scale.coords[j][i];
  near(x,55+(scale.w-64)*i/(row.length-1),.001);near(y,10+v/lo*(scale.h-40),.001);
 })});
 log.drawnPoints=scale.coords.flat().length;
 await $('ctDay').press('Home');assert.match(await text('ctCursor'),/Start/);await $('ctDay').press('ArrowRight');
 assert.ok((await text('ctCursor')).includes(saved.second.from));await $('ctDay').press('End');
 assert.ok((await text('ctCursor')).includes(saved.second.to));
 await click('ctFirst');assert.ok((await text('ctCursor')).includes(saved.first.to));
 await click('ctReset');
 const poisoned={...saved,second:{score:9999,met:false}};
 await $('ctReview').setInputFiles(file(poisoned,'review.json'));await wait('ctStatus','Recalculated');
 const rebuilt=await save('ctSave');assert.deepEqual(rebuilt,saved);
 const tampered=structuredClone(saved);tampered.rows[2][1]+=.1;
 await $('ctReview').setInputFiles(file(tampered,'review.json'));await wait('ctError','Cannot open');
 assert.deepEqual(await save('ctSave'),saved);
 await click('ctReset');await $('ctSource').selectOption('practice');
 await $('ctTest').selectOption('edge');await $('ctCost').fill('');assert.ok(await $('ctLock').isDisabled());assert.ok(await $('ctResults').isHidden());
 await $('ctCost').fill('0');await click('ctLock');await click('ctReveal');
 const practice=await save('ctSave');assert.ok(await $('ctAll').isHidden());assert.equal(practice.settings.source,'practice');assert.equal(practice.rows.length,120);
 await click('ctReset');await $('ctSource').selectOption('csv');
 const csv=await save('ctExample','Example-daily.csv');assert.match(csv,/^date,design_pct,benchmark_pct/);
 await $('ctFile').setInputFiles(file(csv,'own.csv'));await p.locator('#ctLock:enabled').waitFor();
 await fit('csv');await scan('csv','#test-design');
 await $('ctTest').selectOption('drawdown');await $('ctTarget').fill('8');await click('ctLock');
 const csvPlan=await save('ctPlan','Example-csv-plan.json');
 await click('ctReset');await $('ctReview').setInputFiles(file(csvPlan,'plan.json'));await wait('ctError','matching observations');
 await $('ctSource').selectOption('csv');
 const changed=csv.trimEnd().replace(/,[^,]+$/,',12.345');
 await $('ctFile').setInputFiles(file(changed,'different.csv'));await p.locator('#ctLock:enabled').waitFor();
 await $('ctReview').setInputFiles(file(csvPlan,'plan.json'));await wait('ctError','changed');
 assert.ok(await $('ctReveal').isHidden());
 await $('ctFile').setInputFiles(file(csv,'own.csv'));
 await p.locator('#ctLock:enabled').waitFor();
 await $('ctReview').setInputFiles(file(csvPlan,'plan.json'));await wait('ctStatus','Plan restored');await click('ctReveal');
 const upload=await save('ctSave','Example-upload.json');
 assert.equal(upload.settings.source,'csv');near(upload.rows[0][1],practice.rows[0][1]);assert.equal(upload.settings.target,8);
 await click('ctReset');await $('ctReview').setInputFiles(file(upload,'my-test.json'));await wait('ctStatus','Recalculated');
 assert.deepEqual(await save('ctSave'),upload);
 await click('ctReset');await $('ctSource').selectOption('csv');
 await $('ctFile').setInputFiles(file(csv+'\n2020-01-01,1,1','bad.csv'));await wait('ctError','order');
 assert.ok(await $('ctResults').isHidden());assert.ok(await $('ctLock').isDisabled());
 await click('ctReset');
 const rendered=await p.evaluate(async()=>{
  const id=k=>document.getElementById(k),value=k=>id(k).textContent,change=(k,x)=>{id(k).value=x;id(k).dispatchEvent(new Event('input'))};
  const alt=[],variants=[],tracker=[],examples=[];
  for(const [i,b] of [...id('capCatalog').children].entries()){
   b.click();for(let j=0;j<=+id('capControl').max;j++){
    change('capControl',j);alt.push({slug:capstones[i].slug,reading:value('ctAlternative'),badge:value('capBadge'),source:id('capSource').hash,choice:value('capOption')});
   }
   id('ctUse').click();await id('ctLock').onclick();await id('ctReveal').onclick();
   tracker.push([id('ctSlug').value,value('ctName'),value('ctStage'),value('ctWatch'),value('ctCursor')]);id('ctReset').click();
  }
  for(const [i,b] of [...id('blockCatalog').children].entries()){
   b.click();let input=id('ctShockInput');
   for(let j=0;j<3;j++){
    change('blockControl',j);
    for(const x of [+input.min,(+input.min+ +input.max)/2,+input.max]){
     change('ctShockInput',x);
     const bars=[...id('ctBars').children],selected=bars.findIndex(b=>b.dataset.selected==='true');
     if(selected!==j||bars[j].firstChild.textContent!==value('blockOption'))throw Error('Selection mismatch');
     examples.push([i,j,+input.value,bars.map(bar=>[Number(bar.lastChild.textContent.replace('−','-')),parseFloat(bar.querySelector('i').style.width)])]);
     for(const bar of bars){
      const v=Number(bar.lastChild.textContent.replace('−','-')),w=parseFloat(bar.querySelector('i').style.width);
      if(!Number.isFinite(v+w)||w>50.001||w<0||v<0&&!bar.querySelector('.ct-left'))throw Error('Shock bar');
     }
    }
    variants.push([value('ctShockName'),value('ctShockRead'),value('ctShockWhy')]);
   }
   id('ctShockReset').click();
  }
  return {alt,variants,tracker,examples,comparison:[...document.querySelectorAll('.lb-row')].map(n=>[...n.children].map(c=>c.textContent))};
 });
 const {stress}=await import('../../capstone/stress.mjs');
 for(const [i,j,x,bars] of rendered.examples){
  const values=stress(i,x),peak=Math.max(.01,...values.map(Math.abs));
  for(const [k,[label,width]] of bars.entries()){
   near(label,values[k],.005000001);
   near(width,50*Math.abs(values[k])/peak,.0001);
  }
 }
 log.stressBarChecks=3*rendered.examples.length;
 assert.equal(rendered.alt.length,39);assert.equal(new Set(rendered.alt.map(x=>x.reading)).size,39);
 assert.equal(new Set(rendered.variants.map(x=>x[1])).size,54);
 for(const r of rendered.alt){
  const record=registry.find(e=>e.slug===r.slug);
  assert.equal(record.status_label,r.badge);assert.equal(record.corpus_url,'/corpus/'+r.source);assert.ok(r.reading.length>32);
 }
 for(const [i,[slug,title,state,note,cursor]] of rendered.tracker.entries()){
  assert.equal(slug,registry[i].slug);assert.match(title,new RegExp(slug.toUpperCase()));assert.match(state,/Reviewed/);
  assert.ok(note.length>55&&cursor.includes(tracker.asof));
 }
 assert.equal(rendered.tracker.length,14);log.tracker=14;log.alternatives=39;log.variants=54;
 assert.deepEqual(rendered.comparison.map(r=>[r[0],r[2],r[3],r[4]]),[
  ['balsamic','+1.26','13%','-14%'],['bastion','+1.24','9%','-13%'],['bulkhead','+1.20','N/A','-12%'],
  ['breakthrough','+1.17','11%','-17%'],['bossy','+1.17','17%','-24%'],['brilliant','+1.12','8%','-15%'],
  ['believer','+1.08','14%','-19%'],['brigade','+1.04','11%','-18%'],['belligerent','+1.02','19.3%','-30%'],['SPY benchmark','+0.87','15%','-34%']]);
 await p.locator('#blockCatalog button').nth(6).click();await $('blockControl').press('ArrowRight');await $('ctShockInput').press('End');
 assert.match(await text('ctShockRead'),/Senior tranche/);assert.match(await text('ctShockRead'),/100.00%/);
 await scan('stress','#ctShock');await shot('#ctShock','stress');await shot('.capstone-factoids','snapshot');
 await $('ctShockReset').click();assert.equal(await $('ctShockInput').inputValue(),'12');
 if(!offline){
  down=true;await p.goto(base+'/capstone/?study=bulkhead#test-design');await wait('ctError','unavailable');
  assert.equal(await $('ctSlug').inputValue(),'bulkhead');assert.ok(await $('ctLock').isDisabled());
  await $('ctSource').selectOption('practice');assert.ok(await $('ctLock').isEnabled());assert.match(await text('ctMode'),/Illustrative/);
  assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
 }
 assert.ok(!requests.some(url=>url.includes('own.csv')||url.includes('design_pct')));
 assert.deepEqual(errors,[]);log.externalRequests=0;
 fs.writeFileSync(path.join(images,'..','capstone-'+(offline?'offline':name)+'.json'),JSON.stringify(log,null,2)+'\n');
 console.log('Capstone workflow passed',JSON.stringify(log));
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
