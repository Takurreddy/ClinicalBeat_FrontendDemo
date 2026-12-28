// In-memory adapter for the static demo. No network requests, tokens or durable writes.
const DemoStore = (() => {
  let serial=0, visits=[], invitations=[], linkedReport, reports=new Map();
  const studies=[
    {title:'Community-acquired pneumonia trial in Bangladesh',url:'https://pubmed.ncbi.nlm.nih.gov/42973964/',meta:'Respiratory · Randomized trial',gap:'Would findings transfer to other care settings?'},
    {title:'Point-of-care troponin testing for chest pain',url:'https://pubmed.ncbi.nlm.nih.gov/42894477/',meta:'Cardiology · Systematic review',gap:'How does test availability vary across emergency departments?'}
  ];
  function reset() {
    visits=[]; invitations=[]; reports.clear(); linkedReport=null;
    latestReport=null;
    const result=document.getElementById('standalone-report-result');
    if(result){result.replaceChildren();result.style.display='none';}
    for(const id of ['case-detail','appointments-list-container','evidence-results-container'])document.getElementById(id)?.replaceChildren();
    for(const el of document.querySelectorAll('#view-app form'))el.reset();
  }
  function attach(data) {
    linkedReport=reports.get(data.meta.report_id);
  }
  const next = ()=>'sample-'+(++serial);
  const now = ()=>Math.floor(Date.now()/1000);
  function add(kind,payload) {
    const row={id:next(),owner_id:currentUser.id,kind,payload,state:kind==='case'?'open':'demo',revision:1,created_at:now(),history:[]};
    (frontendDemoData[kind]??=[]).unshift(row);
    return row;
  }
  function book(details) {
    const entry={...details,id:next(),status:'Demo only · No request sent'};
    visits.push(entry);
    return entry;
  }
  function cancel(id) {
    const entry=visits.find(item=>item.id===id);
    if(entry)entry.status='Cancelled';
  }
  function chat(message) {
    const cases=EncounterStudio.samples;
    const index=/chest|heart|cardio|troponin/i.test(message)?1:0;
    const sample=cases[index];
    const meta={session_id:'demo-'+currentUser.role,entitlement:{plan:'demo'},sources:[]};
    let reply='Scripted walkthrough only. Choose a fictional case below. This demo cannot assess health concerns or monitor an emergency.';
    if (/report/i.test(message) && linkedReport) reply=linkedReport.reply;
    else if (/sample|fictional|demo case/i.test(message)) {
      reply='Fictional case · '+sample.name+'\n\n'+sample.history+'\n\n'+sample.education+'\n\nFor learning only. The response uses a fixed scenario and cannot assess a real patient.';
      meta.sources=[sample.source,studies[index]];
    }
    return {reply,meta,follow_ups:['Sample respiratory case','Sample chest pain case']};
  }
  function request(url,method,raw) {
    const {pathname:path,searchParams}=new URL(url,location.href);
    const body=typeof raw==='string'?JSON.parse(raw):{};
    const ok=demoJsonResponse;
    const fail=detail=>ok({detail},400);
    if(path==='/api/site-guide'){
      const words=(body.query||'').toLowerCase().split(/\s+/).filter(w=>w.length>=4);
      const hit=[...document.querySelectorAll('#sidebar-nav-container [data-target]')].find(el=>
        !el.dataset.target.startsWith('@')&&words.some(w=>el.textContent.toLowerCase().includes(w)));
      return ok(hit && currentUser?{reply:'Open this demo tool from the navigation bar.',target:{title:hit.textContent,page_id:'page-'+hit.dataset.target,location:'Workspace'}}:
        {reply:currentUser?'Use Search to find a workspace tool by name.':'Choose Platform to explore a demo workspace.'});
    }
    if(!currentUser)return;
    if(path==='/chat')return ok(chat(body.message||''));
    if(path.endsWith('/undo'))return ok({});
    if(path==='/chat/report'){
      const file=raw?.get?.('file');
      const reply='Illustrative report only. Your file stays on this device and its contents are not analyzed.\n\nSample finding · '+EncounterStudio.samples[0].labs+'\n\nThe example shows where a result and unit appear. Ask the care team to explain an actual result and its reference range.';
      const data={reply,meta:{report_id:next(),bytes:file?.size||0}};
      reports.set(data.meta.report_id,data);
      return ok(data);
    }
    if(path==='/api/evidence'){
      const q=(searchParams.get('q')||'').toLowerCase();
      const items=studies.concat(EncounterStudio.samples.map(c=>({...c.source,meta:c.source.publisher+' · '+c.source.date})));
      return ok({items:items.filter(item=>(item.title+' '+item.meta).toLowerCase().includes(q))});
    }
    if(path==='/api/appointments')return method==='POST'?ok({success:true,appointment:book(body)}):ok({appointments:visits});
    if(path.startsWith('/api/appointments/') && path.endsWith('/cancel')){cancel(path.split('/')[3]);return ok({});}
    if(path==='/api/places/nearby')return ok({facilities:[{name:'ClinicalBeat Demo Clinic',address:'Sample address · 2 km from the demo location',city:'Demo City'}]});
    if(!path.startsWith('/api/portal/'))return;
    const [area,key,operation]=path.slice('/api/portal/'.length).split('/');
    if(area==='records' && method==='POST')return ok(add(key,body.payload));
    if(area==='item'){
      const row=Object.values(frontendDemoData).flat().find(item=>item.id===key);
      if(!row)return fail('Choose an existing demo record.');
      if(operation==='history')return ok({items:row.history||[]});
      if(method==='DELETE'){
        frontendDemoData[row.kind]=frontendDemoData[row.kind].filter(item=>item!==row);
        return ok({removed:true});
      }
      if(method==='PUT')row.payload=body.payload;
      if(operation==='action') row.state=body.action;
      row.revision++;
      (row.history??=[]).unshift({action:body.action||'Saved changes',created_at:now()});
      return ok(row);
    }
    if(area==='invitations'){
      if(method==='GET')return ok({items:invitations});
      if(!key) {
        if(!body.record_ids?.length)return fail('Choose at least one fictional record.');
        const invite={id:next(),recipient_email:body.email,purpose:body.purpose,records:body.record_ids};
        invite.token='PREVIEW-'+invite.id;
        invitations.push(invite);
        return ok({...invite,message:'Local preview only. No access was granted or message sent.'});
      }
      const invite=invitations.find(r=>key==='accept'?r.token===body.token:r.id===key);
      if(!invite || invite.revoked || (key==='accept' && invite.accepted_by))return fail('Use a pending invitation from this demo.');
      if(method==='DELETE')invite.revoked=true;
      else invite.accepted_by=currentUser.id;
      return ok(invite);
    }
    if(area==='saved-reports' && reports.has(key))return ok(add('report',{...body.payload,analysis:reports.get(key)}));
    if(area==='medicine-safety'){
      const meds=frontendDemoData.medicine||[];
      return ok({items:meds.flatMap((a,i)=>meds.slice(i+1).map(b=>({drug_a:a.payload.name,drug_b:b.payload.name,details:'Sample pairing only. Open Interaction checker for a fictional demonstration. No clinical safety assessment.'})))});
    }
    if(area==='analytics')return ok({});
  }
  return {request,reset,attach,studies,book,cancel,exportData:()=>({records:frontendDemoData,visits,invitations})};
})();
