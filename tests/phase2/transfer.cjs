// Usage: node tests/phase2/transfer.cjs [offline review directory]
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const root=process.env.PUBLIC_BUILD||path.resolve(__dirname,'../..'),pack=process.argv[2],base='http://127.0.0.1:8776',errors=[];
 const b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--disable-gpu']});
 try{
 const p=await b.newPage({viewport:{width:1300,height:970},acceptDownloads:true,reducedMotion:'reduce'});
 p.setDefaultTimeout(5500);
 await p.route('**/*',r=>{
  const u=new URL(r.request().url());
  if(pack&&u.protocol==='file:')return r.continue();
  if(pack||u.origin!==base){if(pack)errors.push(u.origin);return r.abort();}
  const file=path.join(root,u.pathname+(u.pathname.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file))return r.abort();
  return r.fulfill({path:file,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
 });
 p.on('pageerror',e=>errors.push(e.message));
 const visit=(key,filename)=>p.goto(pack?pathToFileURL(path.resolve(pack,filename+'.html')).href:base+'/'+key+'/');
 const get=s=>p.locator(s),save=async(id='#researchExport')=>{
  const wait=p.waitForEvent('download');await get(id).click();
  return JSON.parse(fs.readFileSync(await (await wait).path(),'utf8'));
 };
 const send=(id,data)=>get(id).setInputFiles({name:'transfer.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
 const shot=async name=>{if(process.env.PHASE2_SCREENSHOTS)await p.screenshot({path:path.join(process.env.PHASE2_SCREENSHOTS,name+'.png')});};
 await visit('analysis','Applications/analysis');
 await p.waitForFunction(()=>document.querySelector('#asof').textContent.includes('priced instruments'));
 await get('#tickers').fill('AAPL XYZFAIL');await get('#run').click();
 assert.ok(await get('#researchExport').isDisabled());
 await get('#tickers').fill('AAPL SPY');await get('#run').click();
 const a=await save(),snapshot=JSON.parse(fs.readFileSync(path.join(root,'analysis/data.json')));
 assert.equal(a.asOf,snapshot.asof);assert.equal(a.from,'Analysis');
 const expected=(snapshot.stats.AAPL.betaSPY+snapshot.stats.SPY.betaSPY)/2;
 assert.equal(a.records.length,2);
 await visit('block/builder','Strategy-Builder');
 await send('#saved',a);await get('#term1').waitFor();
 assert.equal(await get('#template').inputValue(),'beta_hedge');
 assert.equal(Number(await get('#term1').inputValue()),expected);
 assert.ok((await get('#lineage').textContent()).includes(a.generatedUTC));
 const hedge=await save('#save');assert.deepEqual(hedge.transfer,a);
 await get('#template').selectOption('Long call');await send('#saved',hedge);
 await get('#term1').waitFor();assert.equal(Number(await get('#term1').inputValue()),expected);
 await get('#template').selectOption('gamma_scalp');await get('#contractCanvas').scrollIntoViewIfNeeded();
 await p.waitForTimeout(120);await shot('research-gamma');
 assert.doesNotMatch(await get('body').textContent(),/Phase\s+(?:III|3)\b/i);
 assert.equal(await get('#institutionalLabel').textContent(),'Institutional studies');
 assert.equal(await get('#browseInstitutional').getAttribute('aria-describedby'),'institutionalLabel');
 assert.equal(await get('#browseInstitutional').textContent(),'Browse 27 studies ↓');
 await get('#browseInstitutional').click();
 assert.equal(await get('#search').inputValue(),'Institutional studies');
 assert.equal(await get('#matches').textContent(),'· 27 shown');
 const institutional=await get('#template option').evaluateAll(options=>options.map(o=>o.value));
 assert.equal(institutional.length,27);
 await get('#search').fill('institutional studies repo');
 assert.deepEqual(await get('#template option:not(:disabled)').allTextContents(),['Repo funding','Reverse repo']);
 await get('#browseStudies').click();
 assert.equal(await get('#search').inputValue(),'');
 assert.equal(await get('#matches').textContent(),'· 66 shown');
 await get('#clearFilter').click();
 assert.equal(await get('#matches').textContent(),'· 208 shown');
 await get('#search').fill('Institutional studies');
 assert.deepEqual(await get('#template option:not(:disabled)').evaluateAll(options=>options.map(o=>o.value)),institutional);
 await get('#browseInstitutional').click();
 assert.equal(await get('#template').inputValue(),'repo');
 await get('#contractGuide ~ .basics summary').click();assert.match(await get('#studyTerms').innerText(),/haircut/);
 await get('#contractGuide ~ .basics summary').click();
 await get('#template').selectOption('reverse_convertible');await get('#contractCanvas').scrollIntoViewIfNeeded();
 await shot('phase3-note');await visit('tracker','Applications/tracker');
 await p.waitForFunction(()=>document.querySelector('#sel').options.length>2);
 const snapshot2=JSON.parse(fs.readFileSync(path.join(root,'tracker/performance.json')));
 const rows=await get('#screenerBody tr').all(),tiles=await get('#heatmapGrid .heat-tile').all();
 const sleeves=Object.keys(snapshot2.series).filter(k=>snapshot2.series[k].kind==='capstone');
 assert.equal(sleeves.length,14);assert.equal(rows.length,sleeves.length);
 assert.equal(tiles.length,Object.keys(snapshot2.series).length);
 const ytd=k=>(snapshot2.series[k].equity.at(-1)-100000)/1000;
 const asPct=x=>(x>=0?'+':'')+x.toFixed(1)+'%';
 const dollars=x=>'$'+Math.round(x).toLocaleString('en-US');
 for(const tile of tiles){
  const symbol=await tile.locator('.heat-symbol').textContent();
  const key=Object.keys(snapshot2.series).find(k=>k.toUpperCase()===symbol);
  assert.equal(await tile.locator('.heat-return').textContent(),asPct(ytd(key)));
 }
 // Inspect every prepared record and exercise the actual download once.
 await p.evaluate(()=>document.addEventListener('research-ready',e=>{window.trackerFile=e.detail();}));
 let t;
 for(const row of rows){
  const key=await row.locator('button').getAttribute('data-key');
  assert.ok(sleeves.includes(key));
  const closes=snapshot2.series[key].equity,expectedReturn=ytd(key);
  const values=await row.locator('td').allTextContents();
  assert.equal(values[1],asPct(expectedReturn));
  assert.equal(values[4],asPct(expectedReturn-ytd('SPY')));
  assert.equal(values[5],dollars(closes.at(-1)));
  await get('#sel').selectOption(key);
  assert.equal(await get('#heroVal').textContent(),dollars(closes.at(-1)));
  assert.equal(await get('#heroRet').textContent(),asPct(expectedReturn)+' YTD');
  assert.ok((await get('#bb-relative').textContent()).includes(expectedReturn.toFixed(2)+'% versus '+ytd('SPY').toFixed(2)+'%'));
  assert.equal(await get('#quoteValue').textContent(),dollars(closes.at(-1)));
  assert.equal(await get('#quoteStats .v').first().textContent(),asPct(expectedReturn));
  const paths=await get('#chart path[fill="none"]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('d')));
  assert.equal(paths.length,3);assert.equal(new Set(paths.map(p=>p.split(' L')[0])).size,1);
  assert.ok(paths.every(p=>p.split(' L').length===snapshot2.dates.length+1));
  const file=await p.evaluate(()=>window.trackerFile);
  assert.equal(file.label,key);assert.equal(file.records.length,snapshot2.dates.length);
  for(const [field,id] of [['return',key],['benchmark','SPY']]){
   let value=100000;
   for(const [i,record] of file.records.entries()){
    assert.equal(record.date,snapshot2.dates[i]);
    value*=1+record[field];
    assert.ok(Math.abs(value-snapshot2.series[id].equity[i])<1e-6);
   }
  }
  if(key==='bossy'){
   t=await save();
   assert.deepEqual(t.records,file.records);
   assert.equal(t.label,key);
  }
 }
 assert.ok(t);
 console.log('All 19 heatmap returns, 14 chart and quote comparisons, screener values and compounded exports verified.');
 await visit('toolkit/replay','Research-Replay');
 assert.doesNotMatch(await get('body').textContent(),/Phase\s+(?:III|3)\b/i);
 await send('#input',t);
 await p.waitForFunction(()=>document.querySelector('#stamp').textContent.includes('Tracker'));
 assert.equal(await get('#researchList').inputValue(),'walk');
 const daily=await save('#save');assert.deepEqual(daily.transfer,t);assert.deepEqual(daily.rows,t.records);
 await send('#input',{...daily,rows:daily.rows.slice(1)});await get('#error').waitFor();assert.ok(await get('#save').isDisabled());
 await send('#input',a);await get('#param-beta').waitFor();
 assert.equal(Number(await get('#param-beta').inputValue()),Math.round(expected*20)/20);
 const stress=await save('#save');assert.deepEqual(stress.transfer,a);
 await send('#input',daily);await get('#param-train').waitFor();
 assert.ok((await get('#stamp').textContent()).includes(t.generatedUTC));
 await send('#input',{...a,generatedUTC:'yesterday'});await get('#error').waitFor();
 await get('#researchList').selectOption('monitor');
 assert.equal(await p.evaluate(()=>localStorage.getItem('bb-replay/monitor/v1')),null);
 await get('#param-asof').fill('15');await get('#keep').click();
 await get('#reset').click();await get('#recall').click();
 assert.equal(await get('#param-asof').inputValue(),'15');
 await get('#erase').click();await get('#recall').click();
 assert.match(await get('#savedState').textContent(),/No saved review/);
 assert.equal(await p.evaluate(()=>localStorage.getItem('bb-replay/monitor/v1')),null);
 for(const key of ['chain','calibration','monitor']){
  await get('#researchList').selectOption(key);
  await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(150);await shot('research-'+key);
 }
 for(const id of ['settlement','prepayment','dependence']){
  await get('#researchList').selectOption(id);
  await p.evaluate(()=>scrollTo(0,0));await shot('ops-'+id);
 }
 await get('#param-probability').fill('13');
 assert.match(await get('#focusText').innerText(),/^13% default/);
 const area=await get('#history').boundingBox();
 await p.mouse.move(area.x+74+(area.width-89)*9/34,area.y+65);
 assert.match(await get('#focusText').innerText(),/^10% default/);
 await get('#researchList').selectOption('monitor');
 await p.evaluate(()=>location.hash='controls');
 await get('#controls').waitFor();
 assert.equal(await get('.desk-form').evaluate(n=>getComputedStyle(n).display),'grid');
 assert.equal(await get('#researchList').inputValue(),'cascade');
 await get('#vocab summary').click();assert.match(await get('#definitions').innerText(),/Arrears/);
 await get('#vocab summary').click();
 const correct={review:'10101',barrier:'1100110',restore:'1111101111011'};
 for(const [drill,expected] of Object.entries(correct)){
  await get('#drill-'+drill).click();
  const rows=await get('#deskLog tr').evaluateAll(rs=>rs.reverse().map(row=>row.cells[4].textContent));
  assert.deepEqual(rows,[...expected].map(c=>c==='1'?'Allowed':'Blocked'));
 }
 await p.evaluate(()=>document.getElementById('controls').scrollIntoView());await shot('phase3-desk');
 await get('#param-cash').fill('5000');assert.match(await get('#deskState').textContent(),/Inputs changed/);
 await get('#deskAction').selectOption('read');await get('#deskRun').click();
 assert.match(await get('#deskDecision').textContent(),/^Blocked.*matching/);
 await get('#deskClear').click();assert.equal(await get('#deskLog tr').count(),0);
 const frozen=await save('#save');await send('#input',{...frozen,fixture:{}});
 await get('#error').waitFor();assert.ok(await get('#save').isDisabled());
 await send('#input',{...frozen,inputs:{...frozen.inputs,cash:9000}});
 await p.waitForFunction(()=>document.querySelector('#error').innerText.includes('settings changed'));
 await send('#input',frozen);await p.waitForFunction(()=>!document.querySelector('#save').disabled);
 assert.equal(await get('#param-cash').inputValue(),'5000');
 await get('#reset').click();await p.evaluate(()=>scrollTo(0,0));await shot('phase3-cascade');
 for(const width of [320,390,768,1300]){
  await p.setViewportSize({width,height:980});await get('#drill-restore').click();
  await p.evaluate(()=>document.getElementById('controls').scrollIntoView());
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(width===320)await shot('phase3-small');
 }
 await p.reload();await get('#controls').waitFor();assert.equal(await get('#deskLog tr').count(),0);
 console.log('Institutional studies filter, all three control drills, version invalidation, export checks and four widths passed.');
 assert.deepEqual(errors,[]);console.log('Analysis to BLOCK and Replay, Tracker to Replay, provenance, tamper checks and explicit checkpoint save, restore and delete passed.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
