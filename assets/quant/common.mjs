export const $=id=>document.getElementById(id);
export const money=(v,decimals=2)=>v==null?'N/A':(v<=-(.5*10**-decimals)?'−':'')+'$'+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:decimals,maximumFractionDigits:decimals});
export const pct=x=>x==null?'N/A':(x*100).toFixed(2)+'%';
export function download(name,content,type='application/json'){
  const a=document.createElement('a');
  a.download=name;
  a.href=URL.createObjectURL(new Blob([content],{type}));
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
export function panel(id,label,value,detail=''){
  const el=$(id);
  el.replaceChildren();
  for(const [tag,txt] of [['dt',label],['dd',value],['dd',detail]]){
    const node=document.createElement(tag);
    node.textContent=txt;
    el.append(node);
  }
}
export function context(canvas) {
  const w=canvas.clientWidth,h=canvas.clientHeight, ratio=Math.min(2,devicePixelRatio||1);
  const ctx=canvas.getContext('2d');
  canvas.width=Math.round(w*ratio);
  canvas.height=Math.round(h*ratio);
  ctx.scale(ratio,ratio);
  ctx.font='11px ui-monospace, monospace';
  ctx.lineJoin='round';
  ctx.lineCap='round';
  return {ctx,w,h};
}
export function line(ctx,pts,color,width=1,dash=[]){
  ctx.beginPath();
  for (const [x,y] of pts)ctx.lineTo(x,y);
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}
export function label(ctx,s,x,y,align='left',color='#b6bdb8'){
  ctx.textAlign=align;
  ctx.fillStyle=color;
  ctx.fillText(s,x,y);
}
export function dot(ctx,x,y,color='#ffe4a1'){
  ctx.beginPath();ctx.arc(x,y,4.5,0,Math.PI*2);
  ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#101b1c';ctx.lineWidth=1.6;ctx.stroke();
}
export function short(v){
  const n=Math.abs(v);
  return (v<-.0001?'−':'')+'$'+(n>=1e6?(n/1e6).toFixed(1)+'m':n>=10000?(n/1000).toFixed(1)+'k':n.toLocaleString('en-US',{maximumFractionDigits:n<10?2:0}));
}
