// Shared wallpaper for the public site and the signed-in demo.
const Ambience = (() => {
  const wall=document.querySelector('.cb-wall');
  const hero=document.querySelector('.dashboard-intro');
  const landing=!hero;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const storage=(key,value)=>{
    try {
      if(value===undefined)return localStorage.getItem(key)==='1';
      localStorage.setItem(key,value?'1':'0');
    } catch {return false;}
  };
  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.className='cb-motion';
  if(landing) document.querySelector('nav .tgl').before(toggle);
  else hero.append(toggle);
  toggle.onclick=()=>{
    storage('cb_pause_motion',!storage('cb_pause_motion'));
    refresh();
  };

  const canvas=document.createElement('canvas');
  wall.append(canvas);
  const ctx=canvas.getContext('2d');
  let frame, last=0, phase=0, width=0, height=0, seen=false, paused=false;
  let night=false;
  const trace=document.querySelector('.cb-trace');
  if(trace){
    const path='M0 148H95 Q106 148 114 141 T133 141 L144 148 H207 L220 157 L234 85 L248 205 L262 135 L274 148 H320 Q331 148 343 140 T363 140 L378 148 H418 L430 158 L446 69 L461 208 L474 134 L488 148 H560';
    trace.innerHTML=`<svg viewBox="0 0 560 260" preserveAspectRatio="xMidYMid meet" fill="none">
      <defs>
        <linearGradient id="wave-color"><stop stop-color="#79B9FF" stop-opacity="0"/><stop offset=".4" stop-color="#fff"/><stop offset="1" stop-color="#6ED7A9"/></linearGradient>
        <radialGradient id="wave-halo"><stop stop-color="#fff"/><stop offset=".35" stop-color="#6ED7A9" stop-opacity=".8"/><stop offset="1" stop-color="#6ED7A9" stop-opacity="0"/></radialGradient>
      </defs>
      <g stroke="#B6D2FF" stroke-opacity=".32">
        ${[66,99,142,196,255].map(r=>`<circle cx="391" cy="134" r="${r}"/>`).join('')}
      </g>
      <path d="${path}" stroke="url(#wave-color)" stroke-width="2.4" stroke-linejoin="round" opacity=".65"/>
      <path d="${path}" pathLength="100" class="cb-beat" stroke="white" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
      <g class="cb-bead"><circle r="18" fill="url(#wave-halo)"/><circle r="4.4" fill="white"/></g>
    </svg>`;
    const curve=trace.querySelector('path');
    const length=curve.getTotalLength();
    const bead=trace.querySelector('.cb-bead');
    const beat=trace.querySelector('.cb-beat');
    trace.update=t=>{
      const progress=(.44+t/4.6)%1;
      const spot=curve.getPointAtLength(progress*length);
      bead.setAttribute('transform',`translate(${spot.x},${spot.y})`);
      beat.setAttribute('stroke-dashoffset',15-progress*100);
    };
  }
  // Project two rotating helices and their connecting rungs into the margins.
  function helix(side,scale,t) {
    const radius=scale*46;
    const pitch=scale*238;
    const count=Math.ceil(height/pitch*20)+6;
    const strands=[[],[]];
    for(let n=-3;n<count;n++){
      const y=(n+((t*.32)%1))*pitch/20;
      const theta=2*Math.PI*(y/pitch-t*.045)+side*1.8;
      const centre=scale*(width<960?8:49)+Math.sin(y/173+t*.16)*scale*25;
      for(let k=0;k<2;k++){
        const a=theta+Math.PI*k;
        const z=Math.cos(a);
        const x=centre+Math.sin(a)*radius*(1+.1*z);
        strands[k].push([side===1?x:width-x,y+z*7*scale,z]);
      }
    }
    ctx.lineCap='round';
    const stroke=(p,q,color,thickness,opacity)=>{
      ctx.beginPath();ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);
      ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.globalAlpha=opacity;ctx.stroke();
    };
    for(let i=1;i<strands[0].length;i++){
      stroke(strands[0][i],strands[1][i],night?'#79B9FF':'#1559C9',scale,.12);
      strands.forEach((s,k)=>{
        const [x,y,z]=s[i];
        const color=k?(night?'#6ED7A9':'#0E8A5E'):(night?'#79B9FF':'#1F6FEB');
        stroke(s[i-1],s[i],color,scale*(1.7+z*.55),.23+z*.10);
        ctx.beginPath();ctx.arc(x,y,scale*(3.1+z),0,Math.PI*2);
        ctx.globalAlpha=.39+z*.16;ctx.fillStyle=color;ctx.fill();
      });
    }
    ctx.globalAlpha=1;
  }
  function draw(){
    if(!width || !height)return;
    ctx.clearRect(0,0,width,height);
    const scale=Math.min(1.3,Math.max(.52,(width-1130)/265));
    helix(1,scale,phase);
    helix(-1,scale,phase+8);
    trace?.update(phase);
  }
  function animate(now){
    if(now-last>=1000/30){
      phase+=Math.min(64,now-last)*.001;
      last=now;
      draw();
    }
    frame=requestAnimationFrame(animate);
  }
  function refresh(){
    cancelAnimationFrame(frame);
    const low=storage('cb_low_bandwidth');
    paused=storage('cb_pause_motion') || motion.matches || low;
    document.body.classList.toggle('low-bandwidth',low);
    document.body.classList.toggle('cb-still',paused);
    document.getElementById('low-bandwidth-btn')?.setAttribute('aria-pressed',String(low));
    night=landing?document.getElementById('theme').checked:document.documentElement.dataset.theme==='dark';
    toggle.hidden=low || motion.matches;
    toggle.textContent=paused?'▶':'Ⅱ';
    toggle.title=paused?'Play wallpaper':'Pause wallpaper';
    toggle.setAttribute('aria-label',toggle.title);
    if(!seen || document.hidden || low)return;
    draw();
    if(!paused)frame=requestAnimationFrame(animate);
  }
  new ResizeObserver(entries=>{
    const box=entries[0].contentRect;
    width=box.width;height=box.height;
    const ratio=Math.min(devicePixelRatio,1.5);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    refresh();
  }).observe(wall);
  new IntersectionObserver(entries=>{seen=entries[0].isIntersecting;refresh();}).observe(wall);
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  document.getElementById('theme')?.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('storage',event=>{if(['cb_pause_motion','cb_low_bandwidth'].includes(event.key))refresh();});
  motion.addEventListener('change',refresh);
  refresh();

  const recent=[];
  const panel=document.getElementById('cb-recent');
  function clearRecent(){
    recent.length=0;
    panel.hidden=true;
    panel.replaceChildren();
  }
  function recordVisit(id){
    if(id!=='page-home'){
      const route=id.slice(5);
      const item=document.getElementById('nav-btn-'+route);
      if(!item)return;
      const i=recent.findIndex(entry=>entry.route===route);
      if(i>=0)recent.splice(i,1);
      recent.unshift({route,title:item.textContent});
      recent.length=Math.min(recent.length,4);
      return;
    }
    panel.hidden=!recent.length;
    panel.innerHTML='<strong>Recently opened</strong>';
    recent.forEach(({route,title})=>{
      const btn=document.createElement('button');
      btn.className='cb-action';btn.type='button';btn.textContent=title;
      btn.onclick=()=>WorkspaceMenu.visit(route);
      panel.append(btn);
    });
  }
  return {refresh,clearRecent,recordVisit};
})();
