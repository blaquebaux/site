import {exchange} from '../../assets/quant/exchange.mjs';
import {labs} from './labs.mjs';
// All dates and release clocks are explicit. No server clock, data fetch or
// inferred trading calendar participates in a calculation.
import {readCSV,readRows,example,VERSION as AUDIT_VERSION} from '../audit/engine.mjs';
export const REPLAY_VERSION='bb-replay/1';
const set=(label,value,min,max,step=1)=>({label,value,min,max,step});
export const tools={
 walk:{name:'Walk-forward explorer',kind:'history',title:'Growth of $100 on scored dates',lines:['Window winner','Benchmark'],params:{
  train:set('Training rows',60,2,1500),gap:set('Purge rows',3,0,100),test:set('Test rows',20,1,500),wait:set('Embargo rows',2,0,100),cost:set('Portfolio cost (bp)',5,0,500,0)}},
 vintage:{name:'Release vintage',kind:'panel',title:'Growth of $100 by information set',lines:['Known at decision','Final revision'],params:{
  cutoff:set('Decision hour (UTC)',14,0,22),threshold:set('Signal threshold (%)',0,-10,10,.1)}},
 members:{name:'Survivorship audit',kind:'panel',title:'Growth of $100 by membership',lines:['Historical members','Survivors only'],params:{
  loss:set('Exit return (%)',-65,-100,50)}},
 actions:{name:'Dividends & splits',kind:'panel',title:'Growth of $100 after corporate actions',lines:['Corrected return','Raw close only'],params:{
  split:set('New shares per old',2,1,5),dividend:set('Cash per old share ($)',2,0,15,.25)}},
 stale:{name:'Stale returns',kind:'history',title:'Absolute daily return and zero runs',lines:['Absolute move','Flagged zero'],params:{
  run:set('Flag after rows',3,2,30),block:set('Rows per block',5,2,21)}},
 drift:{name:'Performance drift',kind:'history',title:'Average daily return in basis points',lines:['Trailing mean','Frozen mean'],params:{
  base:set('Baseline rows',60,2,1500),span:set('Review rows',20,2,500),limit:set('Drop alert (bp)',20,1,500)}},
 stress:{name:'Reverse stress',kind:'shocks',title:'Portfolio loss by shock size',lines:['Selected hedge','No hedge'],params:{
  beta:set('Equity beta',1.2,0,3,.05),hedge:set('Index short (% of wealth)',50,0,200,5),basis:set('Sector shock (%)',-5,-40,40),floor:set('Loss target (%)',15,1,90),cap:set('Max shock (%)',30,1,60),cost:set('Hedge cost (bp)',15,0,500)}}
};
Object.assign(tools,labs);
export const defaults=id=>Object.fromEntries(Object.entries(tools[id].params).map(([k,p])=>[k,p.value]));
function insist(ok,text){if(!ok)throw Error(text)}
const own=(obj,id)=>typeof id==='string'&&Object.hasOwn(obj,id);
const keys=(obj,want)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===want.length&&want.every(k=>Object.hasOwn(obj,k));
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
const wealth=a=>a.reduce((w,v)=>w*(1+v),1);
const deviation=a=>{
 if(a.length<2)return null;
 const m=avg(a);
 return Math.sqrt(a.reduce((s,v)=>s+(v-m)**2,0)/(a.length-1));
};
const dates=(r,a,b)=>r[a].date+' to '+r[b-1].date;
function checked(n){
 insist(Number.isFinite(n)&&n<=1e12&&n>=1e-12,'Wealth outside supported range. Check returns, costs and units.');
 return n;
}
export function parseHistory(value){
 return typeof value==='string'?readCSV(value):readRows(value);
}
export function exampleHistory(){
 // A disclosed flat patch makes the stale-return diagnostic reproducible.
 return readCSV(example()).map((row,i)=>({...row,return:i>=115&&i<122?0:row.return}));
}
export const PANEL_VERSION='six-closes/1';
export const PANEL=[
 // Close is 23:00 UTC. Initial and revised signals are in percentage points.
 // A and B are permanent members. C exits after the fourth close.
 ['2025-03-03',12, .4,  .3,  .02, .01, .04,101],
 ['2025-03-04',15,-.2,  .5,  .03,-.01,-.03,102],
 ['2025-03-05',14, .3, -.3, -.05, .02,-.06,104],
 ['2025-03-06',13,-.1, -.2, -.04, .01, null,103],
 ['2025-03-07',16, .1,  .6,  .05,-.01, null,105],
 ['2025-03-10',10, .3,  .4,  .02, .01, null,106]
].map(([date,h,first,final,a,b,c,close],i)=>({
 date,release:date+'T'+String(h).padStart(2,'0')+':00:00Z',revision:'2025-04-0'+(i+1)+'T12:00:00Z',
 first,final,a,b,c,close
}));
const pathStart=(name='Start')=>[{label:name,a:100,b:100}];
function add(path,label,a,b){
 path.push({label,a:checked(path.at(-1).a*(1+a)),b:checked(path.at(-1).b*(1+b))});
}
const seriesEnd=p=>[p.at(-1).a/100-1,p.at(-1).b/100-1];
function pointInTime(id,t){
 const path=pathStart(),table=[];
 let changes=0,missed=0,prev=100;
 for(const [i,r] of PANEL.entries()){
  let a,b;
  if(id==='vintage'){
   const decision=r.date+'T'+String(t.cutoff).padStart(2,'0')+':00:00Z';
   const seen=r.release<=decision;
   const before=seen&&r.first>t.threshold,after=r.final>t.threshold;
   changes+=Number(before!==after);missed+=Number(!seen);
   a=before?r.a:0;b=after?r.a:0;
   table.push([r.date,decision,r.release,r.first,r.revision,r.final,seen?before?'Invest':'Cash':'Unreleased',after?'Invest':'Cash',a,b]);
  }else if(id==='members'){
   b=(r.a+r.b)/2;
   const c=i===3?t.loss/100:r.c;
   a=c===null?b:(r.a+r.b+c)/3;
   table.push([r.date,c===null?'A, B':'A, B, C',r.a,r.b,c,a,b]);
  }else{
   const split=i===2?t.split:1,div=i===4?t.dividend:0;
   const raw=r.close/(i>=2?t.split:1);
   a=(raw*split+div)/prev-1;b=raw/prev-1;
   table.push([r.date,prev,raw,split,div,a,b]);prev=raw;
  }
  add(path,r.date,a,b);
 }
 const [a,b]=seriesEnd(path);
 return {path,table,stats:[a,b,a-b,id==='vintage'?changes:id==='members'?4:t.split],missed};
}
function walk(rows,t){
 insist('benchmark' in rows[0],'Walk-forward needs an aligned benchmark column for its second candidate.');
 insist(!t.cost||'turnover' in rows[0],'This file has no turnover column. Set portfolio cost to zero.');
 const values=rows.map(r=>[r.return-(r.turnover??0)*t.cost/10000,r.benchmark]);
 insist(values.every(pair=>pair.every(v=>v> -1&&v<=10)),'Walk-forward needs both daily returns above −100% and at most 1,000% after costs.');
 const n=rows.length,table=[],path=pathStart(),windows=[];
 insist(Math.ceil((n-t.train-t.gap)/(t.test+t.wait))<=2500,'Choose longer tests or embargoes to keep the schedule under 2,501 windows.');
 let skipped=0;
 for(let k=t.train+t.gap;k<n;k+=t.test+t.wait){
  const lo=k-t.train-t.gap,hi=k-t.gap,end=Math.min(k+t.test,n);
  // Compare gross wealth before subtracting 1. A relative error allowance
  // covers rounding during the two chains of multiplications.
  const growth=[0,1].map(j=>checked(wealth(values.slice(lo,hi).map(r=>r[j]))));
  const net=growth.map(x=>x-1);
  const tolerance=4*Number.EPSILON*(hi-lo)*Math.max(...growth);
  const choice=growth[0]-growth[1]>tolerance?0:1;
  const test=values.slice(k,end);
  for(let i=k;i<end;i++)add(path,rows[i].date,values[i][choice],values[i][1]);
  const next=Math.min(end+t.wait,n);
  skipped+=next-end;
  const pick=choice?'Benchmark':'Portfolio';
  windows.push({lo,hi,start:k,end,next,pick,net});
  table.push([dates(rows,lo,hi),t.gap?dates(rows,hi,k):'None',dates(rows,k,end),next>end?dates(rows,end,next):'None',pick,net[choice],wealth(test.map(r=>r[choice]))-1,wealth(test.map(r=>r[1]))-1]);
 }
 insist(table.length,'Too few observations. Shorten training or the purge so at least one test row remains.');
 const [a,b]=seriesEnd(path);
 return {path,table,windows,skipped,partial:windows.at(-1).end-windows.at(-1).start<t.test,stats:[a,b,a-b,path.length-1]};
}
function stale(rows,t){
 const a=rows.map(r=>r.return),path=[],table=[],blocks=[];
 let streak=0,longest=0,count=0;
 for(let i=0;i<a.length;i++){
  streak=a[i]===0?streak+1:0;
  longest=Math.max(longest,streak);
  if(streak===t.run)count++;
  if(streak&&a[i+1]!==0)table.push([rows[i-streak+1].date,rows[i].date,streak,streak>=t.run?'Investigate':'Below threshold']);
  path.push({label:rows[i].date,a:Math.abs(a[i])*100,b:0,flag:streak>=t.run});
  if((i+1)%t.block===0)blocks.push(wealth(a.slice(i+1-t.block,i+1))-1);
 }
 const sd=deviation(blocks);
 return {path,table,stats:[deviation(a)*Math.sqrt(252),sd==null?null:sd*Math.sqrt(252/t.block),longest,count],
    blocks:blocks.length,remaining:a.length%t.block};
}
function drift(rows,t){
 insist(rows.length>=t.base+t.span,'Need a complete baseline and at least one later review window. Reduce the row counts.');
 const values=rows.map(r=>r.return*10000),base=avg(values.slice(0,t.base)),path=[],table=[];
 let active=false,hits=0;
 for(let end=t.base+t.span;end<=rows.length;end++){
  const mean=avg(values.slice(end-t.span,end)),hit=base-mean>=t.limit-1e-9;
  if(hit&&!active)table.push([rows[end-1].date,'Open',base-mean,1]);
  if(hit&&active)table.at(-1)[3]++;
  if(!hit&&active)table.at(-1)[1]=rows[end-1].date;
  hits+=Number(hit);active=hit;
  path.push({label:rows[end-1].date,a:mean,b:base});
 }
 return {path,table,active,hits,stats:[base,path.at(-1).a,base-path.at(-1).a,table.length]};
}
// A short of 100% of wealth offsets one unit of market sensitivity.
export function matchBeta(t){
 const step=tools.stress.params.beta.step;
 insist(Number.isFinite(t.beta)&&t.beta>=0&&t.beta<=3&&Math.abs(t.beta/step-Math.round(t.beta/step))<1e-7,
  'Choose a beta from 0 to 3 in steps of 0.05 before matching.');
 return {...t,hedge:Math.min(tools.stress.params.hedge.max,Math.round(100*t.beta))};
}
function stress(t){
 const path=[],table=[];
 for(let move=0;move<=t.cap;move++){
  const loss=move*t.beta-t.basis,hedge=move*t.hedge/100,fee=t.cost*t.hedge/10000,net=loss-hedge+fee;
  path.push({label:move+'%',a:net,b:loss});
  table.push([move,loss,hedge,fee,net,net>=t.floor-1e-10?'Breach':'Below target']);
 }
 const hit=table.find(r=>r[5]==='Breach');
 return {path,table,stats:[hit?.[0]??null,Math.max(...path.map(r=>r.a)),path.at(-1).b,table.length]};
}
export function replay(id,t,rows=[]){
 insist(own(tools,id),'Unknown research tool.');
 const fields=tools[id].params;
 insist(keys(t,Object.keys(fields)),'Incorrect set of inputs.');
 for(const [key,f] of Object.entries(fields)){
  const value=t[key],ticks=f.step?(value-f.min)/f.step:0;
  insist(Number.isFinite(value)&&value>=f.min&&value<=f.max&&Math.abs(ticks-Math.round(ticks))<1e-7,
    f.label+' must be '+f.min+' to '+f.max+(f.step?' in steps of '+f.step:'')+'.');
 }
 if(tools[id].kind==='lab')return tools[id].compute(t);
 if(tools[id].kind==='panel')return pointInTime(id,t);
 if(id==='stress')return stress(t);
 const history=parseHistory(rows);
 if(id==='walk')return walk(history,t);
 if(id==='stale')return stale(history,t);
 return drift(history,t);
}
export function loadResearch(data){
 insist(data&&typeof data==='object','Select a research file.');
 if(data.version===exchange.version){
  const {beta,source,rows}=exchange.read(data);
  if(beta!==undefined){
   const inputs={...defaults('stress'),beta:Math.round(beta*20)/20};
   return {id:'stress',inputs,rows:[],transfer:data,source:source+' · Initial stress beta rounded to 0.05'};
  }
  return {id:rows.length>63?'walk':'stale',rows:parseHistory(rows),transfer:data,source,cost:0};
 }
 if(data.version===AUDIT_VERSION){
  insist(Array.isArray(data.rows),'Audit exports must contain structured daily rows.');
  const rows=parseHistory(data.rows),t=defaults('walk');
  t.cost='turnover' in rows[0]?data.assumptions?.bps??data.result?.bps??null:0;
  insist(t.cost===null||(Number.isFinite(t.cost)&&t.cost>=0&&t.cost<=500),'Invalid cost setting in the audit.');
  return {id:'benchmark' in rows[0]&&rows.length>t.train+t.gap?'walk':'stale',rows,cost:t.cost,source:data.source==='Fictional example'?'Imported audit · labeled fictional':'Imported audit · unverified rows'};
 }
 insist(data.version===REPLAY_VERSION&&own(tools,data.id),'Open a Research Replay file or a Backtest Audit 1.1 export. A price or payoff grid cannot serve as history.');
 const {id,inputs}=data,history=tools[id].kind==='history';
 insist(data.dataset===(history?'daily/1':tools[id].kind==='lab'?tools[id].dataset||'illustrative/1':tools[id].kind==='panel'?PANEL_VERSION:'shock-grid/1'),'Dataset version does not match the study.');
 insist(!history||Array.isArray(data.rows),'Study files require structured daily rows.');
 if(tools[id].dataset){
  insist(JSON.stringify(data.fixture)===JSON.stringify(tools[id].fixture),'The saved example uses different sample data. Start a fresh example or reopen the file with the original version of Research Replay.');
  insist(data.review===JSON.stringify([id,tools[id].dataset,inputs]),'Study settings changed after export. Reload the original and edit the controls locally.');
 }
 const rows=history?parseHistory(data.rows):[];
 insist(history||data.rows===undefined,'This study requires its frozen example.');
 replay(id,inputs,rows);
 // A history can be saved from a diagnostic that has no cost control.
 // A missing assumption on an older turnover file is distinct from zero.
 const cost=history?(id==='walk'?inputs.cost:!('turnover' in rows[0])?0:data.historyCost??null):undefined;
 if(history){
  insist(cost===null||(Number.isFinite(cost)&&cost>=0&&cost<=500),'Check the saved history cost in basis points.');
  if(id==='walk'&&own(data,'historyCost'))insist(data.historyCost===cost,'The saved walk-forward costs disagree.');
 }
 if(data.transfer){
  insist(data.transfer.version===exchange.version,'Unknown transfer schema.');
  const ref=loadResearch(data.transfer);
  insist(history?ref.rows.length&&JSON.stringify(ref.rows)===JSON.stringify(rows):id==='stress'&&ref.id==='stress','The source record does not match this study.');
  return {id,inputs,rows,cost,transfer:data.transfer,source:ref.source};
 }
 return {id,inputs,rows,cost,omitted:id==='stress'&&data.origin==='redacted',source:'Imported replay · '+(data.origin==='example'?'labeled fictional':'unverified rows')};
}
