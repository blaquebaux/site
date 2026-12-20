const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
(async()=>{

 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--disable-gpu']});
 const p=await browser.newPage({viewport:{width:1400,height:1030},reducedMotion:'reduce',acceptDownloads:true});
 const base='http://127.0.0.1:8776',errors=[],remote=[];
 p.setDefaultTimeout(4500);

 const url=a=>base+'/block/'+(a==='builder'?'builder/':'');
 await p.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.protocol==='file:')return r.continue();
   if(u.origin!==base){remote.push(u.href);return r.abort()}
   const file=path.join(process.env.PUBLIC_BUILD,u.pathname+(u.pathname.endsWith('/')?'index.html':''));
   try{await fs.access(file);return r.fulfill({path:file,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})})}catch{errors.push(file);return r.abort()}
 });
 p.on('pageerror',e=>{console.log('ERROR',e.message);errors.push(e.message)});
 const $=s=>p.locator(s),text=async s=>$(s).innerText(),resize=async w=>p.setViewportSize({width:w,height:1050});
 const visit=async (a,params='')=>{await p.goto(url(a)+params);await p.waitForTimeout(150)};
 const ss=async name=>{await p.waitForTimeout(120);await p.screenshot({fullPage:true,path:process.env.IMAGE_DIR+'/ops-expand-'+name+'.png'})};
 const upload=async data=>$('#saved').setInputFiles({name:'sample.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 try{
  await visit('builder');
  assert.equal(await $('#template option').count(),208);
  assert.equal(await $('#template [data-entry]').count(),120);
  assert.equal(await $('#activeName').innerText(),'Iron Condor');
  await ss('default');
  await $('#asset').selectOption({label:'Equity · 28'});assert.equal(await $('#template [data-entry]').count(),28);
  await $('#search').fill('barrier');await $('#search').press('Enter');assert.equal(await $('#template').inputValue(),'eqd_barrier');
  await $('#clearFilter').click();await ss('barrier');
  await $('#cases button').first().click();const earlier=await text('#cAmount');
  await $('#cases button').nth(1).click();assert.notEqual(earlier,await text('#cAmount'));
  await $('#lineView').click();await ss('2d');
  await $('#search').fill('impossible!!!!!');assert.ok(await $('#template').isDisabled());await $('#clearFilter').click();
  await $('#template').selectOption('eqd_calendar_spread');await ss('calendar');
  await $('#contractCanvas').press('ArrowRight');await $('#cHome').click();
  await $('#term1').fill('');assert.ok(await $('#save').isDisabled());assert.ok(!await $('#contractPlot').isVisible());
  await $('#term1').fill('65');await $('#cx').press('ArrowRight');
  await $('#lineView').click();await $('#explain').uncheck();assert.ok(!await $('#cWhat').isVisible());assert.ok(await $('#basis').isVisible());await $('#explain').check();
  const promise=p.waitForEvent('download');await $('#save').click();const dl=await promise;const d=JSON.parse(await fs.readFile(await dl.path(),'utf8'));
  assert.equal(d.id,'eqd_calendar_spread');assert.equal(d.inputs.terms[1],65);
  const old=await text('#cAmount');d.explanation.result.value=999;d.explanation.risk='untrusted';
  await $('#template').selectOption('Short call');await upload(d);
  await $('#contractPlot').waitFor();assert.equal(await text('#cAmount'),old);assert.doesNotMatch(await text('#cRisk'),/untrusted/);assert.equal(await $('#lineView').getAttribute('aria-pressed'),'true');
  await upload({...d,inputs:{...d.inputs,terms:[1]}});await $('#error').waitFor();assert.equal(await text('#cAmount'),old);await $('#reset').click();
  for(const id of ['fx_one_touch','swaption_bermudan','cds_nth_to_default','com_crack_spread','muni_fees','deposit','xccy_non_mtm_onshore','irs_ois','credit_linked_note']){
    await $('#template').selectOption(id);await p.waitForTimeout(45);assert.ok(await $('#cAmount').isVisible(),id);
    if(['fx_one_touch','cds_nth_to_default','muni_fees','irs_ois'].includes(id))await ss(id);
  }
  const coverage=await p.evaluate(async()=>{
    const get=id=>document.getElementById(id),s=get('template');
    const opt=[...s.options].map(o=>[o.value,o.dataset.entry]);
    let count=0,extras=0,cases=0,maps=0,grids=0;
    for(const [key,id] of opt){
      s.value=key;s.dispatchEvent(new Event('change'));
      const legs=!get('positionMode').hidden,root=legs?'examples':'cases';
      if(!get('error').hidden||get('save').disabled)throw Error(key+' error '+get('error').innerText);
      if(id){count++;if(!get('referenceLink').href.includes('entry='+id+'#'))throw Error('broken link '+id)}else extras++;
      if(!legs){
        get('lineView').click();await new Promise(requestAnimationFrame);
        get('wideView').click();await new Promise(requestAnimationFrame);
        if(get('wideView').textContent==='Scenario map')maps++;else grids++;
        for(const k of ['cWhat','cWhen','cRisk','cReading','cAxes','cOutcome','basis'])if(get(k).textContent.length<15)throw Error(key+' missing '+k);
        if(!get('flows').childElementCount)throw Error(key+' missing components');
      }
      if(get(root).childElementCount!==3)throw Error(key+' count');
      for(const btn of get(root).children){
        const target=btn.lastElementChild.textContent.replace(/^\+/,'');
        btn.click();cases++;
        if(get(legs?'pl':'cAmount').textContent!==target)throw Error(key+' totals '+target+' '+get(legs?'pl':'cAmount').textContent);
      }
    }
    return {count,extras,cases,maps,grids};
  });
  console.log('Interactive coverage',coverage);
  assert.equal(coverage.cases,624);
  for(const width of [320,375,768,945,1100,1400]){
    await resize(width);
    if(width===375){await $('#template').selectOption('eqd_autocall');await ss('phone')}
    const overflow=await p.evaluate(()=>{
      const s=document.querySelector('#template'),out=[];
      for(const choice of [...s.options].map(o=>o.value)){
        s.value=choice;s.dispatchEvent(new Event('change'));
        if(document.documentElement.scrollWidth>innerWidth+1)out.push([choice,document.documentElement.scrollWidth]);
      }
      return out;
    });if(overflow.length)console.log('overflow',width,overflow.slice(0,6));
    assert.equal(overflow.length,0,'width '+width);
  }
  await visit('reference');
  const refs=await p.evaluate(()=>{
    const result=[];
    for(const a of document.querySelectorAll('.asset-btn')){
      a.click();for(const item of document.querySelectorAll('.strategy-rail:not(.hidden) .strategy-item')){
        item.click();const guide=document.querySelector('.generic-content.active .bb-more')||document.querySelector('.demo-content:not(.hidden) .bb-more');
        result.push([item.dataset.id,new URL(guide.href).searchParams.get('strategy'),guide.hidden]);
      }
    }return result;
  });
  assert.equal(refs.length,120);assert.ok(refs.every(([a,b,h])=>a===b&&!h));
  await $('[data-asset=Rates]').click();await $('[data-id=irs_ois]').click();await $('.generic-content .bb-more').click();
  await $('#contractModeUnused,#contractGuide').first().waitFor();assert.equal(await $('#template').inputValue(),'irs_ois');
  await $('#referenceLink').click();await $('.generic-content.active').waitFor();assert.equal(await text('#genericTitle'),'OIS SWAP');
  await visit('builder','?strategy=Long%20put');assert.equal(await $('#template').inputValue(),'Long put');
  await visit('builder','?strategy=eqd_condor');assert.equal(await $('#template').inputValue(),'Call condor');
  assert.deepEqual(errors,[]);
  console.log('All browser, import, chart, deep link and width checks passed.','Staged preview');
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message?.slice(0,600),e.stack?.slice(-440));process.exitCode=1});
