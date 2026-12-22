const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const engines=require('playwright'),name=process.env.TEST_ENGINE||'chromium';
const root=process.env.PUBLIC_BUILD,images=process.env.IMAGE_DIR,base='http://127.0.0.1:8867';
const market=JSON.parse(fs.readFileSync(root+'/analysis/data.json'));
const file=(body,type='csv')=>({name:'holdings.'+type,mimeType:type==='csv'?'text/csv':'application/json',buffer:Buffer.from(typeof body==='string'?body:JSON.stringify(body))});
const csv='ticker,value_usd\nAAPL,40000\nNVDA,30000\nSPY,15000\nTLT,10000\nGLD,5000';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,JSON.stringify({a,b}));
const report={engine:name,widths:[1440,1024,768,390,320],axe:{},routes:[]};
(async()=>{
 const browser=await engines[name].launch(name==='chromium'?{executablePath:process.env.CHROME_BIN,args:['--disable-gpu']}:name==='webkit'?{executablePath:engines.webkit.executablePath()}:{});
 try{
 const ctx=await browser.newContext({acceptDownloads:true,viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors=[],requests=[];
 let offline=false,sampleSignals=false,missingHistory=false;
 const today=new Date().toISOString().slice(0,10);
 const fixture={id:'valid-sample',sender:'TAPE',tkr:'AAPL',chip:'TAPE',ts:today,date:today,head:'Illustrative AAPL item',note:'Testing route only',cls:'watch',evi:'unconfirmed',detail:{title:'Illustrative signal test',sections:[]}};
 ctx.setDefaultTimeout(9600);
 ctx.on('page',p=>p.on('pageerror',e=>{console.error(e);errors.push(e.message)}));
 await ctx.route('**/*',r=>{
  const req=r.request(),u=new URL(req.url());
  if(u.origin!==base){errors.push('external '+u.origin);return r.abort()}
  requests.push(u.href);assert.equal(req.method(),'GET');
  if(missingHistory&&u.pathname==='/labs/history.json')return r.abort();
  if(offline&&u.pathname.startsWith('/bumble/'))return r.abort();
  if(sampleSignals&&u.pathname==='/bumble/feed.json')return r.fulfill({json:{events:[fixture],generated_at:new Date().toISOString()}});
  const filename=path.join(root,u.pathname+(u.pathname.endsWith('/')?'index.html':''));
  if(!fs.existsSync(filename)){errors.push('missing '+u.pathname);return r.abort()}
  return r.fulfill({path:filename,...(filename.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
 });
 const download=async(p,id)=>{const wait=p.waitForEvent('download');await p.click('#'+id);return JSON.parse(fs.readFileSync(await (await wait).path(),'utf8'))};
 const open=async(p,id)=>{const wait=p.waitForEvent('popup');await p.click('#'+id);const tab=await wait;await tab.waitForLoadState('load');report.routes.push(new URL(tab.url()).pathname);return tab};
 const scan=async(p,selector,id)=>{
  if(name!=='chromium')return;
  if(!await p.evaluate(()=>!!window.axe))await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const issues=await p.evaluate(async sel=>(await axe.run(document.querySelector(sel),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary])]),selector);
  report.axe[id]=issues.length;assert.deepEqual(issues,[]);
 };
 async function layout(p,sel,id){
  for(const width of report.widths){
   await p.setViewportSize({width,height:970});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   if(!await p.evaluate(q=>document.documentElement.scrollWidth<=innerWidth+1&&document.querySelector(q).scrollWidth<=innerWidth+1,sel)){
    const wide=await p.evaluate(()=>[...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth+2).slice(0,8).map(el=>[el.tagName,el.className,el.id,el.getBoundingClientRect().right]));
    console.log(id,width,JSON.stringify(wide));errors.push('overflow '+id+' '+width);
   }
   if(name==='chromium'&&[1440,390].includes(width))await p.locator(sel).screenshot({path:path.join(images,id+'-'+width+'.png'),style:'.bb-site-nav{visibility:hidden!important}'});
  }
  await p.setViewportSize({width:1440,height:1000});
 }
 const p=await ctx.newPage();
 await p.goto(base+'/analysis/');await p.waitForFunction(()=>document.getElementById('asof').textContent.includes('example tickers'));
 if(market.asof>='2026-12-08'){
  await p.fill('#tickers','OMH OMSW SPY');await p.click('#run');
  assert.match(await p.textContent('#out'),/OMH changed to OMSW/);
  assert.ok(await p.isDisabled('#tryWeights')&&await p.isDisabled('#researchExport'));
  assert.equal(await p.locator('#out .tk b:first-child').evaluateAll(ns=>ns.filter(n=>n.textContent==='OMH').length),0);
  if(!market.stats.CRACU){
   await p.fill('#tickers','CRACU SPY');await p.click('#run');
   assert.match(await p.textContent('#out'),/unit, separate from CRAC shares/);
   assert.ok(await p.isDisabled('#tryWeights')&&await p.isDisabled('#researchExport'));
  }
 }
 await p.selectOption('#goal','preservation');
 await p.setInputFiles('#portfolioCSV',file(csv));await p.locator('#tryWeights:enabled').waitFor();
 const orig=await download(p,'researchExport');
 assert.equal(orig.label,'Illustrative market inputs');assert.equal(orig.goal,'preservation');assert.equal(orig.amount,100000);assert.equal(orig.basis,'value');
 const expected=['AAPL','NVDA','SPY','TLT','GLD'],w=[.4,.3,.15,.1,.05];
 const beta=(weights)=>weights.reduce((z,v,i)=>z+v*market.stats[expected[i]].betaSPY,0);
 const f=expected.map(t=>market.factors.map(k=>market.stats[t].fx[k]));
 const unit=v=>v.map(x=>x/Math.hypot(...v));
 const product=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const similarity=(a,b)=>product(unit(a),unit(b));
 const risk=w.map((v,i)=>v*w.reduce((s,x,j)=>s+x*Math.max(0,similarity(f[i],f[j])),0)).reduce((a,b)=>a+b);
 const factors=market.factors.map((k,j)=>product(w,f.map(v=>v[j])));
 const mandate=market.factors.map(k=>({LOWVOL:.4,GOLD:.4,RATES:.3,VOL:.4})[k]||0);
 const scores=await p.locator('#out .tile b').allTextContents();
 assert.equal(scores[0],(1/risk).toFixed(1));
 assert.equal(scores[3],(100*similarity(factors,mandate)).toFixed(0)+'%');
 assert.deepEqual(orig.records.map(r=>r.ticker),expected);orig.records.forEach((r,i)=>near(r.weight,w[i]));
 assert.ok((await p.textContent('#bridgeNote')).includes(beta(w).toFixed(3)));
 await p.waitForFunction(()=>!document.getElementById('newsState').textContent.includes('Checking'));
 await layout(p,'#portfolioNext','analysis');await scan(p,'#portfolioNext','results');await scan(p,'#holdings','input');await scan(p,'body','full results');
 if(await p.locator('#newsMatches a[href*="brief/"]').count()){
  const link=p.locator('#newsMatches a[href*="brief/"]').first(),title=await link.locator('strong').textContent();
  const wait=ctx.waitForEvent('page');await link.click();const news=await wait;
  await news.locator('#detail .dt-title').waitFor();assert.equal(await news.textContent('#detail .dt-title'),title);await news.close();
 }
 if(await p.isVisible('#moreNews')){
  await p.click('#moreNews');assert.ok(await p.locator('#newsMatches a').count()>3);
  await p.click('#moreNews');assert.equal(await p.locator('#newsMatches a').count(),3);
 }
 const capTab=ctx.waitForEvent('page');await p.click('#goalStudy');const cap=await capTab;
 await cap.waitForFunction(()=>document.getElementById('capName')?.textContent==='BULKHEAD');await cap.close();
 const l=await open(p,'tryWeights');await l.locator('#labRows tr').first().waitFor();
 assert.ok((await l.textContent('#labMeta')).includes('Capital preservation'));
 assert.equal(await l.locator('#labRows tr').count(),5);
 const inverse=expected.map(t=>1/market.stats[t].vol),s=inverse.reduce((a,b)=>a+b);
 const init=await download(l,'labSave');init.records.forEach((r,i)=>near(r.weight,inverse[i]/s));
 const riskReview=await download(l,'labReport');
 assert.equal(riskReview.correlations.measuredPairs,10);assert.ok(riskReview.correlations.periods.length>=20);
 assert.match(await l.textContent('#labBasis'),/Simulated correlations/);
 assert.match(await l.textContent('#labDates'),new RegExp(riskReview.correlations.periods.length+' shared'));
 await l.selectOption('#labRight','2');
 const rho=riskReview.correlations.raw[0][2];
 assert.ok((await l.textContent('#labPairValue')).includes(rho.toFixed(3)));
 assert.ok(Math.abs(parseFloat(await l.locator('#labMarker').evaluate(el=>el.style.left))/50-1-.9*rho)<.00001);
 assert.match(await l.textContent('#labPairReading'),/AAPL and SPY/);
 await l.selectOption('#labLeft','2');assert.notEqual(await l.inputValue('#labRight'),'2');
 await l.selectOption('#labLeft','0');await l.selectOption('#labRight','1');
 const sweep=await l.evaluate(()=>{
  const states={};
  for(const id of ['labBlend','labShock']){
   const el=document.getElementById(id),start=el.value;
   const change=value=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}))};
   if(!el.labels.length||!el.oninput)throw Error('Missing portfolio control '+id);
   states[id]=[];
   for(let x=+el.min;x<=+el.max;x+=+el.step){
    change(x);
    const values=[...document.querySelectorAll('#labScores b')].map(el=>parseFloat(el.textContent));
    if(values.some(v=>!Number.isFinite(v))||!el.labels[0].textContent.includes(x+'%'))throw Error('Invalid output '+id);
    states[id].push([x,values]);
   }
   change(start);
  }
  return states;
 });
 assert.equal(sweep.labBlend.length,21);assert.equal(sweep.labShock.length,81);
 for(const [step,values] of sweep.labBlend){
  const mix=w.map((v,i)=>v+(inverse[i]/s-v)*step/100);
  const x=mix.map((q,i)=>q*market.stats[expected[i]].vol);
  const estimate=Math.sqrt(x.reduce((z,y,i)=>z+y*x.reduce((v,g,j)=>v+g*riskReview.correlations.matrix[i][j],0),0));
  assert.ok(Math.abs(values[3]-100*estimate)<.00051);
  assert.ok(Math.abs(values[1]-beta(mix))<.00051);
  assert.ok(Math.abs(values[0]-Math.max(...mix)*100)<.00051);
 }
 for(const [move,values] of sweep.labShock)assert.ok(Math.abs(values[2]-beta(inverse.map(x=>x/s))*move)<.00051);
 report.portfolioSliderPositions=sweep.labBlend.length+sweep.labShock.length;
 await l.selectOption('#labMethod','variance');await l.fill('#labCap','19');
 assert.ok(await l.isHidden('#labResults'));assert.match(await l.textContent('#labError'),/at least/);
 await l.fill('#labCap','30');
 await l.locator('#labBlend').evaluate(el=>{el.value='20';el.dispatchEvent(new Event('input'))});
 const output=await download(l,'labSave');assert.equal(output.basis,'scenario');assert.equal(output.amount,100000);
 const target=output.records.map((r,i)=>(r.weight-.8*w[i])/.2);
 near(target.reduce((a,b)=>a+b),1);assert.ok(target.every(v=>v<=.300001));
 const free=expected.map((t,i)=>target[i]<.29999?target[i]*market.stats[t].vol**2:null).filter(x=>x!==null);
 free.forEach(v=>near(v,free[0]));
 assert.ok(output.records[0].weight>.3);
 assert.match(await l.textContent('#labReading'),/partial move/);

 const altReplay=await open(l,'labStress');await altReplay.locator('#portfolioSource summary').waitFor();
 const alt=await download(altReplay,'save');assert.deepEqual(alt.transfer,output);await altReplay.close();
 const back=await open(l,'labAnalysis');await back.locator('#tryWeights:enabled').waitFor();
 const round=await download(back,'researchExport');near(round.amount,100000);assert.equal(round.goal,orig.goal);assert.equal(round.basis,'scenario');assert.equal(round.scenario.inputBasis,orig.basis);
 round.records.forEach((r,i)=>near(r.weight,output.records[i].weight));await back.close();
 const b=await open(l,'labBlock');await b.locator('#term1').waitFor();
 await b.waitForFunction(()=>document.getElementById('lineage').textContent.includes('Analysis'));
 near(Number(await b.inputValue('#term0')),100000);near(Number(await b.inputValue('#term1')),beta(output.records.map(r=>r.weight)));
 assert.match(await b.textContent('#portfolioSource'),/NVDA/);
 const hedge=await download(b,'save');assert.deepEqual(hedge.transfer,output);
 const redacted=await download(b,'redact');assert.ok(!JSON.stringify(redacted).includes('NVDA'));assert.ok(!redacted.transfer);
 await b.selectOption('#template','Long call');assert.ok(await b.isHidden('#portfolioSource'));await b.close();
 const r=await open(p,'tryStress');await r.locator('#portfolioSource summary').waitFor();
 near(Number(await r.inputValue('#param-beta')),Math.round(beta(w)*20)/20);
 assert.ok((await r.textContent('#stamp')).includes('0.05'));
 const stress=await download(r,'save');assert.equal(stress.origin,'imported');assert.deepEqual(stress.transfer.records,orig.records);assert.equal((await download(r,'redact')).transfer,undefined);
 await r.close();
 await l.selectOption('#labMethod','minimum');const optimized=await download(l,'labReport');
 assert.equal(optimized.settings.method,'minimum');assert.ok(optimized.target.every(v=>v>=.01-1e-9&&v<=.3+1e-9));
 near(optimized.target.reduce((a,b)=>a+b),1);
 assert.ok(optimized.scenarioWeights.some((x,i)=>Math.abs(x-output.records[i].weight)>1e-6));
 assert.match(await l.textContent('#labMethodNote'),/at least 1%/);
 assert.match(await l.textContent('#labBaseline'),/zero/);
 const decimals=await l.locator('#labScores b').last().textContent();
 assert.ok(Math.abs(parseFloat(decimals)-100*optimized.after.volatility)<.00051);
 report.correlations={periods:riskReview.correlations.periods.length,pairs:riskReview.correlations.measuredPairs,
  before:optimized.before.volatility,baseline:optimized.before.independent,after:optimized.after.volatility};
 await layout(l,'#portfolio','labs');await l.locator('#labDetails summary').click();await scan(l,'#portfolio','labs');
 const changed={...orig,records:orig.records.map((row,i)=>i===0?{...row,ticker:'EXAMPLEZZ'}:row)};
 await l.setInputFiles('#labFile',file(changed,'json'));
 await l.locator('#labBasis').filter({hasText:'Simulated correlations and proxies'}).waitFor();
 assert.match(await l.textContent('#labCoverage'),/6 of 10 pairs from simulated returns/);
 assert.match(await l.textContent('#labPairValue'),/Illustrative/);
 await l.locator('#labExceptions summary').click();
 assert.match(await l.textContent('#labReasons'),/EXAMPLEZZ/);
 await scan(l,'#portfolio','mixed');
 await l.selectOption('#labLeft','2');assert.match(await l.textContent('#labPairValue'),/Simulated/);
 missingHistory=true;await l.setInputFiles('#labFile',file(orig,'json'));
 await l.locator('#labBasis').filter({hasText:'Illustrative correlations only'}).waitFor();
 assert.match(await l.textContent('#labCoverage'),/unavailable/);
 assert.equal((await download(l,'labReport')).correlations.measuredPairs,0);
 missingHistory=false;await l.click('#labReset');
 await l.locator('#labBasis').filter({hasText:'Simulated correlations'}).waitFor();
 await l.setInputFiles('#labFile',file({...orig,records:[{...orig.records[0],weight:1}]},'json'));
 await l.locator('#labBasis').filter({hasText:'One holding'}).waitFor();
 assert.ok(await l.isHidden('#labPairs'));assert.match(await l.textContent('#labReading'),/single holding/);
 await l.click('#labClear');assert.equal(await l.textContent('#labPairReading'),'');assert.ok(await l.isHidden('#labContent'));assert.equal(await l.textContent('#labRows'),'');
 await l.setInputFiles('#labFile',file({...orig,records:orig.records.map((v,i)=>({...v,volatility:i===2?null:v.volatility}))},'json'));
 await l.locator('#labContent').waitFor();assert.equal(await l.inputValue('#labMethod'),'equal');
 assert.equal(await l.locator('#labScores b').last().textContent(),'Unavailable');
 assert.ok(await l.locator('#labMethod option[value=minimum]').evaluate(el=>el.disabled));
 assert.ok(await l.locator('#labMethod option[value=variance]').evaluate(el=>el.disabled));
 for(const [ticker,notice] of [['OMH','OMSW'],['CRACU','unit, separate']]){
  const withdrawn={...orig,asOf:'2026-12-18',generatedUTC:'2026-12-18T18:00:00.000Z',records:orig.records.map((r,i)=>i?r:{...r,ticker})};
  await l.setInputFiles('#labFile',file(withdrawn,'json'));
  await l.waitForFunction(t=>document.getElementById('labStatus').textContent.includes(t),notice);
  assert.ok(await l.isHidden('#labContent'));
 }
 await l.setInputFiles('#labFile',file({...orig,records:[orig.records[0]]},'json'));
 await l.waitForFunction(()=>document.getElementById('labStatus').textContent.includes('portfolio JSON'));
 assert.ok(await l.isHidden('#labContent'));await l.close();
 await p.fill('#tickers','AAPL FAKEZZZ');assert.ok(await p.isHidden('#portfolioNext'));await p.click('#run');
 assert.ok(await p.isDisabled('#tryHedge'));assert.ok(await p.isDisabled('#researchExport'));
 await p.setInputFiles('#portfolioCSV',file('ticker,weight_pct\nAAPL,50\nNVDA,20'));
 await p.locator('#inputIssue').waitFor();assert.ok(await p.isHidden('#portfolioNext'));
 await p.setInputFiles('#portfolioCSV',file('ticker,weight_pct\nAAPL,70\nSPY,30'));await p.locator('#tryWeights:enabled').waitFor();
 assert.equal((await download(p,'researchExport')).basis,'percent');
 const direct=await open(p,'tryHedge');await direct.locator('#portfolioSource summary').waitFor();
 near(Number(await direct.inputValue('#term1')),.7*market.stats.AAPL.betaSPY+.3*market.stats.SPY.betaSPY);
 near(Number(await direct.inputValue('#term0')),10000);
 await direct.close();
 sampleSignals=true;await p.fill('#tickers','AAPL');await p.click('#run');
 const eventLink=p.locator('#newsMatches a[href*="event/valid-sample"]');await eventLink.waitFor();
 const eventTab=ctx.waitForEvent('page');await eventLink.click();const detail=await eventTab;
 await detail.locator('#detail .dt-title').waitFor();assert.equal(await detail.textContent('#detail .dt-title'),fixture.detail.title);await detail.close();
 sampleSignals=false;
 offline=true;await p.fill('#tickers','SPY GLD');await p.click('#run');
 await p.waitForFunction(()=>document.getElementById('newsState').textContent.includes('unavailable'));
 assert.ok(await p.isEnabled('#tryWeights'));assert.equal(await p.locator('#newsMatches a').count(),0);
 await p.click('#clearPortfolio');assert.equal(await p.inputValue('#tickers'),'');assert.ok(await p.isHidden('#portfolioNext'));
 assert.equal(await p.textContent('#out'),'');assert.ok(await p.isDisabled('#researchExport'));
 assert.ok(!requests.some(u=>/NVDA|AAPL|40000|weight_pct|value_usd|preservation/i.test(u)));
 assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
 assert.deepEqual(errors,[]);
 console.log('Portfolio round trip passed',JSON.stringify(report));
 fs.writeFileSync(path.join(images,'..','portfolio-'+name+'.json'),JSON.stringify(report,null,2));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
