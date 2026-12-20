// Use a disposable role directory, an ephemeral loopback port and real HTTP.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
(async()=>{
 const {serve}=await import('../../scripts/review/server.mjs');
 const {verifyRecord}=await import('../../scripts/review/calculate.mjs');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'desk-check-')),app=await serve(dir);
 const errors=[],shots=process.env.REVIEW_SHOTS,pack=process.argv[2];
 let b;
 try{
  const call=async(data,role='analyst',extra={})=>fetch(app.url+'api/review',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+fs.readFileSync(path.join(dir,'Elm-'+role+'.txt'),'utf8').trim(),...extra},body:JSON.stringify(data)});
  const base={action:'overview',tenant:'Elm'};
  assert.equal((await call({...base,tenant:'Bay'})).status,403);
  assert.equal((await call(base,'analyst',{origin:'https://example.invalid'})).status,403);
  assert.equal((await call(base,'analyst',{Authorization:'Bearer test'})).status,401);
  assert.equal((await call({...base,x:'a'.repeat(9000)})).status,413);
  assert.equal((await fetch(app.url+'review.key')).status,404);
  assert.equal((await fetch(app.url)).headers.get('cache-control'),'no-store');
  b=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--disable-gpu']});
  // A plain static copy must not enable file selection, even on loopback.
  const copy=await b.newPage();
  await copy.route('**/*',r=>{
   const url=new URL(r.request().url());
   const file={'/':'index.html','/desk.mjs':'desk.mjs','/style.css':'style.css'}[url.pathname];
   return file?r.fulfill({path:path.resolve(__dirname,'../../scripts/review',file),...(file==='desk.mjs'?{contentType:'text/javascript'}:{})}):r.fulfill({status:404,body:'Missing'});
  });
  for(const origin of ['https://preview.invalid/','http://127.0.0.1:8776/']){
   await copy.goto(origin);
   assert.equal(await copy.locator('#login').isHidden(),true);
   assert.equal(await copy.locator('#key').isDisabled(),true);
   assert.equal(await copy.locator('#signIn').isDisabled(),true);
  }
  await copy.close();
  const context=await b.newContext({viewport:{width:1380,height:1060},acceptDownloads:true});
  await context.route('**/*',route=>{
   const url=route.request().url();
   if(url.startsWith(app.url)||url.startsWith('file:')||url.startsWith('blob:'))return route.continue();
   errors.push(url);return route.abort();
  });
  const open=async(role)=>{
   const p=await context.newPage();p.setDefaultTimeout(6500);
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(app.url);await p.locator('#key').setInputFiles(path.join(dir,'Elm-'+role+'.txt'));
   await p.click('#signIn');await p.locator('#desk').waitFor();return p;
  };
  const press=async(p,sel)=>{
   const reply=p.waitForResponse(res=>res.url()===app.url+'api/review');
   await p.click('#'+sel);const res=await reply,data=await res.json();
   await p.waitForFunction(txt=>document.querySelector('#feedback').textContent.startsWith(txt),data.reason||data.error);
   return res.status();
  };
  const ok=async(p,key)=>assert.equal(await press(p,key),200,key);
  const shot=async(p,k)=>{if(shots){await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:path.join(shots,'ops-'+k+'.png')});}};
  const a=await open('analyst'),r=await open('risk'),o=await open('operations'),f=await open('affiliate');
  assert.equal(await a.locator('#study option').count(),34);
  const file=async(page,selector)=>{
   const event=page.waitForEvent('download');await page.click(selector);
   return JSON.parse(fs.readFileSync(await (await event).path(),'utf8'));
  };
  const load=async data=>{
   await a.locator('#file').setInputFiles({name:'study.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
   await a.waitForFunction(()=>document.querySelector('#feedback').textContent.startsWith('Loaded numerical'));
  };
  let block;
  if(pack){
   const p=await context.newPage(),visit=name=>p.goto(pathToFileURL(path.resolve(pack,name+'.html')).href);
   await visit('Research-Replay');await p.selectOption('#researchList','settlement');await p.fill('#param-cash','8500');
   const settlement=await file(p,'#save');await load(settlement);
   assert.equal(await a.inputValue('#setting-cash'),'8500');
   await visit('Strategy-Builder');await p.selectOption('#template','repo');block=await file(p,'#save');
   await p.close();
  }
  await shot(a,'analyst');await ok(a,'submit');await ok(r,'reload');
  assert.ok((await r.innerText('#report')).includes('Unpaid'));
  await shot(r,'risk');
  for(const width of [320,390,768,1380])for(const page of [a,r,o,f]){
   await page.setViewportSize({width,height:1030});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px overflow');
   if(width===390&&page===r)await shot(page,'phone');
  }
  await ok(r,'do-approve');await ok(a,'reload');
  const receipt=await file(a,'#do-read');
  assert.equal(verifyRecord(receipt,fs.readFileSync(path.join(dir,'review.pub'))).study.id,'settlement');
  await ok(a,'do-request');await ok(r,'reload');await ok(r,'do-grant');
  await ok(f,'do-status');assert.doesNotMatch(await f.innerText('#desk'),/Cross-currency|Closeout|cash at cutoff/i);
  assert.equal(await press(f,'do-status'),403);await ok(f,'reload');assert.equal(await press(f,'do-training'),403);
  await ok(o,'reload');await ok(o,'do-backup');await ok(o,'do-incident');
  await ok(r,'reload');await ok(r,'do-notice');await ok(o,'reload');await ok(o,'do-deliver');
  await ok(a,'reload');assert.match(await a.innerText('#lesson'),/Workspace notice/);
  await ok(o,'do-restore');await ok(a,'reload');
  if(block)await load(block);else await a.selectOption('#study','repo');
  assert.match(await a.innerText('#fields'),/Repo rate \(%\)/);
  await ok(a,'submit');await ok(r,'reload');
  const report=await r.innerText('#report');
  assert.match(report,/Repo rate \(%\)/);
  assert.match(report,/Net result\s+-8,538\.19444/);
  await ok(r,'do-approve');
  assert.equal(await r.locator('#version option').count(),2);
  await r.selectOption('#version',{label:'Version 1'});await ok(r,'reproduce');
  assert.match(await r.innerText('#reportTitle'),/Historical · Cross-currency/);
  await ok(o,'reload');await ok(o,'do-rollback');assert.match(await o.innerText('#reportTitle'),/Cross-currency/);
  await ok(r,'reload');await ok(r,'do-revoke');assert.equal(await press(a,'reload'),401);
  assert.equal(await a.locator('#desk').isVisible(),false);
  await o.click('#deletion summary');await o.fill('#confirm','ERASE Elm');await ok(o,'erase');
  assert.match(await o.innerText('#state'),/erased/);await o.reload();assert.ok(await o.locator('#login').isVisible());
  assert.deepEqual(errors,[]);console.log('HTTP gates, four roles, four widths, approval, signed receipt, one-use barrier, outage, restoration, rollback, revocation and deletion passed.',pack?'Replay and BLOCK exports imported.':'');
 }finally{
  await b?.close();await app.close();fs.rmSync(dir,{recursive:true,force:true});
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
