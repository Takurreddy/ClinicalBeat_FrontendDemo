// Keep the native select as the source of language codes and as a fallback.
const DialoguePicker = (() => {
  const source = document.getElementById('app-language-select');
  const input = document.getElementById('consult-language-select');
  const languages = Array.from(source.options,option=>({
    code:option.value, label:option.text, english:option.dataset.english
  }));
  const storageKey='cb_demo_dialogue';
  const trigger=document.createElement('button');
  const popup=document.createElement('div');
  let items=[];
  let lastKey='', keyTime=0;

  function showLabel(i) {
    const lang=languages[i];
    trigger.innerHTML=`<bdi lang="${lang.code}">${lang.label}</bdi><span>${lang.code.toUpperCase()}</span>`;
    trigger.setAttribute('aria-label','Dialogue language, '+lang.english);
    items.forEach((item,j)=>item.setAttribute('aria-selected',String(i===j)));
  }
  function sync(index,persist=true) {
    source.selectedIndex=index;
    const code=source.value;
    input.value=code;
    const stream=document.getElementById('consult-chat-stream');
    const dir=code==='ar'?'rtl':'ltr';
    stream.dir=dir;
    stream.lang=code;
    document.getElementById('consult-prompt-input').dir=dir;
    showLabel(index);
    if (persist) {
      try { localStorage.setItem(storageKey,code); } catch {}
    }
  }
  function restore() {
    let code;
    try {code=localStorage.getItem(storageKey);}catch{}
    const index=Math.max(0,languages.findIndex(item=>item.code===code));
    sync(index,false);
    return index;
  }
  function focus(index) {
    const item=items[(index+items.length)%items.length];
    item.focus({preventScroll:true});
    item.scrollIntoView({block:'nearest'});
  }
  function place() {
    const r=trigger.getBoundingClientRect();
    // Center the panel on small phones, even when the trigger sits beside the avatar.
    popup.style.right=window.innerWidth<380?'10px':Math.max(10,Math.min(window.innerWidth-330,window.innerWidth-r.right))+'px';
    popup.style.top=r.bottom+9+'px';
    popup.style.maxHeight=Math.max(100,window.innerHeight-r.bottom-21)+'px';
  }
  function open() {
    WorkspaceMenu.close();
    place();
    if (!popup.matches(':popover-open'))popup.showPopover();
    trigger.setAttribute('aria-expanded','true');
    focus(source.selectedIndex);
  }
  function close() {
    popup.hidePopover();
    trigger.setAttribute('aria-expanded','false');
    trigger.focus({preventScroll:true});
  }
  if ('showPopover' in HTMLElement.prototype) {
    trigger.type='button';
    trigger.id='language-trigger';
    trigger.setAttribute('aria-haspopup','listbox');
    trigger.setAttribute('aria-controls','language-choices');
    trigger.setAttribute('aria-expanded','false');
    popup.id='language-menu';
    popup.setAttribute('popover','auto');
    popup.innerHTML=`<h3 id="language-heading">Dialogue language</h3><p>Patient interviews and chat input</p>
      <div id="language-choices" role="listbox" aria-labelledby="language-heading"></div>
      <small>Workspace controls stay in English.</small>`;
    const list=popup.querySelector('[role=listbox]');
    items=languages.map(({code,label,english},i)=>{
      const row=document.createElement('button');
      row.type='button';
      row.tabIndex=-1;
      row.setAttribute('role','option');
      row.setAttribute('aria-label',english===label?label:label+' · '+english);
      row.innerHTML=`<span aria-hidden="true">${code.toUpperCase()}</span><bdi lang="${code}">${label}</bdi><small>${label===english?'':english}</small>`;
      row.onclick=()=>{close();DemoTools.selectLanguage(i);};
      list.append(row);
      return row;
    });
    source.hidden=true;
    source.after(trigger,popup);
    trigger.popoverTargetElement=popup;
    trigger.onclick=event=>{
      event.preventDefault();
      if(popup.matches(':popover-open'))close();
      else open();
    };
    trigger.onkeydown=event=>{
      if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();open();}
    };
    popup.addEventListener('toggle',()=>trigger.setAttribute('aria-expanded',String(popup.matches(':popover-open'))));
    popup.onkeydown=event=>{
      const i=items.indexOf(document.activeElement);
      const moves={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:items.length-1};
      if (event.key==='Tab') {close();return;}
      if (event.key==='Escape') {event.stopPropagation();event.preventDefault();close();return;}
      if (Object.hasOwn(moves,event.key)) {event.preventDefault();focus(moves[event.key]);}
      else if(event.key.length===1 && event.key!==' ' && !event.ctrlKey && !event.metaKey) {
        const now=performance.now();
        lastKey=(now-keyTime>700?'':lastKey)+event.key.toLowerCase();
        keyTime=now;
        const idx=languages.findIndex(entry=>Object.values(entry).some(value=>value.toLowerCase().startsWith(lastKey)));
        if(idx>=0)focus(idx);
      }
    };
    window.addEventListener('resize',()=>{if(popup.matches(':popover-open'))place();});
  }
  input.addEventListener('change',()=>{
    if(input.value!=='auto')DemoTools.selectLanguage(languages.findIndex(item=>item.code===input.value));
    else changeConsultLanguage('auto');
  });
  return {languages,restore,sync};
})();
