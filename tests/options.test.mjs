import assert from 'node:assert/strict';
import {buildOptions,validQuote,model} from '../scripts/options.mjs';
import {readFileSync} from 'node:fs';
const data=JSON.parse(readFileSync('analysis/data.json'));
const snapshot=JSON.parse(readFileSync('tracker/options.json'));
assert.deepEqual(snapshot.chains.map(c=>c.symbol),['SPY','QQQ','IWM']);
assert.equal(snapshot.asof,data.asof,'Regenerate options from the reviewed Analysis snapshot');
for(const c of snapshot.chains)assert.deepEqual(c.model,model(data,c.symbol));
const now=new Date('2026-12-20T16:00:00Z');
const side={strike:100,bid:1,ask:2,openInterest:4};
const e={date:'2027-01-05',calls:[side],puts:[side]};
const quote={symbol:'SPY',underlyingPrice:101,source:'Nasdaq',asOf:'2026-12-20T15:15:00Z',expirations:[e]};
for(const patch of [{asOf:undefined},{asOf:'2026-12-17T15:15:00Z'},{asOf:'2026-12-20T16:01:00Z'},
  {underlyingPrice:0},{expirations:[{...e,date:'2026-12-20'}]},{expirations:[{...e,date:'2027-02-30'}]},
  {expirations:[{...e,calls:[{...side,bid:3}]}]},{expirations:[{...e,calls:[{...side,bid:null}]}]},
  {expirations:[{...e,puts:[{...side,strike:90}]}]}]){
  assert.equal(validQuote({...quote,...patch},now.getTime()),null);
}
const down=async()=>{throw Error('offline')};
const partial=await buildOptions(data,[down,async s=>s==='SPY'?quote:null],now);
assert.deepEqual(partial.chains.map(c=>!!c.quote),[true,false,false]);
const offline=await buildOptions(data,[down,down],now);
assert.ok(offline.chains.every(c=>!c.quote&&c.model.scenarios.length===3));
assert.throws(()=>model({asof:data.asof,stats:{SPY:{...data.stats.SPY,asof:'2000-01-01'}}},'SPY'));
console.log('Options fallback, per-fund coverage, missing quotes and expiration checks passed.');
