// Estimates use the same reviewed close and realized volatility as Analysis.
// Zero interest and dividend yields isolate the effects of time and volatility.
function normal(x) {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const tail = Math.exp(-x*x/2) / Math.sqrt(2*Math.PI) * t *
    (0.319381530 + t*(-0.356563782 + t*(1.781477937 + t*(-1.821255978 + t*1.330274429))));
  return x > 0 ? 1-tail : tail;
}

export function model(data, symbol) {
  const row = data.stats[symbol];
  const { px: spot, vol } = row ?? {};
  if (!row || row.asof !== data.asof || ![spot,vol].every(x=>Number.isFinite(x) && x>0)
      || !/^\d{4}-\d\d-\d\d$/.test(data.asof) || Date.parse(data.asof)>Date.now())
    throw new Error('Invalid dated model inputs for '+symbol);
  const scenarios = [7,30,90].map(days=>{
    const sigma = vol * Math.sqrt(days/365);
    const rows = Array.from({length:11}, (_,i)=>{
      const strike = Math.round(spot*(0.90+i*0.02));
      const d1 = Math.log(spot/strike)/sigma + sigma/2, d2 = d1-sigma;
      const call = Math.max(0, spot-strike, spot*normal(d1)-strike*normal(d2));
      return {strike, call:+call.toFixed(4), put:+(call+strike-spot).toFixed(4)};
    });
    return {days,rows};
  });
  return {asOf:data.asof,spot,vol,rate:0,dividendYield:0,method:'Black-Scholes',scenarios};
}

export function validQuote(q, now = Date.now()) {
  // A retrieval time, underlying trade or last option trade is not a quote timestamp.
  const age = now-Date.parse(q?.asOf);
  if (!q || !["Nasdaq","Yahoo Finance"].includes(q.source) || !(age>=0 && age<=36*3600000) || !/T.*(Z|[+-]\d\d:\d\d)$/.test(q.asOf)
      || !Number.isFinite(q.underlyingPrice) || q.underlyingPrice<=0 || !Array.isArray(q.expirations)) return null;
  const today = new Date(now).toISOString().slice(0,10);
  const validSide = s => s && Number.isFinite(s.strike) && s.strike>0 && Number.isFinite(s.bid)
      && Number.isFinite(s.ask) && s.ask>0 && s.bid>=0 && s.ask>=s.bid;
  const expirations = q.expirations.flatMap(e=>{
    // Exclude same-day contracts conservatively, including early closes.
    if (!e || !Array.isArray(e.puts) || !Array.isArray(e.calls) || !/^\d{4}-\d{2}-\d{2}$/.test(e.date) || !(e.date>today) || !Number.isFinite(Date.parse(e.date))
        || new Date(e.date).toISOString().slice(0,10)!==e.date) return [];
    const puts = new Map(e.puts.filter(validSide).map(p=>[p.strike,p]));
    const calls = e.calls.filter(c=>validSide(c)&&puts.has(c.strike));
    if (!calls.length) return [];
    return [{date:e.date, calls, puts:calls.map(c=>puts.get(c.strike))}];
  });
  return expirations.length ? {...q,expirations} : null;
}

export async function buildOptions(data, providers, now = new Date()) {
  const chains = [];
  for (const symbol of ['SPY','QQQ','IWM']) {
    const chain = {symbol,model:model(data,symbol)};
    for (const provider of providers) {
      try {
        const result = await provider(symbol);
        const quote = result?.symbol===symbol && validQuote(result,now.getTime());
        if (quote) { chain.quote=quote; break; }
      } catch {
        // Try the next provider for this symbol. Never log credential-bearing request URLs.
      }
    }
    if (!chain.quote) console.warn('::warning::'+symbol+' has no verified options snapshot. Using illustrative values with inputs from '+data.asof);
    chains.push(chain);
  }
  return {updatedAt:now.toISOString(),asof:data.asof,chains};
}
