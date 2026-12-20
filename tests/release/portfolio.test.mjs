import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePortfolio,portfolioText,units,readPortfolio,allocation} from '../../assets/quant/portfolio.mjs';
import {exchange} from '../../assets/quant/exchange.mjs';
import {mentions} from '../../analysis/mentions.mjs';
const portfolio={version:exchange.version,from:'Analysis',label:'Recognized holdings',goal:'balanced',asOf:'2025-06-01',generatedUTC:'2025-06-02T00:00:00.000Z',
 units,amount:100000,basis:'value',records:[{ticker:'AA',weight:.75,beta:2,volatility:.3},{ticker:'BB',weight:.25,beta:.4,volatility:.1}]};
test('plain symbols deduplicate, map share classes and preserve equal weights',()=>{
 const p=parsePortfolio('BRK-B BRK.B MSFT,msft');
 assert.deepEqual(p.positions,[{ticker:'BRK.B',weight:.5},{ticker:'MSFT',weight:.5}]);
 assert.equal(parsePortfolio('ticker\nAA\nBB',true).positions.length,2);
});
test('dollar and percentage files keep their distinct units and round-trip',()=>{
 for(const [data,total] of [['ticker,weight_pct\r\nAA,75\r\nBB,25',null],['\uFEFFTicker,Value_USD\n"AA",75000\nBB,25000',100000]]){
  const p=parsePortfolio(data,true);assert.equal(p.amount,total);
  assert.deepEqual(parsePortfolio(portfolioText({...portfolio,amount:total,basis:p.basis}),true),p);
 }
 assert.equal(exchange.read(portfolio).beta,1.6);
});
test('malformed imports are never reinterpreted as equal allocations',()=>{
 for(const s of ['','ticker,weight\nAA,50','ticker,value_usd\nAA,1,000','ticker,weight_pct\nAA,10','ticker,value_usd\nAA,-1','ticker,value_usd\nAA,1e500','ticker\nAA\nAA','ticker,weight_pct\nBRK.B,20\nBRK-B,80','ticker','ticker,value_usd\nAA,0','ticker,weight_pct\nAA,100%','ticker\n=BAD','ticker,name\nAA,BB','ticker,value_usd\nAA,23\n\nBB,20'])
   assert.throws(()=>parsePortfolio(s,true),s);
 for(const s of ['AA,10\nBB,20','AA 0.5 BB 0.5','AA 20% BB 80%','AA <script>'])assert.throws(()=>parsePortfolio(s));
 assert.throws(()=>parsePortfolio(Array.from({length:501},(_,i)=>'A'+i).join(' ')));
});
test('reject altered files, invalid metadata, hidden columns and duplicate identities',()=>{
 for(const o of [{extra:'private'},{from:'Labs'},{asOf:'2111-01-02'},{basis:'equal'},{goal:'constructor'},{amount:0},{amount:Infinity},{amount:null},{units:'unknown'},{version:'other'}])
  assert.throws(()=>readPortfolio({...portfolio,...o}));
 for(const o of [{ticker:'BB'},{ticker:'A B'},{weight:-.5},{weight:.5},{volatility:NaN},{beta:Infinity},{extra:5}]){
  const p=structuredClone(portfolio);Object.assign(p.records[0],o);assert.throws(()=>readPortfolio(p));
 }
});
test('negative beta and incomplete risk data keep the available comparisons',()=>{
 const x=structuredClone(portfolio);x.records[0].beta=-1;x.records[1].volatility=null;
 assert.throws(()=>exchange.read(x),/0 to 3/);
 assert.throws(()=>allocation(x,'inverse',1,1,-.1),/volatility/);
 const r=allocation(x,'equal',1,1,-.1);assert.equal(r.after.volatility,null);assert.equal(r.after.shock,.03);
 assert.throws(()=>allocation(x,'equal',.49,1,-.1),/at least/);
 assert.throws(()=>allocation(x,'equal',1,1,NaN));
});
const now=Date.parse('2026-01-14T14:00:00Z'),stamp='2026-01-14T13:00:00Z';
const article=(id,title,changes={})=>({id,title,edition_date:'2026-01-14',status:'verified',published_at:stamp,sections:[],...changes});
const event=(id,tkr,ts='2026-01-14T23:58')=>({id,tkr,ts,head:'Watch'});
test('direct ticker signals, issuer mentions and proxy context remain distinct',()=>{
 const f={generated_at:stamp,events:[event('a','AAPL'),event('a','AAPL'),event('b','SPYX'),event('c','SPY','2026-01-15')]};
 const b={articles:[article('apple','Apple shares'),article('context','S&P 500 rallied'),article('different','Appleton Capital'),
   article('brk','Shares (BRK-B)'),article('mock','Apple',{status:'mock'}),article('stock','Results',{status:'archived-unverified',sections:[{paragraphs:['$SPY moved']}]})]};
 const r=mentions(['SPY','AAPL','BRK.B','A'],f,b,now);
 assert.deepEqual(r.items.map(v=>v.key),['event/a','brief/apple','brief/brk','brief/stock','brief/context']);
 assert.match(r.items[0].status,/unverified/);assert.match(r.items[3].status,/pending/);
 assert.equal(r.items[4].kind,'Index context');assert.equal(r.items[4].match,'SPY');
});
test('future, undated, expired, malformed and missing news cannot masquerade as recent',()=>{
 const r=mentions(['AAPL'],{generated_at:stamp,events:[event('x','AAPL','2026-01-01'),event('old','AAPL','2025-12-31')]},
 {articles:[article('other','Apple',{published_at:'2026-01-15T00:00:00Z'}),article('bad','Apple',{edition_date:'2026-02-31'}),article('../x','Apple'),article('old','Apple',{edition_date:'2025-12-30'})]},now);
 assert.deepEqual(r.items.map(x=>x.key),['event/x']);
 const f=mentions(['AAPL'],{generated_at:'2029-01-01',events:[event('x','AAPL')]},null,now);
 assert.ok(!f.signals&&!f.articles&&!f.items.length);
});

test('retired and withdrawn holdings cannot be reused as current beta inputs',()=>{
 const asOf='2026-12-18',generatedUTC=asOf+'T18:00:00.000Z';
 const file={...portfolio,asOf,generatedUTC};
 for(const [ticker,reason] of [['OMH',/OMSW/],['CRACU',/unit/]]){
  const records=[{...file.records[0],ticker},file.records[1]];
  assert.throws(()=>readPortfolio({...file,records}),reason);
  assert.throws(()=>exchange.read({...file,records}),reason);
  const {basis,goal,amount,...old}=file;
  assert.throws(()=>exchange.read({...old,units:'equal-weight SPY beta',records:[{ticker,beta:1}]}),reason);
 }
 const before={...file,asOf:'2026-12-07',records:[{...file.records[0],ticker:'OMH'},file.records[1]]};
 assert.ok(readPortfolio(before));
 assert.ok(readPortfolio({...file,records:[{...file.records[0],ticker:'CRAC'},{...file.records[1],ticker:'OMSW'}]}));
});
