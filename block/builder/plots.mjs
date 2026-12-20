import { context,line,dot,label,short } from '../../assets/quant/common.mjs';
import { pnl } from './engine.mjs';

// Sample all strike knots as well as the regular price grid to preserve narrow spreads.
export function domain(p){
  const knots=p.legs.filter(l=>l.kind!=='stock').map(l=>l.strike);
  const pad=Math.max(.1,.3*p.spot, .25*(Math.max(p.spot,...knots)-Math.min(p.spot,...knots)));
  const min=Math.max(0,Math.floor((Math.min(p.spot,...knots)-pad)*100)/100);
  const max=Math.ceil((Math.max(p.spot,...knots)+pad)*100)/100;
  return {min,max,knots};
}
function sample(p,steps){
  const {min,max,knots}=domain(p);
  return [...new Set([p.price,...knots,...Array.from({length:steps+1},(_,i)=>min+i/steps*(max-min))])].sort((a,b)=>a-b);
}
export function slice(canvas,p){
  const {ctx,w,h}=context(canvas);
  const xs=sample(p,240), {min,max}=domain(p);
  const now=xs.map(x=>pnl(p,x,p.left)), expiry=xs.map(x=>pnl(p,x,0));
  const low=Math.min(0,...now,...expiry),high=Math.max(0,...now,...expiry);
  const L=w<460?58:78,R=w-18,B=h-48,T=22;
  const pad=Math.max(.01,.12*(high-low)),x=s=>L+(s-min)/(max-min)*(R-L),y=v=>T+(high+pad-v)/(high-low+2*pad)*(B-T);
  for(let i=0;i<=4;i++){
    const v=low-pad+(high-low+2*pad)*i/4;
    line(ctx,[[L,y(v)],[R,y(v)]],'#314043');label(ctx,short(v),L-9,y(v)+3,'right');
  }
  for(const s of [min,(min+max)/2,max])label(ctx,short(s),x(s),B+20,s===max?'right':s===min?'left':'center');
  label(ctx,'Underlying price',w/2,B+42,'center');
  line(ctx,[[L,y(0)],[R,y(0)]],'#afb7af',1,[3,5]);
  const draw=(a,c,width,dash=[])=>line(ctx,xs.map((s,i)=>[x(s),y(a[i])]),c,width,dash);
  draw(expiry,'#79d5bc',2,[6,5]);
  if(p.left>0)draw(now,'#e5c184',2.5);
  line(ctx,[[x(p.price),T],[x(p.price),B]],'#e5c184',1,[4,4]);
  dot(ctx,x(p.price),y(pnl(p,p.price,p.left)));
}
// Orthographic projection. Positive depth and price both lead away from the viewer.
// The bounded yaw keeps the two visible faces stable for painter's order.
export function surface(canvas,p,rotation){
  const {min,max}=domain(p);
  drawGrid(canvas,rotation,sample(p,72),min,max,p.days,p.price,p.left,
    (s,d)=>pnl(p,s,d),short,short,'Underlying price','Days left','Expiry',p.days+'d',false);
}
function drawGrid(canvas,rotation,xs,min,max,depth,chosenX,chosenY,valueAt,xTick,tick,xTitle,yTitle,yStart,yEnd,neutral,depthSamples){
  const {ctx,w,h}=context(canvas);
  // Match each sampled amount to its actual depth, including the selected
  // slice. Rounding the rate but retaining an unsnapped coordinate shifts it.
  const layers=[...new Set([...(depthSamples||Array.from({length:33},(_,j)=>depth*j/32)),chosenY])].sort((a,b)=>a-b);
  const N=layers.length-1,a=rotation*Math.PI/180;
  const co=Math.cos(a),si=Math.sin(a), compact=w<470;
  const vals=layers.map(d=>xs.map(s=>valueAt(s,d)));
  const selected=xs.map(s=>valueAt(s,chosenY));
  const selectedPL=valueAt(chosenX,chosenY);
  const lo=Math.min(0,selectedPL,...selected,...vals.map(v=>Math.min(...v))), hi=Math.max(0,selectedPL,...selected,...vals.map(v=>Math.max(...v)));
  const span=Math.max(.01,hi-lo),dx=compact?1.52:1.85,dz=1;
  const L=compact?68:76,R=w-(compact?24:50),top=25,bottom=h-55;
  const kx=(R-L)/(dx*co+dz*si),ky=(bottom-top)*.48/(dx*si+dz*co),amp=(bottom-top)*.52;
  const project=(s,d,pl)=>{
    const X=(s-min)/(max-min)*dx,Z=d/depth;
    return [L+(X*co+(dz-Z)*si)*kx,bottom-(X*si+Z*co)*ky-(pl-lo)/span*amp];
  };
  const projectRow=(d,pl)=>[project(min,d,pl),project(max,d,pl)];
  for(let j=0;j<=6;j++){
    const price=min+(max-min)*j/6;
    line(ctx,projectRow(depth*j/6,lo),'#334347');
    line(ctx,[project(price,0,lo),project(price,depth,lo)],'#334347');
  }
  for(let j=0;j<=4;j++){
    const v=lo+span*j/4, [x,y]=project(min,depth,v);
    line(ctx,projectRow(depth,v),'#304043',1,[2,5]);
    if(!compact||j%2===0)label(ctx,tick(v),x-5,y+3,'right');
  }
  line(ctx,[project(min,depth,lo),project(min,depth,hi)],'#829593');
  line(ctx,[project(min,0,0),project(min,depth,0),project(max,depth,0),project(max,0,0)],'#c5c8ac',1,[4,5]);
  const vertices=vals.map((row,j)=>row.map((v,i)=>project(xs[i],layers[j],v)));
  for(let j=N-1;j>=0;j--){
    for(let i=xs.length-2;i>=0;i--){
      const pts=[vertices[j][i],vertices[j][i+1],vertices[j+1][i+1],vertices[j+1][i]];
      const v=(vals[j][i]+vals[j][i+1]+vals[j+1][i]+vals[j+1][i+1])/4;
      const t=Math.min(1,Math.abs(v)/Math.max(.01,v>=0?hi:-lo));
      const rgb=neutral?[65+55*t,87+57*t,109+85*t]:v>=0?[57+39*t,101+91*t,98+68*t]:[120+103*t,78+48*t,70+33*t];
      ctx.fillStyle='rgb('+rgb.join(',')+')';
      ctx.beginPath();for(const pt of pts)ctx.lineTo(...pt);ctx.closePath();ctx.fill();
      ctx.lineWidth=.7;ctx.strokeStyle=ctx.fillStyle;ctx.stroke();
      if(j%2===0)line(ctx,[pts[0],pts[1]],'#091e2388',.8);
      if(i%3===0)line(ctx,[pts[0],pts[3]],'#fbf2d73d',.85);
    }
  }
  line(ctx,vertices[0],'#e9e2c7',1.35);
  const cut=xs.map((s,i)=>project(s,chosenY,selected[i]));
  line(ctx,cut,'#15211fe0',4.2);
  line(ctx,cut,'#ffdc8f',2.35);
  const cur=project(chosenX,chosenY,selectedPL);
  line(ctx,[cur,project(chosenX,chosenY,lo)],'#ffe3a0',1,[3,4]);
  dot(ctx,...cur);
  // Keep captions in the margins even when the surface is nearly flat.
  for(const s of [min,...(compact?[]:[(min+max)/2]),max]){
    const [x,y]=project(s,0,lo);
    label(ctx,xTick(s),x,y+19,'center','#e4dfd0');
  }
  const [tx,ty]=project(min,depth,lo);
  label(ctx,yEnd,tx,ty+19,'center','#e4dfd0');
  const [x0,y0]=project(min,0,lo);
  label(ctx,yStart,Math.max(x0-10,ctx.measureText(yStart).width+3),y0+8,'right');
  label(ctx,xTitle+' →',compact?w*.52:w*.63,h-8,'center');
  if(!compact)label(ctx,yTitle,L-16,ty+43,'left');
}

// Discrete decisions and barrier jumps use separate cells, never a smooth
// interpolated slope that would suggest non-existent intermediate payments.
export const useMap=m=>!!(m.mapOnly||m.jumps||[m.x,m.y].some(a=>a.discrete&&(a.max-a.min)/a.step<=40));
// Treat a nominal half step the same across decimal FX quotes.
export const axisValue=(a,n)=>Number((a.min+Math.round((n-a.min)/a.step+1e-9)*a.step).toFixed(7));
const axisNumber=n=>Number(n.toFixed(4)).toLocaleString('en-US',{maximumFractionDigits:4});
export const readAxis=(a,n)=>a.unit==='$'?'$'+axisNumber(n):axisNumber(n)+(a.unit==='%'?'%':' '+a.unit);
const scaleTick=(n,unit)=>{
  const x=Math.abs(n),d=x>=1e9?1e9:x>=1e6?1e6:x>=10000?1e3:1;
  return (n<-.001?'−':'')+(unit==='USD'?'$':'')+Number((x/d).toFixed(d===1?2:1))+(d===1e9?'B':d===1e6?'M':d===1e3?'k':'');
};
const axisSample=(a,n)=>[...new Set(Array.from({length:n+1},(_,i)=>axisValue(a,a.min+(a.max-a.min)*i/n)))];
const axisTitle=a=>a.label+' ('+a.unit+')';
export function drawScenario(canvas,m,p,wide,angle){
  const {x:a,y:b}=m;
  const val=(x,y)=>m.compute(x,y,p.terms).value;
  const tick=v=>scaleTick(v,m.unit);
  if(wide&&!useMap(m)){
    const xs=[...new Set([...axisSample(a,72),p.x])].sort((a,b)=>a-b);
    drawGrid(canvas,angle,xs,a.min,a.max,b.max-b.min,p.x,p.y-b.min,
      (x,z)=>val(x,axisValue(b,z+b.min)),axisNumber,tick,axisTitle(a),axisTitle(b),axisNumber(b.min),axisNumber(b.max),m.cost,
      axisSample(b,32).map(v=>v-b.min));
    return;
  }
  const {ctx,w,h}=context(canvas);
  const L=w<460?68:79,R=w-26,T=31,B=h-52;
  const X=v=>L+(v-a.min)/(a.max-a.min)*(R-L);
  const xLabel=(v,i)=>label(ctx,axisNumber(v),X(v),B+19,i===0?'left':i===2?'right':'center');
  if(!wide)[a.min,axisValue(a,(a.min+a.max)/2),a.max].forEach(xLabel);
  label(ctx,axisTitle(a)+' →',w<460?w/2:(L+R)/2,B+40,'center');
  const marker=val(p.x,p.y);
  if(wide){
    const count=(axis,pixels,limit)=>axis.discrete&&(axis.max-axis.min)/axis.step<=40
      ? Math.round((axis.max-axis.min)/axis.step)
      : Math.max(1,Math.min(limit,Math.floor(pixels/5)));
    const xs=axisSample(a,count(a,R-L,72)),ys=axisSample(b,count(b,B-T,40));
    // Sample the exact selected case inside its cell, including equality at a barrier.
    const nearest=(a,n,v)=>Math.round((v-a.min)/(a.max-a.min)*(n-1)+1e-9);
    const xi=nearest(a,xs.length,p.x),yi=nearest(b,ys.length,p.y);
    const z=ys.map((y,j)=>xs.map((x,i)=>val(i===xi?p.x:x,j===yi?p.y:y)));
    const max=Math.max(.01,Math.abs(marker),...z.flat().map(Math.abs));
    const dx=(R-L)/xs.length,dy=(B-T)/ys.length;
    const ix=(x,a,n)=>.5+(x-a.min)/(a.max-a.min)*(n-1);
    const cx=v=>L+dx*ix(v,a,xs.length),cy=v=>B-dy*ix(v,b,ys.length);
    z.forEach((row,j)=>row.forEach((v,i)=>{
      const u=v===0?0:.15+.85*Math.sqrt(Math.abs(v)/max);
      ctx.fillStyle='rgb('+(m.cost?[45+73*u,65+95*u,85+123*u]:v>=0?[37+49*u,55+144*u,58+110*u]:[37+189*u,55+73*u,58+46*u]).join(',')+')';
      const x0=Math.round(L+i*dx),y0=Math.round(B-(j+1)*dy);
      ctx.fillRect(x0,y0,Math.round(L+(i+1)*dx)-x0,Math.round(B-j*dy)-y0);
    }));
    label(ctx,axisTitle(b)+' ↑',w<460?6:L,18);
    const ticks=xs.length<=8?xs:[xs[0],xs[Math.floor(xs.length/2)],xs.at(-1)];
    for(const v of ticks)label(ctx,axisNumber(v),cx(v),B+19,xs.length<=8?'center':v===xs[0]?'left':v===xs.at(-1)?'right':'center');
    for(const v of [...new Set([b.min,axisValue(b,(b.min+b.max)/2),b.max])])label(ctx,axisNumber(v),L-6,cy(v)+4,'right');
    line(ctx,[[L,cy(p.y)],[R,cy(p.y)]],'#ffe4a1',1.35);
    line(ctx,[[cx(p.x),T],[cx(p.x),B]],'#ffe4a1',1.35,[4,3]);
    dot(ctx,cx(p.x),cy(p.y));return;
  }
  const xs=[...new Set([...axisSample(a,m.jumps||a.discrete?Math.min(2000,Math.round((a.max-a.min)/a.step)):Math.min(520,Math.round(R-L))),p.x])].sort((x,y)=>x-y);
  const now=xs.map(x=>val(x,p.y)),base=xs.map(x=>val(x,b.value));
  const low=Math.min(0,...now,...base),high=Math.max(0,...now,...base);
  const pad=Math.max(.01,.08*(high-low)),Y=v=>T+(high+pad-v)/(high-low+2*pad)*(B-T);
  label(ctx,m.metric+' · '+m.unit,w<460?6:L,17);
  for(let i=0;i<=4;i++){
    const v=low+(high-low)*i/4;
    if(i&&high===low)continue;
    line(ctx,[[L,Y(v)],[R,Y(v)]],'#314043');label(ctx,tick(v),L-6,Y(v)+4,'right');
  }
  line(ctx,[[L,Y(0)],[R,Y(0)]],'#a7b3a8',1,[3,5]);
  function curve(values,color,dashed){
    if(a.discrete&&xs.length<50){xs.forEach((v,i)=>dot(ctx,X(v),Y(values[i]),color));return;}
    const points=[];
    xs.forEach((v,i)=>{
      if(i&&(m.jumps||a.discrete))points.push([X(v),Y(values[i-1])]);
      points.push([X(v),Y(values[i])]);
    });
    line(ctx,points,color,dashed?1.8:2.5,dashed?[6,5]:[]);
  }
  if(p.y!==b.value)curve(base,'#79d5bc',true);
  curve(now,'#e5c184',false);
  line(ctx,[[X(p.x),T],[X(p.x),B]],'#e5c184',1,[4,4]);dot(ctx,X(p.x),Y(marker));
}
