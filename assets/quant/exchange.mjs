import {units,hedgeInput,checkSecurities} from './portfolio.mjs';
// Small local exchange format. Only holdings with estimated betas or aligned
// returns may cross applications. Never reuse a price grid as a daily series.
export const exchange=(()=>{
 const version='bb-transfer/1',stamp=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
 const exact=(obj,fields)=>obj&&typeof obj==='object'&&Object.keys(obj).sort().join(' ')===[...fields].sort().join(' ');
 function read(record){
  if(record?.units===units)return hedgeInput(record);
  const stop=()=>{throw Error('Invalid research transfer. Check the source, timestamp, units and data fields.');};
  if(!exact(record,['version','from','asOf','generatedUTC','label','units','records'])||record.version!==version||
   !stamp(record.generatedUTC)||typeof record.asOf!=='string'||!stamp(record.asOf+'T00:00:00.000Z')||
   !Array.isArray(record.records)||typeof record.label!=='string'||!/^[a-zA-Z0-9._ -]{1,64}$/.test(record.label))stop();
  if(record.asOf>record.generatedUTC.slice(0,10)||Date.parse(record.generatedUTC)>Date.now()+300000)
   throw Error('Check the dates. A source day cannot follow its export day in UTC, and export time cannot be in the future. Projections require a separate scenario.');
  const r=record.records;
  if(record.from==='Analysis'&&record.units==='equal-weight SPY beta'&&record.label==='Recognized holdings'){
   if(!r.length||r.length>500||new Set(r.map(v=>v?.ticker)).size!==r.length||
    !r.every(v=>exact(v,['ticker','beta'])&&typeof v.ticker==='string'&&/^[A-Z0-9.-]{1,20}$/.test(v.ticker)&&Number.isFinite(v.beta)&&Math.abs(v.beta)<=100))stop();
   checkSecurities(r,record.asOf);
   const beta=r.reduce((a,v)=>a+v.beta,0)/r.length;
   if(beta<0||beta>3)throw Error('Portfolio beta falls outside the supported range of 0 to 3. No hedge was estimated.');
   return {beta,source:'Analysis · '+r.length+' equal-weight holdings · SPY beta '+Number(beta.toFixed(6))+' · '+record.asOf+' · exported '+record.generatedUTC+' · unverified'};
  }
  if(record.from==='Tracker'&&record.units==='simulated decimal returns vs SPY'){
   if(r.length<2||r.length>20000||r.at(-1)?.date!==record.asOf||!r.every((v,i)=>exact(v,['date','return','benchmark'])&&
    typeof v.date==='string'&&stamp(v.date+'T00:00:00.000Z')&&(!i||v.date>r[i-1].date)&&
    [v.return,v.benchmark].every(n=>Number.isFinite(n)&&n> -1&&n<=10)))stop();
   return {rows:r,source:'Tracker · '+record.label+' vs SPY · simulated · through '+record.asOf+' · exported '+record.generatedUTC+' · unverified'};
  }
  stop();
 }
 return {version,read};
})();
