// Reuse the Phase I Canvas recorder in tests/block_validation/observe.cjs.
const assert=require('node:assert/strict'),fs=require('node:fs/promises');
module.exports=async function observeReplay(page,visit){
 const get=sel=>page.locator(sel);
 const download=async()=>{
  const wait=page.waitForEvent('download');
  await get('#save').click();
  return JSON.parse(await fs.readFile(await (await wait).path(),'utf8'));
 };
 const upload=async(sel,data)=>get(sel).setInputFiles({name:'study.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 for(const id of await get('#template [data-study]').evaluateAll(opts=>opts.map(o=>o.value))){
  await get('#template').selectOption(id);
  const study=await download(),amount=await get('#cAmount').textContent();
  assert.equal(study.id,id);
  study.explanation.result.value=1e15;study.explanation.risk='INJECTED';
  await get('#template').selectOption('Long call');
  await upload('#saved',study);await get('#contractPlot').waitFor();
  assert.equal(await get('#cAmount').textContent(),amount);
  assert.doesNotMatch(await get('#cRisk').textContent(),/INJECTED/);
  await get('#lineView').click();await get('#explain').uncheck();assert.ok(!await get('#cReading').isVisible());
  await get('#explain').check();
 }
 await get('#browseStudies').click();
 assert.equal(await get('#template option').count(),66);
 await get('#cy').press('ArrowUp');await get('#term0').fill('');
 assert.ok(await get('#save').isDisabled());assert.ok(!await get('#ownership').isVisible());
 await get('#reset').click();assert.ok(await get('#ownership').isVisible());
 await visit('/toolkit/audit/','Backtest-Audit.html');
 const audit=await download();
 await visit('/toolkit/replay/','Research-Replay.html');
 await get('#tools button').first().waitFor();
 const out={};
 for(const width of [1440,320,390,768,945,1150]){
  await page.setViewportSize({width,height:1050});
  for(const id of await get('#researchList option').evaluateAll(opts=>opts.map(o=>o.value))){
   await get('#researchList').selectOption(id);
   const snap=async()=>page.evaluate(async()=>{
    await new Promise(requestAnimationFrame);
    const read=id=>document.getElementById(id).textContent;
    const trace=traceOf(document.getElementById('history'));
    const {w,h,texts}=trace;
    for(const [t,x,y,align,n] of texts){
      const left=x-n*({center:.5,right:1,left:0}[align]);
      if(left<-.1||left+n>w+.1||y<7||y>h)throw Error('Clipped label '+t+' at '+innerWidth);
    }
    if(!w||document.documentElement.scrollWidth>innerWidth+1)throw Error('Layout at '+innerWidth);
    return {trace,stats:[0,1,2,3].map(i=>document.querySelector('#s'+i+' dd').textContent),note:read('result'),chart:read('chartText'),
       guide:['what','when','risk','basis'].map(read),focus:read('focusText'),cells:[...document.querySelectorAll('#rows tr')].map(row=>[...row.cells].map(td=>td.textContent))};
   });
   const initial=await snap();
   if(width!==1440){out[id].labels+=initial.trace.texts.length;continue;}
   const cases=[];
   for(const preset of await get('#examples button').all()){
    await get('#reset').click();
    await preset.click();cases.push(await snap());
   }
   await get('#reset').click();
   const data=await download();
   assert.equal(data.id,id);
   await get('#cursor').press('Home');const start=await get('#focusText').textContent();
   data.result.stats[0]=999999;data.guide.explanation='INJECTED';
   await get('#params input').first().fill('');
   assert.ok(await get('#save').isDisabled());assert.ok(!await get('#graphic').isVisible());
   await upload('#input',data);await get('#graphic').waitFor();
   assert.equal(await get('#result').textContent(),initial.note);
   assert.deepEqual((await snap()).stats,initial.stats);
   await get('#explain').uncheck();assert.ok(!await get('#chartText').isVisible());
   assert.ok(await get('#risk').isVisible());await get('#explain').check();
   out[id]={initial,cases,start,labels:0};
   if(id==='walk'){
    await get('#fold').selectOption('1');
    assert.match(await get('#foldText').textContent(),/Test /);
   }
   if(id==='stress'){await get('#next').click();assert.match(await get('#page').textContent(),/2 \/ 2/);await get('#previous').click();}
  }
 }
 await upload('#input',audit);await get('#param-cost').waitFor();
 await page.waitForFunction(()=>document.querySelector('#stamp').textContent.includes('Imported audit'));
 assert.equal(Number(await get('#param-cost').inputValue()),5);
 await upload('#input',{version:'bb-block/research-1',id:'double_calendar',rows:audit.rows});
 await page.waitForFunction(()=>document.getElementById('error').textContent.includes('payoff grid'));
 assert.ok(await get('#save').isDisabled());
 await get('#input').setInputFiles({name:'flat.csv',mimeType:'text/csv',buffer:Buffer.from('date,return\n2025-01-01,0\n2025-01-02,0')});
 await get('#param-run').waitFor();assert.equal(await get('#s2 dd').first().textContent(),'2');
 await get('#researchList').selectOption('walk');assert.ok(await get('#save').isDisabled());
 await get('#sample').click();assert.ok(await get('#save').isEnabled());
 console.log('Passed 97 export round trips, 31 tools at 6 widths, compact views, invalid edits and audit transfer.');
 return out;
};
