(() => {
 const exportButton=document.getElementById('researchExport'),status=document.getElementById('researchStatus');
 let prepare;
 const register=make=>{
  prepare=make;exportButton.disabled=!make;
  status.textContent=make?exportButton.dataset.help:'Run a complete analysis with an estimated SPY beta for every holding first.';
 };
 document.addEventListener('research-ready',ev=>register(ev.detail));
 exportButton.onclick=()=>{
  try{
   const record={version:'bb-transfer/1',generatedUTC:new Date().toISOString(),...prepare()};
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}));
   a.download='bb-'+record.from+'-'+record.asOf+'.json';a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),5000);
   status.textContent='Saved '+record.records.length+' records as of '+record.asOf+'. '+exportButton.dataset.help;
  }catch{status.textContent='The current view is incomplete. No research file was produced.';}
 };
})();
