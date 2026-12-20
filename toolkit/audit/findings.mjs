import { money, pct } from '../../assets/quant/common.mjs';

// Keep the interpretation independent of the DOM so exports and the report agree.
const countDays = n => n.toLocaleString('en-US') + (n === 1 ? ' day' : ' days');
const sign = x => Math.abs(x) < 1e-12 ? 0 : Math.sign(x);
const rate = x => sign(x) === 0 ? '0.00%' : Math.abs(x) < .00005
  ? (x < 0 ? '−' : '') + (Math.abs(x)*100).toPrecision(2) + '%' : pct(x);
const moved = x => sign(x) === 0 ? 'broke even' : (x > 0 ? 'gained ' : 'lost ') + rate(Math.abs(x));
const points = x => Math.abs(x) < .00005 && sign(x) ? 'under 0.01' : (Math.abs(x) * 100).toFixed(2);
const dollars = x => x > 0 && x < .005 ? 'less than $0.01' : money(x);
const basis = x => x > 0 && x < .005 ? 'under 0.01' : x.toFixed(2);
const finding = (title, detail, value, why, attention = false) => ({title, detail, value, why, attention});

// Compare identical dates using arithmetic mean daily returns, not a tradable
// portfolio conditioned on knowing in advance which way the benchmark moves.
export function benchmarkDays(rows, bps) {
  if (!('benchmark' in rows[0])) return null;
  const buckets = { up: [], down: [], flat: [] };
  for (const row of rows) {
    const key = row.benchmark > 0 ? 'up' : row.benchmark < 0 ? 'down' : 'flat';
    buckets[key].push(row);
  }
  const result = {};
  for (const [key, days] of Object.entries(buckets)) {
    const mean = fn => days.length ? days.reduce((sum, row) => sum + fn(row), 0) / days.length : null;
    result[key] = {
      count: days.length,
      portfolio: mean(row => row.return - (row.turnover ?? 0) * bps / 10000),
      benchmark: mean(row => row.benchmark)
    };
  }
  return result;
}

function costFindings(r) {
  const supplied = r.gross.net, net = r.adjusted.net;
  const delta = Math.max(0, supplied - net);
  let sensitivity;
  if (!r.fees) {
    sensitivity = finding('Cost sensitivity','The file has no turnover column, so no extra trading costs were applied.', 'Untested',
      'Frequent trading can eat into gains. Add the share of the portfolio traded each day to estimate how much.', true);
  } else if (r.breakEven.status === 'Zero turnover') {
    sensitivity = finding('Cost sensitivity','The file shows no trading on any day.', 'No change',
      'The fee applies only to amounts traded. If there were trades, check that the turnover column includes them.');
  } else if (r.bps > 0 && sign(delta)===0) {
    sensitivity = finding('Cost sensitivity','The ending balance was the same with and without added fees.', 'No change',
      'The ending balance alone can hide costs paid along the way. Compare both paths in the growth chart.');
  } else if (r.bps === 0) {
    sensitivity = finding('Cost sensitivity','With no added fees, the portfolio '+moved(net)+'.', '0 bp added',
      'Small charges add up each time the portfolio trades. Try a fee above zero unless your returns already include those costs.');
  } else {
    const impact = sign(supplied)>0 && sign(net)<0 ? 'Trading costs turned a gain into a loss.'
      : sign(supplied)>0 && sign(net)===0 ? 'Trading costs used up the entire gain.'
      : sign(supplied)<0 ? 'Trading costs added to an existing loss.'
      : sign(supplied)===0 ? 'Trading costs pushed a flat result below zero.'
      : 'Small fees add up when you trade often.';
    sensitivity = finding('Cost sensitivity',
      'Extra trading costs changed the return from '+rate(supplied)+' to '+rate(net)+'.',
      points(delta)+' percentage points lower',
      impact+' For every $100 invested, the ending balance was '+dollars(delta*100)+' lower.',
      sign(supplied)>0 && sign(net)<=0);
  }
  const limit = r.breakEven;
  let threshold;
  if (limit.status === 'Solved') {
    const difference = limit.bps - r.bps;
    const terms = limit.bps===0 ? 'The original return was already flat. Any added trading cost would cause a loss.'
      : 'The portfolio would break even at a trading cost of about '+basis(limit.bps)+' basis points.';
    const meaning = Math.abs(difference)<1e-8 ? 'The current fee leaves no gain.'
      : Math.abs(difference)<.005 ? 'The current fee is within 0.005 bp of break-even.'
      : difference>0 ? 'Your setting of '+r.bps+' bp leaves room for higher costs before the gain disappears.'
      : 'Your setting of '+r.bps+' bp exceeds this threshold, so the portfolio lost money after costs.';
    threshold = finding('Break-even cost', terms, basis(limit.bps)+' bp',
      meaning+' One basis point (bp) costs $0.01 per $100 traded.', difference<=1e-8);
  } else {
    const reasons = {
      'Already negative': ['The portfolio lost money before extra fees.', 'Already negative',
        'Even cost-free trading would leave a loss here. Lowering the assumed fee alone cannot make this period profitable.'],
      'Missing turnover': ['The file does not show how much was traded.', 'Untested',
        'A small fee can erase a gain if the same dollars are traded often. Daily turnover lets us estimate that threshold.'],
      'Zero turnover': ['No amount was traded in this file.', 'No trades',
        'A fee on trading cannot change this result, so there is no meaningful break-even fee.'],
      'Out of range': ['The implied fee is outside the supported range.', 'Unavailable',
        'Check that turnover is a fraction of the portfolio. For example, use 0.5 for half of its value.']
    };
    threshold = finding('Break-even cost',...reasons[limit.status],true);
  }
  return [sensitivity,threshold];
}

function benchmarkFinding(r, daily) {
  if (!r.benchmark) return finding('Benchmark', 'No comparison series was supplied.', 'Untested',
    'A gain may lag a rising market, and a loss may still beat a falling one. Add daily returns for a benchmark with similar holdings and risk.', true);
  const p = r.adjusted.net, b = r.benchmark.net, diff = sign(p-b);
  const value = diff ? points(p-b)+' percentage points '+(diff>0?'ahead':'behind') : 'Even';
  let comparison;
  if (diff===0) comparison='They finished even. Compare their drawdowns to see which had the steeper loss along the way.';
  else if (sign(p)>0 && sign(b)<0) comparison='Each $100 grew to '+money(100*(1+p))+' in the portfolio and fell to '+money(100*(1+b))+' in the benchmark.';
  else if (sign(p)<0 && sign(b)<0) comparison=diff>0
    ? 'Both lost money. The portfolio preserved more of the starting investment.'
    : 'Both lost money. The portfolio fell further than the benchmark.';
  else if (sign(p)>0 && sign(b)>0) comparison=diff>0
    ? 'Both grew, and the portfolio earned more.'
    : 'The portfolio made money but earned less than the benchmark.';
  else if (diff>0) comparison=sign(b)<0 ? 'The portfolio preserved its starting value while the benchmark fell.' : 'The portfolio grew while the benchmark ended flat.';
  else comparison=sign(b)>0 ? 'The portfolio missed the benchmark’s gain.' : 'The portfolio lost money while the benchmark ended flat.';
  const {up,down}=daily;
  const u=up.count ? sign(up.portfolio-up.benchmark) : 0;
  const d=down.count ? sign(down.portfolio-down.benchmark) : 0;
  let context;
  if (up.count && down.count) {
    if (u<0 && d>0) context='On average, the portfolio '+(down.portfolio<0?'lost less':'held up better')+' on down days but lagged on up days. A stronger rally could change the comparison.';
    else if (u>0 && d<0) context='The portfolio led on up days but fell further on down days, on average. A longer decline could change the comparison.';
    else if (u===d && u!==0) context='The portfolio’s average daily return was '+(u>0?'higher':'lower')+' on both rising and falling benchmark days.';
    else context=u===0 && d===0 ? 'Average returns matched on both up and down days. The size and timing of individual moves can still affect the final balance.'
      : 'The average daily return matched the benchmark on '+(u===0?'up':'down')+' days and was '+((u||d)>0?'higher':'lower')+' on '+(u===0?'down':'up')+' days.';
  } else if (!up.count && !down.count) context='The benchmark never moved, so this period cannot show how the portfolio behaved in a rise or a decline.';
  else context='The benchmark never '+(up.count?'fell':'rose')+' on a recorded day. A different period could show how the portfolio handles the opposite move.';
  const row=finding('Benchmark', 'The portfolio '+moved(p)+' while its benchmark, the comparison investment, '+moved(b)+' over the same dates.',
    value, comparison+' '+context);
  row.daily=daily;
  row.caution='Daily averages cannot establish a bull or bear market. Compare longer rising and falling periods against a benchmark with similar risk.';
  if (up.count===1 || down.count===1) row.caution+=' A single day is too little to judge a pattern.';
  return row;
}

export function explainAudit(rows,r) {
  const a=r.adjusted;
  const date = index => new Date(rows[index-1].date+'T00:00:00Z').toLocaleDateString('en-US',
    {month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const breach = r.breach >= 0;
  const peak = a.start ? 'the high on '+date(a.start) : 'the starting balance';
  const recovered = a.recovered>0;
  const longest = a.longestWet;
  const bestChanged = sign(a.net)>0 && sign(r.noBest)<=0;
  const positive = sign(r.first)>0 && sign(r.second)>0;
  const opposite = sign(r.first)*sign(r.second)<0;
  const worstDate = date(rows.findIndex(row=>row.date===r.worstDate)+1);
  const splitText = opposite ? 'One part gained and the other lost. A different start date could change the impression this backtest gives.'
    : positive ? 'Both parts made money. That is encouraging, but two profitable stretches cannot establish that the gains will last.'
    : sign(r.first)<0 && sign(r.second)<0 ? 'The losses occurred in both parts. Changing the start date to the midpoint would still leave a loss.'
    : 'A flat stretch can hide gains and losses along the way. Check the drawdown chart before judging consistency.';
  return [
    ...costFindings(r),
    benchmarkFinding(r,benchmarkDays(rows,r.bps)),
    finding('Loss budget',
      'The largest drop from a prior high was '+rate(a.maxLoss)+' against your '+r.budget+'% limit.'+
      (breach?' The first breach was on '+date(r.breach)+'.':''),
      breach?countDays(r.outside)+' at or past limit':'Within budget',
      breach ? 'Even a profitable strategy can lose more along the way than you are willing to tolerate. The limit flags a loss without stopping it.'
        : 'The portfolio stayed within your limit on the recorded dates. A future decline or a drop within a day could still exceed it.',breach),
    finding('Peak and recovery',a.maxLoss
      ? 'The steepest drop ran from '+peak+' to the low on '+date(a.low)+'. '+(recovered?'The portfolio recovered on '+date(a.recovered)+'.':'The portfolio had yet to recover when the test ended.')
      : 'The portfolio never closed below a previous high.',
      longest?countDays(longest)+' below peak (longest)':'No decline',
      longest ? (recovered ? 'Recovery counts from the low. The longest wait below a high includes the decline, too. That longer stretch matters if you need to withdraw money.'
        : 'The wait to recover was still open at the end of the test. A withdrawal during the decline would have left less money to benefit from a rebound.')
        : 'There was no recovery to time. This history cannot tell you how long a future recovery might take.'),
    finding('Best-day dependence',r.best
      ? 'If the '+(r.best===1?'best day':'best '+r.best+' days')+' had returned 0%, the portfolio would have '+(sign(r.noBest)===0?'broken even':moved(r.noBest))+' overall.'
      : 'No day had a positive return to remove.',
      r.best?rate(r.noBest)+' without best '+(r.best===1?'day':'days'):'No gains',
      !r.best?'Every recorded day was flat or negative, so missed gains cannot explain this result.'
        : bestChanged?'Missing '+(r.best===1?'that day':'just those days')+' would have erased the gain. Timing mattered to this result.'
        : sign(r.noBest)>0?'The portfolio still finished ahead. Those gains helped, but the rest of the period was profitable too.'
        : sign(a.net)===0?'Those gains offset the losses on other days. Missing them would have left the portfolio below its starting value.'
        : 'Those gains softened the loss. Missing them would have made this period more costly.',bestChanged),
    finding('Worst 5% of days',
      (r.count===1?'The lowest daily return was '+rate(r.worst)+' on '+worstDate+'.'
        :'The worst '+countDays(r.count)+' averaged '+rate(r.tail)+'. The lowest return was '+rate(r.worst)+' on '+worstDate+'.'),
      rate(r.tail)+' average',
      (r.tail<0?'That is an average loss of '+dollars(-r.tail*100)+' per $100 held at the start of one of those days. A single day can be worse.'
        :'Even the weakest days averaged zero or better. This does not rule out large future losses.')+
      (r.count===1?' Only one day contributes to this estimate.':'')),
    finding('Losing streak',a.longest
      ?'The longest run of losses lasted '+countDays(a.longest)+'. A flat or positive day breaks the streak.'
      :'There were no negative daily returns.',
      countDays(a.longest)+' in a row',
      a.longest?'A streak measures how long the losses kept coming. Check drawdown for their size, since several small losses can hurt less than one large drop.'
        :'This period gives no evidence of how the strategy would handle repeated losses.'),
    finding('Chronological split',
      'The portfolio '+moved(r.first)+' in the first half and '+moved(r.second)+' in the second. The second half began on '+date(r.split+1)+'.',
      rate(r.first)+' / '+rate(r.second),
      splitText+(rows.length<20?' Each part covers very few days.':''))
  ];
}
