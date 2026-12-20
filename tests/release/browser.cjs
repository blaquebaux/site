// Serve the exact allowlisted output. All browser requests to other origins are blocked.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{spawn}=require('node:child_process');
const {once}=require('node:events');
const dir=path.resolve(process.argv[2]),report=process.argv[3],results={};
const server=spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1','--directory',dir],{stdio:['ignore','pipe','ignore']});
(async()=>{
 const base='http://127.0.0.1:'+String((await once(server.stdout,'data'))[0]).match(/port (\d+)/)[1];
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--disable-gpu']});
 try{
 const context=await browser.newContext({acceptDownloads:true,reducedMotion:'reduce',viewport:{width:1366,height:948}});
 const errors=[],remoteData=[];
 await context.route('**/*',r=>{
   const u=new URL(r.request().url());
   if(u.origin===base)return r.continue();
   if(['xhr','fetch'].includes(r.request().resourceType()))remoteData.push(u.origin);
   return r.abort();
 });
 const p=await context.newPage();
 p.setDefaultTimeout(7000);
 p.on('pageerror',e=>errors.push(e.message));
 p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))errors.push(r.status()+' '+r.url())});
 const go=async url=>{const r=await p.goto(base+url);if(r)assert.equal(r.status(),200,url)};
 const $=s=>p.locator(s),text=s=>$(s).innerText();
 const file=(name,data)=>({name,mimeType:name.endsWith('.json')?'application/json':'text/csv',buffer:Buffer.from(typeof data==='string'?data:JSON.stringify(data))});
 const save=async(s='#save')=>{
   await p.waitForTimeout(125);
   const wait=p.waitForEvent('download');await $(s).click();
   return JSON.parse(fs.readFileSync(await (await wait).path(),'utf8'));
 };
 const send=async(s,data,name='restore.json')=>{
   await $(s).setInputFiles(file(name,data));
   await p.waitForFunction(()=>!document.querySelector('#save').disabled);
 };
 const change=async(s,v)=>$(s).evaluate((n,val)=>{n.value=val;n.dispatchEvent(new Event('input',{bubbles:true}))},v);
 const scan=async label=>{
   if(!await p.evaluate(()=>!!window.axe))await p.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
   const flags=await p.evaluate(async()=>{
     await document.fonts.ready;
     for(const font of ["Space Grotesk","IBM Plex Mono"])if(!(await document.fonts.load('16px "'+font+'"')).length)throw Error("Missing font "+font);
     const a=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
     return a.violations.map(v=>[v.id,v.nodes.slice(0,3).map(x=>[x.target,x.failureSummary])]);
   });
   if(flags.length)console.log('Axe',label,JSON.stringify(flags));
   results.axe[label]=flags.length;
 };
 const corpus=fs.readFileSync(path.join(dir,'corpus/index.html'),'utf8');
 const checkLinks=links=>{for(const link of links)assert.ok(corpus.includes('id="'+link.slice(1)+'"'),link)};
 results.axe={};
 for(const key of ['/scripts/review/','/scripts/review/desk.mjs','/api/local-desk','/api/review','/review.key','/Elm-analyst.txt','/review.sqlite','/tests/','/docs/','/.git/HEAD']){
   assert.equal((await context.request.get(base+key)).status(),404,key);
 }
 results.excludedPaths=10;
 console.log('Public files isolated');
 // Start Here must remain usable even when the evidence feed cannot load.
 await go('/start/');
 await $('#query').waitFor();
 await scan('Start Here');
 const catalogEntries=JSON.parse(fs.readFileSync(path.join(dir,'research-registry.json'),'utf8')).entries;
 results.start=await p.evaluate(records=>{
   const query=document.getElementById('query');
   for(const record of records){
     query.value=record.name.toLowerCase();
     query.dispatchEvent(new Event('input',{bubbles:true}));
     const first=document.querySelector('#matches a');
     if(first?.getAttribute('href')!==record.corpus_url || first.querySelector('strong').textContent!==record.name)
       throw Error('Incorrect result for '+record.name);
     if(first.querySelector('small')?.textContent!==record.status_label)throw Error('Incorrect status for '+record.name);
   }
   return {records:records.length,links:document.querySelectorAll('#explore .destination').length};
 },catalogEntries);
 for(const [term,anchor] of [['lucky result','repeated-tests'],['independent bets','shared-risk'],['whole portfolio','portfolio-hedges']]){
   await $('#query').fill(term);
   assert.equal(await $('#matches a').first().getAttribute('href'),'/toolkit/#'+anchor);
 }
 await $('#query').fill('unlikelytermzzzz');
 assert.match(await text('#count'),/No matching/);
 assert.equal(await $('#matches a').count(),0);
 await $('#query').fill('momentum');
 assert.ok(await $('#matches a').count()>0);
 await $('button[type=reset]').click();
 assert.equal(await $('#query').inputValue(),'');
 assert.equal(await $('#matches a').count(),0);
 await $('#query').fill('BASE');
 await scan('Search results');
 await $('#query').press('Enter');
 assert.equal(await p.evaluate(()=>document.activeElement.getAttribute('href')),'/corpus/#research-base');
 await p.keyboard.press('Enter');
 await $('#research-base + details[open]').waitFor();
 assert.equal(await $('.provenance-drawer').count(),catalogEntries.length);
 assert.ok(await $('#research-base').evaluate(card=>card.getBoundingClientRect().top>=document.querySelector('.bb-site-nav').getBoundingClientRect().bottom));
 const catalogLinks=await p.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.repo-explained')].map(card=>
   [card.id.slice(9),[...card.nextElementSibling.querySelectorAll('.related-links a')].map(a=>a.getAttribute('href'))])));
 for(const entry of catalogEntries)assert.deepEqual(catalogLinks[entry.slug],entry.links.map(link=>link.href),entry.slug);
 // Tracker also requests optional spot prices. Simulate a feed outage and
 // confirm the local research remains usable. Reject any other remote data.
 const prices=/^https:\/\/api\.coingecko\.com\/api\/v3\/coins\/markets\?/;
 await p.route(prices,route=>route.abort());
 for(const [url,selector,expected] of [
   ['/capstone/?study=bulkhead#capName','#capName','BULKHEAD'],
   ['/capstone/?study=bulk#capName','#capName','BREAKTHROUGH'],
   ['/tracker/?study=bastion#tab-chart','#quoteSymbol','BASTION']]){
   await go(url);
   await p.waitForFunction(([selector,expected])=>document.querySelector(selector).textContent===expected,[selector,expected]);
 }
 await p.waitForFunction(()=>document.querySelector('#cryptoStatus').textContent==='Public feed unavailable');
 await p.unroute(prices);
 await p.route('**/research-registry.json',route=>route.abort());
 await go('/start/');
 await $('#matches p').waitFor();
 assert.match(await text('#matches'),/temporarily unavailable/);
 assert.equal(await $('#finder').isVisible(),false);
 assert.ok(await $('#catalog a[href="/corpus/"]').isVisible());
 await p.unroute('**/research-registry.json');
 console.log('Start Here',results.start);

 // Use a fixture so the check does not depend on today's dated market feed.
 const example={head:'Example',fit:{with:['bear'],against:['bigbrother'],na:['unknown']}};
 await p.route('**/bumble/feed.json*',route=>route.fulfill({json:{events:[example]}}));
 const openExample=async()=>{
   await go('/bumble/');
   await $('.msg').filter({hasText:'Example'}).last().press('Enter');
 };
 await openExample();
 assert.match(await text('.fit.help a'),/BEAR · Null result/);
 assert.equal(await $('.fit.hurt a').getAttribute('href'),'/corpus/#research-bigbrother');
 assert.match(await text('.fit.hurt a'),/Proposed idea/);
 assert.equal(await $('.fit.na a').count(),0);
 await $('.fit.help a').click();
 await $('#research-bear + details[open]').waitFor();
 await p.route('**/research-registry.json',route=>route.abort());
 await openExample();
 assert.equal(await $('.fit a').count(),0);
 assert.match(await text('.fit.help'),/Status unavailable/);
 await p.unroute('**/research-registry.json');
 await p.unroute('**/bumble/feed.json*');
 console.log('Bumble study links and fallback checked');

 await go('/capstone/');
 await $('#capCatalog button').first().focus();await p.keyboard.press('Tab');await p.keyboard.press('Enter');
 assert.equal(await $('#capCatalog button').nth(1).getAttribute('aria-pressed'),'true');
 results.capstone=await p.evaluate(()=>{
   const get=id=>document.getElementById(id),value=id=>get(id).textContent;
   const equal=(a,b,label)=>{if(a!==b)throw Error(label+': '+a+' vs '+b)};
   const links=[],notes=new Set();let alternatives=0,variants=0;
   for(const [group,items] of [['cap',capstones],['block',blocks]]){
     const cards=get(group+'Catalog').querySelectorAll('button'),input=get(group+'Control');
     equal(cards.length,group==='cap'?14:18,group);
     items.forEach((item,i)=>{
       cards[i].click();
       equal(cards[i].getAttribute('aria-pressed'),'true',group+i);
       equal(get(group+'Catalog').querySelectorAll('[aria-pressed=true]').length,1,'active items');
       equal(value(group+'Name'),item.name??item.n,group+i);
       const choices=item.options??item.o;
       equal(+input.max,choices.length-1,'choice range');
       if(group==='cap')links.push(get('capSource').hash);
       choices.forEach((o,j)=>{
         input.value=j;input.dispatchEvent(new Event('input'));
         equal(value(group+'Option'),o.n??o,'current option');
         equal(input.getAttribute('aria-valuetext'),o.n??o,'announced');
         if(group==='cap'){
           alternatives++;
           equal(get('optionTable').children.length,choices.length,'complete table');
           equal(get('optionTable').children[j].firstChild.textContent,o.n+' · selected','selection');
           o.m.forEach((m,k)=>equal(value('capLabel'+(k+1)),m[1],'metric'));
         }else{
           variants++;notes.add(value('variantNote'));
           equal(get('risk'+item.risk[0].toUpperCase()+item.risk.slice(1)).classList.contains('on'),true,'risk');
           equal(value('tailText'),item.t,'tail');equal(value('fundText'),item.u,'funding');equal(value('markText'),item.m,'mark');
         }
       });
     });
   }
   const board=[...document.querySelectorAll('#cf-lb .lb-row:not(.bench)')].map(x=>[...x.querySelectorAll('.num')].map(n=>parseFloat(n.textContent)));
   equal(board.length,9,'design count');
   const tiles=[...get('cf-strip').querySelectorAll('b')].map(n=>parseFloat(n.textContent));
   equal(tiles[1],Math.max(...board.map(x=>x[0])),'best Sharpe');
   equal(tiles[2],Math.max(...board.map(x=>x[1])),'shallowest drawdown');
   equal(value('cf-note').includes('2026-10-09'),true,'date');
   equal(variants,notes.size,'unique reading');
   return {allocators:capstones.length,alternatives,studies:blocks.length,variants,links,comparison:board.length};
 });
 checkLinks(results.capstone.links);
 console.log('Capstone',results.capstone.alternatives,results.capstone.variants);
 await go('/labs/');
 results.labs=await p.evaluate(()=>{
   const q=s=>document.querySelector(s),get=id=>document.getElementById(id),val=id=>+get(id).value;
   const expect=(b,t)=>{if(!b)throw Error(t)};
   const checks={},panels=[...document.querySelectorAll('.labpanel')];
   const links=panels.flatMap(x=>[...x.querySelectorAll('a[href^="/corpus/#"]')].map(a=>a.hash));
   expect(panels.length===25,'panel count');
   const move=(el,v)=>{el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}))};
   // The portfolio sliders need an imported book. portfolio.cjs sweeps both
   // controls after transfer. Keep strict inventory and all 30 study checks.
   const special=[...document.querySelectorAll('input[type=range]:not(.labpanel input)')];
   expect(special.map(x=>x.id).sort().join(',')==='labBlend,labShock','unexpected Labs sliders');
   for(const el of document.querySelectorAll('.labpanel input[type=range]')){
     const id=el.id,initial=el.value,group=el.closest('.labpanel'),label=el.labels[0],states=new Set();
     expect(label&&group&&el.oninput,id+' control');
     let n=0;
     for(let v=+el.min;v<=+el.max;v+=Number(el.step||1)){
       move(el,v);n++;
       const state=group.textContent;
       states.add(label.textContent);
       expect(!/NaN|Infinity|undefined/.test(state),id+' nonfinite');
       const check=(node,want,tol=.051)=>expect(Math.abs(parseFloat(get(node).textContent)-want)<tol,id+' '+v+' '+node+' '+get(node).textContent+' expected '+want);
       const height=(node,want)=>expect(Math.abs(parseFloat(get(node).style.height)-want)<.001,id+' height');
       if(['baseW','baseShock','trendShock','brake'].includes(id)){
         const w=val('baseW'),g=val('baseShock'),r=val('trendShock');
         check('scenarioSummaryV',(w*g+(100-w)*r)*(100-val('brake'))/10000);
       }
       if(id==='boreH')check('boreBeta',.20-.0024*v,.00501);
       if(id==='boroughTax')check('boroughTEY',210/(100-v));
       if(id==='boER')expect(get('bounceState').textContent.includes(v<35?'ACTIVE':'FLAT'),id);
       if(id==='beyondH')expect(get('beyondMode').textContent.includes(v<=10?'reversal':v<20?'transition':'momentum'),id);
       if(id==='broadT'){height('broadTrend',80);height('broadVol',Math.min(5*v,80));height('broadRegime',Math.max(0,80-5*v))}
       if(id==='boomC')height('boomCapped',Math.min(v,25)*3.2);
     }
     expect(states.size>1,id+' did not update label');move(el,initial);
     checks[id]=n;
   }
   move(get('baseW'),89);get('baseReset').click();
   expect(['baseW','baseShock','trendShock','brake'].map(val).join(',')==='55,-18,8,0','BASE reset');
   const charts=[...document.querySelectorAll('.labpanel canvas')];
   for(const c of charts){
     const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
     expect(c.getAttribute('aria-label')&&pixels.some(v=>v!==0),c.id+' chart');
   }
   return {panels:panels.length,controls:Object.keys(checks).length,positions:Object.values(checks).reduce((a,b)=>a+b,0),charts:charts.length,checks,links};
 });
 assert.equal(results.labs.controls,30);checkLinks(results.labs.links);
 await $('#baseW').press('ArrowRight');
 assert.equal(await $('#baseW').getAttribute('aria-valuetext'),'56%');
 await p.waitForFunction(()=>document.querySelector('#scenarioAnnouncement').textContent==='Hypothetical portfolio return -6.6%.');
 await $('#baseReset').press('Enter');
 await p.waitForFunction(()=>document.querySelector('#scenarioAnnouncement').textContent==='Scenario reset. Hypothetical portfolio return -6.3%.');
 assert.equal(await $('#baseW').getAttribute('aria-valuetext'),'55%');
 console.log('Labs',results.labs.positions,results.labs.links.length);
 await go('/toolkit/');
 const methods=await p.locator('a[href^="/toolkit/tests/#"]').evaluateAll(nodes=>nodes.map(n=>n.hash.slice(1)));
 assert.equal(new Set(methods).size,17);
 results.methods=[];
 for(const id of methods){
   await go('/toolkit/tests/#'+id);
   if(id==='methods'){await p.waitForFunction(()=>document.querySelector('#methods').open);continue}
   await p.waitForFunction(id=>document.querySelector('#method').value===id,id);
   const report=await save();assert.equal(report.id,id);
   assert.equal(await text('#read'),report.result.reading);
   const values=await $('#rows td').allTextContents();
   assert.deepEqual(values.map(Number),report.result.rows.map(r=>r[1]));
   const bars=await $('#chart .fill').evaluateAll(els=>els.map(el=>[el.classList.contains('negative'),parseFloat(el.style.width)]));
   const peak=Math.max(...values.map(x=>Math.abs(x)))||1;
   assert.equal(bars.length,values.length);
   bars.forEach(([negative,width],i)=>{assert.equal(negative,+values[i]<0);assert.ok(Math.abs(width-50*Math.abs(+values[i])/peak)<.0001)});
   await $('#values').fill('missing,2');assert.ok(await $('#save').isDisabled());
   await send('#file',{...report,result:{reading:'stale'}});
   assert.equal(await text('#read'),report.result.reading);
   await $('#reset').click();assert.match(await text('#stamp'),/Illustrative/i);
   results.methods.push(id);
 }
 await go('/toolkit/tests/#blind');
 await send('#file','0,0.1\n1,0.7\n1,0.3','returns.csv');
 await p.waitForFunction(()=>document.querySelector('#stamp').textContent.includes('Imported'));
 await $('#tune').fill('20');assert.ok(Math.abs((await save()).result.metrics[0][1]-.3)<1e-8);
 console.log('All method links and saved files');
 await go('/toolkit/audit/');
 const csv='date,return\n'+Array.from({length:16000},(_,i)=>new Date(Date.UTC(1960,0,1+i)).toISOString().slice(0,10)+','+(i%2?1/9:-.1)).join('\n');
 await send('#csv',csv,'private-file.csv');const audit=await save();
 assert.equal(audit.rows.length,16000);assert.ok(!JSON.stringify(audit).includes('private-file.csv'));
 assert.ok(Math.abs(audit.result.noBest+.40951)<1e-9);
 const row=$('.finding').filter({hasText:'Best-day dependence'});
 for(const [width,media] of [[1280,'screen'],[360,'screen'],[1280,'print']]){
   await p.setViewportSize({width,height:890});await p.emulateMedia({media,reducedMotion:'reduce'});
   assert.ok(await row.isVisible());assert.match(await row.innerText(),/40\.95/);
 }
 await p.emulateMedia({media:'screen',reducedMotion:'reduce'});
 await $('#demo').click();await $('#budget').fill('13');await $('#cost').fill('7.5');
 const sample=await save();assert.deepEqual(sample.assumptions,{bps:7.5,budget:13});assert.ok(Date.parse(sample.generatedUTC));
 await $('#demo').click();await send('#csv',{...sample,result:{budget:76,bps:34}});
 const restored=await save();assert.deepEqual(restored.result,sample.result);
 await go('/toolkit/replay/');await send('#input',sample);
 assert.equal(await $('#param-cost').inputValue(),'7.5');
 await $('#sample').click();
 results.replay=await p.evaluate(()=>{
   const list=document.querySelector('#researchList'),snapshot=()=>JSON.stringify([
     [...document.querySelectorAll('#params input,#params select')].map(x=>x.value),
     document.querySelector('#metrics').textContent,document.querySelector('#result').textContent]);
   const reset=()=>document.querySelector('#reset').click();
   const choices=()=>[...document.querySelectorAll('#examples button')];
   let pairs=0,total=0;
   for(const o of list.options){
     list.value=o.value;list.dispatchEvent(new Event('change'));
     const initial=snapshot(),n=choices().length;total+=n;
     for(let j=0;j<n;j++){
       reset();choices()[j].click();const target=snapshot();
       for(let i=0;i<n;i++){
         choices()[i].click();choices()[j].click();
         // Match beta deliberately preserves the sector shock and all edited settings.
         const dynamic=o.value==='stress'&&choices()[j].textContent==='Match beta';
         if(dynamic){
           const val=k=>+document.querySelector('#param-'+k).value;
           if(val('hedge')!==Math.round(val('beta')*100)||val('basis')!==(i===2?-20:-5))throw Error('Match beta changed other assumptions');
         }
         if((!dynamic&&snapshot()!==target)||choices()[j].getAttribute('aria-pressed')!=='true'||document.querySelector('#save').disabled)throw Error(o.value+' '+i+' => '+j);
         pairs++;
       }
     }
     reset();if(snapshot()!==initial)throw Error('reset '+o.value);
   }
   return {studies:list.options.length,examples:total,pairs};
 });
 console.log('Replay',results.replay);
 await send('#input','date,return,benchmark\n2026-01-05,.10,.21\n2026-01-06,.10,0\n2026-01-07,.50,-.50','tie.csv');
 await p.waitForFunction(()=>document.querySelector('#researchList').value==='stale');
 await $('#researchList').selectOption('walk');
 await $('#param-train').fill('2');await $('#param-gap').fill('0');
 const tie=await save();assert.equal(tie.result.windows[0].pick,'Benchmark');
 assert.deepEqual([tie.result.stats[0],tie.result.stats[2]],[-.5,0]);
 assert.match(await text('#metrics'),/50\.00%/);
 await $('#sample').click();await send('#input',tie);
 assert.deepEqual((await save()).result,tie.result);
 await $('#input').setInputFiles(file('invalid.json','{'));await $('#resume').click();
 assert.deepEqual((await save()).result,tie.result);
 results.boundaries={tie:tie.result.stats[0],noBest:audit.result.noBest,restored:restored.assumptions};
 const transfer={version:'bb-transfer/1',from:'Analysis',label:'Recognized holdings',units:'equal-weight SPY beta',asOf:'2025-07-02',generatedUTC:'2025-07-02T22:00:00.000Z',records:[{ticker:'FICT1',beta:1.1},{ticker:'FICT2',beta:.9}]};
 for(const [url,field] of [['/toolkit/replay/','#input'],['/block/builder/','#saved']]){
   await go(url);await send(field,transfer);await $('#redact').waitFor();
   const full=await save(),small=await save('#redact');assert.deepEqual(full.transfer,transfer);
   assert.ok(!/FICT1|FICT2|ticker|"transfer"/.test(JSON.stringify(small)));
   for(const f of [small,full]){
     await go(url);await send(field,f);
     await p.waitForFunction(id=>document.querySelector('#template,#researchList').value===id,f.id);
     const back=await save();assert.deepEqual(back.inputs,full.inputs);assert.deepEqual(back.transfer,f.transfer);
     if(f===small){
       assert.match(await text(field==='#input'?'#stamp':'#lineage'),/holdings omitted/i);
       assert.ok(field==='#input'?back.origin==='redacted':back.sourceOmitted===true);
     }
     assert.ok(!/FICT|beta=/.test(p.url()));
   }
 }
 console.log('Boundary, restoration and portfolio privacy checks');
 await go('/block/builder/?strategy=delivery_choice');
 await $('#term1').fill('0.88');await $('#term2').fill('0.93');
 await change('#cy',105.5);
 for(const [q,bond] of [[100.25,'B'],[99.75,'A'],[100,'A']]){
   await change('#cx',q);
   for(const m of ['#lineView','#wideView']){
     await $(m).click();
     assert.ok((await text('#cOutcome')).includes('Deliver '+bond+'.'),await text('#cOutcome'));
     const d=await save();assert.equal(d.inputs.x,q);assert.equal(d.inputs.y,105.5);
     await $('#template').selectOption('Long call');await send('#saved',d);
     await p.waitForFunction(()=>document.querySelector('#template').value==='delivery_choice');
     assert.ok((await text('#cOutcome')).includes('Deliver '+bond+'.'));
   }
 }
 await $('#search').fill('long call');await $('#search').press('Enter');
 assert.equal(new URL(p.url()).searchParams.get('strategy'),'eqd_long_call');
 assert.match(await text('#privacy'),/\$6 premium/i);assert.match(await text('#roots'),/103\.50/);
 await $('#expiry').click();await $('#price').fill('120');assert.match(await text('#pl'),/1,650/);
 await go('/block/derivatives-honesty.html');
 assert.equal(await $('figure.payoff-viz svg .payoff-line').count(),10);
 const components=$('[data-shape=short-straddle]');
 for(let i=0;i<2;i++)assert.equal(await components.nth(i).locator('path.payoff-line').getAttribute('d'),'M60 142L380 38L700 142');
 assert.match(await components.first().innerText(),/\$93\.25 to \$106\.75/);
 assert.match(await components.nth(1).getAttribute('aria-label'),/Unhedged/i);
 console.log('Delivery, call and article checks');
 // Check real history traversal, then issue a fresh HTTP request for the copied URL.
 await go('/block/builder/');
 const picks=await $('#template option').evaluateAll(nodes=>nodes.filter(n=>n.value).map(n=>[n.value,n.dataset.entry||n.value]));
 assert.equal(picks.length,208);assert.equal(new Set(picks.map(x=>x[1])).size,208);
 const entries=await p.evaluate(async()=>Object.values((await import('/block/reference.mjs')).referenceById).map(x=>[x.id,x.asset]));
 assert.equal(entries.length,120);
 const walk=async(builder,items)=>{
   const route=builder?'/block/builder/':'/block/',key=builder?'strategy':'entry';
   const current=()=>p.evaluate(builder=>builder?document.querySelector('#template').value:document.querySelector('.strategy-item[aria-pressed=true]')?.dataset.id,builder);
   await go(route);
   for(let i=0;i<items.length;i++){
     const [choice,code]=items[i],slug=builder?code:choice;
     // Start from a different instrument in the same asset group.
     if(!builder&&await $('.asset-btn[aria-pressed=true]').getAttribute('data-asset')!==code){
       await p.locator('.asset-btn[data-asset="'+code+'"]').evaluate(b=>b.click());
     }
     if((await current())===choice){
       if(builder)await $('#template').selectOption(choice==='Long call'?'Long put':'Long call');
       else await $('.strategy-item[aria-pressed=false]').first().evaluate(b=>b.click());
     }
     const prev=await current();
     if(builder)await $('#template').selectOption(choice);
     else await p.locator('.strategy-item[data-id="'+choice+'"]').evaluate(b=>b.click());
     const url=p.url();
     assert.deepEqual([...new URL(url).searchParams],[[key,slug]]);
     assert.equal(await current(),choice);
     await p.goBack();assert.equal(await current(),prev,'back from '+choice);
     await p.goForward();assert.equal(await current(),choice,'forward to '+choice);
     await p.reload();assert.equal(await current(),choice,'reload '+url);
     if((i+1)%50===0)console.log('Routes',key,i+1);
   }
   return items.length;
 };
 results.builderRoutes=await walk(true,picks);
 results.catalogRoutes=await walk(false,entries);
 assert.equal(await $('#fx-strip b').first().textContent(),'120');
 assert.equal(await $('#fx-cols button').count(),7);
 console.log('All routes',results.builderRoutes,results.catalogRoutes);
 results.widths=[320,375,768,1024,1440];
 const pages=['/toolkit/','/toolkit/tests/','/block/','/block/derivatives-honesty.html','/toolkit/audit/','/toolkit/replay/','/block/builder/','/capstone/','/labs/'];
 for(const url of pages){
   await go(url);
   for(const width of results.widths){
     await p.setViewportSize({width,height:950});
     await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),url+' overflow '+width);
   }
   await scan(url);
 }
 await go('/toolkit/replay/#settlement');await scan('Settlement');
 await go('/block/?entry=fx_spot_onshore');await scan('FX');
 await go('/block/builder/?strategy=delivery_choice');await scan('Delivery');
 await go('/block/builder/?strategy=eqd_long_call');await scan('Long call');
 console.log('Accessibility and viewport checks',Object.keys(results.axe).length);
 assert.deepEqual(errors,[]);assert.deepEqual(remoteData,[]);
 assert.ok(Object.values(results.axe).every(x=>x===0));
 console.log('Release browser checks passed');
 if(report)fs.writeFileSync(report,JSON.stringify(results,null,2)+'\n');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill());
