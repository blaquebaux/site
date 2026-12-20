const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
(async()=>{
  const root=process.env.PUBLIC_BUILD,base='http://127.0.0.1:8777';
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--disable-gpu']});
  const page=await browser.newPage({reducedMotion:'reduce'});
  const $=s=>page.locator(s);
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const read=f=>JSON.parse(fs.readFileSync(path.join(root,f)));
  const data=read('analysis/data.json'),options=read('tracker/options.json');
  const stale='OLDTEST';
  data.stats[stale]={...data.stats.SPY,asof:'2000-01-01'};
  data.meta[stale]=data.meta.SPY;
  for(const c of options.chains)delete c.quote;
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==base)return route.abort();
    if(url.pathname==='/analysis/data.json')return route.fulfill({json:data});
    if(url.pathname==='/tracker/options.json')return route.fulfill({json:options});
    const file=path.join(root,url.pathname+(url.pathname.endsWith('/')?'index.html':''));
    return fs.existsSync(file)?route.fulfill({path:file}):route.abort();
  });
  const shot=async(selector,name)=>$(selector).screenshot({path:path.join(process.env.IMAGE_DIR,name+'.png')});
  async function width(w){
    await page.setViewportSize({width:w,height:950});
    await page.waitForTimeout(50);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow at '+w+' on '+page.url());
  }
  try{
    await page.goto(base+'/about/');
    for(const w of [1440,1024,768,375,320]){
      await width(w);
      assert.ok(await $('.transparency p a').evaluate(a=>{
        const s=getComputedStyle(a),p=getComputedStyle(a.parentElement);
        return a.innerText==='Corpus'&&a.getAttribute('href')==='/corpus/#coverage'&&s.display==='inline'&&
          p.fontSize===s.fontSize&&p.lineHeight===s.lineHeight&&s.backgroundColor==='rgba(0, 0, 0, 0)'&&
          s.padding==='0px'&&s.borderTopWidth==='0px'&&s.textDecorationLine==='underline';
      }));
      assert.equal(await $('.transparency-actions a').count(),2);
      assert.ok(await $('.transparency-actions a').first().evaluate(a=>parseFloat(getComputedStyle(a).paddingTop)>0));
      if([1440,320].includes(w))await shot('.transparency','corpus-'+w);
    }
    await page.goto(base+'/analysis/');
    await page.waitForFunction(()=>document.querySelector('#asof').textContent.includes('priced instruments'));
    assert.match(await $('#asof').innerText(),new RegExp(data.n+' priced instruments'));
    async function analyze(text){await $('#tickers').fill(text);await $('#run').click();return $('#out').innerText();}
    for(const input of [stale,'AAPL '+stale]){
      const text=await analyze(input);
      assert.match(text,/last close 2000-01-01/i);
      assert.ok(await $('#researchExport').isDisabled());
      assert.equal(await $('#out .tk').count(),input===stale?0:1);
    }
    await width(1360);
    const result=await analyze('SPY SPY BTC');
    assert.ok(result.includes(String(data.stats.BTC.px))&&result.includes(String(data.stats.SPY.pairs)));
    assert.equal(await $('#out .tk').count(),2);
    assert.ok(await $('#researchExport').isEnabled());
    const unclassified=Object.keys(data.meta).find(t=>data.meta[t].classification_state==='automated_unclassified');
    assert.match(await analyze('SPY '+unclassified),/skew classification incomplete/i);
    await $('#goal').selectOption('income');
    assert.ok(await $('#researchExport').isDisabled());
    await analyze('SPCX');assert.match(await $('#out').innerText(),/1y\s+n\/a/i);
    delete data.stats[stale];delete data.meta[stale];
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#asof').textContent.includes('priced instruments'));
    await analyze('SPY QQQ IWM');
    await shot('#holdings','analysis-holdings');
    await page.goto(base+'/tracker/');
    async function open(){
      await $('#tab-options').click();
      await page.waitForFunction(()=>document.querySelector('#optionBody tr'));
    }
    await open();
    assert.equal(await $('#optionSymbol option').count(),3);
    for(const {symbol,model} of options.chains){
      await $('#optionSymbol').selectOption(symbol);
      assert.equal(await $('#optionTitle').textContent(),'Illustrative model prices');
      assert.ok((await $('#optionNote').textContent()).includes(model.asOf));
      assert.ok((await $('#optionNote').textContent()).includes((100*model.vol).toFixed(2)+'%'));
      assert.doesNotMatch(await $('#optionHead').textContent(),/bid|ask|open int/i);
      for(const {days,rows} of model.scenarios){
        await $('#optionExpiry').selectOption(String(days));
        const prices=await $('#optionBody tr').evaluateAll(tr=>tr.map(r=>[...r.cells].map(c=>c.textContent)));
        const format=v=>v>0&&v<0.005?'<$0.01':'$'+v.toFixed(2);
        assert.deepEqual(prices,rows.map(r=>[r.call,r.strike,r.put].map(format)));
        assert.equal(await $('#optionBody .atm').count(),1);
      }
    }
    for(const w of [1440,768,375,320]){
      await width(w);
      assert.ok(await $('.option-wrap').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      if(w===1440||w===375)await shot('#panel-options','options-'+w);
    }
    await width(1280);
    const now=Date.now(),iso=n=>new Date(now+n*3600000).toISOString();
    const leg={strike:101,bid:1.1,ask:1.2,openInterest:2};
    const e={date:iso(120).slice(0,10),calls:[leg],puts:[leg]};
    const q={source:'Nasdaq',symbol:'SPY',asOf:iso(-2),underlyingPrice:101,expirations:[e]};
    for(const [i,patch] of [{},{asOf:iso(-37)},{asOf:iso(1)},{expirations:[{...e,date:iso(-72).slice(0,10)}]},
        {expirations:[{...e,calls:[{...leg,bid:9}]}]},{asOf:null}].entries()){
      options.chains[0].quote={...q,...patch};
      await page.reload();await open();
      assert.equal(await $('#optionTitle').textContent(),i?'Illustrative model prices':'Indicative options quotes');
      assert.equal(await $('#optionBody tr').count(),i?11:1);
      assert.equal(await $('#optionHead th').count(),i?3:7);
    }
    assert.deepEqual(errors,[]);
    console.log('All 198 model prices and 99 strikes, quote freshness and fallback, Analysis exclusions and inline Corpus layout passed.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
