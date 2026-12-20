// Two samples go through the same teaching calculation. No generic
// row split: a family of hypotheses or a set of allocations is not a time series.
import {methods, run} from './engine.mjs';

export const version='bb-validation/1';
const ensure=(condition,message)=>{if(!condition)throw Error(message)};
const copy=value=>JSON.parse(JSON.stringify(value));
const freeze=value=>{
  if(value&&typeof value==='object'){
    for(const child of Object.values(value))freeze(child);
    Object.freeze(value);
  }
  return value;
};
const spec=(index,direction,target,unit,why,action,second,example)=>({
  index,direction,target,unit,why,action,second,example
});
export const criteria={
  blind:spec(0,'min',.20,'%',
    'Net return per entry asks whether a trade still pays after costs. The share of shifts that do as well tells you how unusual the timing was. A positive average alone can reflect a rising market.',
    'Compare the original with trading every date, then check another period with different market conditions.',
    'Use later one-period entry flags set before the corresponding returns. Include skipped periods.',
    [[0,.7],[1,.3],[1,-.6],[0,.2],[1,.4],[0,1],[0,.2],[1,-.3],[0,-.9],[1,.6],[1,-.1],[0,.3]]),
  validation:spec(1,'max',25,'%',
    'A reversal means the training winner ranked below the middle rule on the other blocks. Frequent reversals make a ranking a weak reason to choose a strategy.',
    'Check the six splits for repeated dependence on one block. They share observations, so they are not six independent trials.',
    'Supply a new set of four equal blocks with the same rule columns, order and block length.',
    [[-1,1,0],[0,1,2],[2,-1,1],[2,-1,0],[-1,1,0],[-2,2,1],[2,-2,0],[1,-1,0]]),
  mirage:spec(0,'min',.05,' pp',
    'The weakest intercept gap asks whether the apparent advantage survives every control choice. A negative gap means at least one explanation brings it below your required return.',
    'Inspect the lowest bar and check whether the added factor represents a risk the strategy actually takes.',
    'Use later excess returns with the same two factors and the same observation frequency.',
    [[.5,1,.5],[-.8,-1,0],[.6,1,-.4],[.2,.3,.7],[-.2,-.5,.4],[1,1.4,-.1]]),
  friction:spec(1,'min',1,' bp',
    'The smallest remaining edge identifies the order most vulnerable to impact and borrow costs. A positive average can hide a losing order size.',
    'Inspect the weakest order against actual volume and quoted spreads. One basis point is 0.01 percentage point.',
    'Use a comparable set of order sizes, volume, volatility and borrow estimates.',
    [[16,5000,3000000,1.5,1],[16,20000,3000000,1.5,1],[16,150000,3000000,1.5,1]]),
  ledger:spec(0,'min',1,'',
    'The count tells you how many hypotheses survived the same multiple-testing rule. More discoveries can also come from a larger family or omitted failures.',
    'Match family sizes and include every trial. A repeated count need not represent the same discoveries.',
    'Supply an entire new family of valid p-values of the same size. Do not split or filter a family.',
    [[.012],[.04],[.022],[.13],[.61]]),
  breakthrough:spec(0,'max',45,'%',
    'The largest weight measures concentration after reducing reliance on weaker evidence. A single large weight can dominate losses even when several sleeves are present.',
    'Identify the largest sleeve and check what happens if its volatility or evidence estimate changes.',
    'Keep the same sleeves in order. Supply fresh volatility estimates and evidence assumptions.',
    [[14,85],[19,70],[11,74]]),
  sleevemap:spec(1,'min',1.5,'',
    'Effective rank ranges from one to two. Close to one, both sleeves largely follow one pattern, even when they move in opposite directions.',
    'Check the sign of correlation and the market fit before drawing conclusions about diversification.',
    'Use later aligned returns for the same pair of sleeves and market benchmark.',
    [[.5,-.6,.6],[-1,.7,-.7],[.3,.6,.2],[.9,.2,1],[-.4,-.4,-.2],[.8,-.1,.6]]),
  stress:spec(1,'min',.05,' pp',
    'The change compares standing aside with staying invested. A positive number means that skipping weak signals improved the average. It can still leave a loss.',
    'Look at the original and filtered averages together. Check when the signal became observable and include switching costs.',
    'Use later strategy returns paired with signals already available before each period.',
    [[-.4,-.1],[.8,.3],[1,-.5],[-.1,.5],[.7,.2],[-.2,-.6]]),
  lookahead:spec(0,'max',0,'',
    'A changed historical decision can mean that later information slipped into an earlier simulation. It can also reflect a legitimate data revision.',
    'Trace the first mismatch to the source timestamp. Matching decisions can still share the same leak.',
    'Use the same number of rows. Compare decisions saved at the time with a later rerun over a new set of matching dates.',
    [[0,0],[1,1],[-1,-1],[0,0],[1,1]]),
  budget:spec(1,'min',50,'',
    'The lowest number of independent trades per parameter highlights the version with the least evidence per choice. Repeated observations from one trade provide less support than separate trades.',
    'Count the choices made by hand as well as the settings in code. This target is a rule of thumb.',
    'Enter fresh effective trade counts and the full parameter count for the same versions.',
    [[260,2],[260,4],[260,10]]),
  plateau:spec(2,'min',50,'%',
    'A wide band means neighboring settings stayed near the best score. A narrow peak may disappear after a small change in inputs.',
    'Keep the same grid and check whether the band moved. A new peak elsewhere does not confirm the original setting.',
    'Use scores on the same evenly spaced grid, in the same order, evaluated on new data.',
    [[.18],[.29],[.40],[.77],[.42],[.28]]),
  economic:spec(1,'min',0,' USD',
    'The gap measures dollars left per trade after costs and the minimum gain you required. A positive net gain can still be too small to justify trading.',
    'Compare the largest win with typical trades. A handful of gains can carry the entire average.',
    'Use a later set of trades with comparable sizing and all expenses in dollars.',
    [[16,6],[13,4],[14,7],[3,3]]),
  haircut:spec(1,'min',.25,'',
    'The highest adjusted Sharpe shows what remains of the best score after a search allowance. More attempts give luck more chances to produce a high score.',
    'Keep the trial count honest and examine the history length. This adjustment cannot measure the probability of skill.',
    'Re-estimate the same candidates on new data. Count the full original search when choosing the trial setting.',
    [[.3,5],[.7,5],[1.1,5]]),
  encompassing:spec(1,'max',.35,' pp',
    'Blend error measures the typical forecast miss, giving large misses extra weight. Lower is better. A low error can still be worse than using forecast A alone.',
    'Compare both errors and inspect the biggest negative bar. Keep the blend fixed on fresh forecasts.',
    'Use new outcomes paired with both forecasts recorded before each outcome.',
    [[.9,.8,-.4],[-.4,-.3,.5],[.8,.7,.3],[-.1,-.2,.2]]),
  monotone:spec(1,'max',0,'',
    'This count shows how often a checkpoint proposed a hurdle below the retained floor. Zero means no downward adjustments needed correction.',
    'Inspect the first enforced increase and check for missing trials or changes to the policy.',
    'Use a separate complete search log with the same checkpoint schedule and the same starting floor.',
    [[1,.25],[5,.39],[15,.47],[50,.6],[65,.79]]),
  attribution:spec(2,'min',.1,' pp',
    'The gap is the average gain over the baseline after the final cost. A positive contribution from one decision can be offset by another.',
    'Compare the four contributions and the final net return. Repeat with the same decision order on fresh dates.',
    'Use later matched outcomes for the same four stages in the original order.',
    [[.1,.2,.1,.12],[.3,.1,.1,.1],[-.4,-.3,-.5,-.45],[.1,.4,.2,.15]])
};
const matched=new Set(['lookahead','validation','ledger','breakthrough','budget','plateau','haircut','monotone']);
const countTargets=new Set(['ledger','lookahead','monotone']);
const range={validation:[0,100],ledger:[0,1000],breakthrough:[0,100],sleevemap:[1,2],
  lookahead:[0,1000],budget:[0,1e9],plateau:[0,100],encompassing:[0,1e9],monotone:[0,1000]};
export function criterion(id){
  ensure(Object.hasOwn(criteria,id),'Unknown test.');
  const c=criteria[id], [min,max]=range[id]||[-1e9,1e9];
  return {...c,min,max,whole:countTargets.has(id),label:labels[id]};
}
const labels={blind:'Net mean per entry',validation:'Reversal rate',mirage:'Lowest gap',friction:'Lowest edge',
  ledger:'Discoveries',breakthrough:'Largest weight',sleevemap:'Effective rank',stress:'Change with filter',
  lookahead:'Changed rows',budget:'Lowest ratio',plateau:'Plateau share',economic:'Above hurdle',
  haircut:'Best adjusted score',encompassing:'Blend error',monotone:'Raised above raw',attribution:'Change vs. baseline'};
const score=(result,c)=>result.metrics[c.index][1];
export function lock({id,rows,setting,target,mode,source,window}){
  const c=criterion(id);
  ensure(['practice','separate','dated'].includes(mode),'Choose a second sample.');
  ensure(['Illustrative','Edited · unverified','Imported · unverified'].includes(source),'Unknown sample source.');
  const result=run(id,rows,setting);
  ensure(Number.isFinite(target)&&target>=c.min&&target<=c.max&&(!c.whole||Number.isInteger(target)),
    'Enter a target between '+c.min+' and '+c.max+(c.whole?' using a whole number.':'.'));
  if(countTargets.has(id))ensure(target<=rows.length,'The count target cannot exceed the number of rows.');
  if(mode==='practice')ensure(rows.length===methods[id].example.length&&JSON.stringify(rows)===JSON.stringify(methods[id].example),
    'Practice uses the original example rows. Reset the example or choose a separate CSV.');
  if(mode==='dated'){
    ensure(id==='blind','Dated splitting is for BLIND only.');
    checkWindow(window,rows.length);
    const dates=window.firstDates;
    if(dates!==undefined)ensure(Array.isArray(dates)&&dates.length===rows.length&&dates[0]===window.first&&dates.at(-1)===window.last&&
      dates.every((d,i)=>day(d)&&(!i||d>dates[i-1])),'Invalid early observation dates.');
    window=Object.fromEntries(['first','last','start','end','total','reserve','percent','gap','digest'].map(k=>[k,window[k]]));
    if(dates)window.firstDates=dates.slice();
  }
  return freeze({version,id,rows:copy(rows),setting,target,mode,source,baseline:score(result,c),
    ...(mode==='dated'?{window}:{})});
}
const meets=(v,c,target)=>c.direction==='min'?v>=target-1e-10:v<=target+1e-10;
export function evaluate(plan,second){
  const p=lock(plan), {id,rows,setting,target}=p,c=criterion(id);
  const other=p.mode==='practice'?c.example:second;
  ensure(Array.isArray(other),'Choose the second CSV after locking your plan.');
  if(matched.has(id))ensure(rows.length===other.length,'Use the same number of rows for comparable sets.');
  if(p.mode==='dated')ensure(other.length===p.window.reserve,'Wrong number of reserved rows.');
  const result=run(id,other,setting);
  if(p.mode!=='dated')ensure(JSON.stringify(rows)!==JSON.stringify(other),'These rows exactly match the first sample. Choose a different sample.');
  if(id==='monotone')ensure(rows.every(([n],i)=>n===other[i][0]),'Match the original trial checkpoints.');
  const value=score(result,c),baseline=p.baseline;
  const met=meets(value,c,target),before=meets(baseline,c,target);
  const verdict=before?(met?'Both samples met the target.':'Only the first sample met the target.'):
    (met?'Only the second sample met the target.':'Neither sample met the target.');
  return freeze({plan:p,second:copy(other),result,value,baseline,met,before,verdict,
    change:value-baseline,margin:c.direction==='min'?value-target:target-value});
}
export function restore(data){
  ensure(data?.version===version&&['plan','review'].includes(data.kind),'Choose a saved plan or a completed comparison.');
  ensure(data.plan?.version===version,'Unknown plan format.');
  const plan=lock(data.plan);
  const review=data.kind==='review'?evaluate(plan,data.second):null;
  const dates=data.secondDates,w=plan.window;
  if(dates!==undefined){
    ensure(review&&w&&Array.isArray(dates)&&dates.length===w.reserve&&dates[0]===w.start&&dates.at(-1)===w.end&&
      dates.every((d,i)=>day(d)&&(!i||d>dates[i-1])),'Invalid reserved observation dates.');
  }
  return {plan,review,...(dates?{secondDates:dates.slice()}:{})};
}

// Remove one observation at a time. Keep hypothesis families, grids, sleeves
// and policy logs whole. For rank reversal, remove the same offset per block.
export const omitIds=new Set(['blind','validation','mirage','friction','sleevemap','stress','lookahead','economic','encompassing','attribution']);
export function influence(id,rows,setting,target){
  ensure(omitIds.has(id),'This method needs the complete set. Use another sample instead.');
  const p=lock({id,rows,setting,target,mode:'separate',source:'Edited · unverified'});
  const c=criterion(id), full=p.baseline,baseMet=meets(full,c,target);
  const groups=id==='validation'?setting:rows.length;
  const runs=[];
  for(let i=0;i<groups;i++){
    const subset=rows.filter((_,j)=>j%groups!==i);
    let value=null;
    try{
      if(id==='blind'){
        // Selected mean only. Recomputing all rotations here would be cubic.
        const selected=subset.filter(r=>r[0]===1);
        if(subset.length>=2&&selected.length&&selected.length<subset.length)
          value=selected.reduce((s,r)=>s+r[1],0)/selected.length-setting/100;
      }else value=score(run(id,subset,id==='validation'?setting-1:setting),c);
    }catch{/* Removing a row can leave a singular fit or too few observations. */}
    runs.push({row:i+1,value,flips:value===null?null:meets(value,c,target)!==baseMet});
  }
  const valid=runs.filter(r=>r.value!==null);
  const biggest=valid.reduce((a,b)=>!a||Math.abs(b.value-full)>Math.abs(a.value-full)?b:a,null);
  return {full,baseMet,runs,valid:valid.length,flips:valid.filter(r=>r.flips).length,biggest,
    low:valid.length?Math.min(...valid.map(r=>r.value)):null,high:valid.length?Math.max(...valid.map(r=>r.value)):null};
}

// For dated one-period signals, choose the reserve size and gap before reading.
// Only the first sample, dates and a file fingerprint belong in a saved plan.
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&
  Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function checkWindow(w,n){
  ensure(w&&Number.isInteger(w.percent)&&w.percent>=10&&w.percent<=50&&Number.isInteger(w.gap)&&w.gap>=0&&w.gap<=100,
    'Choose 10 to 50 percent and a gap of 0 to 100 rows, both whole numbers.');
  ensure(typeof w.digest==='string'&&/^[0-9a-f]{64}$/.test(w.digest)&&
    Number.isInteger(w.total)&&w.total<=1000&&w.total>=4&&w.reserve===Math.ceil(w.total*w.percent/100)&&
    w.reserve>=2&&n+w.gap+w.reserve===w.total&&day(w.first)&&day(w.last)&&day(w.start)&&day(w.end)&&
    w.first<w.last&&w.last<w.start&&w.start<w.end,'Invalid dated split. Check the file and reserve settings.');
}
export async function splitDated(text,percent,gap){
  ensure(typeof text==='string'&&text.length<=150000,'Use up to 150,000 characters.');
  ensure(Number.isInteger(percent)&&percent>=10&&percent<=50&&Number.isInteger(gap)&&gap>=0&&gap<=100,
    'Choose 10 to 50 percent and a gap of 0 to 100 rows, both whole numbers.');
  const lines=text.trim().split(/\r?\n/);
  ensure(lines.shift().toLowerCase().split(',').map(s=>s.trim()).join(',')==='date,entry,return_pct',
    'Use the header date,entry,return_pct. Write 1% as 1.');
  const total=lines.length,reserve=Math.ceil(total*percent/100),cut=total-reserve-gap;
  ensure(total<=1000&&cut>=2&&reserve>=2,'Use at most 1,000 rows. Leave at least two rows on each side of the gap.');
  const dates=[];
  const rows=lines.map((line,i)=>{
    const [d,signal,r,...extra]=line.split(',').map(s=>s.trim());
    ensure(day(d)&&(!i||d>dates[i-1]),'Row '+(i+1)+' needs a unique, ascending YYYY-MM-DD date.');
    dates.push(d);
    ensure(!extra.length&&/^[01]$/.test(signal)&&/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(r)&&
      Number.isFinite(Number(r))&&Number(r)>=-100&&Number(r)<=1e9,'Check the flag and percentage format in row '+(i+1)+'.');
    return [Number(signal),Number(r)];
  });
  ensure(globalThis.crypto?.subtle,'Dated files need a browser with local file verification. Use HTTPS or localhost.');
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
  const digest=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
  const window={firstDates:dates.slice(0,cut),first:dates[0],last:dates[cut-1],start:dates[total-reserve],end:dates.at(-1),total,reserve,percent,gap,digest};
  checkWindow(window,cut);
  const first=rows.slice(0,cut),second=rows.slice(total-reserve);
  for(const [name,part] of [['first',first],['reserved',second]]){
    ensure(part.some(([signal])=>signal===0)&&part.some(([signal])=>signal===1),
      'The '+name+' sample needs both a trade and a skipped period. Use a longer history with the same rule before locking.');
  }
  // Keep the withheld dates in memory. Only the early dates appear in a saved plan.
  return freeze({first,second,secondDates:dates.slice(total-reserve),window});
}
export function attach(plan,split){
  const p=lock(plan);
  ensure(p.mode==='dated'&&p.window.digest===split?.window?.digest&&p.window.percent===split.window.percent&&
    p.window.gap===split.window.gap&&JSON.stringify(p.rows)===JSON.stringify(split.first)&&
    Object.keys(p.window).every(k=>JSON.stringify(p.window[k])===JSON.stringify(split.window[k])),
    'This file does not match the saved split. Reopen the original CSV without editing it.');
  return split.second;
}

// Date, binary flag and numeric return define the observation independently
// of filenames, line endings, spacing, decimal notation or split boundaries.
export function exposureLedger(){
 const seen=new Set();
 const key=(date,row)=>JSON.stringify([date,...row]);
 return {
  check(split){
   ensure(!split.second.some((row,i)=>seen.has(key(split.secondDates[i],row))),
    'This reserve includes rows already shown in this tab. Use fresh dates for a blind test.');
  },
  remember(dates,rows){
   dates?.forEach((date,i)=>seen.add(key(date,rows[i])));
  }
 };
}
export function compareOriginal(review,split,dates){
 if(dates)ensure(JSON.stringify(dates)===JSON.stringify(split.secondDates),'The reserved dates differ from the original CSV.');
 const original=attach(review.plan,split);
 ensure(JSON.stringify(original)===JSON.stringify(review.second),
  'The reserved rows differ from the original CSV. Treat this comparison as unverified.');
}
export function timing(rows,cost){
  const result=run('blind',rows,cost);
  const scores=result.rows.map(r=>r[1]),original=scores[0];
  const atLeast=scores.filter(x=>x>=original-1e-12).length;
  const ties=scores.filter(x=>Math.abs(x-original)<=1e-12).length;
  const matched=rows.slice(0,-1).flatMap(([flag,r],i)=>flag?[[r,rows[i+1][1]]]:[]);
  const means=[0,1].map(j=>matched.length?matched.reduce((s,r)=>s+r[j],0)/matched.length-cost/100:null);
  return {original,all:result.metrics[1][1],atLeast,ties,alignments:scores.length,
    doubleCost:original-cost/100,matched:matched.length,onTime:means[0],delayed:means[1],
    delayChange:matched.length?means[1]-means[0]:null};
}
