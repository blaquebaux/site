import { guides } from './reference.mjs';
export const blockReading=(()=>{
// Shape-only diagrams omit a numeric zero and strike scale. Direction and
// turning points are meaningful. A term-dependent payout uses steps instead.
const shapes={
  up:'M75 245L695 68',fxUp:'M75 245L695 68',commodityUp:'M75 245L695 68',
  put:'M75 68L385 243H695',covered:'M75 245L465 68H695',floor:'M75 245H305L695 68',
  bull:'M75 245H240L530 68H695',bear:'M75 68H240L530 245H695',
  tent:'M75 245H150L385 68L620 245H695',condor:'M75 245H160L295 68H475L610 245H695',
  partial:'M75 245L230 162H330L495 74H695',vRate:'M75 68L385 245L695 68',
  vFX:'M75 68L385 245L695 68',strangle:'M75 68L285 245H485L695 68',
  reversal:'M75 245L285 156H485L695 68',tranche:'M75 245H250L510 68H695',band:'M75 245H235L535 68H695'
};
const byId=id=>document.getElementById(id);
function illustration(s,kind,reading){
  const svg=byId('profileChart'),steps=byId('settlementSteps');
  const curve=Object.hasOwn(shapes,kind);
  svg.style.display=curve?'block':'none';
  steps.hidden=curve;
  byId('profileHeading').textContent=curve?'How the outcome changes':'How settlement works';
  byId('profileType').textContent=curve?'Shape only':'Read in order';
  byId('profileCaption').textContent=reading+(curve?' The sketch shows direction only. Use contract terms for amounts and break-evens.':' The sequence illustrates the calculation. Exact payment terms vary by contract.');
  if(!curve){
    steps.replaceChildren(...kind.split('/').map((item,i)=>{
      const li=document.createElement('li');
      li.dataset.number='0'+(i+1);
      li.textContent=item;
      return li;
    }));
    return;
  }
  const xLabel=kind==='tranche'?'Portfolio loss':kind==='vRate'?'Interest rate':s.id.startsWith('fx_')?'Exchange rate':'Price';
  const yLabel=kind==='tranche'?'Loss borne by layer':kind==='band'?'Effective price':'Position outcome';
  svg.innerHTML='<title id="profileTitle"></title><desc id="profileDesc"></desc>'+
    '<path d="M75 53V270H695" fill="none" stroke="#8c908f" stroke-width="1.5"/>'+
    '<path class="profile-line" d="'+shapes[kind]+'"/>'+
    '<g font-family="system-ui,sans-serif" fill="#182525" font-size="22">'+
    '<text x="75" y="32">'+yLabel+' ↑</text><text x="75" y="306">Lower</text>'+
    '<text text-anchor="middle" x="385" y="306">'+xLabel+' →</text>'+
    '<text text-anchor="end" x="695" y="306">Higher</text></g>';
  byId('profileTitle').textContent=s.name+' conceptual diagram';
  byId('profileDesc').textContent=reading;
}
return function renderReading(s,article){
  const [when,risk,reading,kind]=guides[s.id];
  const area=article.querySelector('.bb-reading');
  area.querySelector('.bb-columns').replaceChildren(...[
    ['When it helps',when],['What can go wrong',risk],[kind.includes('/')?'Follow the steps':'Read the chart',reading]
  ].map(([title,copy],i)=>{
    const div=document.createElement('div'),heading=document.createElement('strong');
    if(i===1)div.className='bb-risk';
    heading.textContent=title;
    div.append(heading,copy);
    return div;
  }));
  const link=area.querySelector('.bb-more');
  link.hidden=false;
  link.href='/block/builder/?strategy='+encodeURIComponent(s.id);
  link.textContent='Open '+s.name+' in Strategy Builder →'+(s.id==='eqd_long_call'?' Starts at $3.50 per share instead of the $6 shown here.':'');
  if(!s.custom)illustration(s,kind,reading);
};
})();
