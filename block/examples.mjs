// Reuse current Builder inputs for library entries without a separate trade.
// The worked long call and other self-contained illustrations keep their own terms.
import {builders} from './reference.mjs';
import {start} from './builder/presets.mjs';
import {lessons} from './builder/guides.mjs';
import {pnl} from './builder/engine.mjs';
import {scenarios,initialScenario,scenarioCases} from './builder/scenarios.mjs';
import {readAxis} from './builder/plots.mjs';
import {money} from '../assets/quant/common.mjs';

function tradeDetails(s){
  const template=builders[s.id];
  if(template){
    const p=start(template),g=lessons[template];
    const terms=p.legs.map(l=>[
      (l.side===1?'Buy ':'Sell ')+l.qty+(l.kind==='stock'?' shares':' × '+money(l.strike)+' '+l.kind),
      money(l.premium)+' per share'
    ]);
    terms.push(['Units','100 shares per option'],['Measure','Expiry P&L']);
    return {terms,scenarios:g.prices.map((x,j)=>{
      const v=pnl(p,x);
      return ['CASE '+(j+1),'Shares end at '+money(x),'Includes the net cost of all legs.',money(v),v];
    }),view:'Position holder',component:'Shares and options',unit:'USD',summary:g.what,measure:'Expiry P&L',basis:'All legs share an expiry. Prices are per share. Profit or loss covers the entire position.'};
  }
  const m=scenarios[s.id],p=initialScenario(s.id);
  const terms=m.terms.map((t,i)=>[t.label,t.options?t.options[p.terms[i]]:p.terms[i].toLocaleString('en-US',{maximumFractionDigits:6})]);
  const parts=Object.keys(m.compute(p.x,p.y,p.terms).parts);
  return {terms,view:m.x.label,component:m.y.label,unit:m.unit,measure:m.metric,
    summary:parts.join(' · '),basis:m.basis,scenarios:scenarioCases(m,p).map(({x,y,value,note},j)=>
      ['CASE '+(j+1),m.x.label+' '+readAxis(m.x,x)+' · '+m.y.label+' '+readAxis(m.y,y),note,money(value),value])};
}

export function renderTrade(s){
  const get=id=>document.getElementById(id);
  const set=(id,txt)=>{get(id).textContent=txt;};
  const ex=s.builderExample?tradeDetails(s):null;
  set('genericVisualType',ex?'Builder inputs':s.purpose);
  set('partyLeft',ex?ex.view:s.parties[0]);
  set('partyRight',ex?ex.component:s.parties[1]);
  set('partyLeftRole',ex?(builders[s.id]?'Viewpoint':'First input'):'Participant');
  set('partyRightRole',ex?(builders[s.id]?'Structure':'Second input'):'Counterparty');
  set('instrumentName',s.name);set('instrumentPurpose',ex?ex.measure:s.purpose);
  set('legOneFrom',ex?'Calculation':'First side');set('legOne',ex?ex.summary:s.legs[0]);
  set('legTwoFrom',ex?'Output':'Second side');set('legTwo',ex?ex.measure+' in '+ex.unit:s.legs[1]);
  set('structureTitle',ex?'How the example works':'Structure map');
  set('structureNote',ex?ex.basis:'The rows describe each side of the agreement. Cash direction depends on the outcome. The Builder has its own example terms.');
  set('exampleSource',ex?'Builder defaults':'Separate illustration');
  const element=(tag,cls,txt)=>{
    const el=document.createElement(tag);el.className=cls;
    if(txt!=null)el.textContent=txt;
    return el;
  };
  get('genericTerms').replaceChildren(...(ex||s).terms.map(([name,value])=>{
    const box=element('div','term');box.append(element('span','',name),element('b','',value));return box;
  }));
  get('genericScenarios').replaceChildren(...(ex||s).scenarios.map(([event,what,why,amount,n])=>{
    const sign=n==null?(/^[+]\$|^\+\d/.test(amount)&&s.id!=='muni_fees'?1:/^[−-]/.test(amount)?-1:0):n;
    const item=element('div','scenario'),copy=element('div','scenario-copy');
    copy.append(element('b','',what),element('small','',why));
    item.append(element('span','state',event),copy,element('span','pnl'+(sign<0?' negative':sign>0?' positive':''),amount));
    return item;
  }));
}
