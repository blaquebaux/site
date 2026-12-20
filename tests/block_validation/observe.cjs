// Run in a local checkout or point at the extracted offline directory.
// Capture what Canvas actually draws, not a second call to the pricing code.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const root=process.env.PUBLIC_BUILD||path.resolve(__dirname,'../..'),base='http://127.0.0.1:8776';
const [output,offline]=process.argv.slice(2);
const phase2=process.env.BLOCK_RESEARCH==='1';
if(!output)throw Error('Pass a JSON output path and optionally the extracted offline directory.');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',args:['--disable-gpu']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:1050},reducedMotion:'reduce'});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(7500);
 await page.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(offline&&u.protocol==='file:')return r.continue();
   if(u.origin!==base){if(offline)errors.push('external request');return r.abort();}
   const file=path.join(root,u.pathname+(u.pathname.endsWith('/')?'index.html':''));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)){errors.push(u.pathname);return r.abort();}
   await r.fulfill({path:file,...(file.endsWith('.mjs')?{contentType:'text/javascript'}:{})});
 });
 const visit=async (url,file)=>page.goto(offline?pathToFileURL(path.resolve(offline,file)).href:base+url);
 await page.addInitScript(()=>{
   const proto=CanvasRenderingContext2D.prototype;
   const cache=new WeakMap();
   const watch=(name,record)=>{
     const fn=proto[name];
     proto[name]=function(...args){
       if(['contractCanvas','surface','history'].includes(this.canvas.id)){
         if(name==='scale')cache.set(this.canvas,{paths:[],dots:[],texts:[],cells:[],mesh:[],w:this.canvas.clientWidth,h:this.canvas.clientHeight});
         const c=cache.get(this.canvas);
         if(c)record.call(this,c,args);
       }
       return fn.apply(this,args);
     };
   };
   watch('scale',()=>{});
   watch('beginPath',c=>c.xy=[]);
   watch('lineTo',(c,p)=>c.xy.push(p));
   watch('arc',(c,p)=>c.dots.push(p.slice(0,2)));
   watch('fillRect',function(c,p){c.cells.push([...p,this.fillStyle]);});
   watch('fill',function(c){
     if(c.xy.length===4){
       // The surface is drawn by strips, back to front and right to left.
       // Keep both outer rows and a transverse section for geometric checks.
       if(c.xy[0][0]===undefined)throw Error('Nonfinite point');
       c.mesh.push(c.xy[0]);
     }
   });
   watch('stroke',function(c){
     if(['#e5c184','#79d5bc','#ffdc8f','#e9e2c7','#ffe4a1','#a7b3a8','#afb7af','#f39983'].includes(this.strokeStyle))c.paths.push([this.strokeStyle,c.xy]);
   });
   watch('fillText',function(c,[txt,x,y]){
     c.texts.push([txt,x,y,this.textAlign,this.measureText(txt).width]);
   });
   window.traceOf=el=>{const c=cache.get(el);return {...c,mesh:c.mesh.filter((_,j)=>j%11===0)};};
 });
 await visit('/block/builder/','Strategy-Builder.html');
 await page.locator('#template [data-entry]').first().waitFor({state:'attached'});
 const all=await page.evaluate(async phase2=>{
   const o={},get=id=>document.getElementById(id),txt=id=>get(id).textContent.trim();
   const ids=[...get('template').querySelectorAll(phase2?'[data-study]':'[data-entry]')].map(el=>[el.value,el.dataset.entry||el.dataset.study]);
   const settle=()=>new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)));
   for(const [key,id] of ids){
     get('template').value=key;get('template').dispatchEvent(new Event('change'));
     const book=!get('positionMode').hidden,c=get(book?'surface':'contractCanvas');
     const mode=book?'3D surface':txt('wideView');
     get(book?'view3':'wideView').click();
     const snap=()=>({
       ...(phase2?{inventory:get('ownership').hidden?[]:[...get('ownershipRows').rows].map(tr=>[...tr.cells].map(td=>td.textContent)),parent:get('referenceLink').getAttribute('href').split('entry=')[1]?.split('#')[0]}:{}),
       x:get(book?'price':'cx').valueAsNumber,y:get(book?'left':'cy').valueAsNumber,
       answer:txt(book?'pl':'cAmount'),outcome:txt(book?'exampleText':'cOutcome'),delta:txt(book?'drivers':'cDelta'),
       aria:c.getAttribute('aria-label'),axes:txt(book?'axes':'cAxes'),chart:txt(book?'chartReading':'cReading'),
       ledger:[...get(book?'contributions':'flows').rows].map(row=>[...row.cells].map(cell=>cell.textContent)),
       metrics:[...get(book?'summary':'contractMetrics').querySelectorAll('dd:first-of-type')].map(el=>el.textContent),
       total:book?txt('endValue'):get('totalFlow').rows[0].lastElementChild.textContent
     });
     await settle();
     const start=snap(),wide=traceOf(c);
     get(book?'view2':'lineView').click();await settle();
     const flat=traceOf(c),other=snap();
     const story=(book?['what','when','risk','bound']:['cWhat','cWhen','cRisk','basis']).map(txt);
     const cases=[];
     for(const button of get(book?'examples':'cases').children){
       const amount=button.lastElementChild.textContent;
       button.click(); cases.push({...snap(),button:amount});
     }
     await settle();const edited=traceOf(c);
     const variants=[];
     if(!book)for(const field of get('terms').querySelectorAll('select')){
       field.value='1';field.dispatchEvent(new Event('input'));
       variants.push({term:Number(field.id.slice(4)),...snap()});
       field.value='0';field.dispatchEvent(new Event('input'));
     }
     if(!wide.w||!flat.w||!wide.dots.length||!flat.dots.length||get('save').disabled)throw Error('Missing chart '+id);
     o[id]={mode,story,start,other,wide,flat,edited,cases,variants};
   }
   return o;
 },phase2);
 await page.setViewportSize({width:320,height:900});
 const mobile=await page.evaluate(async phase2=>{
   const get=id=>document.getElementById(id),select=get('template'),clips=[],counts=[];
   for(const [value,id] of [...select.querySelectorAll(phase2?'[data-study]':'[data-entry]')].map(o=>[o.value,o.dataset.entry||o.dataset.study])){
     select.value=value;select.dispatchEvent(new Event('change'));
     const book=!get('positionMode').hidden,canvas=get(book?'surface':'contractCanvas');
     for(const mode of book?['view3','view2']:['wideView','lineView']){
       get(mode).click();await new Promise(requestAnimationFrame);
       const {texts,w,h}=traceOf(canvas);
       if(!w||!texts.length||document.documentElement.scrollWidth>321)clips.push([id,'layout']);
       counts.push(texts.length);
       for(const [txt,x,y,align,width] of texts){
         const start=x-width*({left:0,center:.5,right:1}[align]||0);
         if(start<-.1||start+width>w+.1||y>h||y<8)clips.push([id,mode,txt]);
       }
     }
   }
   return {clips,counts};
 },phase2);
 if(mobile.clips.length)errors.push(mobile.clips.slice(0,9));
 console.log('Phone chart labels',mobile.counts.reduce((a,b)=>a+b,0),'clipped',mobile.clips.length);
 await page.setViewportSize({width:1440,height:1050});
 console.log('Captured both charts, three examples and alternate sides for',Object.keys(all).length,'strategies.');
 if(phase2){
   const replay=await require('../phase2/browser.cjs')(page,visit);
   fs.writeFileSync(output,JSON.stringify({all,mobile,replay,errors}));
   if(errors.length)throw Error(JSON.stringify(errors));
   return;
 }
 await visit('/block/','Applications/block.html');
 await page.locator('[data-id=eqd_long_call]').waitFor();
 const ref=await page.evaluate(()=>{
   const items={};
   for(const tab of document.querySelectorAll('.asset-btn')){
     tab.click();
     for(const a of document.querySelectorAll('.strategy-rail:not(.hidden) .strategy-item')){
       a.click();
       const main=document.querySelector('.generic-content.active')||document.querySelector('.demo-content:not(.hidden)');
       const shape=main.querySelector('.payline')||main.querySelector('#profileChart[style*="block"] .profile-line');
       const steps=[...main.querySelectorAll('#settlementSteps:not([hidden]) li')].map(n=>n.textContent);
       const guide=main.querySelector('.bb-more');
       items[a.dataset.id]={steps,path:shape?.getAttribute('d'),labels:[...main.querySelectorAll('.chart-tick')].map(n=>n.textContent),
          points:[...main.querySelectorAll('.point')].map(n=>[n.cx.baseVal.value,n.cy.baseVal.value]),
          formula:main.querySelector('.formula').innerText,guide:main.querySelector('.bb-columns').innerText,
          link:new URL(guide.href).searchParams.get('strategy'),amounts:[...main.querySelectorAll('.pnl')].map(n=>n.textContent),
          rows:[...main.querySelectorAll('.scenario')].map(n=>n.textContent),terms:main.querySelector('.terms').innerText};
     }
   }
   return items;
 });
 for(const width of [320,768,1440]){
   await page.setViewportSize({width,height:1000});
   const spill=await page.evaluate(()=>{
     const out=[];
     for(const tab of document.querySelectorAll('.asset-btn')){
       tab.click();
       for(const a of document.querySelectorAll('.strategy-rail:not(.hidden) .strategy-item')){
         a.click();if(document.documentElement.scrollWidth>innerWidth+1)out.push([a.dataset.id,document.documentElement.scrollWidth]);
       }
     }
     return out;
   });
   if(spill.length)errors.push([width,spill.slice(0,7)]);
 }
 console.log('Captured reference drawings and commentary for',Object.keys(ref).length,'entries. Errors',JSON.stringify(errors).slice(0,500));
 fs.writeFileSync(output,JSON.stringify({all,ref,errors,mobile}));
 if(errors.length)process.exitCode=1;
 }finally{await browser.close();}
})().catch(e=>{console.error(e.stack?.slice(0,800));process.exitCode=1;});
