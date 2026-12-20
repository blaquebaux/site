// Fictional premium per share. Signed quantities are converted to explicit buy/sell legs.
const C=(strike,premium,n=1)=>({kind:'call',strike,premium,qty:Math.abs(n),side:Math.sign(n)});
const P=(strike,premium,n=1)=>({...C(strike,premium,n),kind:'put'});
const stock={kind:'stock',side:1,qty:100,strike:0,premium:100};
const condor=[P(90,.55),P(95,1.55,-1),C(105,1.75,-1),C(110,.65)];
export const presets={
  'Iron condor':condor,
  'Call condor':[C(90,10.60),C(95,6.55,-1),C(105,1.75,-1),C(110,.65)],
  'Long call':[C(100,3.5)],'Long put':[P(100,3.25)],
  'Short call':[C(100,3.5,-1)],'Short put':[P(100,3.25,-1)],
  'Cash-secured put':[P(95,1.55,-1)],
  'Covered call':[stock,C(105,1.75,-1)],'Protective put':[stock,P(95,1.55)],
  'Protective collar':[stock,P(95,1.55),C(105,1.75,-1)],
  'Bull call spread':[C(95,6.55),C(105,1.75,-1)],
  'Bear put spread':[P(105,6.25),P(95,1.55,-1)],
  'Bull put spread':condor.slice(0,2),'Bear call spread':condor.slice(2),
  'Long straddle':[C(100,3.5),P(100,3.25)],'Short straddle':[C(100,3.5,-1),P(100,3.25,-1)],
  'Long strangle':[C(105,1.75),P(95,1.55)],'Short strangle':[C(105,1.75,-1),P(95,1.55,-1)],
  'Call butterfly':[C(95,6.55),C(100,3.5,-2),C(105,1.75)],
  'Iron butterfly':[P(90,.55),P(100,3.25,-1),C(100,3.5,-1),C(110,.65)],
  'Broken-wing butterfly':[C(95,6.55),C(100,3.5,-2),C(110,.65)],
  'Jade lizard':[P(95,1.55,-1),C(105,1.75,-1),C(107,1.17)],
  'Call ratio backspread':[C(95,6.55,-1),C(105,1.75,2)],
  'Put ratio backspread':[P(105,6.25,-1),P(95,1.55,2)],
  'Synthetic long stock':[C(100,3.5),P(100,3.25,-1)],
  'Synthetic short stock':[C(100,3.5,-1),P(100,3.25)],
  'Long box':[C(95,6.55),C(105,1.75,-1),P(105,6.25),P(95,1.55,-1)],
  'Put spread collar':[stock,P(95,1.55),P(90,.55,-1),C(105,1.75,-1)],
  'Covered strangle':[stock,P(95,1.55,-1),C(105,1.75,-1)],
  'Call spread risk reversal':[P(95,1.55,-1),C(105,1.75),C(110,.65,-1)],
  'Put spread hedge':[stock,P(95,1.55),P(90,.55,-1)],
  'Stock repair':[stock,C(100,3.5),C(105,1.75,-2)]
};
export function start(name='Iron condor'){
  if(!Object.hasOwn(presets,name))throw new Error('Unknown template.');
  return {legs:structuredClone(presets[name]),spot:100,price:100,days:45,left:12,iv:24,rate:4};
}
