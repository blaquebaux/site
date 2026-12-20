const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
(async()=>{

 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--disable-gpu']});
 const page=await b.newPage({viewport:{width:1360,height:950},reducedMotion:'reduce'});
 const base='http://127.0.0.1:8776',errors=[],remote=[];
 page.setDefaultTimeout(4200);
 await page.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.protocol==='file:')return r.continue();
   if(u.origin!==base){remote.push(u.href);return r.abort()}
   const file=path.join(process.env.PUBLIC_BUILD,u.pathname+(u.pathname.endsWith('/')?'index.html':''));
   try{await fs.access(file);return r.fulfill({path:file,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})})}catch{errors.push(file);return r.abort()}
 });
 page.on('pageerror',e=>{console.log('ERROR',e.message);errors.push(e.message)});
 const visit=async a=>{
   await page.setViewportSize({width:1360,height:950});
   await page.goto(base+'/'+a+'/');
   await page.waitForTimeout(160);
 };
 const $=s=>page.locator(s),shot=async (s,name)=>{await $(s).first().screenshot({path:process.env.IMAGE_DIR+'/check-'+name+'.png'})};
 async function widths(a){
   for (const w of [1360,768,375,320]){
     await page.setViewportSize({width:w,height:950});
     await page.waitForTimeout(85);
     const check=await page.evaluate(()=>({body:document.documentElement.scrollWidth-window.innerWidth,guides:[...document.querySelectorAll('.bb-reading,.bb-layer,.bb-steps,#examples,#positionGuide,#chartGuide')].filter(x=>x.clientWidth>0&&x.scrollWidth>x.clientWidth+2).map(x=>x.innerText.slice(0,60))}));
     if(check.body>1||check.guides.length)console.log('overflow',a,w,check);
     assert.deepEqual(check.guides,[]);assert.ok(check.body<=1,a+' has horizontal scroll at '+w);
     if(w===375&&['block/builder','block','labs','analysis','tracker'].includes(a))await shot(a==='block/builder'?'#chartGuide':'.bb-reading:visible',a.replace('/','-')+'-mobile');
   }
 }
 try {
  await visit('block/builder');
  const names=await $('#template option').evaluateAll(options=>options.map(o=>o.value).filter(k=>/^[A-Z]/.test(k)));
  assert.equal(names.length,32);
  for(const name of names){
    await $('#template').selectOption(name);
    assert.equal(await $('#examples button').count(),3,name);
    for(const selector of ['#what','#when','#risk','#bound','#chartReading','#axes','#exampleText'])assert.ok((await $(selector).innerText()).length>20,name+selector);
    for(let i=0;i<3;i++){
      const btn=$('#examples button').nth(i);
      const expected=(await btn.locator('span').last().innerText()).replace(/^\+/,'');
      await btn.evaluate(e=>e.click());
      assert.equal(await $('#left').inputValue(),'0');
      assert.equal(await $('#pl').innerText(),expected,name);
    }
  }
  await $('#template').selectOption('Iron condor');
  await $('#view2').click();assert.match(await $('#axes').innerText(),/gold curve/);
  await $('#expiry').click();assert.doesNotMatch(await $('#axes').innerText(),/gold curve/);
  await $('#view3').click();assert.match(await $('#axes').innerText(),/Depth/);
  await $('#explain').uncheck();assert.ok(await $('#bound').isVisible());assert.ok(!await $('#chartGuide').isVisible());
  await page.emulateMedia({media:'print'});assert.ok(await $('#chartGuide').isVisible());await page.emulateMedia({media:'screen'});
  await $('#explain').check();
  await $('.remove').last().click();
  assert.ok(await $('#custom').isVisible());assert.match(await $('#bound').innerText(),/no upper limit/);
  await $('input[aria-label="Leg 1 strike"]').fill('');assert.ok(!await $('#positionGuide').isVisible());
  await $('#reset').click();assert.ok(!await $('#custom').isVisible());
  await shot('.workspace','builder');await widths('block/builder');
  console.log('32 templates, 96 expiry cases and edits passed');
  await visit('block');
  const count=await page.evaluate(()=>{
    let guides=new Set(),paths=0,steps=0,links=0;
    for(const button of document.querySelectorAll('.asset-btn')){
      button.click();
      for(const item of document.querySelectorAll('.strategy-rail:not(.hidden) .strategy-item')){
        item.click();
        const v=document.querySelector('.generic-content.active')||document.querySelector('.demo-content:not(.hidden)');
        const guide=v.querySelector('.bb-reading');
        if(guide.querySelectorAll('.bb-columns>div').length!==3)throw Error(item.dataset.id);
        guides.add(guide.innerText);
        if(!guide.querySelector('a').hidden)links++;
        if(v.querySelector('.payoff')||v.querySelector('#profileChart')?.style.display==='block')paths++;
        else if(v.querySelectorAll('#settlementSteps:not([hidden]) li').length===3)steps++;
        else throw Error('chart '+item.dataset.id);
      }
    }
    return {total:guides.size,paths,steps,links};
  });
  console.log('BLOCK',count);
  assert.equal(count.total,120);assert.equal(count.links,120);
  await $('[data-asset=Equity]').click();
  await $('[data-id=eqd_iron_condor]').click();
  await shot('.generic-content .bb-reading','block');await shot('#profileChart','condor');
  const link=await $('.generic-content .bb-more').getAttribute('href');
  assert.match(link,/eqd_iron_condor/);
  await $('[data-id=eqd_autocall]').click();await shot('#settlementSteps','steps');
  await widths('block');
  await $('[data-id=eqd_butterfly]').click();await $('.generic-content .bb-more').click();
  await $('#template option[data-entry=eqd_butterfly]').waitFor({state:'attached'});assert.equal(await $('#template').inputValue(),'Call butterfly');
  for (const [a,n] of Object.entries({tracker:7,analysis:2,corpus:1,labs:25,capstone:2,toolkit:1,bumble:1})){
    await visit(a);
    if(a==='analysis'){
      await page.waitForFunction(()=>document.querySelector('#asof').textContent.includes('priced instruments'));
      await $('#tickers').fill('AAPL SPY UNKNOWNXYZ');await $('#run').click();
      assert.match(await $('#out').innerText(),/Missing tickers are excluded/);
    }
    if(a==='tracker'){
      await page.waitForFunction(()=>document.querySelector('#bb-relative').textContent.includes('returned'));
      const init=await $('#bb-relative').innerText();
      await $('#sel').selectOption({index:1});if(init===await $('#bb-relative').innerText())await $('#sel').selectOption({index:2});
      assert.notEqual(init,await $('#bb-relative').innerText());
      for(const k of ['heatmap','quotes','screener','macro','options','crypto','chart']){
        await $('#tab-'+k).click();assert.ok(await $('#panel-'+k+' .bb-reading').isVisible());
      }
    }
    if(a==='bumble'){await $('.msg').first().click();assert.ok(await $('#detail').isVisible())}
    if(a==='toolkit')assert.equal(await $('.bb-layer').count(),16);
    if(a==='corpus')assert.ok(await $('.provenance-drawer').count()>0);
    assert.equal(await $('.bb-reading').count(),n,a);
    if(a==='labs'){await $('.bb-reading').first().scrollIntoViewIfNeeded();await page.waitForTimeout(810)}
    await shot('.bb-reading:visible',a);
    const summary=$('.bb-reading:visible>summary').first();
    await summary.click();assert.ok(!await $('.bb-reading:visible .bb-columns').first().isVisible());
    await summary.click();
    await widths(a);console.log(a,'ok');
  }
  assert.deepEqual(errors,[]);

  console.log('Site apps passed with all external requests blocked');
 }finally{await b.close()}
})().catch(e=>{console.error(String(e).slice(0,700),e.stack?.slice(-480));process.exitCode=1});
