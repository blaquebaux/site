const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,firefox,webkit}=require('playwright');
const name=process.env.TEST_ENGINE||'chrome',base='http://127.0.0.1:8779';
const root=process.env.PUBLIC_BUILD,images=process.env.IMAGE_DIR,offline=process.env.TEST_OFFLINE;
const summary={engine:name,offline:!!offline,methods:[],widths:[1440,1024,900,768,390,320],axe:{}};
const launch=name==='chrome'?{executablePath:process.env.CHROME_BIN,args:['--disable-gpu']}:name==='webkit'?{executablePath:webkit.executablePath()}:{};
const csv=(rows)=>rows.map(r=>r.join(',')).join('\n');
const dated='date,entry,return_pct\n'+Array.from({length:15},(_,i)=>
  '2025-03-'+String(i+1).padStart(2,'0')+','+(i%2)+','+(i===13?17.12345:(i-6)/10)).join('\n');
const write=(filename,content)=>({name:filename,mimeType:filename.endsWith('.csv')?'text/csv':'application/json',
   buffer:Buffer.from(typeof content==='string'?content:JSON.stringify(content))});
(async()=>{
 const browser=await ({chrome:chromium,firefox,webkit})[name].launch(launch);
 try{
 const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:1360,height:980},reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[],remote=[];
 p.setDefaultTimeout(7000);
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(u.protocol==='file:')return r.continue();
  if(u.origin!==base){if(['xhr','fetch'].includes(r.request().resourceType()))remote.push(u.href);return r.abort()}
  const file=path.join(root,u.pathname+(u.pathname.endsWith('/')?'index.html':''));
  if(!fs.existsSync(file)){errors.push(u.pathname);return r.abort()}
  return r.fulfill({path:file,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
 });
 const $=id=>p.locator('#'+id),txt=id=>$(id).textContent(),click=id=>$(id).click();
 const shot=async(id,tag)=>{if(name==='chrome'&&!offline)await $(id).screenshot({style:'.bb-site-nav{visibility:hidden!important}',path:path.join(images,'blind-'+tag+'.png')})};
 const has=(id,s)=>p.waitForFunction(([id,s])=>document.getElementById(id).textContent.includes(s),[id,s]);
 const save=async id=>{
   const pending=p.waitForEvent('download');await click(id);
   const file=await pending, text=fs.readFileSync(await file.path(),'utf8');
   return file.suggestedFilename().endsWith('.csv')?text:JSON.parse(text);
 };
 const load=async(id,data,filename='private.csv')=>$(id).setInputFiles(write(filename,data));
 async function fit(stage){
   for(const width of summary.widths){
    await p.setViewportSize({width,height:940});
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const excess=await p.evaluate(()=>[document.documentElement,...document.querySelectorAll('#trial,.plan-side,.trial-result,#checks,.compare-row,#firstSample,#modes')].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>[el.id||el.className||el.tagName,el.scrollWidth-el.clientWidth]));
    assert.deepEqual(excess,[],stage+' overflow '+width+' '+JSON.stringify(excess));
    if(width===390)await shot('trial',stage+'-phone');
   }
   await p.setViewportSize({width:1360,height:980});
   await shot('trial',stage);
 }
 async function scan(stage){
  if(name!=='chrome'||offline)return;
  if(!await p.evaluate(()=>!!window.axe))await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const failures=await p.evaluate(async()=>{
   const a=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
   return a.violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])]);
  });
  summary.axe[stage]=failures.length;assert.deepEqual(failures,[]);
 }
 if(!offline){
  await p.goto(base+'/toolkit/');
  await p.locator('a.research-launch[href*="mode=blind"]').click();
 }else await p.goto(require('node:url').pathToFileURL(offline).href);
 await $('trial').waitFor();
 assert.equal(await $('method').inputValue(),'blind');
 await fit('setup');await scan('setup');
 const ids=await $('method').locator('option').evaluateAll(nodes=>nodes.map(n=>n.value));
 assert.equal(ids.length,16);
 for(const id of ids){
   await $('method').selectOption(id);
   assert.equal(await $('mode').inputValue(),'practice');
   assert.ok((await txt('meaning')).length>65);
   assert.equal(await txt('secondInputs'),'');
   assert.match(await txt('comparison'),/Hidden/);
   await click('lock');
   for(const field of ['method','tune','values','open','mode','target','reset','explore'])assert.ok(await $(field).isDisabled(),id+' '+field);
   const before=await save('savePlan');
   assert.ok(Number.isFinite(Date.parse(before.lockedAtUTC)));
   assert.equal(before.kind,'plan');assert.equal(before.plan.id,id);
   assert.ok(!Object.hasOwn(before,'second')&&!Object.hasOwn(before,'result'));
   assert.equal(await $('otherChart').locator('.fill').count(),0);
   if(id==='blind'){await scan('locked');await $('reveal').focus();await p.keyboard.press('Enter');}
   else await click('reveal');
   assert.ok(await $('saveReview').isVisible());
   const comparison=await save('saveReview');
   assert.equal(comparison.kind,'review');assert.deepEqual(before.plan,comparison.plan);
   assert.equal(await txt('verdict'),comparison.decision);
   assert.equal(await txt('testRead'),comparison.result.reading);
   assert.equal(await $('allMetrics').locator('tr').count(),comparison.result.metrics.length);
   assert.ok((await txt('next')).length>50);
   const scales=await $('comparison').locator('.compare-track').evaluateAll(nodes=>nodes.map(el=>[...el.children].map(c=>[c.style.left,c.style.width])));
   const {baseline,target}=before.plan;
   const scores=[baseline,baseline+comparison.change];
   const min=Math.min(0,...scores,target),max=Math.max(0,...scores,target);
   const position=v=>5+90*(v-min)/(max-min||1);
   scales.forEach(([bar,zero,line],i)=>{
    assert.ok(Math.abs(parseFloat(bar[1])-Math.abs(position(scores[i])-position(0)))<.0001);
    assert.ok(Math.abs(parseFloat(zero[0])-position(0))<.0001);
    assert.ok(Math.abs(parseFloat(line[0])-position(target))<.0001);
   });
   const points=comparison.result.rows.map(r=>r[1]),peak=Math.max(...points.map(Math.abs))||1;
   const bars=await $('otherChart').locator('.fill').evaluateAll(nodes=>nodes.map(n=>[parseFloat(n.style.width),n.classList.contains('negative')]));
   assert.equal(points.length,bars.length);
   bars.forEach(([w,negative],i)=>{assert.equal(negative,points[i]<0);assert.ok(Math.abs(w-50*Math.abs(points[i])/peak)<.0001)});
   if(await $('omit').isVisible()){
     await $('omit').locator('summary').click();await click('measure');
     assert.equal(await $('impactRows').locator('tr').count(),id==='validation'?2:before.plan.rows.length);
     assert.match(await txt('impact'),/omissions/);
   }
   if(id==='blind'){
    assert.match(await txt('verdict'),/Only the first/);
    assert.match(await txt('secondReading'),/one row later/);
    await fit('reveal');
    await $('compareDetails').locator('summary').click();await scan('review');
    await fit('details');
   }
   await click('restart');assert.equal(await txt('secondInputs'),'');assert.equal(await txt('impactRows'),'');
   await load('file',{...comparison,decision:'WRONG',result:{reading:'WRONG'},plan:{...comparison.plan,baseline:999}},'review.json');
   await has('trialStatus','reopened');
   assert.equal(await txt('verdict'),comparison.decision);
   assert.equal(await txt('testRead'),comparison.result.reading);
   assert.doesNotMatch(await txt('trial'),/WRONG/);
   summary.methods.push(id);
   await click('restart');
 }
 await $('method').selectOption('blind');
 await $('target').fill('');assert.ok(await $('lock').isDisabled());
 await $('target').fill('0.2');
 await $('mode').selectOption('separate');await click('lock');
 await load('secondFile','not a,number');await $('trialError').waitFor();
 assert.ok(await $('reveal').isDisabled());
 await load('secondFile',await $('values').inputValue());await has('trialStatus','File loaded');await click('reveal');
 await has('trialError','exactly match');assert.ok(await $('reveal').isDisabled());
 await load('secondFile','0,1\n1,2.987654\n1,1.1');await has('trialStatus','File loaded');
 assert.ok(!(await p.locator('body').textContent()).includes('2.987654'));
 const plan=await save('savePlan');assert.ok(!JSON.stringify(plan).includes('2.987654'));
 await click('reveal');assert.ok((await txt('secondInputs')).includes('2.987654'));
 await click('restart');
 await $('mode').selectOption('dated');
 const demo=await save('template');assert.ok(demo.startsWith('date,entry,return_pct'));
 await load('datedFile',dated);await has('trialStatus','Only the first');
 assert.equal((await $('values').inputValue()).split('\n').length,9);
 assert.match(await txt('dateInfo'),/5 reserved from 2025-03-11/);
 assert.ok(!(await p.locator('body').textContent()).includes('17.12345'));
 assert.ok(!JSON.stringify(await save('save')).includes('17.12345'));
 await $('percent').fill('50');
 assert.ok(await $('firstSample').isHidden()&&await $('checks').isHidden()&&await $('save').isDisabled());
 await load('datedFile',dated);await has('trialError','already shown');
 assert.ok(await $('lock').isDisabled());
 await $('percent').fill('49');await $('percent').fill('50');
 await load('datedFile',dated.replaceAll('\n','\r\n'));await has('trialError','already shown in this tab');
 assert.ok(await $('lock').isDisabled()&&await $('savePlan').isDisabled());
 await $('percent').fill('30');
 await $('gap').fill('2');assert.ok(await $('lock').isDisabled());
 await load('datedFile',dated);await has('trialStatus','Only the first');
 assert.equal((await $('values').inputValue()).split('\n').length,8);
 await fit('dated');await scan('dated');
 await click('lock');const datedPlan=await save('savePlan');
 assert.ok(!JSON.stringify(datedPlan).includes('17.12345'));assert.ok(!JSON.stringify(datedPlan).includes('private.csv'));
 await click('restart');assert.ok(await $('resume').isVisible());
 await load('savedFile',datedPlan,'plan.json');await has('trialStatus','Saved plan');
 assert.ok(await $('reveal').isDisabled());
 await load('secondFile',dated.replace('17.12345','16'));await has('trialError','does not match');
 assert.ok(await $('reveal').isDisabled());
 await load('secondFile',dated);await has('trialStatus','File loaded');await click('reveal');
 assert.ok((await txt('secondInputs')).includes('17.12345'));
 const final=await save('saveReview');
 assert.equal(final.lockedAtUTC,datedPlan.lockedAtUTC);
 assert.equal(final.secondDates.length,5);
 await load('originalCSV',dated);await has('originalStatus','Both samples and dates match');
 await load('originalCSV',dated.replace('17.12345','16'));await has('originalStatus','does not match');
 assert.equal(final.timing.second.matched,2);
 assert.deepEqual(final.second,[[0,.4],[1,.5],[0,.6],[1,17.12345],[0,.8]]);
 assert.ok(Math.abs(final.result.metrics[0][1]-8.791725)<1e-9);
 await click('restart');await click('explore');
 await $('values').fill('1,5\n0,2');await $('omit').locator('summary').click();await click('measure');
 assert.match(await txt('impact'),/No omission/);
 await $('tune').fill('3');assert.ok(await $('sensitivity').isHidden());
 await $('values').fill('0,0\n1,-101');assert.ok(await $('save').isDisabled());assert.ok(await $('checks').isHidden());
 assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
 console.log('Blind validation passed',summary);
 fs.writeFileSync(path.join(images,'..','validation-'+name+(offline?'-offline':'')+'.json'),JSON.stringify(summary,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
