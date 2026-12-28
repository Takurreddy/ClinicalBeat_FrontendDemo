// Each destination is a workspace page, a built-in action or a local demo activity.
const WorkspaceMenu = (() => {
  const roles = {
    patient: [
      ['Find care', 'Choose a clinician, find a clinic or review your next visit.', {
        'Care near you': {'patient-tools':'Find a doctor', places:'Hospitals & clinics',emergency:'Emergency help'},
        'Visits': {appointments:'My appointments',triage:'Triage & red flags',consult:'AI health assistant'}
      }],
      ['My health', 'Keep your daily records and care contacts together.', {
        'Health records': {diary:'Symptom diary',reports:'Report explainer'},
        'Care & support': {'care-link':'Care Link',community:'Community'}
      }]
    ],
    doctor: [
      ['Clinical care','Review patients, consultations and upcoming visits.',{
        'Command centre': {'doctor-tools':'Daily overview',cases:'Cases & patients',handoff:'Patient link',appointments:'Appointments'},
        'Clinical tools': {rounds:'Case workspace',consult:'AI consultation',reports:'Report analysis',places:'Facilities'}
      }],
      ['My practice','Organize clinical documentation and professional learning.',{
        'Documentation': {notes:'Progress notes',templates:'Templates'},
        'Professional': {community:'Peer discussion',npi:'License verification',cme:'CME log'}
      }]
    ],
    student: [
      ['Learn & practice','Explore cases and review your clinical reasoning.',{
        'Learning': {'student-tools':'Virtual patients',directory:'Disease directory',tutor:'Tutor & citations'},
        'Practice': {consult:'AI tutor',revision:'MCQs & revision',mock:'Mock exam',readiness:'Readiness & skills',assessment:'Course assessment'}
      }],
      ['Community','Meet your study group and explore local care settings.',{
        'Peer learning': {groups:'Study groups',portfolio:'Logbook & portfolio',community:'Discussion'},
        'Clinical settings': {places:'Facilities',appointments:'Appointments'}
      }]
    ]
  };
  function sections(role) {
    return [...roles[role],
      ['Medicines','Look up medicines and explore safety information.',{
        'Directory': {catalog:'Drug pages & classes',compare:'Brands & comparison',drugs:'Drug lookup'},
        'Tools': {interactions:'Interaction checker', ...(role==='patient'? {medicines:'My medicine list'} : {})}
      }],
      ['Health library','Find reference materials, evidence and calculators.',{
        'Explore': {'@search':'Global search',conditions:'Condition pages',scales:'Scales by specialty',calculators:'Clinical calculators'},
        'Research': {radar:role==='student'?'Research corner & radar':'Research radar',evidence:'Evidence & bookmarks',digest:'Evidence digest'}
      }],
      ['Account & trust','Manage your demo profile and explore ClinicalBeat policies.',{
        'Account': {profile:'Profile & settings',pricing:'Plans & billing',preferences:'Notifications & data',access:'Language & display',tours:'Product tours','@map':'Full sitemap'},
        'Trust centre': {trust:'AI & evidence policy',legal:'Privacy & legal',about:'About & contact',queues:'Admin preview',institution:'Institution preview'}
      }]
    ];
  }
  let nav, opened, timer, pending;
  const compact = matchMedia('(max-width: 959px)');
  const isInline = () => compact.matches || !('showPopover' in HTMLElement.prototype);
  function close() {
    clearTimeout(timer);
    clearTimeout(pending);
    if (!opened) return;
    const {panel,trigger} = opened;
    if (panel.hasAttribute('popover')) panel.hidePopover();
    panel.hidden = true;
    trigger.setAttribute('aria-expanded','false');
    opened = null;
  }
  function expand(trigger) {
    clearTimeout(timer);
    clearTimeout(pending);
    if (trigger === opened?.trigger) return;
    close();
    const panel = trigger.nextElementSibling;
    opened = {panel,trigger};
    trigger.setAttribute('aria-expanded','true');
    panel.hidden = false;
    if (isInline()) {
      panel.removeAttribute('popover');
      panel.scrollIntoView({block:'nearest'});
      return;
    }
    panel.setAttribute('popover','manual');
    panel.showPopover();
  }
  function layout() {
    close();
    const sidebar = document.getElementById('app-sidebar');
    const bar = document.querySelector('.app-topbar');
    const logo = document.querySelector('#view-app .br');
    if (compact.matches) {
      document.querySelector('#view-app .app-main').before(sidebar);
      sidebar.querySelector('.sidebar-header > div').prepend(logo);
    } else {
      closeMobileSidebar();
      bar.firstElementChild.prepend(logo);
      bar.after(sidebar);
    }
  }
  compact.addEventListener('change',layout);
  function highlight(page) {
    if (!nav) return;
    for (const el of nav.querySelectorAll('[data-target]')) {
      const current = 'page-'+el.dataset.target === page;
      el.classList.toggle('active',current);
      if (current) el.setAttribute('aria-current','page');
      else el.removeAttribute('aria-current');
    }
    for (const group of nav.querySelectorAll('.cb-group')) {
      group.firstElementChild.classList.toggle('active',!!group.querySelector('[aria-current]'));
    }
  }
  function visit(key) {
    closeMobileSidebar();
    if (key==='@map') return window.open('sitemap.html','_blank','noopener');
    if (key==='@exit') return logoutUser();
    if (key==='@search') return openGlobalSearch();

    switchAppPage('page-'+key);
    const heading = document.getElementById('app-page-heading');
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
  }
  const item = ([key,title]) => `<button type="button" id="nav-btn-${key}" data-target="${key}">${title}</button>`;
  function mount(container,role) {
    close();
    nav = container;
    layout();
    const groups = sections(role);
    nav.innerHTML = '<div class="sidebar-section-title">Workspace</div>'+item(['home',role==='student'?'Learn home':'Home'])+
      groups.map(([label,hint,columns],i)=>`
        ${i===2?'<div class="sidebar-section-title">Resources</div>':''}
        ${i===groups.length-1?'<div class="sidebar-section-title">Settings</div>':''}
        <div class="cb-group">
          <button type="button" class="cb-trigger" aria-expanded="false" aria-controls="cb-panel-${i}">${label}</button>
          <section class="cb-panel" id="cb-panel-${i}" aria-label="${label}" hidden>
            <header><h3>${label}</h3><p>${hint}</p></header>
            <div class="cb-columns">${Object.entries(columns).map(([title,items])=>
              `<div><h4>${title}</h4>${Object.entries(items).map(item).join('')}</div>`).join('')}
            </div>
          </section>
        </div>`).join('')+item(['@exit','Sign out']);
    for (const row of nav.querySelectorAll(':scope > button, .cb-trigger')) row.classList.add('nav-btn');
    nav.onclick = event => {
      const trigger = event.target.closest('.cb-trigger');
      if (trigger) {
        if (opened?.trigger === trigger && (isInline() || event.pointerType==='touch')) close();
        else expand(trigger);
      }
      const target = event.target.closest('[data-target]');
      if (target) visit(target.dataset.target);
    };
    nav.onpointerover = event => {
      if (event.pointerType!=='mouse' || isInline() || document.querySelector('#language-trigger[aria-expanded=true]')) return;
      clearTimeout(timer);
      clearTimeout(pending);
      const trigger = event.target.closest('.cb-trigger');
      if (trigger) pending = setTimeout(()=>expand(trigger),opened?140:85);
      else if (event.target.closest('button.nav-btn')) close();
    };
    nav.onpointerleave = () => {
      clearTimeout(pending);
      if (!isInline()) timer = setTimeout(close,230);
    };
    nav.onfocusout = event => {
      if (opened && !opened.trigger.parentElement.contains(event.relatedTarget)) close();
    };
    nav.onkeydown = event => {
      const trigger = event.target.closest('.cb-trigger');
      if (trigger && ['ArrowDown','ArrowRight','Enter',' '].includes(event.key)) {
        event.preventDefault();
        expand(trigger);
        opened.panel.querySelector('button').focus();
      } else if (event.key==='ArrowLeft' && opened) dismiss();
    };
  }
  function dismiss() {
    const trigger = opened.trigger;
    close();
    trigger.focus();
  }
  document.addEventListener('keydown',event=>{
    if (opened && event.key==='Escape') {
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    }
  },true);
  document.addEventListener('pointerdown',event=>{
    if (opened && !nav.contains(event.target)) close();
  });
  window.addEventListener('resize',close);
  return {mount,highlight,close,visit};
})();
