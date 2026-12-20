import { $, pct, money, panel, download, context, line, dot, label, short } from '../../assets/quant/common.mjs';
import { explainAudit } from './findings.mjs';
import { VERSION, LIMIT, example, readCSV, readRows, audit } from './engine.mjs';

const exclusions=[
  ['Execution quality','Requires orders, time-stamped quotes and actual fill records.'],
  ['Lookahead and survivorship','Requires point-in-time securities, release histories and signal logic.'],
  ['Selection and overfitting','Requires the full set of trials, parameters and independent test windows.']
];
const sample=example();
let rows, result, source, draw=false, loadId=0, findings, explanations, warning;
const atDate=i=>i===0?'Starting capital':rows[i-1].date;
function disable(message){
  result=null;
  $('error').hidden=false;
  $('error').textContent=message;
  for (const id of ['summary','plot','report'])$(id).hidden=true;
  for (const id of ['save','print'])$(id).disabled=true;
}
function displayFindings(id,list){
  const target=$(id);
  target.replaceChildren();
  for (const [title,desc,value='Untested',attention=false] of list){
    const row=document.createElement('div');
    row.className='finding';
    for (const [tag,txt] of [['strong',title],['span',desc],['output',value]]){
      const el=document.createElement(tag);
      if (tag==='output') el.setAttribute('aria-live','off');
      el.textContent=txt;
      if (tag==='output' && (attention||value==='Untested'))el.className='review';
      row.append(el);
    }
    target.append(row);
  }
}
function textNode(tag, text, className=''){
  const el=document.createElement(tag);
  if (tag==='output') el.setAttribute('aria-live','off');
  el.textContent=text;
  if(className)el.className=className;
  return el;
}
function benchmarkTable(finding){
  const table=document.createElement('table');
  table.className='comparison';
  table.append(textNode('caption','Average daily returns on the same dates'));
  const labels=table.createTHead().insertRow();
  for (const title of ['Benchmark days','Portfolio','Benchmark']){
    const th=textNode('th',title);
    th.scope='col';
    labels.append(th);
  }
  const body=table.createTBody();
  for(const [key,title] of [['up','Up'],['down','Down'],['flat','Flat']]){
    const group=finding.daily[key];
    if(!group.count)continue;
    const tr=body.insertRow();
    const name=textNode('th',title+' ('+group.count+')');
    name.scope='row';
    tr.append(name,textNode('td',pct(group.portfolio)),textNode('td',pct(group.benchmark)));
  }
  return table;
}
function displayReport(){
  const target=$('findings');
  target.replaceChildren();
  for (const f of explanations){
    const row=document.createElement('div');
    row.className='finding insight';
    const heading=textNode('strong',f.title);
    const detail=textNode('div','', 'reading');
    detail.append(textNode('p',f.detail),textNode('p',f.why,'explanation'));
    if(f.daily) {
      const more=textNode('div','','explanation context-data');
      more.append(benchmarkTable(f),textNode('p',f.caution,'small'));
      detail.append(more);
    }
    row.append(heading,detail,textNode('output',f.value,f.attention?'review':''));
    target.append(row);
  }
}
$('explain').onchange=()=>$('findings').classList.toggle('compact',!$('explain').checked);
const fixed=v=>v==null?'N/A':v.toFixed(2);
function update(){
  if (!rows) return;
  try{
    result=audit(rows,{bps:$('cost').valueAsNumber,budget:$('budget').valueAsNumber});
  }catch(e){disable(e.message);return;}
  $('error').hidden=true;
  for (const id of ['summary','plot','report'])$(id).hidden=false;
  $('save').disabled=$('print').disabled=false;
  const r=result, a=r.adjusted, n=rows.length;
  const recovery = a.recovered===null?'No loss':a.recovered<0?'Open':(a.recovered-a.low)+(a.recovered-a.low===1?' day':' days');
  const end=a.recovered>0?'On '+atDate(a.recovered):a.maxLoss>0?'Unrecovered at end':'No drawdown';
  const netName=r.bps?'After costs':'As supplied';
  $('net').className=a.net>=0?'up':'down';
  panel('net','Total return',pct(a.net),netName+' · '+money(100*(1+a.net))+' per $100');
  panel('sharpe','Annualized Sharpe',fixed(a.sharpe),pct(a.vol)+' annualized volatility');
  panel('loss','Max drawdown',pct(-a.maxLoss),a.maxLoss?'Low on '+atDate(a.low):'No loss from peak');
  panel('recovery','Recovery from low',recovery,end);
  $('netLabel').textContent=netName;
  $('original').hidden=!r.bps;
  $('indexKey').hidden=!r.benchmark;
  $('stamp').textContent=source;
  $('costNote').textContent=r.fees?'1 bp costs $0.01 per $100 traded. Use 0 bp if returns already include trading costs.':'Cost estimate unavailable. Add a turnover column to enable it.';
  $('coverage').textContent=atDate(1)+' to '+atDate(n)+' · '+n.toLocaleString('en-US')+' recorded days';
  explanations=explainAudit(rows,r);
  // Keep the exported tuple positions stable for readers of the original report.
  findings=explanations.map(f=>[f.title,f.detail+' '+f.why+(f.caution?' '+f.caution:''),f.value,f.attention]);
  warning=[n<60?'Short sample. Annualized estimates are especially unstable.':'',r.gaps?r.gaps+' gap(s) over four calendar days. Verify the trading calendar.':'',r.zero?r.zero+' zero-return observations. Check for stale prices.':'',a.sharpe===null?'Sharpe is undefined at zero or negligible variation.':'','These diagnostics alone cannot establish an investable edge.'].filter(Boolean).join(' ');
  $('quality').textContent=warning;
  displayReport();
  displayFindings('untested',exclusions);
  render();
}
function setRows(csv,description,name,cost){
  rows=typeof csv==='string'?readCSV(csv):csv;
  source=description;
  $('fileName').textContent=name;
  $('source').textContent=source;
  $('period').textContent=rows[0].date+' to '+rows.at(-1).date;
  $('cost').value=cost;
  $('cost').disabled=!('turnover' in rows[0]);
  $('cursor').max=rows.length;
  $('cursor').value=rows.length;
  update();
}
function showExample(){
  loadId++;
  $('budget').value=10;
  setRows(sample,'Fictional example','Sample portfolio',5);
}
async function loadFile(file){
  if(!file)return;
  const id=++loadId;
  rows=null;
  disable('Reading local file…');
  $('source').textContent='Local file';
  $('fileName').textContent=file.name;
  $('period').textContent='';
  $('costNote').textContent='';
  try{
    const json=/\.json$/i.test(file.name);
    if(file.size>(json?16*1024*1024:LIMIT))throw new Error(json?'JSON must be 16 MiB or smaller.':'CSV must be 2 MiB or smaller.');
    const bytes=await file.arrayBuffer();
    if(id!==loadId)return;
    const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    if(!json){setRows(text,'User-supplied series',file.name,0);return;}
    const data=JSON.parse(text);
    if(data?.version!==VERSION)throw Error('This file is incompatible. Open a recent Backtest Audit export or import your original CSV.');
    const parsed=readRows(data.rows);
    const {bps,budget}=data.assumptions||data.result||{};
    if(!Number.isFinite(bps)||!Number.isFinite(budget))throw Error('Missing cost or loss budget.');
    audit(parsed,{bps,budget});
    $('budget').value=budget;
    const description=data.source==='Fictional example'?'Imported audit · labeled fictional':'Imported audit · unverified';
    setRows(parsed,description,'Recalculated from JSON',bps);
  }catch(e){if(id===loadId)disable(e.message+' Choose a corrected CSV or Audit JSON, or use the example.');}
}
function render(){
  if(!result)return;
  const canvas=$('history'),{ctx,w,h}=context(canvas);
  const mode=draw?'drawdown':'values';
  const r=result, arr=r.adjusted[mode], n=rows.length;
  const series=[arr,...(r.bps?[r.gross[mode]]:[]),...(r.benchmark?[r.benchmark[mode]]:[])];
  let lo=draw?-r.budget/100:1,hi=draw?0:1;
  for(const a of series){lo=Math.min(lo,...a);hi=Math.max(hi,...a);}
  let pad=Math.max(.002,(hi-lo)*.12);
  lo-=pad;hi+=pad;
  const L=w<410?55:71, R=w-12, B=h-30;
  const x=i=>L+(R-L)*i/n, y=v=>B-(B-15)*(v-lo)/(hi-lo);
  const fmt=v=>draw?pct(v):money(v*100);
  const idx=$('cursor').valueAsNumber;
  for(let j=0;j<=4;j++){
    const v=lo+(hi-lo)*j/4;
    line(ctx,[[L,y(v)],[R,y(v)]],'#2a393c');
    label(ctx,draw?(v*100).toFixed(1)+'%':short(v*100),L-8,y(v)+4,'right');
  }
  label(ctx,'Start',L,B+21);
  if(n>2&&w>380)label(ctx,atDate(Math.ceil(n/2)),x(Math.ceil(n/2)),B+21,'center');
  label(ctx,atDate(n),R,B+21,'right');
  const trace=(a,color,width,dash=[])=>line(ctx,a.map((v,i)=>[x(i),y(v)]),color,width,dash);
  if(draw)line(ctx,[[L,y(-r.budget/100)],[R,y(-r.budget/100)]],'#f39983',1.4,[5,4]);
  else line(ctx,[[L,y(1)],[R,y(1)]],'#708180',1,[2,5]);
  if(r.benchmark)trace(r.benchmark[mode],'#9ca9ae',1.35,[5,4]);
  if(r.bps)trace(r.gross[mode],'#79d5bc',1.65);
  trace(arr,'#e5c184',2.1);
  line(ctx,[[x(idx),13],[x(idx),B]],'#c3ab7f',1,[3,4]);
  dot(ctx,x(idx),y(arr[idx]));
  $('dateLabel').textContent=atDate(idx);
  $('at').textContent=fmt(arr[idx]);
  $('values').textContent=[r.bps?'As supplied '+fmt(r.gross[mode][idx]):'',r.benchmark?'Benchmark '+fmt(r.benchmark[mode][idx]):''].filter(Boolean).join('  ·  ')||'Observation '+idx+' of '+n;
  canvas.setAttribute('aria-label',$('plotTitle').textContent+' · '+atDate(idx)+' · '+fmt(arr[idx]));
  $('cursor').setAttribute('aria-valuetext',canvas.getAttribute('aria-label'));
}
for(const id of ['growth','under'])$(id).onclick=()=>{
  draw=id==='under';
  $('growth').setAttribute('aria-pressed',!draw);
  $('under').setAttribute('aria-pressed',draw);
  $('plotTitle').textContent=draw?'Loss from peak':'Growth of $100';
  $('budgetKey').hidden=!draw;
  render();
};
$('cursor').oninput=render;
$('history').onpointermove=e=>{
  if(!result||e.pointerType==='touch')return;
  const w=e.currentTarget.clientWidth,L=w<410?55:71;
  $('cursor').value=Math.round((e.offsetX-L)/(w-12-L)*rows.length);
  render();
};
$('save').onclick=()=>{
  if(!result)return;
  download('blaque-baux-audit.json',JSON.stringify({version:VERSION,generatedUTC:new Date().toISOString(),assumptions:{bps:result.bps,budget:result.budget},source,units:'Decimal simple returns, one-way turnover fraction, additional cost in basis points, drawdown budget in percent',method:'252 daily observations per year, sample deviation, risk-free rate 0, wealth indexed to 1, no imputation',rows,result,findings,explanations,warning,untested:exclusions}));
};
$('print').onclick=()=>window.print();
$('demo').onclick=showExample;
$('sample').onclick=()=>download('example-returns.csv',sample,'text/csv');
$('open').onclick=()=>$('csv').click();
$('csv').onchange=e=>{loadFile(e.target.files[0]);e.target.value='';};
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('drag');};
$('drop').ondragleave=()=>$('drop').classList.remove('drag');
$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('drag');loadFile(e.dataTransfer.files[0]);};
$('cost').oninput=$('budget').oninput=update;
new ResizeObserver(render).observe($('history'));
showExample();
