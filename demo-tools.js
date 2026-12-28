// Static walkthroughs use only the two existing fictional encounters and local examples.
const DemoTools = (() => {
  const cases = EncounterStudio.samples;
  const pages = new Map();
  const container = document.getElementById('page-home').parentElement;
  const byId = id => document.getElementById(id);
  const esc = text => String(text ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const all = ['patient','doctor','student'];
  let state, root, actions;
  function reset() {
    const language=DialoguePicker.restore();
    state = {language,interviews:{},logs:[],tasks:[],notes:{},saved:{},reviews:['Citation check'],verified:false,visits:0};
    for (const {element} of pages.values()) element.replaceChildren();
  }
  function register(name, title, description, view, roles=all) {
    const element = document.createElement('div');
    element.id = 'page-'+name;
    element.className = 'app-page cb-tool';
    container.append(element);
    pages.set(element.id,{title,description,view,element});
    for (const role of roles) {
      if (!ROLE_PERMISSIONS[role].includes(element.id)) ROLE_PERMISSIONS[role].push(element.id);
    }
  }
  const patient = (...args) => register(...args,['patient']);
  const student = (...args) => register(...args,['student']);
  const doctor = (...args) => register(...args,['doctor']);
  function render(id) {
    if (root && root.id!==id) root.replaceChildren();
    const page = pages.get(id);
    if (!page) return;
    root = page.element;
    state.visits++;
    actions = [];
    root.innerHTML = `<div class="cb-intro"><small>ClinicalBeat · Demo</small>
      <h2>${page.title}</h2><p>${page.description}</p></div>
      ${page.view()}<div class="cb-feedback" role="status"></div>`;
    if (id==='page-tours') byId('cb-start-language').selectedIndex=state.language;
    if (id==='page-access') byId('cb-language').selectedIndex=state.language||0;
    root.onclick = event => {
      const btn = event.target.closest('[data-run]');
      if (btn) actions[btn.dataset.run](btn);
    };
    root.querySelectorAll('[data-filter]').forEach(field => {
      field.oninput = () => {
        const rows = root.querySelectorAll('[data-match]');
        let count = 0;
        for (const row of rows) {
          row.hidden = !row.dataset.match.toLowerCase().includes(field.value.trim().toLowerCase());
          if (!row.hidden) count++;
        }
        root.querySelector('.cb-empty').hidden = count>0;
      };
    });
    return [page.title,'Synthetic examples · Changes last until you leave this demo'];
  }
  const feedback = text => { root.querySelector('.cb-feedback').textContent = text; };
  const redraw = () => render(root.id);
  const button = (label,fn,primary=false) => `<button type="button" class="cb-action ${primary?'primary':''}" data-run="${actions.push(fn)-1}">${label}</button>`;
  const go = (label,page) => button(label,()=>switchAppPage('page-'+page));
  const grid = (...items) => `<div class="cb-grid">${items.join('')}</div>`;
  const card = (title,body,controls='',key='') => `<article ${key?'data-match="'+esc(key)+'"':''}><h3>${title}</h3>${body}${controls?'<div class="cb-actions">'+controls+'</div>':''}</article>`;
  const filter = label => `<label class="cb-filter">${label}<input type="search" data-filter placeholder="Start typing to filter"></label><p class="cb-empty" hidden>No matches. Try a different search.</p>`;
  const field = (id,title,choices) => `<label>${title}<select id="${id}">${choices.map(c=>`<option>${c}</option>`).join('')}</select></label>`;
  const check = (key,label) => `<label class="cb-check"><input type="checkbox" data-pref="${key}" ${state.saved[key]?'checked':''}>${label}</label>`;
  container.addEventListener('change',event=>{
    const key = event.target.dataset.pref;
    if (key) state.saved[key]=event.target.checked;
  });
  const studio = (label,page='AI Consult',index=0) => button(label,()=>{
    const role=currentUser.role;
    EncounterStudio.open(role[0].toUpperCase()+role.slice(1),page,index);
  },true);
  const study = i => `<p><a href="${DemoStore.studies[i].url}" target="_blank" rel="noopener">Study · ${DemoStore.studies[i].title} ↗</a></p>`;
  const cite = c => `<a href="${c.source.url}" target="_blank" rel="noopener">${esc(c.source.publisher)} · ${esc(c.source.id)} ↗</a>`;
  const textFile = (name,content) => {
    const anchor=document.createElement('a');
    anchor.download=name;
    anchor.href=URL.createObjectURL(new Blob([content],{type:'text/plain'}));
    anchor.click();
    setTimeout(()=>URL.revokeObjectURL(anchor.href),1000);
  };
  const people = [
    ['Anika Rao','Cardiology','2 km','4.8','Clear explanations and time for questions.','09:30'],
    ['Ravi Iyer','General medicine','3 km','4.7','The follow-up was easy to arrange.','11:00'],
    ['Sara Khan','Paediatrics','5 km','4.9','Patient and friendly throughout our visit.','15:30']
  ];
  patient('patient-tools','Find a doctor','Search by name or specialty. Distances and reviews are examples.',()=>
    filter('Search near me')+
    (state.booking && state.booking.status!=='Cancelled'?card('Your preview appointment',esc(state.booking.doctor_name+' · '+state.booking.date+' · '+state.booking.time_slot),button('Cancel preview',()=>{DemoStore.cancel(state.booking.id);state.booking=null;redraw();})+go('All visits','appointments')):'')+
    grid(...people.map(([name,spec,km,rating,review,time])=>card(
      `<span class="cb-initial">${name.split(' ').map(w=>w[0]).join('')}</span>Dr. ${name}`,
      `<p>${spec}</p><p>${km} away · ${rating} / 5</p><details><summary>Profile & review</summary><p>ClinicalBeat Demo Clinic · ${spec}</p><q>${review}</q></details>`,
      button('Preview visit · '+time,()=>{state.booking=DemoStore.book({doctor_name:'Dr. '+name,date:'Tomorrow',time_slot:time,reason:'Preview visit'});redraw();},true),name+' '+spec+' '+km+' '+rating))));
  patient('triage','Triage & red flags','Explore a fictional intake. Never use this demo to assess real symptoms.',()=>
    grid(...cases.map((c,i)=>card(c.complaint,`<p>${c.history}</p>`,studio('View triage','Triage',i))),card('Urgent support','For an emergency, contact local emergency services immediately.',go('Emergency help','emergency'))));
  patient('emergency','Emergency help','For immediate danger, call your local emergency number now.',()=>
    card('Get help now','This preview cannot contact emergency services, send your location or monitor messages. Do not wait for a chat response.'));
  doctor('doctor-tools','Command centre','Pick up a sample encounter or start a new draft.',()=>
    grid(...cases.map((c,i)=>card(c.name,`<small>${c.id}</small><p>${c.complaint}</p>`,studio('Review encounter','AI Consult',i))),
      card('New case','Start with a fictional patient. Drafts stay in the encounter window.',studio('Open encounters','Encounters')+go('Case list','cases')),
      card('Practice','Prepare a template or hand over a case.',go('Templates','templates')+go('Patient link','handoff'))));
  function inlineScore() {
    const criteria=[...document.querySelectorAll('#page-calculators input[id^=curb-]')];
    const checks=criteria.map(input=>check(input.id,esc(input.parentElement.textContent.trim()))).join('');
    return card('Inline calculator','<details><summary>CURB-65 · Practice mode</summary>'+checks+
      button('Calculate sample score',btn=>{
        btn.nextElementSibling.textContent='Sample score · '+criteria.filter(input=>state.saved[input.id]).length+' / '+criteria.length;
      })+'<p role="status"></p></details>',go('All calculators','calculators'));
  }
  doctor('rounds','Case workspace','Explore assessments, reports, evidence and the timeline with synthetic records.',()=>
    grid(...cases.map((c,i)=>card(c.name,`<p>${c.history}</p><p>${c.documents.join(' · ')}</p>${cite(c)}`,
      studio('Differentials','Differential',i)+studio('Treatment plan','Assessment & Plan',i)+button('Notes',()=>{state.noteCase=i;switchAppPage('page-notes');}))),
      card('Case tools','Explore a report, calculate a score or prepare a patient handoff.',go('Reports','reports')+go('Scales','scales')+go('Share','handoff')),inlineScore()));
  doctor('handoff','Patient link','Preview a handoff without sharing any personal information.',()=>{
    const url=new URL('index.html?demo=patient&view=link',location.href);
    return card('Care Link invitation',`<p>This link opens the synthetic patient profile in a new tab. It grants no record access.</p><a href="${esc(url)}" target="_blank" rel="noopener">Open sample invitation ↗</a>`,
      button('Copy demo link',async()=>{try{await navigator.clipboard.writeText(url.href); feedback('Demo link copied.');}catch{feedback(url.href);}}));
  });
  function noteEditor(key,initial='') {
    return `<label>Practice notes · fictional examples only<textarea id="cb-draft" rows="6" maxlength="2000">${esc(state.notes[key]??initial)}</textarea></label>`+
      button('Keep in this demo',()=>{state.notes[key]=byId('cb-draft').value;feedback('Saved for this demo session.');},true);
  }
  const noteKey = ()=> 'soap-'+(state.noteCase||0);
  doctor('notes','Progress notes','Draft a SOAP note for your selected sample encounter.',()=>{
    const c=cases[state.noteCase||0];
    return card(c.name,noteEditor(noteKey(),'Subjective\n'+c.history+'\nObjective\n'+c.vitals+'\nAssessment\n\nPlan\n'),
      button('Export draft',()=>textFile('demo-note.txt','Synthetic demo ? '+c.name+'\n'+byId('cb-draft').value))+go('Templates','templates')+go('Change encounter','rounds'));
  });
  doctor('templates','Clinical templates','Customize a reusable draft for the sample patient.',()=>card('Follow-up',noteEditor('template','Changes since last visit\n\nFindings\n\nNext review'),
    button('Start new note with template',()=>{state.notes.template=byId('cb-draft').value;state.notes[noteKey()]=state.notes.template;switchAppPage('page-notes');})));
  doctor('cme','CME log','Record sample activities. No credits are awarded.',()=>
    card('Learning activities',field('cb-course','Activity',['Evidence review','Case conference','Peer discussion'])+
      state.logs.map(item=>`<p>${esc(item)} · 30 minutes</p>`).join(''),button('Log activity',()=>{state.logs.push(byId('cb-course').value);redraw();})+button('Export log',()=>textFile('demo-cme.txt',state.logs.join('\n')))));

  const languageNames=DialoguePicker.languages.map(item=>item.label);
  const prompts=[
    ['I have a fever and a cough.','I have chest pain.'],
    ['मुझे बुखार और खांसी है।','मेरे सीने में दर्द है।'],
    ['నాకు జ్వరం, దగ్గు ఉన్నాయి.','నాకు ఛాతీలో నొప్పి ఉంది.'],
    ['Tengo fiebre y tos.','Me duele el pecho.'],
    ['У меня жар и кашель.','У меня болит грудь.'],
    ['Дене табым көтөрүлүп, жөтөлүп жатам.','Көкүрөгүм ооруп жатат.'],
    ['لدي حمى وسعال.','أشعر بألم في الصدر.']
  ];
  const topics=['Respiratory','Cardiology'];
  // Two scripted histories. Only the dialogue and its debrief change language.
  const interviews=[
    ['How long?','What else?','Three days.','Thirty minutes.','I feel breathless when I walk.','I feel sweaty and sick.','Which duration did I report?','Correct','Review the history'],
    ['कब से?','और क्या महसूस होता है?','तीन दिन से।','तीस मिनट से।','चलने पर सांस फूलती है।','पसीना आ रहा है और मतली हो रही है।','मैंने कितनी अवधि बताई?','सही','इतिहास फिर से देखें'],
    ['ఎప్పటి నుంచి?','ఇంకా ఏమి అనిపిస్తోంది?','మూడు రోజుల నుంచి.','ముప్పై నిమిషాల నుంచి.','నడిస్తే ఊపిరి అందడం లేదు.','చెమటలు పడుతున్నాయి, వికారంగా ఉంది.','ఎంత సమయం అని చెప్పాను?','సరైనది','చరిత్రను మళ్ళీ చూడండి'],
    ['¿Desde cuándo?','¿Algo más?','Tres días.','Treinta minutos.','Me falta el aire al caminar.','Tengo sudor y náuseas.','¿Qué duración mencioné?','Correcto','Repasa la historia'],
    ['Как давно?','Что ещё?','Три дня.','Тридцать минут.','При ходьбе мне не хватает воздуха.','Я потею, меня тошнит.','Какую длительность я назвал?','Верно','Повторите историю'],
    ['Качантан бери?','Дагы эмне?','Үч күн.','Отуз мүнөт.','Басканда демим кысылат.','Тердеп, жүрөгүм айланат.','Канча убакыт деп айттым?','Туура','Тарыхты караңыз'],
    ['منذ متى؟','ماذا تشعر أيضًا؟','ثلاثة أيام.','ثلاثون دقيقة.','أشعر بضيق في التنفس عند المشي.','أتعرق وأشعر بالغثيان.','ما المدة التي ذكرتها؟','صحيح','راجع القصة']
  ];
  function startInterview(i) {
    state.sim=i;
    state.case=i;
    redraw();
  }
  function interview(i) {
    const lang=state.language||0, text=interviews[lang];
    const run=state.interviews[i]??={asked:[]};
    const ask=n=>button(text[n],()=>{run.asked.push(n);redraw();});
    const answers=run.asked.map(n=>`<strong>${text[n]}</strong><blockquote>${text[2+n*2+i]}</blockquote>`).join('');
    const choices=[0,1].map(j=>button(text[2+j],()=>{run.score=Number(i===j);redraw();})).join(' ');
    const end=run.score===undefined?`<p>${text[6]}</p>${choices}`:
      `<p>${run.score?text[7]:text[8]} · ${run.score}/1</p><p>${text[2+i]}</p>`;
    return card(cases[i].name,`<div dir="${lang===6?'rtl':'ltr'}" lang="${['en','hi','te','es','ru','ky','ar'][lang]}" class="cb-dialogue">
      <blockquote>${prompts[lang][i]}</blockquote>${answers}
      ${run.asked.length===2?end:[0,1].filter(n=>!run.asked.includes(n)).map(ask).join(' ')}
      </div>`,button('Restart',()=>{delete state.interviews[i];redraw();})+
      button('Back to cases',()=>{delete state.sim;redraw();})+studio('Clinical reasoning','AI Consult',i)+go('Logbook','portfolio'));
  }
  student('student-tools','Virtual patients','Browse cases by disease or topic. Choose a dialogue language in the top bar.',()=>{
    if (state.sim!==undefined) return interview(state.sim);
    return filter('Case library')+grid(...cases.map((c,i)=>card(c.name,`<small>${topics[i]} · ${c.id}</small>
      <blockquote dir="auto">${prompts[state.language||0][i]}</blockquote><p>${c.history}</p>`,
      button('Start simulator',()=>startInterview(i),true)+button('Debrief & score',()=>{state.case=i;switchAppPage('page-revision');}),topics[i]+' '+c.complaint+' '+c.items[0].condition)))+
      go('Change language','access')+go('Case portfolio','portfolio');
  });
  student('tutor','AI tutor','Choose a level to explore the reasoning behind a fictional response.',()=>
    grid(...cases.map((c,i)=>card(c.complaint,`<p>${c.question}</p><details><summary>Plain language</summary>${c.education}</details>
      <details><summary>Clinical reasoning</summary>${c.assessment}</details>${cite(c)}${study(i)}`,studio('Open case chat','AI Consult',i)+go('Related reading','digest')))));
  function quiz(mock) {
    const i=state.case||0,c=cases[i];
    const answered = state.answers?.[i] !== undefined;
    const score = (state.answers||[]).filter(Boolean).length;
    return grid(card('Case '+(i+1)+' of 2',`<p>${c.name} · ${c.history}</p><p>Which observation belongs to this case?</p>`+
      (answered?`<strong>${state.answers[i]?'Correct':'Review this case'} · ${score}/2</strong><p>${c.vitals}</p>${cite(c)}`:''),
      answered?button('Next case',()=>{state.case=1-i;redraw();})+go('Readiness','readiness')+button('Reset attempt',()=>{state.answers=[];state.due=[];state.case=0;redraw();}):
      cases.map((item,j)=>button(item.vitals,()=>{
        state.answers??=[];
        state.answers[i]=i===j;
        state.due??=[];
        state.due[i]=new Date(Date.now()+(i===j?3:1)*86400000).toLocaleDateString();
        redraw();
      })).join('')),
      mock?card('Exam progress',`<p>${Object.keys(state.answers||[]).length} of 2 answered</p><p>Practice only. No formal score is issued.</p>`,go('View skill map','readiness')):
      card('Spaced revision',`<p>Next review · ${state.due?.[i]||'After you answer'}</p><details><summary>Reveal observations</summary>${c.vitals}</details>`+noteEditor(c.id),go('Mock exam','mock')));
  }
  student('revision','MCQs & revision','Use the observations in each simulator case to test your recall.',()=>quiz(false));
  student('mock','Mock exam','Complete both sample questions to review your practice score.',()=>quiz(true));
  student('readiness','Readiness & skills','These measures reflect this practice session only.',()=>{
    const answered=Object.keys(state.answers||[]).length;
    const score=(state.answers||[]).filter(Boolean).length;
    const interviews=Object.values(state.interviews).filter(r=>r.score===1).length;
    return grid(...[['Exam recall',score],['Clinical interview recall',interviews],['Case reviews',answered]].map(([name,n])=>card(name,`<h2>${n}/2</h2><progress max="2" value="${n}"></progress>`)),
      card('Clinical skill map',topics.map((topic,i)=>`<p>${topic} · ${state.answers?.[i]===undefined?'Unattempted':state.answers[i]?'Observation recalled':'Review needed'}</p>`).join(''),go('Practice','revision')));
  });
  student('groups','Study groups','Join a sample group for this walkthrough.',()=>grid(...topics.map(t=>card(t+' rounds',check(t,'Join group'),go('Open discussion','community')))));
  student('portfolio','Logbook & portfolio','Review completed case questions and export your learning notes.',()=>{
    const entries=cases.flatMap((c,i)=>{
      const result=state.interviews[i]?.score;
      if(result===undefined && state.answers?.[i]===undefined)return [];
      return [c.name+' · '+(result===undefined?'Practice reviewed':'Interview '+result+'/1')+' · '+(state.notes[c.id]||'Case reviewed')];
    });
    return card('Reviewed cases',entries.map(entry=>`<p>${esc(entry)}</p>`).join('')||'Finish a practice question to add a case.',go('Practice','revision')+
      (entries.length?button('Export portfolio',()=>textFile('demo-portfolio.txt',entries.join('\n'))):''));
  });
  register('conditions','Condition pages','Browse the two teaching cases by topic or presentation.',()=>filter('Condition or topic')+
    grid(...cases.map((c,i)=>card(c.items[0].condition,`<small>${topics[i]}</small><p>${c.complaint}</p>${cite(c)}`,
      studio('Explore sample','AI Consult',i),topics[i]+' '+c.complaint+' '+c.items[0].condition))));
  function evidence(radar) {
    return filter('Topic or source')+grid(...cases.map((c,i)=>card(topics[i],
      `<small>${esc(c.source.date)}</small><p>${esc(c.source.title)}</p>${cite(c)}${study(i)}
       ${radar?'<details><summary>Research gap</summary>'+DemoStore.studies[i].gap+'</details>':''}
       ${check('source'+i,'Save to reading list')}${check('alert'+i,'Preview topic alerts')}`,
      go('Evidence hub','evidence'),topics[i]+' '+c.source.title+' '+c.source.id+' '+DemoStore.studies[i].title)));
  }
  register('radar','Research radar','Explore a sample research question and save topics. Alerts are simulated.',()=>evidence(true));
  register('digest','Evidence digest','Explore a fixed selection of studies and the guidelines used in the case library.',()=>evidence(false));
  const medicines=[
    ['Demo A','Example One','Class 1'],['Demo B','Example Two','Class 2'],['Demo C','Example Three','Class 1']
  ];
  register('catalog','Drug directory','Browse fictional entries by class or brand. These examples have no medical use.',()=>filter('Name, brand or class')+
    grid(...medicines.map(([name,brand,group])=>card(name,`<p>${group}</p><details><summary>Drug page</summary>Brand · ${brand}<br>Sample formulary entry</details>`,go('Compare','compare'),name+' '+brand+' '+group))));
  register('compare','Brand finder & comparison','Choose two fictional entries to compare their labels.',()=>
    card('Compare medicines',grid(...['First','Second'].map((label,i)=>field('drug'+i,label,[...medicines.slice(i),...medicines.slice(0,i)].map(m=>m[0]+' · '+m[1])))),
      button('Compare',()=>{
        const selected=[0,1].map(i=>medicines.find(m=>byId('drug'+i).value.startsWith(m[0])));
        feedback(selected[0]===selected[1]?'Choose two different entries.':selected.map(m=>m.join(' · ')).join(' versus '));
      },true)+go('Check interactions','interactions')));
  register('interactions','Interaction checker','Choose two or more fictional products to preview a safety review.',()=>
    card('Multi-drug check',medicines.map(([name])=>check(name,name)).join('')+check('food','Include food & herbs'),
      button('Review selection',()=>{
        const entries=medicines.filter(([name])=>state.saved[name]);
        feedback(entries.length<2?'Select at least two entries.':entries.map(m=>m[0]).join(' + ')+' · Simulated severity: moderate. Example mechanism: overlapping effects.'+(state.saved.food?' Sample food and herb alert included.':'')+' Fictional results only.');
      },true)));
  register('scales','Scales by specialty','Compare the learning and clinical views of the available scoring tools.',()=>
    grid(...['Respiratory · CURB-65','Cardiology · CHA₂DS₂-VASc'].map((name,i)=>card(name,
      `<details><summary>Learning mode</summary>${i?'Add the weighted criteria shown in the calculator.':'Add one point for each selected criterion.'} Review the displayed interpretation with a supervisor.</details>`,
      button('Clinical mode',()=>{switchAppPage('page-calculators');document.querySelectorAll('#page-calculators h3')[i]?.scrollIntoView({block:'nearest'});})))));

  register('preferences','Notifications & data','Choose preferences for this tab. All examples reset on reload.',()=>
    grid(card('Notifications',check('visits','Appointment reminders')+check('updates','Research updates')+check('sharing','Allow sample Care Link sharing'),go('Privacy & consent','legal')),
      card('Demo data','Download a copy of your practice data or clear this session.',button('Export JSON',()=>textFile('clinicalbeat-demo.json',JSON.stringify({...state,...DemoStore.exportData()},null,2)))+
        button('Clear demo data',()=>{if(confirm('Clear the current practice session?')){quickDemoLogin(currentUser.role);}}))));
  register('access','Language & display','Choose a language for the sample patient dialogue. Workspace controls remain in English.',()=>
    card('Patient dialogue',field('cb-language','Language',languageNames)+`<blockquote dir="auto">${prompts[state.language||0][0]}</blockquote>`,
      button('Apply',()=>selectLanguage(byId('cb-language').selectedIndex),true)+button('Toggle low bandwidth',()=>toggleLowBandwidth())+button('Switch theme',()=>toggleTheme())));
  function selectLanguage(index) {
    state.language=index;
    DialoguePicker.sync(index);
    if (['page-access','page-student-tools'].includes(activePage)) redraw();
    else toast('Sample dialogue · '+languageNames[index]+'. Workspace controls stay in English.');
  }
  register('trust','Trust centre','Inspect how the demo presents evidence and handles corrections.',()=>
    grid(card('How AI works','<p>Sample responses come from scripted encounters. No model evaluates your symptoms.</p><details><summary>Confidence & limits</summary>Confidence labels illustrate the interface. They are not validated probabilities.</details>',go('See sources','digest')),
      card('Evidence policy','<p>Open the original guidance beside each sample case. Check its date and scope before relying on it.</p><details><summary>Review board</summary>The demo shows how an editor and a clinical reviewer could review a correction.</details>',go('Safety & legal','legal')),
      card('Report an error',field('cb-issue','Issue',['Citation mismatch','Outdated content','Display problem']),button('Add to demo queue',()=>{state.reviews.push(byId('cb-issue').value);feedback('Added to the local review queue.');})+go('Review queue','queues'))));
  register('queues','Admin preview','Work through a simulated editorial queue. Changes affect this tab only.',()=>
    grid(card('Content manager',field('cb-entry','Draft',['Respiratory overview','Cardiology overview']),button('Request review',()=>{state.reviews.push(byId('cb-entry').value);redraw();})),
      card('Review queue',state.reviews.length?state.reviews.map((item,i)=>`<p>${esc(item)} ${button('Resolve',()=>{state.reviews.splice(i,1);redraw();})}</p>`).join(''):'All caught up.'),
      card('Verification queue',state.verified?'Reviewed · Demo faculty':'Sample faculty record',state.verified?'':button('Mark reviewed',()=>{state.verified=true;redraw();})),
      card('Analytics',`<p>${state.visits} tool views in this session</p><p>${state.reviews.length} pending reviews</p>`)));
  register('institution','Institution preview','Explore fictional cohorts, assignments and readiness reports.',()=>
    grid(...['Cohort A','Cohort B'].map((name,i)=>card(name,`<p>Faculty · ${i?'Dr. Ellis':'Dr. Chen'}</p><p>${i?18:24} learners · ${i?68:82}% ready</p>
      <progress value="${i?68:82}" max="100"></progress>${field('cohort'+i,'Assignment',topics)}${state.tasks.filter(t=>t.startsWith(name)).map(t=>`<p>${esc(t)}</p>`).join('')}`,
      button('Assign case',()=>{state.tasks.push(name+' · '+byId('cohort'+i).value);redraw();})+
      button('Export readiness',()=>textFile('readiness.txt',name+' · '+(i?68:82)+'% ready · Demo only'))))));
  register('tours','Product tours','Preview each role or explore the sign-up steps. Opening a role starts a fresh demo.',()=>
    grid(...all.map((role,i)=>card(['Patient','Doctor','Student'][i],['Find care, review a diary and compare medicines.','Open sample cases and build a progress note.','Work through cases and review your skills.'][i],
      button('Open '+role+' demo',()=>quickDemoLogin(role)))),card('Institutions','Explore two sample cohorts.',go('Faculty view','institution')))+
      card('Sign-up preview',field('cb-role','Role',all)+field('cb-start-language','Dialogue language',languageNames)+check('verify','Simulate verification')+check('consent','I agree to use fictional data only'),
      button('Start walkthrough',async()=>{
        if (!state.saved.verify || !state.saved.consent) return feedback('Complete both preview steps first.');
        const language=byId('cb-start-language').selectedIndex;
        await quickDemoLogin(byId('cb-role').value);
        selectLanguage(language);
      })));
  window.runGlobalSearch = event=>{
    event?.preventDefault();
    const query=byId('global-search-input').value.trim().toLowerCase();
    const result=byId('global-search-results');
    result.replaceChildren();
    const show=(title,key)=>{
      const row=document.createElement('button');
      row.className='nav-btn';
      row.textContent=title;
      row.onclick=()=>{closeGlobalSearch();WorkspaceMenu.visit(key);};
      result.append(row);
    };
    for(const item of document.querySelectorAll('#sidebar-nav-container [data-target]')){
      const key=item.dataset.target;
      if(key.startsWith('@'))continue;
      const terms={radar:'research corner latest developments future research gaps studies',revision:'spaced revision notes questions',queues:'admin moderation review content analytics verification',institution:'cohorts assignments faculty readiness reports',conditions:cases.map(c=>c.complaint+' '+c.items[0].condition).join(' '),catalog:medicines.flat().join(' ')};
      if((item.textContent+' '+(terms[key]||'')).toLowerCase().includes(query))show(item.textContent,key);
    }
    show('Ask AI · Open consultation preview','consult');
  };
  return {render,reset,selectLanguage,startInterview};
})();
