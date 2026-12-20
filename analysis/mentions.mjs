// Exact event symbols and explicit ticker notation. Plain company names are
// restricted to reviewed aliases. Index mentions are labelled separately.
import {symbol} from '../assets/quant/portfolio.mjs';
const aliases={
 AAPL:'Apple',MSFT:'Microsoft',GOOG:'Alphabet',GOOGL:'Alphabet',NVDA:'Nvidia',TSLA:'Tesla',AMZN:'Amazon',
 META:'Meta Platforms',AVGO:'Broadcom',AMD:'Advanced Micro Devices',MU:'Micron',ORCL:'Oracle',PLTR:'Palantir',
 INTC:'Intel',CRM:'Salesforce',NFLX:'Netflix',COIN:'Coinbase',BRK_B:'Berkshire Hathaway',JPM:'JPMorgan',
 BTC:'Bitcoin',ETH:'Ethereum',SOL:'Solana',XRP:'XRP',BAC:'Bank of America',WMT:'Walmart',DIS:'Disney'
};
const proxy={SPY:'S&P 500',VOO:'S&P 500',IVV:'S&P 500',QQQ:'Nasdaq 100',QQQM:'Nasdaq 100',IWM:'Russell 2000',DIA:'Dow Jones'};
const day=86400000;
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_.-]{1,100}$/.test(id);
const dateValue=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?Date.parse(s):NaN;
const briefText=a=>[a.title,a.summary,...(Array.isArray(a.sections)?a.sections:[]).flatMap(s=>[s?.heading,...(Array.isArray(s?.paragraphs)?s.paragraphs:[]),...(Array.isArray(s?.list)?s.list:[]),...(Array.isArray(s?.table?.rows)?s.table.rows.flat():[])])].filter(s=>typeof s==='string');
function clip(s,i){
 const before=s.slice(0,i),boundary=before.lastIndexOf('. '),first=Math.max(0,i-65);
 const start=boundary>=first?boundary+2:first?s.indexOf(' ',first)+1:0;
 const left=start>0&&start<i?start:0,tail=s.slice(left),end=tail.indexOf('. ',i-left);
 const text=end>=0&&end<225?tail.slice(0,end+1):tail.length>216?tail.slice(0,216).replace(/\s+\S*$/,'')+'…':tail;
 return (left>0&&left!==boundary+2?'…':'')+text.trim();
}
export function mentions(tickers,feed,briefs,now=Date.now()){
 const today=Math.floor(now/day)*day,items=[],seen=new Set();
 const generated=Date.parse(feed?.generated_at);
 const signals=Array.isArray(feed?.events)&&Number.isFinite(generated)&&generated<=now;
 const articles=Array.isArray(briefs?.articles);
 const patterns=tickers.map(t=>{
  const name=aliases[t.replace('.','_')]||proxy[t];
  return {t,direct:new RegExp('(?:^|[^A-Za-z0-9])(?:\\$'+t.replaceAll('.','[.-]')+'(?![A-Za-z0-9])|\\('+t.replaceAll('.','[.-]')+'\\))'),
    name:name&&new RegExp('\\b'+name.replace('Nasdaq 100','Nasdaq[ -]100')+'\\b','i')};
 });
 for(const e of signals?feed.events:[]){
  if(!e||typeof e.tkr!=='string'||typeof e.ts!=='string'||!validId(e.id)||typeof e.head!=='string'||e.mock||e.status==='mock')continue;
  // Feed timestamps may be synthetic end-of-day sort keys. Use the observation day.
  const t=symbol(e.tkr),date=e.ts.slice(0,10),time=dateValue(date);
  if(!tickers.includes(t)||!(time>=today-13*day&&time<=generated&&time<=today)||seen.has('event/'+e.id))continue;
  seen.add('event/'+e.id);
  items.push({date,key:'event/'+e.id,kind:'Ticker match',match:t,title:e.head,why:typeof e.note==='string'?e.note.slice(0,190):'',
    status:'Market signal · unverified'+(now-generated>36*3600000?' · refresh overdue':'')});
 }
 for(const a of articles?briefs.articles:[]){
  if(!a||!validId(a.id)||!['verified','archived-unverified'].includes(a.status)||typeof a.title!=='string'||typeof a.published_at!=='string')continue;
  const date=a.edition_date,time=dateValue(date),published=Date.parse(a.published_at);
  if(!(time>=today-13*day&&time<=today&&published<=now&&published>=today-13*day)||seen.has('brief/'+a.id))continue;
  const texts=briefText(a),direct=[],context=[];
  let sample='',indexSample='';
  for(const p of patterns)for(const s of texts){
   const pos=s.search(p.direct),ix=p.name?s.search(p.name):-1;
   if(pos>=0||ix>=0&&!proxy[p.t]){direct.push(p.t);sample||=clip(s,pos>=0?pos:ix);break}
   if(ix>=0&&!context.includes(p.t)){context.push(p.t);indexSample||=clip(s,ix)}
  }
  if(!direct.length&&!context.length)continue;
  seen.add('brief/'+a.id);
  items.push({date,key:'brief/'+a.id,kind:direct.length?'Briefing mention':'Index context',match:(direct.length?direct:context).join(', '),
   title:a.title,why:sample||indexSample,status:a.status==='verified'?'Verified editorial snapshot':'Archived · verification pending'});
 }
 const priority={'Ticker match':0,'Briefing mention':1,'Index context':2};
 items.sort((a,b)=>priority[a.kind]-priority[b.kind]||b.date.localeCompare(a.date));
 return {items,signals,articles,overdue:signals&&now-generated>36*3600000};
}
