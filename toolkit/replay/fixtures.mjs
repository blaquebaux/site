// Invented observations, fixed clocks and contract conventions. No vendor data.
// Each signal is known at 13:00 UTC. The decision follows at 14:00. Returns end at 21:00.
export const tape=(()=>{
 const dates=[3,4,5,6,7,10,11,12,13,14,17,18,19,20,21,24,25,26,27,28,31];
 const columns={
  pnl:[45,-51,72,9,-97,30,-13,69,-27,15,71,-99,41,30,-30,22,-85,111,-13,18,50],
  market:[52,-62,89,0,-105,36,-8,77,-41,11,83,-90,45,17,-32,26,-118,122,-25,13,70],
  score:[30,65,-20,10,80,55,-10,45,15,33,-4,80,25,70,11,-20,42,77,9,44,-3],
  stress:[18,22,24,21,31,35,22,17,25,25,24,30,32,27,18,15,19,35,33,17,20],
  probability:[12,21,77,49,17,85,39,52,61,81,32,18,70,93,41,49,22,69,38,55,80],
  locate:[1,1,0,1,1,2,1,1,0,1,1,1,1,2,0,1,1,1,1,0,1],
  baseline:[1,0,1,1,0,1,1,1,0,0,1,1,0,1,0,1,0,1,1,1,0]
 };
 return {
  daily:dates.map((d,i)=>({date:'2025-03-'+String(d).padStart(2,'0'),...Object.fromEntries(Object.entries(columns).map(([k,v])=>[k,v[i]]))})),
  events:[[2,'Earnings',12],[5,'Macro',15],[8,'Index',14],[11,'Earnings',16],[15,'Macro',10],[18,'Index',13],[20,'Macro',17]],
  // Local close times on fictional calendars. A null marks a holiday.
  calendar:[['03-07',16.5,16],['03-10',16.5,16],['03-31',16.5,16],['04-18',null,null],['05-05',null,16],['07-04',16.5,null],['10-27',16.5,16],['11-03',16.5,16],['11-28',16.5,13]],
  // Sector, beta, turnover %, next return (bp). Only the first three select peers.
  peers:[['Tech',1.1,20,17],['Tech',1.22,23,-8],['Tech',.97,17,31],['Banks',.94,18,9],['Banks',1.05,21,-25],['Banks',.9,22,50]],
  // Day, underlying, listed strike, bid, ask, quote age (minutes), theoretical price, example fill.
  chain:[[3,100,100,3,3.2,1,3.1,3.15],[4,102,100,4,4.2,2,4.05,null],[5,103,100,5,5.4,45,4.6,null],
    [6,101,105,1,1.2,1,3.6,null],[7,51,50,1.9,2.1,2,2.03,null],[10,53,50,3.1,3.3,3,3.25,3.13],[11,54,50,4,4,0,4,null]],
  revisions:[[7,12,-210],[9,13,220],[13,15,100],[17,19,-130]],
 };
})();
