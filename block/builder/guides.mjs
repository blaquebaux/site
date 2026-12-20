import { money } from '../../assets/quant/common.mjs';
import { extrema,pnl,entryCash,legPL } from './engine.mjs';
import { presets } from './presets.mjs';
import { domain } from './plots.mjs';

// Levels are teaching examples for the exact strikes below. All dollars of P&L
// come from the same engine as the chart, including after premium edits.
const lesson=(what,when,risk,chart,prices)=>({what,when,risk,chart,prices});
export const lessons={
  'Iron condor':lesson(
    'Sell a put and a call, then buy a put and a call farther out to limit losses on both sides.',
    'A trader expects a quiet market and wants to collect premiums while the price stays in a range.',
    'A sharp move either way can cost more than the premiums collected. The outer options limit that loss as long as both spreads stay intact.',
    'The best expiry result is the flat top from $95 to $105, where all four options expire worthless. Beyond $90 or $110, the outer options keep the result from getting worse.',
    [90,100,110]),
  'Call condor':lesson(
    'Buy calls at $90 and $110 and sell calls at $95 and $105. The two outside calls set the limits of the position.',
    'A trader expects a finish inside a range and is willing to pay for the chance of earning the difference between strikes.',
    'A large move in either direction can lose the net premium paid. Four trades also create execution and assignment risk.',
    'The line climbs from $90 to $95, stays flat through $105, then falls to $110. The middle plateau is the best expiry result. The two flat ends show what happens outside the range.',
    [90,100,110]),
  'Long call':lesson(
    'Buy the right to purchase 100 shares at $100 each by paying a premium up front.',
    'A trader expects a rise before expiry and wants to limit the amount at risk to the premium.',
    'A small rise may still lose money. The option has to gain enough value to cover its cost, and time can run out.',
    'At $100 or below the call expires worthless. Above $100 the line rises by $100 for every $1 move. Look for where it reaches zero after recovering the premium.',
    [95,100,110]),
  'Long put':lesson(
    'Buy the right to sell 100 shares at $100 each. This example holds the put on its own.',
    'A trader expects a fall by a particular date. An investor who already owns shares can also use a put as protection.',
    'The premium can be lost if the decline is too small or arrives too late. Gains stop when the share price reaches zero.',
    'Read from right to left. Below $100 the put gains $100 for each $1 fall, but it must first recover its premium.',
    [90,100,105]),
  'Short call':lesson(
    'Sell a call for a premium and accept an obligation to deliver 100 shares at $100 each if assigned.',
    'A trader expects the price to stay near or below $100 and accepts the risk of a rally.',
    'There are no shares or higher call here to cover delivery. Buying shares at a rising market price can produce unlimited loss.',
    'The flat left side is the most the seller can keep. Above $100 the line falls by $100 per $1 rise and continues beyond the right edge.',
    [95,105,125]),
  'Short put':lesson(
    'Sell a put and agree to buy 100 shares for $100 each if the buyer exercises and the seller is assigned.',
    'A trader expects a stable or rising price and can take ownership if the price falls.',
    'A collapse could leave the seller paying $10,000 for shares worth very little. The premium offsets only part of the purchase.',
    'At or above $100 the seller keeps the premium. Follow the line left below $100 to see how quickly that income can disappear.',
    [80,95,105]),
  'Cash-secured put':lesson(
    'Sell a $95 put and set aside enough cash to buy 100 shares if assigned.',
    'An investor is willing to own the shares at the agreed price, even if they fall further.',
    'That purchase needs $9,500. The calculator cannot check the reserve. Cash covers payment, but the shares could still lose most of their value.',
    'The curve matches a short put with the same terms. Below $95 the purchase obligation eats into the premium. The cash reserve does not change the slope.',
    [80,95,105]),
  'Covered call':lesson(
    'Own 100 shares and sell one call that gives its buyer the right to buy those shares at $105.',
    'A shareholder expects little movement or a modest rise and would be comfortable selling at $105.',
    'The premium softens only a small decline. A large drop still hurts, and assignment can force a sale during a rally.',
    'Below $105 the result moves with the shares. Above $105 the sold call offsets each further gain, leaving a flat ceiling.',
    [85,105,120]),
  'Protective put':lesson(
    'Own 100 shares and buy the right to sell them for $95 each.',
    'A shareholder wants a temporary floor during an uncertain period while keeping the benefit of a rally.',
    'The premium reduces the return. The shares can lose value down to the floor, and protection ends at expiry.',
    'Trace the line left of $95. As the shares lose value, the put gains the same amount. The flat section shows the combined result after paying for protection.',
    [80,95,115]),
  'Protective collar':lesson(
    'Hold shares, buy a $95 put for protection and sell a $105 call to help pay for it.',
    'A shareholder wants a floor through a risky period and is willing to give up gains above a chosen price.',
    'The shares can fall to the floor. A rally can lead to a sale at $105, and the put protection lasts only through expiry.',
    'The rising middle tracks the shares. Below $95 the put creates a floor. Above $105 the call creates a ceiling. Both include the option premiums.',
    [85,100,115]),
  'Bull call spread':lesson(
    'Buy a $95 call and sell a $105 call. Selling the higher call helps pay for the lower one.',
    'A trader expects a moderate rise by expiry and is comfortable giving up gains above $105.',
    'If the move stalls, the trader can lose the net price paid. A much larger rally adds no further profit above the cap.',
    'The result rises only between $95 and $105. Compare the low flat section with the high one to see the full effect of the $10 spread.',
    [95,100,105]),
  'Bear put spread':lesson(
    'Buy a $105 put and sell a $95 put, trading some protection in a deep decline for a lower entry cost.',
    'A trader expects a moderate drop and has a price target near the lower strike.',
    'If the fall never comes, the net cost can be lost. The sold put gives up any further benefit below $95.',
    'Move left from $105. The position improves until $95, where both puts gain equally on a further fall and cancel each other’s changes.',
    [95,100,105]),
  'Bull put spread':lesson(
    'Sell a $95 put and buy a $90 put to limit the cost of a large decline.',
    'A trader expects the price to hold at or above $95 and wants a defined limit on downside exposure.',
    'A fall through both strikes can cost more than the premium received. Early assignment may require buying shares before the hedge is used.',
    'At $95 and above, both puts expire worthless. The result falls from $95 to $90, then levels off as the purchased put takes over.',
    [90,93,100]),
  'Bear call spread':lesson(
    'Sell a $105 call and buy a $110 call to limit the damage from a rally.',
    'A trader expects the price to stay below $105 or fall and wants to limit the risk of being wrong.',
    'A rally through $110 can cost more than the income collected. The short call may be assigned early.',
    'The left shelf is the best result. The decline begins at $105 and stops at $110, where the purchased call offsets further increases.',
    [100,108,115]),
  'Long straddle':lesson(
    'Buy a call and a put at the same $100 strike. One benefits from a rise and the other from a fall.',
    'A trader expects a large move before expiry but is unsure of its direction.',
    'Both premiums have to be recovered. Even a visible move can lose money, especially if expected volatility falls after an event.',
    'The bottom of the V at $100 is the worst result. Follow each arm to its zero crossing to see how far the price must move to recover both premiums.',
    [90,100,110]),
  'Short straddle':lesson(
    'Sell both a call and a put at $100. The seller receives two premiums and takes on both obligations.',
    'A trader expects the price to finish very close to $100 and accepts substantial risk in either direction.',
    'Losses have no upper limit in a rally and can be severe in a crash. A broker may require more collateral before expiry.',
    'The peak at $100 is the most the seller can keep. Both slopes fall away from that point. The right slope continues beyond the chart.',
    [85,100,115]),
  'Long strangle':lesson(
    'Buy a $95 put and a $105 call. Each covers a different direction beyond the middle range.',
    'A trader expects a sharp move either way and is willing to wait for the price to clear one of the strikes.',
    'Both options can expire worthless. Even after crossing a strike, the winning side must earn back the cost of both options.',
    'The flat bottom from $95 to $105 shows where both options expire worthless. The outer slopes show how a larger move can recover them.',
    [85,100,115]),
  'Short strangle':lesson(
    'Sell a $95 put and a $105 call, collecting premiums in exchange for obligations on both sides.',
    'A trader expects the price to stay in a range and accepts exposure to a large unexpected move.',
    'A crash can force an expensive stock purchase. A rally can cause unlimited losses. There are no outer options to stop them.',
    'The flat top spans $95 to $105. Follow the two slopes away from it to see why collecting two premiums still leaves substantial risk.',
    [80,100,120]),
  'Call butterfly':lesson(
    'Buy calls at $95 and $105 and sell two at $100. The outside calls sit equally far from the middle.',
    'A trader expects a finish close to $100 and wants limited exposure if the price moves away.',
    'The best result requires a precise finish. Either a rise or a fall away from the middle can consume the net cost.',
    'The peak is at $100. The two sold calls turn the rising slope downward there. The equal outer shelves show the result of missing the target on either side.',
    [95,100,105]),
  'Iron butterfly':lesson(
    'Sell a call and put at $100, then buy a $90 put and a $110 call to limit losses on both sides.',
    'A trader expects a finish close to one price and wants protection against a large surprise.',
    'There is only one best expiry price. A move in either direction can overwhelm the premiums collected before the outer options limit losses.',
    'Compare the single peak at $100 with the flat tails below $90 and above $110. At the peak both sold options expire worthless.',
    [90,100,110]),
  'Broken-wing butterfly':lesson(
    'Buy calls at $95 and $110 and sell two at $100. The upper gap is twice as wide as the lower one.',
    'A trader targets a finish near $100 and accepts more risk on the high side in exchange for different entry terms.',
    'A rally can hurt more than a decline. The extra $5 of width on the right creates $500 more downside in that tail for this position.',
    'Compare the two flat ends. Above $110 the result sits $500 below the shelf below $95. The peak is still at $100.',
    [90,100,115]),
  'Jade lizard':lesson(
    'Sell a $95 put and a $105 call, then buy a $107 call. Only the call side has a protective option.',
    'A trader expects a stable or slightly higher price and can buy the shares if assigned on the put.',
    'A collapse leaves a large purchase obligation. A rally can also lose money if the net premium collected is less than the $200 call spread width.',
    'The best range is $95 to $105. Check the level above $107 against zero, then compare it with the much steeper exposure on the left.',
    [80,100,110]),
  'Call ratio backspread':lesson(
    'Sell one $95 call and buy two $105 calls. Above $105 there is one more bought call than sold call.',
    'A trader expects an unusually strong rally and can tolerate a loss if the rise stops partway.',
    'A modest rise can be worse than no rise. Near $105 the short call has become costly and the purchased calls have yet to pay.',
    'Find the low point at $105. Beyond it, two calls gain while one loses, so each further $1 rise improves the result by $100.',
    [90,105,125]),
  'Put ratio backspread':lesson(
    'Sell one $105 put and buy two $95 puts. The second purchased put adds exposure to a deep fall.',
    'A trader expects a steep decline and can tolerate a loss during a smaller drop.',
    'A fall only to $95 is the worst finish. The short put may be assigned, and the price cannot fall below zero.',
    'Move left from $105. The result falls to a trough at $95, then improves by $100 per further $1 drop as both purchased puts gain value.',
    [75,95,110]),
  'Synthetic long stock':lesson(
    'Buy a call and sell a put at $100 to mimic the expiry price exposure of owning 100 shares.',
    'A trader wants share-like exposure through a specific date using options.',
    'A small initial payment can hide a large loss in a decline. Assignment can require a $10,000 purchase. The position has no voting rights or dividends.',
    'The line rises by $100 per $1 increase even below $100. The sold put keeps losses growing as the share price falls.',
    [80,100,120]),
  'Synthetic short stock':lesson(
    'Buy a put and sell a call at $100 to mimic the expiry price exposure of selling 100 borrowed shares.',
    'A trader wants exposure to a decline through a specific date and accepts the risk of a rally.',
    'A rise creates unlimited loss potential. Assignment on the sold call can require delivering shares the trader does not own.',
    'The line falls by $100 for every $1 rise. The left side ends at a share price of zero, while the right side can extend indefinitely.',
    [80,100,120]),
  'Long box':lesson(
    'Combine a call spread and a put spread at $95 and $105. Together they pay $1,000 at expiry under the model.',
    'A trader studying financing compares today’s cost with the future payment and the time between them.',
    'Fees, funding costs, early assignment and incomplete fills can change the outcome. A flat expiry line alone cannot establish a profitable trade.',
    'Try widely separated prices. One spread gives up exactly what the other gains. The flat expiry result equals $1,000 less the entry cost.',
    [80,100,120]),
  'Put spread collar':lesson(
    'Own shares, buy a $95 put and sell a $90 put and a $105 call. The two sales help pay for partial protection.',
    'A shareholder wants a cushion against a moderate drop and accepts both capped gains and renewed losses in a crash.',
    'Protection covers only the $5 band between the puts. Below $90 each further $1 fall costs $100 again. Gains stop above $105.',
    'The short flat section from $90 to $95 is the cushion. Follow it farther left to see losses resume. The other flat section is the upside cap.',
    [75,93,110]),
  'Covered strangle':lesson(
    'Hold 100 shares and sell a $95 put and a $105 call. The shares cover only the call.',
    'A shareholder is willing either to sell the holding at $105 or to buy another 100 shares at $95.',
    'A fall can double the shareholding just as it loses value. A rally can force a sale, limiting the benefit of higher prices.',
    'Below $95 the line becomes twice as steep because both the shares and the sold put lose value. Above $105 the line flattens.',
    [80,95,110]),
  'Call spread risk reversal':lesson(
    'Sell a $95 put to help pay for a $105 call, then sell a $110 call to cap the upside.',
    'A trader expects a moderate rally and is willing to take ownership of shares on a decline.',
    'The put can require a $9,500 purchase. The most the calls can pay together is $500 before premiums, even in a large rally.',
    'The middle from $95 to $105 is flat. Gains increase from $105 to $110 only. On the left, losses keep growing as the price drops toward zero.',
    [80,100,110]),
  'Put spread hedge':lesson(
    'Own shares and buy a $95 put while selling a $90 put. This protects a slice of the decline.',
    'A shareholder wants a temporary cushion against a modest fall while keeping gains from a rally.',
    'The protection stops growing below $90. A deep fall can still cost nearly the entire value of the shares.',
    'Look for the flat strip from $90 to $95. Below $90 losses resume as both puts offset each other. Above $95 the shares drive the result.',
    [75,92,115]),
  'Stock repair':lesson(
    'Hold 100 shares, buy one $100 call and sell two $105 calls to amplify a limited rebound.',
    'A shareholder with an earlier loss wants to study a recovery. Enter the original stock cost to model that loss.',
    'The shares still lose value in a decline. Gains stop at $105, so even a strong rally may leave an earlier loss unrecovered.',
    'Between $100 and $105 the line rises twice as fast as the shares alone. Compare the flat ceiling above $105 with zero to see whether recovery is possible.',
    [90,103,115])
};

function customLesson(p,limits){
  const {min,max}=domain(p);
  const buys=p.legs.filter(l=>l.side===1).length;
  const count=(n,singular,plural)=>n+' '+(n===1?singular:plural);
  const sold=p.legs.filter(l=>l.side===-1&&l.kind!=='stock');
  const risk=sold.length?'A sold option can require buying or delivering shares if assigned. Other legs may not settle at the same time.':
    p.legs.some(l=>l.kind==='stock')?'Stock exposure can dominate the cost of the options. Inspect the share contribution separately.':
    'Options can expire worthless. A move in the expected direction can still leave a loss after premiums.';
  const tail=limits.slope===0?'has no further effect on expiry profit or loss':
    (limits.slope<0?'reduces':'increases')+' the expiry result by '+money(Math.abs(limits.slope));
  const end=limits.knots.at(-1);
  return lesson(
    'Your edits changed the original position. The current mix includes '+count(buys,'buy leg','buy legs')+' and '+count(p.legs.length-buys,'sell leg','sell legs')+'.',
    'Compare a fall, an unchanged price and a rally to check whether the edited position still fits the intended outcome.',
    risk,
    (end?'Above the highest strike of '+money(end):'Across this price range')+', each $1 rise '+tail+'. Check the leg contributions to see which trades offset each other.',
    [min,p.spot,max]);
}
const outcomeText=v=>Math.abs(v)<.005?'about break-even':(v<0?'a loss of ':'a gain of ')+money(Math.abs(v));
function drivers(p){
  const cash=entryCash(p);
  if(!p.left&&p.legs.every(l=>l.kind!=='stock'&&(l.kind==='call'?p.price<=l.strike:p.price>=l.strike))){
    return 'Every option expires with zero exercise value. '+(Math.abs(cash)<.005?'The entry premiums offset each other.':
      cash>0?'The gain equals the net premium received at entry, '+money(cash)+'.':'The net premium of '+money(-cash)+' is lost.');
  }
  const contributions=p.legs.map((l,i)=>({
    value:legPL(l,p.price,p.left,p.iv,p.rate),
    desc:'Leg '+(i+1)+' ('+(l.side===1?'long ':'short ')+(l.kind==='stock'?'shares':money(l.strike)+' '+l.kind)+')'
  })).sort((a,b)=>b.value-a.value);
  const top=contributions[0],bottom=contributions.at(-1),out=[];
  if(top.value>=.005)out.push(top.desc+' adds '+money(top.value));
  if(bottom.value<=-.005)out.push(bottom.desc+' subtracts '+money(-bottom.value));
  if(!out.length)return 'Each leg is close to break-even at the displayed precision.';
  const more=contributions.filter(c=>Math.abs(c.value)>=.005).length>out.length;
  return out.join('. ')+'.'+(more?' The table includes the remaining legs.':'');
}
export function explainPosition(name,p,three=true){
  const template=presets[name],limits=extrema(p),{min,max}=domain(p);
  const matches=Object.hasOwn(lessons,name)&&template.length===p.legs.length&&
    template.every((l,i)=>['side','qty','kind','strike'].every(k=>l[k]===p.legs[i][k]));
  const {what,when,risk,chart,prices}=matches?lessons[name]:customLesson(p,limits);
  const bound=limits.low===null?'Losses have no upper limit as the share price rises.':
    limits.low<-.004999?'The largest modeled loss at expiry is '+money(-limits.low)+'.':
    'These entries show no loss at expiry. Verify the prices, costs and settlement assumptions before relying on that result.';
  const edited=matches&&template.some((l,i)=>l.premium!==p.legs[i].premium);
  const caution=edited?' Entry prices changed. Check the updated break-evens and dollar amounts.':'';
  const allBelow=limits.high!==null&&limits.high<-.005;
  const noLoss=limits.low!==null&&limits.low>=-.005;
  const unusual=edited&&(allBelow||noLoss||!limits.roots.length);
  const warning=allBelow?' Even the best modeled expiry result is a loss.':'';
  const reading=unusual?'Compare the example results with zero. The positions still have the same slopes, but the prices you entered shifted the whole expiry line.':chart;
  const axes=three?'Price increases to the right. Depth shows days left. Height shows profit or loss in dollars. The front edge is expiry. The gold line follows the selected day. The dot marks your price.':
    'Price increases to the right. Above the horizontal zero line is a gain, below it a loss. The dashed teal line shows expiry. The dot marks your scenario.'+
    (p.left?' The gold curve estimates the selected day.':' At zero days only the expiry line remains.');
  const atExpiry=pnl(p,p.price),marked=pnl(p,p.price,p.left);
  const scenario='At '+money(p.price)+', '+(p.left?'the model estimates '+outcomeText(marked)+' with '+p.left+(p.left===1?' day':' days')+' left. If the price stays there until expiry, the result is ':'the expiry result is ')+outcomeText(atExpiry)+'.';
  const levels=[...new Set(prices.map(s=>Number(Math.max(min,Math.min(max,s)).toFixed(2))))];
  const examples=levels.map(price=>({price,expiry:pnl(p,price)}));
  return {name:matches?name:'Custom position',custom:!matches,what,when,risk,bound:bound+warning+caution,chart:reading,axes,scenario,drivers:drivers(p),examples};
}
