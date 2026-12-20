import { $,panel,money,download } from '../../assets/quant/common.mjs';
import { studies,STUDY_VERSION } from './studies.mjs';
import { guides,referenceById } from '../reference.mjs';
import { scenarios,initialScenario,validateScenario,scenarioCases,SCENARIO_VERSION } from './scenarios.mjs';
import { drawScenario,readAxis,useMap,axisValue } from './plots.mjs';

const displayAmount=(m,v)=>m.unit==='USD'?money(v):(Math.abs(v)<.005?0:v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' '+m.unit;
const signClass=(m,v)=>m.cost||Math.abs(v)<.005?'':v<0?'down':'up';
const axisPair=(m,p)=>readAxis(m.x,p.x)+' · '+readAxis(m.y,p.y);
const axisBase=(m,p)=>m.compute(m.x.value,m.y.value,p.terms);
const write=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text;};
const describeAxis=a=>a.label.replace(/^[A-Z][a-z]/,s=>s.toLowerCase());
const caseStory=(m,p,wide)=>{
  const [when,risk,referenceReading]=m.guide||guides[m.id],a=studies[m.id]||referenceById[m.id];
  const reading=({
    cds_index:'Each of the five names represents 20% of this index. The amount lost depends on recovery. The surviving balance excludes defaulted names.',
    xccy_non_mtm:'Translate the interest on the fixed foreign principal at the selected rate. The domestic interest bill stays fixed. Principal exchanges are excluded.',
    xccy_nd:'Even when the fixing equals the agreed rate, the USD interest charge remains. The difference settles in dollars after conversion at the fixing.',
    inflation_cap_floor:p.terms[2]?'The floor pays when cumulative inflation falls below cumulative fixed growth. The payment must also recover the premium.':'The cap pays when cumulative inflation exceeds cumulative fixed growth. The payment must also recover the premium.',
    eqd_asr:'A lower weighted share price buys more shares. A negative adjustment means the company received more shares up front than its final entitlement.',
    cap_floor:p.terms[4]?'The floor pays below the lower strike. A higher rate leaves only the premium cost. The upper strike is unused for this choice.':'The cap pays above the upper strike. A lower rate leaves only the premium cost. The lower strike is unused for this choice.',
    fx_one_touch:p.terms[3]?'No-touch pays only if both observations stay below the upper barrier. An earlier touch cancels the payment even after a reversal.':'One-touch pays if either observation reaches the barrier. A later reversal cannot undo that touch.',
    fx_digital:p.terms[2]?'Below requires a strictly lower fixing. Equality loses the premium. Further declines do not increase the payout.':'At or above includes equality. Any higher fixing pays the same amount before deducting the premium.',
    cds_tranche:'Below the layer, only the fee remains. Losses above the starting point add to the payment until the layer fills. Beyond that point the payment stays flat.',
    synthetic_cdo:'The coupon cushions the first loss inside the layer. Beyond the upper boundary there is no more layer principal to lose.',
    irs_zero_coupon:'More years increase the compounded fixed bill. Compare it with the sum of annual floating receipts. Adding cash from different dates leaves out the time value of money.',
    eqd_calendar_spread:'At the first expiry the short option has no time value left. Change implied volatility to see how the remaining option’s value affects the result.',
    com_future:p.terms[1]?'A short futures position gains when the settlement price falls below entry. A rise creates a loss and can lead to margin calls.':'A long futures position gains above entry. The line shows the sum of daily changes, even though cash may be needed before the last day.',
    com_forward:p.terms[1]?'The seller benefits when the agreed price is above the delivery price. A rising market reduces the result.':'The buyer benefits when the delivery price exceeds the agreed price. A falling market reduces the result.',
    com_swap:p.terms[1]?'Paying floating and receiving fixed helps when the market average falls below the fixed price.':'Receiving floating and paying fixed helps when the market average rises above the fixed price.',
    interaffiliate_loan:'More quarters add more interest. Separate the base charge and the affiliate spread. Borrowed principal is excluded.',
    fx_spot:'An increase in dollars per euro makes the same euro purchase cost more. The transfer fee is charged only once.',
    fx_spot_onshore:'An increase in local units per dollar makes a dollar purchase cost more. The transfer fee is charged once in local currency.',
    muni_fees:'Hold the fee rate steady and double the issue size. Every charge doubles. One basis point adds $100 per million dollars issued.',
    deposit:'Only the interest is shown on the chart. At the same rate, twice as many days earn twice the interest under the simple 360-day convention.',
    cost_of_funds:'At zero, asset income exactly covers base funding and both add-ons. A positive margin must still cover credit losses and overhead.',
    irs_ois_onshore:'Move the rate for either window. Each day earns interest on the previous balance. Compare that compounded amount with simple fixed interest in local currency.',
    irs_basis_swap:'Raise both rates equally. The difference is unchanged. A move in the first index alone helps the receiver, while a higher second index hurts.',
    irs_cms:'Holding the short rate constant, a higher long-term fixing increases this coupon. Moving both rates together leaves the gap unchanged.',
    irs_swap_spread:'Add the signed adjustment to the swap rate, then subtract the Treasury rate. A negative adjustment can cancel a positive market gap.',
    eqd_deposit_strategy:'Negative equity returns leave the base interest unchanged here. A positive return adds only the participating share. The chart excludes the original deposit.',
    eqd_bespoke_option:'Below the activation level the premium is lost. At or above it, the final price can earn a payment, up to the cap.',

    collar:'The chart shows the hedge alone. It receives cash above the cap and pays below the floor before premiums. The loan’s effective rate also depends on its spread and payment dates.',
    xccy_mtm:'Move the exchange rate alone. The foreign balance resets, so the translated interest stays flat. Check how much the balance has to change to achieve that result.',
    xccy_non_mtm_onshore:'Hold the foreign coupon fixed and change the exchange rate. The same interest in currency B can cover more or less of the bill in currency A.',
    fx_swap:'Compare the far receipt with the near payment. Equal rates make the two dollar amounts cancel, but the buyer still has to fund the first payment.',
    fx_swap_onshore:'A higher far rate brings in more local currency on the return exchange. Compare the amounts due on each date before assuming the difference is available to spend.',
    fx_target_forward:'Compare the first two cases. They end at the same rate. An earlier touch can raise the price paid for every euro, even after the rate recovers. The quantity stays fixed here.',
    eqd_var_contingent:'Set the observed low exactly at the barrier, then move it one step lower. Only a level strictly below the barrier activates this variance payment.',
    eqd_conditional_var:'The final index must fall below the put strike for the variance exchange to occur. Once it does, realized volatility can still be too low for the buyer to gain.',
    com_swing_option:'Increase demand with spot above the contract price. Savings flatten when the buyer runs out of available volume. Below the contract price, extra purchases have no value.',
    irs_callable:'Select Terminate to see the remaining cash flatten at the exit charge. Continue keeps the exposure, so more years magnify both gains and losses.',
    swaption_bermudan:'Choose the early or late date, then change both rates. Only the chosen date enters the calculation. The unused date is a comparison. The later rate is unknown when the early decision is made.',
    cds_nth_to_default:'Compare the default count with the trigger. Below it the fee is the only cost. At the trigger the loss payment depends on recovery.',
    eqd_cliquet:'Shift each quarter past the local cap or floor. The contract credits only the part inside those limits. Compare the resulting sum with the premium.',
    eqd_autocall:'Compare the first and last examples. Both finish at the same level, but an earlier call can end the note before the final decline.',
    eqd_barrier:'Compare the first two examples. Both finish at $120. Check whether the earlier observation crosses your barrier and how the touch rule affects exercise.',
  })[m.id]||referenceReading;
  const result=m.compute(p.x,p.y,p.terms),base=axisBase(m,p),gap=result.value-base.value;
  const scenario=readAxis(m.x,p.x)+' for '+describeAxis(m.x)+' and '+readAxis(m.y,p.y)+' for '+describeAxis(m.y);
  const axes=wide?(useMap(m)?
    'Read '+describeAxis(m.x)+' across and '+describeAxis(m.y)+' upward. Each cell is a sample. The crosshair marks your exact inputs. A step can change the payment all at once.':
    'Read '+describeAxis(m.x)+' across the front and '+describeAxis(m.y)+' into the screen. Height shows '+m.metric.toLowerCase()+' in '+m.unit+'. The gold slice holds '+describeAxis(m.y)+' at '+readAxis(m.y,p.y)+'.'):
    'Move right to increase '+describeAxis(m.x)+'. Height shows '+m.metric.toLowerCase()+' in '+m.unit+'. Gold holds '+describeAxis(m.y)+' at '+readAxis(m.y,p.y)+'. '+
    (p.y===m.y.value?'Change that slider to compare the starting setting.':'Teal holds it at '+readAxis(m.y,m.y.value)+' with the same terms.');
  const delta=(p.x===m.x.value&&p.y===m.y.value?'Move either slider to compare outcomes.':Math.abs(gap)<.005?'The difference from the starting case rounds to zero.':
    'This is '+displayAmount(m,Math.abs(gap))+(gap>0?' higher':' lower')+' than the starting case.')+
    (m.cost?' Higher amounts mean greater cost.':'')+' Both cases use the same contract terms.';
  return {what:a.dek,when,risk,reading,axes,scenario,result,base,delta,examples:scenarioCases(m,p)};
};

export function mountContract(changed){
  let transfer,sourceOmitted,model,inputs,valid,wide=true,angle=32,dragState,scheduled=false;
  const chart=$('contractCanvas');
  const drawFrame=()=>{
    if(scheduled)return;
    scheduled=true;
    requestAnimationFrame(()=>{
      scheduled=false;
      if(model&&valid&&!$('scenarioMode').hidden&&chart.clientWidth)drawScenario(chart,model,valid,wide,angle);
    });
  };
  const turn=n=>{angle=clampTurn(n);drawFrame();};
  const clampTurn=n=>Math.max(15,Math.min(65,n));
  const rotatable=()=>model&&wide&&!useMap(model);
  $('cLeft').onclick=()=>turn(angle-6);$('cRight').onclick=()=>turn(angle+6);
  $('cHome').onclick=()=>turn(32);
  $('wideView').onclick=()=>{wide=true;update();};
  $('lineView').onclick=()=>{wide=false;update();};
  chart.onpointerdown=e=>{
    if(!rotatable())return;
    dragState={x:e.clientX,angle};
    chart.setPointerCapture(e.pointerId);
  };
  chart.onpointermove=e=>{if(dragState)turn(dragState.angle+(dragState.x-e.clientX)*.24);};
  chart.onpointercancel=chart.onlostpointercapture=()=>{dragState=null;};
  chart.onkeydown=e=>{
    if(!model||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key))return;
    e.preventDefault();
    if(rotatable()&&['ArrowLeft','ArrowRight','Home'].includes(e.key)){
      turn(e.key==='Home'?32:angle+(e.key==='ArrowRight'?5:-5));return;
    }
    const key=['ArrowLeft','ArrowRight'].includes(e.key)?'x':'y',a=model[key];
    const v=inputs[key]+(['ArrowLeft','ArrowDown'].includes(e.key)?-a.step:a.step);
    move(e.key==='Home'?{x:model.x.value,y:model.y.value}:{[key]:axisValue(a,Math.min(a.max,Math.max(a.min,v)))});
  };
  function move(values){
    changed();
    Object.assign(inputs,values);
    for(const k of ['x','y'])$('c'+k).value=inputs[k];
    update();
  }
  function metrics(g){
    const m=model,amt=v=>displayAmount(m,v),diff=g.result.value-g.base.value;
    const show=(id,k,val,hint,n)=>{
      panel(id,k,val,hint);
      $(id).className=(n==null?'':signClass(m,n))+(val.length>13?' long-value':'');
    };
    show('metricResult',m.metric,amt(g.result.value),'Selected case',g.result.value);
    show('metricBase','Starting case',amt(g.base.value),axisPair(m,{x:m.x.value,y:m.y.value}));
    show('metricChange','Difference',amt(diff),'Selected less starting',diff);
    show('metricUnit','Output unit',m.unit,m.cost?'Higher means greater cost':m.unit==='shares'?'Net share adjustment':'Illustrative amount');
  }
  function modes(g){
    const m=model,map=useMap(m);
    write('wideView',map?'Scenario map':'3D surface');
    $('wideView').setAttribute('aria-pressed',wide);
    $('lineView').setAttribute('aria-pressed',!wide);
    $('cRotate').hidden=!rotatable();
    chart.style.cursor=rotatable()?'grab':'default';
    write('cTitle',wide?(map?'Scenario map':'Scenario surface'):'Outcome by '+describeAxis(m.x));
    const legend=wide?(m.cost?[['cool','Higher cost']]:[['green','Positive'],['red','Negative']]):[];
    if(!wide&&inputs.y!==m.y.value)legend.push(['muted','Starting '+describeAxis(m.y)]);
    legend.push(['',wide&&map?'Selected inputs':wide?'Selected slice':'Selected case']);
    $('cKey').replaceChildren(...legend.map(([color,t])=>{
      const s=document.createElement('span'),i=document.createElement('i');i.className=color;s.append(i,t);return s;
    }));
    write('cGesture',rotatable()?'Drag or use the left and right arrow keys to rotate. Height shows '+m.unit+'.':
      'Use the sliders or arrow keys to move the dot. '+(wide?'Brighter shading means farther from zero.':'The vertical scale is in '+m.unit+'.'));
    chart.setAttribute('aria-label',g.scenario+'. '+m.metric+' '+displayAmount(m,g.result.value)+'.');
    write('cAxes',g.axes);write('cReading',g.reading);
  }
  function examples(g){
    const m=model,changeY=g.examples.some(c=>c.y!==inputs.y);
    write('caseLabel','Try '+describeAxis(m.x)+(changeY?' and '+describeAxis(m.y):'')+' · '+m.metric.toLowerCase());
    const group=$('cases');
    g.examples.forEach((c,i)=>{
      const button=group.children[i]||document.createElement('button');
      if(!button.parentNode){
        button.type='button';
        button.append(document.createElement('span'),document.createElement('b'));group.append(button);
      }
      button.firstChild.textContent=changeY?axisPair(m,c):readAxis(m.x,c.x);
      button.lastChild.textContent=displayAmount(m,c.value);
      button.lastChild.className=signClass(m,c.value);
      button.setAttribute('aria-pressed',valid.x===c.x&&valid.y===c.y);
      button.setAttribute('aria-label',m.x.label+' '+readAxis(m.x,c.x)+', '+m.y.label+' '+readAxis(m.y,c.y)+', '+m.metric+' '+displayAmount(m,c.value));
      button.onclick=()=>move({x:c.x,y:c.y});
    });
  }
  function ledger(g){
    const m=model;
    const row=(k,v,b)=>{
      const tr=document.createElement('tr');
      for(const t of [k,displayAmount(m,b),displayAmount(m,v)]){
        const cell=document.createElement('td');cell.textContent=t;tr.append(cell);
      }
      tr.lastChild.className=signClass(m,v);
      return tr;
    };
    const events=g.result.events;
    $('ownership').hidden=!events;
    if(events){
      $('ownershipRows').replaceChildren(...events.map(([event,cash,locked,shares,option])=>{
        const tr=document.createElement('tr');
        for(const value of [event,money(cash),money(locked),shares,option]){
          const cell=document.createElement('td');cell.textContent=value;tr.append(cell);
        }
        return tr;
      }));
      write('stockText','Cash reserved for the put is released at the first expiry. The reserve is a funding requirement, so it is excluded from P&L. Final value of any remaining shares is '+money(g.result.endingMark)+'.');
    }
    $('flows').replaceChildren(...Object.entries(g.result.parts).map(([k,v])=>row(k,v,g.base.parts[k])));
    $('totalFlow').replaceChildren(row(m.metric,g.result.value,g.base.value));
    write('cUnits',m.unit+' · '+axisPair(m,valid));
    write('cExplain','The starting case uses '+readAxis(m.x,m.x.value)+' for '+describeAxis(m.x)+' and '+readAxis(m.y,m.y.value)+' for '+describeAxis(m.y)+'. Both columns use the current contract terms. Amounts are summed before rounding.');
  }
  function update(){
    $('hedgeBasis').hidden=true;
    try{valid=validateScenario(model.id,inputs);}
    catch(e){
      valid=null;$('ownership').hidden=true;
      $('error').hidden=true;$('termIssue').hidden=false;write('termIssue',e.message);
      for(const k of ['contractPlot','contractMetrics','ledger'])$(k).hidden=true;
      $('save').disabled=$('redact').disabled=true;return;
    }
    for(const k of ['contractPlot','contractMetrics','ledger'])$(k).hidden=false;
    $('error').hidden=true;$('save').disabled=$('redact').disabled=false;$('termIssue').hidden=true;
    if(model.id==='beta_hedge'){
      const [size,beta,,coverage]=valid.terms;
      $('hedgeBasis').hidden=false;
      write('hedgeBasis',coverage+'% coverage offsets '+coverage+'% of your modeled market exposure. The index short is '+money(size*beta*coverage/100)+' ('+Number((beta*coverage).toFixed(4))+'% of portfolio value). Replay sizes the short as a share of wealth and rounds beta to the nearest 0.05. Reset template clears the source holdings and restores the $10,000 example with beta 1.20.');
    }
    const g=caseStory(model,valid,wide);
    write('xValue',readAxis(model.x,valid.x));write('yValue',readAxis(model.y,valid.y));
    for(const k of ['x','y'])$('c'+k).setAttribute('aria-valuetext',readAxis(model[k],valid[k]));
    write('cAmount',displayAmount(model,g.result.value));
    $('cAmount').className='readout '+signClass(model,g.result.value);
    write('cOutcome',g.result.note);write('cDelta',g.delta);
    metrics(g);examples(g);ledger(g);modes(g);
    drawFrame();
  }
  function open(id,p=initialScenario(id),startWide=true,originFile=null,omitted=false){
    sourceOmitted=omitted;
    transfer=originFile;
    const v=validateScenario(id,p);
    model=scenarios[id]||studies[id];inputs=v;angle=32;wide=startWide;
    const ref=studies[id]||referenceById[id],[when,risk]=model.guide||guides[id];
    $('studyTerms').hidden=!model.plain;
    write('studyTerms',model.plain||'');
    write('cWhat',ref.dek);write('cWhen',when);write('cRisk',risk);write('cMetric',model.metric);
    const heading=document.createElement('strong');heading.textContent='What this example measures';
    $('basis').replaceChildren(heading,model.basis);
    $('terms').replaceChildren(...model.terms.map((t,i)=>{
      const l=document.createElement('label'),field=document.createElement(t.options?'select':'input');
      if(t.options)t.options.forEach((txt,k)=>field.add(new Option(txt,k)));
      else{field.type='number';field.min=t.min;field.max=t.max;field.step=t.integer?'1':'any';}
      field.value=v.terms[i];field.id='term'+i;field.setAttribute('aria-label',t.label);
      field.oninput=()=>{
        changed();inputs.terms[i]=t.options?Number(field.value):field.valueAsNumber;
        update();
      };
      field.disabled=t.min===t.max;
      l.append(t.label,field);return l;
    }));
    for(const k of ['x','y']){
      const node=$('c'+k),a=model[k];
      write(k+'Title',a.label);
      for(const key of ['min','max','step'])node[key]=a[key];
      node.value=v[k];node.setAttribute('aria-label',a.label+' in '+a.unit);
      node.oninput=()=>move({[k]:node.valueAsNumber});
    }
    update();
  }
  new ResizeObserver(drawFrame).observe(chart);
  return {open,save(redacted=false){
    if(!valid||!model)return;
    download('blaque-baux-'+model.id+(redacted?'-redacted':'')+'.json',JSON.stringify({
      version:studies[model.id]?STUDY_VERSION:SCENARIO_VERSION,id:model.id,name:(studies[model.id]||referenceById[model.id]).name,inputs:valid,wide,transfer:redacted?undefined:transfer||undefined,sourceOmitted:redacted||sourceOmitted||undefined,
      ...(studies[model.id]?{generatedUTC:new Date().toISOString(),status:'Illustrative research preview',parent:model.parent}:{}),
      axes:[model.x,model.y],terms:model.terms,measure:model.metric,unit:model.unit,basis:model.basis,
      limits:'Hypothetical contract scenario. Sample boundaries do not limit possible losses. No live quote or probability estimate.',
      explanation:caseStory(model,valid,wide)
    },null,2));
  }};
}
