export const VERSION = 'bb-audit/1.1';
export const LIMIT = 2 * 1024 * 1024;
function check(ok, message) {
  if (!ok) throw new Error(message);
}
// This contract intentionally disallows embedded newlines, thousands separators and free text.
function cells(line, n) {
  return line.split(',').map(raw => {
    const token = raw.trim();
    check(/^(?:"[^"]*"|[^"]*)$/.test(token), 'Line ' + n + ' has invalid quoting.');
    return token.startsWith('"') ? token.slice(1,-1).trim() : token;
  });
}
export function readCSV(csv) {
  check(typeof csv === 'string' && new TextEncoder().encode(csv).length <= LIMIT, 'CSV must be 2 MiB or smaller.');
  const lines = csv.replace(/^\uFEFF/, '').trimEnd().split(/\r\n?|\n/);
  const header = cells(lines.shift(),1).map(x=>x.toLowerCase());
  const supported = ['date','return','benchmark','turnover'];
  check(new Set(header).size === header.length, 'Duplicate column name.');
  check(header.includes('date') && header.includes('return'), 'Include date and return columns.');
  check(header.every(k=>supported.includes(k)), 'Only date, return, benchmark and turnover columns are supported.');
  check(lines.length >= 2 && lines.length <= 20000, 'Supply 2 to 20,000 daily observations.');
  const units = {};
  let previous = '', depleted = {};
  return lines.map((line,i) => {
    const msg = 'Line ' + (i+2) + ' · ';
    const fields = cells(line,i+2);
    check(fields.length === header.length, msg+'column count differs from the header.');
    const row = {};
    header.forEach((key,j)=>{
      const value = fields[j];
      if (key === 'date') {
        const d = new Date(value+'T00:00:00Z');
        check(/^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(+d) && d.toISOString().slice(0,10)===value, msg+'use a valid YYYY-MM-DD date.');
        check(value > previous, msg+'dates must be unique and in ascending order.');
        previous = row.date = value;
        return;
      }
      check(/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?%?$/.test(value),msg+'invalid '+key+'. Use a decimal or a percentage.');
      const percent = value.endsWith('%');
      units[key] ??= percent;
      check(units[key]===percent, msg+'mixed percent and decimal units in '+key+'.');
      const x = percent ? Number(value.slice(0,-1))/100 : Number(value);
      check(Number.isFinite(x) && x >= (key==='turnover'?0:-1) && x<=1e6, msg+key+' outside supported range. Check units and signs.');
      check(!depleted[key], msg+key+' follows a total loss. Start a new series for recapitalization.');
      depleted[key] = x===-1;
      row[key] = x;
    });
    return row;
  });
}
const sum = a=>a.reduce((x,y)=>x+y,0);
const product = a=>a.reduce((w,r)=>w*(1+r),1);
export function path(returns) {
  let wealth=1, peak=1, high=0, low=0, maxLoss=0, start=0, streak=0, longest=0, underwater=0, longestWet=0;
  const values=[1], drawdown=[0];
  for (const [i,r] of returns.entries()) {
    check(Number.isFinite(r) && r>=-1, 'Cost assumption would exceed a total loss on observation '+(i+1)+'.');
    wealth *= 1+r;
    check(Number.isFinite(wealth) && wealth<=1e100 && (wealth>=1e-100 || (r===-1 && i===returns.length-1)), 'Wealth outside the supported range. Check units or start a new series after total loss.');
    if (wealth>=peak*(1-1e-12)) { peak=wealth; high=i+1; }
    const loss = 1-wealth/peak;
    if (loss>maxLoss) { maxLoss=loss; start=high; low=i+1; }
    streak=r<0 ? streak+1:0;
    longest=Math.max(longest,streak);
    underwater=loss>0 ? underwater+1 : 0;
    longestWet=Math.max(longestWet,underwater);
    values.push(wealth);
    drawdown.push(-loss);
  }
  const recovered = maxLoss===0 ? null : values.findIndex((v,i)=>i>low && v>=values[start]*(1-1e-12));
  const mean=sum(returns)/returns.length;
  const sd=Math.sqrt(sum(returns.map(r=>(r-mean)**2))/(returns.length-1));
  return {values,drawdown,net:wealth-1,vol:sd*Math.sqrt(252),sharpe:sd>1e-14 ? mean/sd*Math.sqrt(252):null,
    maxLoss,start,low,recovered,longest,longestWet};
}
// Added one-way costs make log terminal wealth monotone on its solvent interval.
// The first positive-turnover zero-wealth boundary brackets the economic root.
export function costLimit(rows) {
  if(!('turnover' in rows[0]))return {status:'Missing turnover'};
  let upper=Infinity;
  for(const row of rows)if(row.turnover>0)upper=Math.min(upper,(1+row.return)/row.turnover);
  if(upper===Infinity)return {status:rows.some(x=>x.turnover>0)?'Out of range':'Zero turnover'};
  function growth(fee){
    let g=0;
    for(const row of rows){
      const after=row.return-fee*row.turnover;
      if(after<=-1)return -Infinity;
      g+=Math.log1p(after);
    }
    return g;
  }
  const before=growth(0);
  if(before < -1e-12)return {status:'Already negative'};
  if(Math.abs(before)<1e-12)return {status:'Solved',bps:0};
  if(!Number.isFinite(upper*10000))return {status:'Out of range'};
  let lower=0;
  for(let i=0;i<60;i++){
    const mid=(upper+lower)/2;
    if(growth(mid)>0)lower=mid;
    else upper=mid;
  }
  return {status:'Solved',bps:(lower+upper)*5000};
}
export function audit(rows,{bps=0,budget=20}={}) {
  check(Number.isFinite(bps)&&bps>=0&&bps<=500,'Choose a trading cost from 0 to 500 bp.');
  check(Number.isFinite(budget)&&budget>=1&&budget<=100,'Choose a loss budget between 1% and 100%.');
  const fees='turnover' in rows[0], relative='benchmark' in rows[0];
  check(fees||bps===0,'Additional costs require a turnover column.');
  const gross = path(rows.map(x=>x.return));
  const returns = rows.map(x=>x.return-(x.turnover??0)*bps/10000);
  const adjusted = bps ? path(returns):gross;
  const benchmark = relative ? path(rows.map(x=>x.benchmark)):null;
  const ranked = [...returns].sort((a,b)=>a-b);
  const count=Math.ceil(rows.length*.05), best=Math.min(5,Math.max(1,Math.floor(rows.length*.02)),ranked.filter(r=>r>0).length);
  const split=Math.floor(rows.length/2);
  // Removing a gain divides final wealth by its growth factor. Sorting the
  // entire compounding path can underflow even for a flat original series.
  const noBest=adjusted.values.at(-1)/product(ranked.slice(ranked.length-best))-1;
  const first=product(returns.slice(0,split))-1, second=product(returns.slice(split))-1;
  check([noBest,first,second].every(Number.isFinite),'Subperiod return overflow. Check return units.');
  return {gross,adjusted,benchmark,bps,budget,fees,count,best,noBest,first,second,split,breakEven:costLimit(rows),
    breach:adjusted.drawdown.findIndex(x=>-x+1e-12>=budget/100),
    outside:adjusted.drawdown.filter(x=>-x+1e-12>=budget/100).length,
    tail:sum(ranked.slice(0,count))/count,worst:ranked[0],worstDate:rows[returns.indexOf(ranked[0])].date,
    gaps:rows.filter((r,i)=>i && (Date.parse(r.date)-Date.parse(rows[i-1].date))>4*86400000).length,
    zero:returns.filter(r=>r===0).length};
}
export function example() {
  let seed=815;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const lines=['date,return,benchmark,turnover'];
  for(let d=new Date('2025-01-02T00:00:00Z');lines.length<=260;d.setUTCDate(d.getUTCDate()+1)){
    if ([0,6].includes(d.getUTCDay())) continue;
    const t=lines.length, shock=t===102?-.047:t===169?.05:0;
    const b=(random()+random()-1)*.022+.00047+shock;
    const r=.56*b+.00105+(random()+random()-1)*.018+(t>92&&t<113?-.004:0)+(t>154&&t<179?.002:0);
    lines.push([d.toISOString().slice(0,10),r.toFixed(7),b.toFixed(7),(random()*.36).toFixed(4)].join(','));
  }
  return lines.join('\n')+'\n';
}

const keys=(obj,want)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length===want.length&&want.every(k=>Object.hasOwn(obj,k));
export function readRows(value){
 check(Array.isArray(value)&&value.length>=2&&value.length<=20000,'Supply 2 to 20,000 dated returns.');
 const fields=['date','return','benchmark','turnover'].filter(key=>value[0]&&Object.hasOwn(value[0],key));
 check(value.every(r=>keys(r,fields)&&typeof r.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(r.date)&&fields.slice(1).every(k=>Number.isFinite(r[k]))),'Invalid daily rows. Use the same fields on every date, with decimal numbers.');
 return readCSV([fields.join(','),...value.map(r=>fields.map(k=>r[k]).join(','))].join('\n'));
}
