export const VERSION='bb-block/1.0';
function requireNumber(n,min,max,label,integer=false){
  if(!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))
    throw new Error(label+' must be '+(integer?'a whole number ':'')+'between '+min+' and '+max+'.');
  return n;
}
export function validate(input){
  if(!Array.isArray(input?.legs)||!input.legs.length||input.legs.length>8) throw new Error('Use one to eight legs.');
  return {
    spot:requireNumber(input.spot,.01,100000,'Reference price'),
    price:requireNumber(input.price,0,1000000,'Scenario price'),
    days:requireNumber(input.days,1,730,'Initial days',true),
    left:requireNumber(input.left,0,input.days,'Remaining days',true),
    iv:requireNumber(input.iv,1,300,'Volatility'),
    rate:requireNumber(input.rate,-10,30,'Risk-free rate'),
    legs:input.legs.map((l,i)=>{
      const name='Leg '+(i+1)+' · ';
      if(!['call','put','stock'].includes(l?.kind)||![1,-1].includes(l?.side)) throw new Error(name+'invalid side or instrument.');
      return {kind:l.kind,side:l.side,qty:requireNumber(l.qty,1,100000,name+'quantity',true),
        strike:l.kind==='stock'?0:requireNumber(l.strike,.01,100000,name+'strike'),
        premium:requireNumber(l.premium,0,100000,name+'entry price')};
    })
  };
}
const units=l=>l.qty*l.side*(l.kind==='stock'?1:100);
// Integrate the standard normal density by its positive-term power series
// near the origin. In the tails, evaluate Laplace's continued fraction
// for the Mills ratio directly to avoid subtracting two near-equal values.
export function cdf(x){
  const z=Math.abs(x), density=Math.exp(-z*z/2)/Math.sqrt(2*Math.PI);
  if(z>=3){
    let f=0;
    for(let k=64;k>0;k--)f=k/(z+f);
    const tail=density/(z+f);
    return x<0?tail:1-tail;
  }
  let term=z,sum=z;
  for(let k=3;k<101;k+=2){
    term*=z*z/k;
    const next=sum+term;
    if(next===sum)break;
    sum=next;
  }
  return .5+(x<0?-1:1)*density*sum;
}
export function mark(l,s,days,iv,rate){
  if(l.kind==='stock')return s;
  const k=l.strike, call=l.kind==='call';
  if(!days)return Math.max(0,call?s-k:k-s);
  const t=days/365, v=iv/100, r=rate/100, disc=k*Math.exp(-r*t);
  if(s===0)return call?0:disc;
  const vol=v*Math.sqrt(t), d1=(Math.log(s/k)+(r+v*v/2)*t)/vol, d2=d1-vol;
  return Math.max(0,call?s*cdf(d1)-disc*cdf(d2):disc*cdf(-d2)-s*cdf(-d1));
}
export const legPL=(l,s,d,iv,r)=>units(l)*(mark(l,s,d,iv,r)-l.premium);
export const pnl=(p,s,d=0)=>p.legs.reduce((total,l)=>total+legPL(l,s,d,p.iv,p.rate),0);
export const entryCash=p=>-p.legs.reduce((v,l)=>v+units(l)*l.premium,0);
// A vanilla expiry payoff is linear between its knots, with one constant terminal slope.
export function extrema(p){
  const xs=[...new Set([0,...p.legs.map(l=>l.strike)])].sort((a,b)=>a-b);
  const ys=xs.map(x=>pnl(p,x)), slope=p.legs.reduce((v,l)=>v+(l.kind==='put'?0:units(l)),0);
  const roots=[], eps=1e-7;
  function add(a,b=a){
    const prev=roots.at(-1);
    if(prev && prev[1]!==null && Math.abs(prev[1]-a)<eps)prev[1]=b;
    else roots.push([a,b]);
  }
  xs.forEach((x,i)=>{
    const y=ys[i],y2=ys[i+1], zero=Math.abs(y)<eps;
    if(i===xs.length-1) {
      if(zero)add(x,slope===0?null:x);
      else if(slope && -y/slope>0)add(x-y/slope);
    } else if(zero) add(x,Math.abs(y2)<eps?xs[i+1]:x);
    else if(Math.abs(y2)>=eps && Math.sign(y)!==Math.sign(y2))add(x-y*(xs[i+1]-x)/(y2-y));
  });
  return {knots:xs,slope,roots,high:slope>0?null:Math.max(...ys),low:slope<0?null:Math.min(...ys)};
}
