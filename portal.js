/* Persistent portal UI. Sensitive records stay on the server, never shared localStorage keys. */
(() => {
  'use strict';
  const kinds = {cb_health_diary:'diary', cb_medicine_list:'medicine', cb_doctor_cases:'case',
    cb_research_topics:'research_topic',cb_trust_content:'trust',cb_review_queue:'review',
    cb_verification_queue:'verification',cb_community_posts:'community'};
  let cache = {}, staff = null, ready = false, identity = null, refreshSequence = 0;
  const esc = value => escapeHtml(String(value ?? ''));
  const safeUrl = value => /^https?:\/\//i.test(value || '') ? value : '#';
  const project = row => ({...row.payload,id:row.id,status:row.state,revision:row.revision,owner_id:row.owner_id});
  const record = id => Object.values(cache).flat().find(row => row.id === id);
  const actions = new Map();
  let actionId = 0;
  function button(label, action, style='bt o') {
    const id = String(++actionId); actions.set(id,{action,owner:currentUser?.id || null});
    return `<button type="button" class="${style}" data-portal-action="${id}">${esc(label)}</button>`;
  }
  document.addEventListener('click', async event => {
    const target=event.target.closest('[data-portal-action]');
    if (!target) return;
    const entry=actions.get(target.dataset.portalAction);
    if (!entry || (entry.owner && entry.owner!==currentUser?.id)) return;
    const action=entry.action;
    target.closest('.portal-resources')?.removeAttribute('open');
    target.disabled=true;
    try { await action(); } catch(error) { toast(error.message); }
    finally { target.disabled=false; }
  });
  async function api(path, method='GET', body) {
    const response=await apiFetch(path,{method,...(body===undefined?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})});
    const data=await response.json();
    if (!response.ok) throw new Error(typeof data.detail==='string' ? data.detail : data.detail?.message || `Request failed (${response.status}).`);
    return data;
  }
  const endpoint=path => '/api/portal/'+path;
  function message(id,text) { const el=$('#'+id); if(el) el.innerHTML='<p role="status">'+esc(text)+'</p>'; }
  function requireReady() { if(!currentUser || !ready) throw new Error('Portal storage is not ready. Check the storage status before saving.'); }
  async function refresh(kind) {
    const owner=currentUser?.id;
    if(!owner) return [];
    const data=await api(endpoint('records/'+kind));
    if(currentUser?.id===owner) cache[kind]=data.items;
    return data.items;
  }
  async function save(kind,payload,id) {
    requireReady(); const old=id ? record(id) : null;
    const data=await api(endpoint(id?'item/'+id:'records/'+kind),id?'PUT':'POST',{payload,revision:old?.revision || 0});
    await refresh(kind); return data;
  }
  async function remove(id) {
    requireReady();const row=record(id); if(!row) return;
    await api(endpoint('item/'+id+'?revision='+row.revision),'DELETE');
    await refresh(row.kind); renderAll();
  }
  async function review(id,action) {
    const row=record(id); if(!row) return;
    const reason=prompt('Reason for this review action'); if(!reason) return;
    await api(endpoint('item/'+id+'/action'),'POST',{action,reason,revision:row.revision});
    await refresh(row.kind); renderAll();
  }
  function download(name,data) {
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a'); a.href=url; a.download=name; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function modal(title,html) {
    $('#legal-modal-title').textContent=title;
    $('#legal-modal-content').innerHTML=html;
    $('#legal-modal').style.display='flex';
    $('#legal-modal').setAttribute('role','dialog');
    $('#legal-modal').setAttribute('aria-modal','true');
    $('#legal-modal').setAttribute('aria-labelledby','legal-modal-title');
    $('#legal-modal-content').querySelector('input,button,a,textarea')?.focus();
  }
  function renderAll() {
    renderHealthDiary();renderMedicineList();renderCaseList();renderCommunity();renderResearchTopics();
    renderTrustAdmin();renderCareLink();renderSavedReports();renderFacilities();
  }
  function setStorageStatus(message,isError=false) {
    const indicator=$('#demo-mode-banner');
    if(!indicator) return;
    const description='Frontend demo preview. '+message;
    indicator.setAttribute('aria-label',description);
    indicator.title=description;
    indicator.classList.toggle('has-error',isError);
  }
  window.loadLocalArray=key => (cache[kinds[key]] || []).map(project);
  async function hydrate() {
    const seq=++refreshSequence;
    identity=currentUser?.id; ready=false;cache={}; staff=null;
    if(!identity) return;
    try {
      const status=await api(endpoint('status'));
      if(seq!==refreshSequence) return;
      staff=status.staff_role;ready=status.ready;
      const sets=['diary','care_contact','medicine','reminder','facility','case','report','research_topic','bookmark','preferences','community','review','verification'];
      if(staff) sets.push('trust');
      await Promise.all(sets.map(refresh));
      if(seq!==refreshSequence) return;
      setStorageStatus(status.mode==='demo'?'Demo data is not saved':status.mode==='supabase'?'Saved to Supabase':'Local server storage is not cloud synchronized');
      configureAdmin();renderAll();
    } catch(error) {
      ready=false; setStorageStatus('Portal storage unavailable. '+error.message,true);
      for(const id of ['health-diary-list','medicine-list-result','case-list','community-post-list','research-topic-list','care-link-list']) message(id,error.message);
    }
  }
  function configureAdmin() {
    for(const role of Object.keys(ROLE_PERMISSIONS)) ROLE_PERMISSIONS[role]=ROLE_PERMISSIONS[role].filter(page=>page!=='page-admin');
    $('#nav-btn-admin')?.remove();
    // Old builds rendered this entry without an id.
    $$('[onclick*="page-admin"]').forEach(el=>el.remove());
    if(staff && currentUser) {
      ROLE_PERMISSIONS[currentUser.role].push('page-admin');
      const nav=$('#nav-btn-profile')?.parentElement;
      if(nav) nav.insertAdjacentHTML('beforeend',button('Trust & Administration',()=>switchAppPage('page-admin'),'nav-btn'));
    }
    if(currentUser && !$('#portal-research-nav')) {
      if(!ROLE_PERMISSIONS[currentUser.role].includes('page-evidence'))ROLE_PERMISSIONS[currentUser.role].push('page-evidence');
      const nav=$('#nav-btn-profile')?.parentElement;
      if(nav){const wrapper=document.createElement('div');wrapper.id='portal-research-nav';wrapper.innerHTML=button('Research & bookmarks',()=>switchAppPage('page-evidence'),'nav-btn');nav.append(wrapper);}
    }
  }
  const originalEnter=enterAppShell;
  window.enterAppShell=user => {
    originalEnter(user);
    configureAdmin();
    setStorageStatus('Checking portal storage...');
    hydrate();
  };
  const originalLogout=logoutUser;
  window.logoutUser=()=> {
    const leaving=currentUser?.id;
    ++refreshSequence;cache={};ready=false;staff=null;identity=null;
    for(const [id,entry] of actions)if(entry.owner===leaving)actions.delete(id);
    for(const id of ['case-detail','legal-modal-content','evidence-results-container','npi-result-container','appointments-list-container','trust-content-list','review-queue-list','verification-queue-list'])message(id,'');
    closeLegalModal();
    $$('#view-app textarea,#view-app input').forEach(el=>{if(el.type==='checkbox')el.checked=false;else if(el.type!=='file')el.value='';});
    originalLogout();renderAll();
  };
  window.updateEntitlement=plan => {
    if(!plan) return;
    let banner=$('#consult-plan-status');
    if(!banner) { $('#consult-chat-stream').insertAdjacentHTML('beforebegin','<p id="consult-plan-status" role="status" style="padding:8px 16px"></p>'); banner=$('#consult-plan-status'); }
    banner.textContent=plan.unlimited?'Unlimited consultations':plan.remaining===0?'Upgrade required to start another consultation':`${plan.remaining ?? 2} of 2 free consultations remaining`;
    if(!plan.unlimited && plan.remaining===0 && /^https:\/\//i.test(plan.upgrade_url || '')) {
      const link=document.createElement('a');link.href=plan.upgrade_url;link.textContent=' Upgrade plan';link.rel='noopener noreferrer';banner.append(link);
    }
  };
  window.saveHealthDiaryEntry=async event => {
    event.preventDefault();
    try {await save('diary',{date:$('#diary-date').value,severity:$('#diary-severity').value,symptoms:$('#diary-symptoms').value.trim(),notes:$('#diary-notes').value.trim()});event.target.reset();renderHealthDiary();toast('Diary entry saved to your account.');} catch(e){toast(e.message);}
  };
  window.deleteLocalEntry=async (key,id)=>{try {await remove(id);} catch(e){toast(e.message);}};
  window.saveMedicineEntry=async event => {
    event.preventDefault();
    try {await save('medicine',{name:$('#medicine-name').value.trim(),dose:$('#medicine-dose').value.trim(),frequency:$('#medicine-frequency').value.trim(),purpose:$('#medicine-purpose').value.trim()});event.target.reset();renderMedicineList();}catch(e){toast(e.message);}
  };
  window.removeMedicine=async id=>{try{await remove(id);}catch(e){toast(e.message);}};
  window.saveFacilityFromResult=async encoded=>{try{await save('facility',JSON.parse(encoded));renderFacilities();toast('Facility saved.');}catch(e){toast(e.message);}};
  function renderFacilities(){const el=$('#saved-facilities');if(el)el.innerHTML=(cache.facility || []).map(r=>'<article class="portal-card"><b>'+esc(r.payload.name)+'</b><p>'+esc(r.payload.address)+'</p><a href="'+esc(safeUrl(r.payload.url))+'" target="_blank" rel="noopener noreferrer">Map</a>'+button('Remove',async()=>{await remove(r.id);renderFacilities();})+'</article>').join('') || '<p>No facilities saved.</p>';}
  window.loadUpcomingAppointments=async()=>{
    if(!currentUser)return;
    try{const data=await api('/api/appointments?limit=100');const items=data.appointments || [];
      $('#appointments-list-container').innerHTML=items.map(a=>'<article class="portal-card"><b>'+esc(a.doctor_name)+'</b><p>'+esc(a.status || 'Requested')+' · '+esc(a.date)+' '+esc(a.time_slot)+'</p><p>'+esc(a.reason)+'</p>'+(a.status!=='Cancelled'?button('Cancel appointment',async()=>{if(!confirm('Cancel this appointment record?'))return;await api('/api/appointments/'+a.id+'/cancel','POST');loadUpcomingAppointments();}):'')+'</article>').join('') || '<p>No appointment history.</p>';
      if($('#profile-apt-count'))$('#profile-apt-count').textContent=items.filter(a=>a.status!=='Cancelled').length+' active';
    }catch(e){message('appointments-list-container',e.message);}
  };
  window.renderMedicineList=()=> {
    const el=$('#medicine-list-result'); if(!el) return;
    el.innerHTML=(cache.medicine || []).map(row=>{
      const m=row.payload;
      return `<article class="portal-card"><h4>${esc(m.name)}</h4><p>${esc(m.dose)} · ${esc(m.frequency)} · ${esc(m.purpose)}</p><div class="portal-actions">`+
        button('Edit',async()=>{const dose=prompt('Dose (as prescribed)',m.dose || '');if(dose===null)return;const frequency=prompt('Frequency (as prescribed)',m.frequency || '');if(frequency===null)return;await save('medicine',{...m,dose,frequency},row.id);renderMedicineList();})+
        button('Safety information',()=>showDrug(m.name))+button('Reminder',()=>editReminder(row))+
        button('Remove',()=>remove(row.id))+'</div></article>';
    }).join('') || '<p>No medicines saved.</p>';
    el.insertAdjacentHTML('beforeend',button('Check saved medicine combinations',async()=>{const data=await api(endpoint('medicine-safety'));modal('Medicine checks',data.items.map(x=>'<article class="portal-card"><b>'+esc(x.drug_a+' + '+x.drug_b)+'</b><p>'+esc(x.error || x.details || x.mechanism)+'</p></article>').join('') || '<p>Add at least two medicines.</p>');}));
    const reminders=cache.reminder || [];
    el.insertAdjacentHTML('beforeend','<h4>Reminders</h4>'+reminders.map(r=>'<p>'+esc(r.payload.label)+' · '+esc(r.payload.time)+' '+esc(r.payload.timezone)+' '+button('Remove',()=>remove(r.id))+'</p>').join(''));
  };
  function editReminder(medicine) {
    const time=prompt('Reminder time, HH:MM (24-hour clock)','09:00');if(!time)return;
    return save('reminder',{medicine_id:medicine.id,label:medicine.payload.name,time,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,enabled:true}).then(()=>{renderMedicineList();toast('Reminder saved. Reminders appear while this app is open.');});
  }
  const shownReminders=new Set();
  setInterval(()=>{
    if(!ready || !(cache.preferences || [])[0]?.payload.reminders) return;
    for(const row of cache.reminder || []) {
      const r=row.payload;if(!r.enabled)continue;
      const now=new Intl.DateTimeFormat('en-CA',{timeZone:r.timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
      const key=row.id+now;
      if(now.endsWith(r.time) && !shownReminders.has(key)){shownReminders.add(key);toast('Medicine reminder: '+r.label);}
    }
  },30000);

  window.createNewCase=async()=>{
    const title=prompt('Case title');if(!title)return;
    try{const row=await save('case',{title,patient_label:'Unlinked',summary:'',symptoms:'',differential:'',notes:'',evidence:[],timeline:[]});renderCaseList();openCase(row.id);}catch(e){toast(e.message);}
  };
  window.renderCaseList=()=> {
    const el=$('#case-list');if(!el)return;
    el.innerHTML=(cache.case || []).map(row=>button(row.payload.title+' · '+row.state,()=>openCase(row.id),'nav-btn')).join('') || '<p>No cases saved.</p>';
  };
  window.openCase=async id=>{
    const row=record(id);if(!row)return;const c=row.payload;
    $('#case-detail').innerHTML='<h3>'+esc(c.title)+'</h3><p>Clinical workspace for authorized practitioners. AI suggestions require clinician review.</p>'+['patient_label','symptoms','summary','differential','notes'].map(key=>`<label class="portal-field">${esc(key.replace('_',' '))}<textarea id="case-${key}" class="form-input" rows="3">${esc(c[key])}</textarea></label>`).join('')+
      '<div class="portal-actions">'+button('Save notes',()=>saveCase(id))+button('Link patient',()=>shareRecords([id],'patient'))+button('Clinical handoff',()=>shareRecords([id],'handoff'))+
      button(row.state==='closed'?'Reopen case':'Close case',()=>review(id,row.state==='closed'?'open':'closed'))+button('Evidence rail',()=>caseEvidence(id))+
      button('Attach clinical document',()=>attachCaseReport(id))+'</div><h4>Patient timeline & review history</h4><div id="case-history"></div><h4>Clinical attachments</h4><div id="case-attachments"></div>';
    const history=await api(endpoint('item/'+id+'/history'));
    message('case-history','');$('#case-history').innerHTML=(c.timeline || []).map(note=>'<article class="portal-card"><b>'+esc(new Date(note.at*1000).toLocaleString())+'</b><p>'+esc(note.text)+'</p></article>').join('')+history.items.map(h=>'<p>'+esc(new Date(h.created_at*1000).toLocaleString())+' · '+esc(h.action)+'</p>').join('')+'<h4>Attached evidence</h4>'+evidenceCards(c.evidence || []);
    $('#case-attachments').innerHTML=(cache.report || []).filter(r=>r.payload.case_id===id).map(r=>button(r.payload.title,()=>modal(r.payload.title,'<pre>'+esc(JSON.stringify(r.payload.analysis,null,2))+'</pre>'))).join('') || '<p>No attachments.</p>';
  };
  window.saveCase=async id=> {
    const row=record(id);if(!row)return;const payload={...row.payload};
    ['patient_label','symptoms','summary','differential','notes'].forEach(key=>payload[key]=$('#case-'+key).value);
    await save('case',payload,id);renderCaseList();openCase(id);toast('Case saved.');
  };
  window.closeCase=id=>review(id,record(id)?.state==='closed'?'open':'closed');
  async function caseEvidence(id) {
    const row=record(id);const q=prompt('Evidence search topic',row.payload.differential || '');if(!q)return;
    const data=await api('/api/evidence?q='+encodeURIComponent(q));
    modal('Case evidence',data.items.map(item=>'<article class="portal-card"><a target="_blank" rel="noopener noreferrer" href="'+esc(safeUrl(item.url))+'">'+esc(item.title)+'</a>'+button('Attach citation',async()=>{const c=record(id);await save('case',{...c.payload,evidence:[...(c.payload.evidence || []),item]},id);toast('Citation attached.');})+'</article>').join(''));
  }
  async function attachCaseReport(id) {
    const picker=document.createElement('input');picker.type='file';picker.accept='.pdf,.docx,.txt,.png,.jpg,.jpeg,.webp';
    picker.onchange=async()=>{try{const file=picker.files[0];if(!file)return;const form=new FormData();form.append('file',file);const res=await apiFetch('/chat/report',{method:'POST',body:form});const data=await res.json();if(!res.ok)throw new Error(data.detail || 'Upload failed');await api(endpoint('saved-reports/'+data.meta.report_id+'/save'),'POST',{payload:{title:file.name,case_id:id}});await refresh('report');openCase(id);}catch(e){toast(e.message);}};picker.click();
  }

  async function shareRecords(ids,purpose) {
    const email=prompt('Recipient account email');if(!email)return;
    const result=await api(endpoint('invitations'),'POST',{email,record_ids:ids,purpose});
    modal('Invitation created','<p>'+esc(result.message)+'</p><label>Single-use invitation code<textarea class="form-input" readonly>'+esc(result.token)+'</textarea></label><p>Expires '+esc(new Date(result.expires_at*1000).toLocaleString())+'</p>');renderCareLink();
  }
  window.saveCareLink=async event=>{
    event.preventDefault();
    const email=$('#care-email').value.trim();
    try{await save('care_contact',{name:$('#care-name').value.trim(),relationship:$('#care-relationship').value.trim(),email});}catch(e){toast(e.message);return;}
    const choices=[...(cache.diary || []),...(cache.medicine || []),...(cache.report || [])];
    modal('Choose records to share','<p>Only checked records will be visible to '+esc(email)+'.</p>'+choices.map(r=>'<label class="portal-field"><input type="checkbox" data-share-record="'+r.id+'"> '+esc(r.payload.title || r.payload.name || r.payload.symptoms)+'</label>').join('')+button('Create invitation',async()=>{const ids=$$('[data-share-record]:checked').map(el=>el.dataset.shareRecord);const result=await api(endpoint('invitations'),'POST',{email,record_ids:ids,purpose:'family'});modal('Invitation code','<p>No email was sent. Share this code privately.</p><textarea readonly class="form-input">'+esc(result.token)+'</textarea>');renderCareLink();}));
  };
  window.renderCareLink=async()=>{
    const el=$('#care-link-list');if(!el)return;
    if(!ready){el.innerHTML='<p>Sign in and connect portal storage to manage invitations.</p>';return;}
    try{const data=await api(endpoint('invitations'));el.innerHTML='<h4>Care contacts</h4>'+(cache.care_contact || []).map(r=>'<article class="portal-card"><b>'+esc(r.payload.name)+'</b><p>'+esc(r.payload.email)+' · '+esc(r.payload.relationship)+'</p>'+button('Remove contact',()=>remove(r.id))+'</article>').join('')+'<h4>Invitations</h4>'+data.items.map(r=>'<article class="portal-card"><b>'+esc(r.recipient_email)+'</b><p>'+esc(r.purpose)+' · '+(r.revoked?'Revoked':r.accepted_by?'Accepted':'Pending')+'</p>'+(!r.revoked?button('Revoke access',async()=>{await api(endpoint('invitations/'+r.id),'DELETE');renderCareLink();}):'')+'</article>').join('');
      el.insertAdjacentHTML('beforeend',button('Accept an invitation',async()=>{const token=prompt('Invitation code');if(!token)return;await api(endpoint('invitations/accept'),'POST',{token});await hydrate();toast('Invitation accepted.');})+'<h4>Shared with you</h4>'+Object.values(cache).flat().filter(r=>r.owner_id!==currentUser?.id && ['diary','medicine','report','case'].includes(r.kind)).map(r=>button(r.payload.title || r.payload.name || r.payload.symptoms || 'Shared record',()=>modal('Shared '+r.kind,'<pre>'+esc(JSON.stringify(r.payload,null,2))+'</pre>'))).join(''));
    }catch(e){message('care-link-list',e.message);}
  };

  window.saveResearchTopic=async()=>{
    try{await save('research_topic',{topic:$('#research-topic-input').value.trim()});$('#research-topic-input').value='';renderResearchTopics();}catch(e){toast(e.message);}
  };
  window.removeResearchTopic=async id=>{await remove(id);renderResearchTopics();};
  window.renderResearchTopics=()=> {
    const el=$('#research-topic-list');if(!el)return;
    el.innerHTML=(cache.research_topic || []).map(row=>'<article class="portal-card"><b>'+esc(row.payload.topic)+'</b><p>Last checked: '+(row.payload.last_checked?esc(new Date(row.payload.last_checked*1000).toLocaleString()):'Not yet checked')+'</p>'+button('Check latest literature',async()=>{const data=await api(endpoint('research/'+row.id+'/refresh'),'POST');await refresh('research_topic');renderResearchTopics();modal(data.new_items.length+' new citations',evidenceCards(data.items));})+button('Remove',()=>remove(row.id))+'</article>').join('') || '<p>No saved topics. Literature alerts update when you check a topic.</p>';
    el.insertAdjacentHTML('beforeend','<h4>Evidence bookmarks</h4>'+evidenceCards((cache.bookmark || []).map(r=>({...r.payload,id:r.id}))));
  };
  function evidenceCards(items) {return items.map(item=>'<article class="portal-card"><a href="'+esc(safeUrl(item.url))+'" target="_blank" rel="noopener noreferrer">'+esc(item.title)+'</a><p>'+esc(item.meta || item.notes || '')+'</p>'+button(item.id?'Remove bookmark':'Bookmark',async()=>{if(item.id)await remove(item.id);else await save('bookmark',{title:item.title,url:item.url,source:'PubMed'});renderResearchTopics();})+'</article>').join('') || '<p>No matching citations.</p>';}
  window.searchEvidenceLiterature=async()=>{try{const data=await api('/api/evidence?q='+encodeURIComponent($('#evidence-search-input').value.trim()));$('#evidence-results-container').innerHTML=evidenceCards(data.items || []);}catch(e){message('evidence-results-container',e.message);}};

  window.saveTrustContent=async event=>{
    event.preventDefault();const slug=prompt('Page slug (for example privacy, terms, about, contact, evidence-policy, community-rules)');if(!slug)return;
    try{await save('trust',{title:$('#trust-content-title').value.trim(),type:$('#trust-content-type').value,body:$('#trust-content-body').value.trim(),slug,version:new Date().toISOString().slice(0,10)});event.target.reset();renderTrustAdmin();}catch(e){toast(e.message);}
  };
  window.renderTrustAdmin=()=>{
    if(!staff)return;
    const list=(kind,actionsHtml)=> (cache[kind] || []).map(row=>'<article class="portal-card"><b>'+esc(row.payload.title || row.payload.npi || row.payload.topic)+'</b><p>'+esc(row.state)+'</p><p>'+esc(row.payload.reason || row.payload.body || row.payload.review_note || '')+'</p>'+actionsHtml(row)+'</article>').join('') || '<p>No items.</p>';
    if($('#trust-content-list'))$('#trust-content-list').innerHTML=list('trust',r=>button('Publish approved content',()=>review(r.id,'approved'))+button('Hide',()=>review(r.id,'hidden')));
    if($('#review-queue-list'))$('#review-queue-list').innerHTML=list('review',r=>button('Resolve',()=>review(r.id,'resolved'))+button('Reject',()=>review(r.id,'rejected')));
    if($('#verification-queue-list'))$('#verification-queue-list').innerHTML=list('verification',r=>button('NPI lookup',()=>verifyQueuedProvider(r.id))+button('Review result',()=>modal('Registry result','<pre>'+esc(JSON.stringify(r.payload.result || {},null,2))+'</pre>'))+button('Approve after review',()=>review(r.id,'approved')));
    $('#admin-review-count').textContent=(cache.review || []).filter(r=>r.state==='pending').length;
    $('#admin-verification-count').textContent=(cache.verification || []).filter(r=>r.state==='pending').length;
    api(endpoint('admin/summary')).then(data=>{$('#admin-analytics-count').textContent=(data.analytics || []).reduce((sum,r)=>sum+r.count,0);}).catch(()=>{});
  };
  window.addReviewItem=async()=>{const title=$('#review-item-title').value;try{await save('review',{title,reason:title});$('#review-item-title').value='';renderTrustAdmin();}catch(e){toast(e.message);}};
  window.approveReview=id=>review(id,'resolved');
  window.queueProviderVerification=async()=>{try{await save('verification',{npi:$('#verification-npi').value.trim()});renderTrustAdmin();}catch(e){toast(e.message);}};
  window.verifyQueuedProvider=async id=>{await api(endpoint('verification/'+id+'/lookup'),'POST');await refresh('verification');renderTrustAdmin();};
  function showVerificationHistory(){modal('Saved NPI checks',(cache.verification || []).map(r=>'<article class="portal-card"><b>NPI '+esc(r.payload.npi)+'</b><p>'+esc(r.state)+' · '+esc(new Date(r.updated_at*1000).toLocaleString())+'</p><pre>'+esc(JSON.stringify(r.payload.result || {},null,2))+'</pre><p>'+esc(r.payload.review_note)+'</p></article>').join('') || '<p>No saved registry checks.</p>');}
  window.recordPrivacySafeEvent=type=>{
    if(!currentUser || !ready)return;
    const mapping={community_post_submitted:'community_submitted',research_topic_saved:'research_refreshed'};
    if(mapping[type])api(endpoint('analytics'),'POST',{payload:{event:mapping[type]}}).catch(()=>{});
  };
  window.addCommunityPost=async event=>{event.preventDefault();try{await save('community',{topic:$('#community-topic').value.trim(),body:$('#community-body').value.trim()});event.target.reset();renderCommunity();}catch(e){toast(e.message);}};
  window.renderCommunity=()=>{
    const el=$('#community-post-list');if(!el)return;
    const filter=$('#community-filter')?.value.toLowerCase() || '';
    el.innerHTML=(cache.community || []).filter(r=>r.payload.topic.toLowerCase().includes(filter)).map(row=>'<article class="portal-card"><h4>'+esc(row.payload.topic)+'</h4><small>'+esc(row.state)+'</small><p>'+esc(row.payload.body)+'</p>'+button('Report',()=>reportCommunityPost(row.id))+
      (['admin','moderator'].includes(staff)?button('Approve',()=>review(row.id,'approved'))+button('Hide',()=>review(row.id,'hidden')):'')+
      (row.owner_id===currentUser?.id && ['hidden','rejected'].includes(row.state)?button('Appeal',async()=>{const reason=prompt('Reason for appeal');if(reason)await api(endpoint('item/'+row.id+'/appeal'),'POST',{payload:{reason}});}):'')+'</article>').join('') || '<p>No approved discussions or submissions of your own match this topic.</p>';
  };
  window.reportCommunityPost=async id=>{const reason=prompt('Why are you reporting this post?');if(!reason)return;await save('review',{title:'Community report',reason,target_id:id,target_type:'community'});toast('Report saved for moderator review.');};
  window.moderateCommunityPost=id=>review(id,'hidden');
  window.reportConsultationError=async()=>{const reason=prompt('Describe the incorrect or harmful answer. Avoid unnecessary personal details.');if(!reason)return;try{await api(endpoint('feedback'),'POST',{payload:{reason,session_id:consultSessionId,target_type:'consultation'}});await refresh('review');toast('Error report saved for review.');}catch(e){toast(e.message);}};

  window.renderAssessment=()=>{message('assessment-prompt','Student assessment is pending the client’s approved syllabus, question bank, explanations and grading rules.');message('assessment-options','');message('assessment-progress','No assessment is active.');if($('#assessment-feedback'))$('#assessment-feedback').style.display='none';};
  window.answerAssessment=window.nextAssessmentQuestion=window.launchSocraticPracticeCase=()=>toast('Student assessment and preparation are awaiting client-approved content.');
  window.loadAssessmentStats=()=>({correct:0,attempted:0});
  window.openClinicalToolsModal=type=>{if(type==='cme')return toast('CME and accreditation requirements are client-held.');switchAppPage('page-cases');toast('Select or create a case to save clinical notes.');};
  window.saveClinicalTool=()=>toast('Clinical notes are saved inside the case workspace.');
  window.updateAssessmentProgress=()=>message('assessment-progress','Awaiting client-approved content.');
  window.calculateBmi=()=>{
    const weight=Number($('#bmi-weight').value),cm=Number($('#bmi-height').value);
    if(!Number.isFinite(weight) || !Number.isFinite(cm) || weight<=0 || cm<30 || cm>300 || weight>700){message('bmi-score-out','Enter valid positive weight and height.');return;}
    const bmi=weight/(cm/100)**2;
    $('#bmi-score-out').innerHTML='BMI: <b>'+bmi.toFixed(1)+'</b>. Adult screening calculation; interpretation requires clinical context. <a href="https://www.cdc.gov/bmi/about/index.html" target="_blank" rel="noopener noreferrer">CDC method</a>';
  };

  window.exportAccountData=async()=>{try{const data=await api(endpoint('export'));download('clinicalbeat-account-export.json',data);toast('Server account data exported.');}catch(e){toast(e.message);}};
  window.openDeleteAccountModal=()=>modal('Delete account','<p>This deletes your active account records and signs you out. Export your data first.</p><label class="portal-field">Current password<input id="delete-password" type="password" autocomplete="current-password" class="form-input"></label><label class="portal-field">Type DELETE MY ACCOUNT<input id="delete-confirmation" class="form-input"></label>'+button('Permanently delete my account',async()=>{await api(endpoint('account'),'DELETE',{password:$('#delete-password').value,confirmation:$('#delete-confirmation').value});clearBrowserData();closeLegalModal();logoutUser();toast('Account deleted.');}));
  function clearBrowserData(){for(const key of Object.keys(localStorage))if(key.startsWith('cb_') || key==='cbt')localStorage.removeItem(key);sessionStorage.removeItem('cb_chat');cache={};}
  window.deleteLocalAccountData=()=>{if(confirm('Clear ClinicalBeat data from this browser? Server records remain until account deletion.')){clearBrowserData();logoutUser();closeLegalModal();}};
  async function preferences() {
    const row=(cache.preferences || [])[0];const value=row?.payload || {};
    modal('Privacy & preferences',['analytics','reminders','sharing'].map(key=>'<label class="portal-field"><input type="checkbox" id="pref-'+key+'" '+(value[key]?'checked':'')+'> '+esc(key)+'</label>').join('')+'<p>Analytics are aggregate event counts only. Reminders work while this app is open. Sharing always requires selecting records and creating an invitation.</p>'+button('Save preferences',async()=>{await save('preferences',Object.fromEntries(['analytics','reminders','sharing'].map(k=>[k,$('#pref-'+k).checked])),row?.id);closeLegalModal();toast('Preferences saved.');})+button('Clear this browser only',()=>deleteLocalAccountData()));
  }
  window.saveNotificationPreference=async enabled=>{const row=(cache.preferences || [])[0];await save('preferences',{...(row?.payload || {}),reminders:enabled},row?.id);};
  window.openLegalModal=type=>{if(type==='preferences'){preferences().catch(e=>toast(e.message));return;}showPublicPage({safety:'ai-transparency',support:'contact'}[type] || type);};
  function renderSavedReports() {
    const el=$('#saved-report-list');if(!el)return;
    el.innerHTML=(cache.report || []).map(r=>'<article class="portal-card"><b>'+esc(r.payload.title)+'</b>'+button('View',()=>modal(r.payload.title,'<pre>'+esc(JSON.stringify(r.payload.analysis,null,2))+'</pre>'))+button('Export JSON',()=>download('health-report.json',r.payload))+button('Delete',()=>remove(r.id))+'</article>').join('') || '<p>No reports saved to portal storage.</p>';
  }

  async function showDrug(name) {
    openPublic('Medicine & brand details','<p>Loading source information…</p>','drug/'+encodeURIComponent(name));
    try {const data=await api('/api/knowledge/drug?name='+encodeURIComponent(name));const label=data.label;
      $('#public-content').innerHTML='<h2>'+esc(name)+'</h2><p>'+esc(label.error || (!label.found?'No matching label was retrieved.':label.warnings))+'</p>'+ (label.found?'<p><b>Generic:</b> '+esc(label.generic_name)+'</p><p><b>Brand:</b> '+esc(label.brand_name)+'</p><p>'+esc(label.boxed_warning || 'No boxed warning field was returned. Review the complete product label.')+'</p>':'')+'<h3>RxNorm concepts</h3>'+data.concepts.map(c=>'<p>'+esc(c.name)+' · '+esc(c.rxcui)+'</p>').join('')+'<h3>Sources</h3>'+data.sources.map(s=>'<p><a target="_blank" rel="noopener noreferrer" href="'+esc(safeUrl(s.url))+'">'+esc(s.title)+'</a></p>').join('');
    }catch(e){message('public-content',e.message);}
  }
  function openPublic(title,body,route) {
    $('#public-dialog-title').textContent=title;$('#public-content').innerHTML=body;
    const dialog=$('#public-dialog');if(!dialog.open)dialog.showModal();
    if(route)history.replaceState(null,'','#library/'+route);
  }
  async function showPublicPage(slug) {
    openPublic(slug.replaceAll('-',' '),'<p>Loading published content…</p>','page/'+slug);
    try{const data=await api('/api/knowledge/pages/'+encodeURIComponent(slug));$('#public-content').innerHTML='<h2>'+esc(data.title)+'</h2><p class="portal-prose">'+esc(data.body)+'</p><p>Version '+esc(data.version)+' · updated '+esc(new Date(data.updated_at*1000).toLocaleDateString())+'</p>';}catch(e){message('public-content',e.message.includes('pending')?'Client-approved content for this page is pending.':e.message);}
  }
  async function showCondition(name) {
    openPublic(name,'<p>Loading source information…</p>','condition/'+encodeURIComponent(name));
    try{const data=await api('/api/knowledge/condition?name='+encodeURIComponent(name));$('#public-content').innerHTML='<h2>'+esc(name)+'</h2><p>'+esc(data.notice)+'</p>'+(data.overview.items || []).map(item=>'<article class="portal-card"><h3>'+esc(item.title)+'</h3><p class="portal-prose">'+esc(item.summary)+'</p><a href="'+esc(safeUrl(item.url))+'" target="_blank" rel="noopener noreferrer">Read source</a></article>').join('');if(!data.overview.items?.length)$('#public-content').insertAdjacentHTML('beforeend','<p>No connected source returned details for this condition.</p>');}catch(e){message('public-content',e.message);}
  }
  async function library(query='') {
    openPublic('Open Knowledge Library','<label class="portal-field">Search conditions<input id="library-query" class="form-input" value="'+esc(query)+'"></label><div id="library-results"></div>','conditions');
    let sequence=0;
    const search=async()=>{const current=++sequence;try{const data=await api('/api/knowledge/conditions?q='+encodeURIComponent($('#library-query').value));if(current!==sequence)return;$('#library-results').innerHTML='<p>'+data.total+' conditions</p>'+data.items.map(name=>button(name,()=>showCondition(name),'nav-btn')).join('');}catch(e){message('library-results',e.message);}};
    $('#library-query').oninput=search;await search();
  }
  window.findBrandDrug=()=>{const name=$('#brand-finder-input').value.trim();if(name)showDrug(name);};
  window.searchSavedResearch=topic=>{$('#evidence-search-input').value=topic;searchEvidenceLiterature();};
  window.runGlobalSearch=async event=>{
    event.preventDefault();const q=$('#global-search-input').value.trim();
    try{const data=await api('/api/knowledge/search?q='+encodeURIComponent(q));$('#global-search-results').innerHTML=data.items.map(item=>button(item.title+' · '+(item.public?'Public':'Your account'),()=>{closeGlobalSearch();if(item.type==='condition')return showCondition(item.title);if(item.type==='page')return showPublicPage(item.slug);if(item.type==='case'){switchAppPage('page-cases');return openCase(item.id);}switchAppPage({diary:'page-diary',medicine:'page-medicines',research_topic:'page-evidence',bookmark:'page-evidence'}[item.type]);},'nav-btn')).join('') || '<p>No matching results you can access.</p>';}catch(e){message('global-search-results',e.message);}
  };
  function tour() {
    const steps=currentUser?[
      ['Your workspace','Navigation shows the tools available to your account.'],['AI Consultation','Describe symptoms, answer follow-up questions, and review your assessment. Voice dictation inserts text for you to review.'],['Your records','Diary entries, medicines and reports save to your account. Use Care Link to share selected records.'],['Privacy','Profile contains export, consent preferences, error reports and account deletion.']]:[
      ['Welcome','Browse the Open Knowledge Library and public source pages without signing in.'],['Choose your account','Patient, Doctor and Student accounts have different tools. One email belongs to one registered role.'],['Consultations','The first two consultations are free. Student assessments, institution features and billing policies await client content.']];
    let index=0;const draw=()=>modal('Product tour · '+(index+1)+' / '+steps.length,'<h3>'+steps[index][0]+'</h3><p>'+steps[index][1]+'</p>'+button(index===steps.length-1?'Finish':'Next',()=>{if(++index===steps.length)closeLegalModal();else draw();}));draw();
  }
  document.addEventListener('DOMContentLoaded',()=>{
    const style=document.createElement('style');style.textContent='.portal-card{padding:16px;margin:12px 0;border:1px solid var(--l);border-radius:12px}.portal-field{display:block;margin:12px 0}.portal-actions{display:flex;gap:8px;flex-wrap:wrap}.portal-prose,pre{white-space:pre-wrap;overflow-wrap:anywhere}#public-dialog{width:min(900px,95vw);max-height:90vh;margin:auto;padding:24px;border:1px solid var(--l);border-radius:16px;background:var(--sf);color:var(--ink)}#public-dialog::backdrop{background:#0009}.portal-nav{display:flex;gap:8px;flex-wrap:wrap;padding:12px}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid var(--p);outline-offset:3px}.portal-card .bt{min-height:40px}@media(max-width:640px){.app-topbar{height:auto;min-height:64px;gap:8px;padding:10px 12px;flex-wrap:wrap}.app-topbar>div:first-child{min-width:0;flex:1}.page-title-box{min-width:0}.page-title-box h2{font-size:16px}.page-title-box span{display:none}.topbar-right{gap:6px;flex-shrink:0}#topbar-role-badge-container{display:none}.portal-card{padding:12px}#case-detail>div{grid-template-columns:1fr!important}#public-dialog{padding:16px}input,textarea,select{max-width:100%}}';document.head.append(style);
    document.body.insertAdjacentHTML('beforeend','<dialog id="public-dialog" aria-labelledby="public-dialog-title"><div class="portal-actions"><h2 id="public-dialog-title"></h2><button id="close-public-dialog" class="bt o">Close</button></div><div id="public-content"></div></dialog>');
    $('#close-public-dialog').onclick=()=>{$('#public-dialog').close();history.replaceState(null,'',location.pathname+location.search);};
    $('#page-profile').insertAdjacentHTML('beforeend','<div class="portal-actions">'+button('Product tour',tour)+button('Privacy preferences',preferences)+button('Export account data',()=>exportAccountData())+button('My review requests',()=>modal('Review requests',(cache.review || []).map(r=>'<article class="portal-card"><b>'+esc(r.payload.title)+'</b><p>'+esc(r.state)+' · '+esc(r.payload.resolution || 'Awaiting review')+'</p></article>').join('') || '<p>No reports submitted.</p>'))+'</div>');
    $('#edit-profile-password')?.insertAdjacentHTML('afterend','<label class="portal-field">Current password (required for password change)<input type="password" id="edit-profile-current-password" class="form-input" autocomplete="current-password"></label>');
    $('#page-reports').insertAdjacentHTML('beforeend','<section class="portal-card"><h3>Saved health reports</h3><div class="portal-actions">'+button('Save the latest uploaded report',async()=>{if(!latestReport?.data?.meta?.report_id)throw new Error('Upload a report first.');await api(endpoint('saved-reports/'+latestReport.data.meta.report_id+'/save'),'POST',{payload:{title:latestReport.fileName || 'Health report'}});await refresh('report');renderSavedReports();})+'</div><div id="saved-report-list"></div></section>');
    $('#page-places').insertAdjacentHTML('beforeend','<section class="portal-card"><h3>Saved facilities</h3><div id="saved-facilities"></div></section>');
    $('#page-npi').insertAdjacentHTML('beforeend','<section class="portal-card"><h3>Practitioner review & lookup history</h3>'+button('Submit NPI for review',async()=>{const npi=prompt('Your 10-digit NPI');if(!npi)return;const r=await save('verification',{npi});await api(endpoint('verification/'+r.id+'/lookup'),'POST');await refresh('verification');showVerificationHistory();})+button('View saved registry checks',()=>showVerificationHistory())+'</section>');
    $('#qsofa-score-out')?.insertAdjacentHTML('afterend','<p><a href="https://doi.org/10.1001/jama.2016.0287" target="_blank" rel="noopener noreferrer">qSOFA source: Sepsis-3</a>. For adults with suspected infection; not a standalone diagnosis.</p>');
    $('#community-post-list')?.insertAdjacentHTML('beforebegin','<label class="portal-field">Filter topics<input id="community-filter" class="form-input"></label>');
    if($('#community-filter'))$('#community-filter').oninput=renderCommunity;
    $('#ts').setAttribute('role','status');$('#ts').setAttribute('aria-live','polite');
    // Label previously placeholder-only controls for keyboard/screen-reader users.
    $$('input,textarea,select').forEach(el=>{if(!el.getAttribute('aria-label') && !el.labels?.length)el.setAttribute('aria-label',el.placeholder || el.id.replaceAll('-',' ') || 'Input');});
    document.addEventListener('keydown',event=>{
      if(event.key==='Escape'){closeLegalModal();closeGlobalSearch();}
      if(event.key==='Tab'){
        const open=$$('[role="dialog"][aria-modal="true"]').find(el=>getComputedStyle(el).display!=='none');
        if(!open)return;const items=[...open.querySelectorAll('button,a[href],input,select,textarea,[tabindex="0"]')].filter(el=>!el.disabled && el.getClientRects().length);
        if(!items.length)return;const first=items[0],last=items[items.length-1];
        if(event.shiftKey && document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey && document.activeElement===last){event.preventDefault();first.focus();}
      }
    });
    const parts=location.hash.slice(1).split('/');
    if(parts[0]==='library'){const name=decodeURIComponent(parts.slice(2).join('/'));if(parts[1]==='condition')showCondition(name);else if(parts[1]==='drug')showDrug(name);else if(parts[1]==='page')showPublicPage(name);else library();}
  });
})();
