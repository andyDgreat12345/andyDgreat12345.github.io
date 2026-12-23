(() => {
  const $ = id => document.getElementById(id);
  const hero = document.querySelector('.hero');
  const scope = $('scope');
  const pins = [...scope.querySelectorAll('.pin')];
  const start = document.querySelector('.try');
  const canvas = $('distribution');
  const lamp = $('lamp');
  const sites = [
    {name:'Woodland path', x:.14, y:.55, lux:.34},
    {name:'Plaza', x:.51, y:.49, lux:13.28},
    {name:'Entrance', x:.81, y:.58, lux:41.62}
  ];
  let on = true, selected = null, open = false;
  const log = new Map();
  const value = i => i === 2 && !on ? .62 : sites[i].lux;
  const complete = () => sites.every((s,i) => log.has(i));
  const compared = () => log.get(2)?.size === 2;

  function aim(x,y,name,lux) {
    scope.style.setProperty('--x', x*100+'%');
    scope.style.setProperty('--y', y*100+'%');
    $('place').textContent = name;
    $('reading').textContent = lux.toFixed(2);
  }
  function focusPoint(i) {
    const site = sites[i];
    aim(site.x, site.y, site.name, value(i));
  }

  // Map only the sampled locations. Circle size and color encode the log lux value.
  function draw() {
    const w = scope.clientWidth, h = scope.clientHeight;
    const scale = Math.min(2,devicePixelRatio);
    canvas.width = Math.round(w*scale);
    canvas.height = Math.round(h*scale);
    const ctx = canvas.getContext('2d');
    if (!ctx || !open || !complete()) return;
    ctx.scale(scale,scale);
    ctx.fillStyle = 'rgba(3,12,22,.42)';
    ctx.fillRect(0,0,w,h);
    for (const [i, readings] of log) {
      const {x,y} = sites[i];
      const lux = readings.get(i === 2 && !on ? 'off' : 'on');
      const radius = 21 + Math.log1p(lux)*w*.032;
      ctx.beginPath();
      ctx.arc(w*x,h*y,radius,0,2*Math.PI);
      ctx.fillStyle = lux>20?'#ffac429c':lux>5?'#ffe99e8c':'#52cdd9a6';
      ctx.strokeStyle = lux>20?'#ffd69a':lux>5?'#fff2ba':'#abf6f2';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold '+(w>520?15:12)+'px "DM Sans",sans-serif';
      ctx.textAlign = 'center';
      const label = lux.toFixed(2)+' lx';
      const tx=w*x, ty=h*y-36;
      ctx.fillStyle = '#07151bec';
      ctx.fillRect(tx-41,ty-16,82,24);
      ctx.fillStyle = '#fff';
      ctx.fillText(label,tx,ty+1);
    }
  }
  function updateLog() {
    const rows = ['source,location,entrance_lamp,illuminance_lx'];
    $('measurements').replaceChildren();
    sites.forEach((site,i) => {
      const results = log.get(i);
      const li = document.createElement('li');
      const reading = document.createElement('output');
      li.append('ABC'[i]+' · '+site.name,reading);
      if (!results) reading.textContent = '—';
      else {
        reading.textContent = [...results].map(([state,lux]) => (i===2?state+' ':'') + lux.toFixed(2)+' lx').join(' / ');
        for (const [state,lux] of results) rows.push(['simulated',site.name,i===2?state:'unchanged',lux.toFixed(2)].join(','));
      }
      $('measurements').append(li);
      pins[i].classList.toggle('recorded',open && !!results);
      pins[i].setAttribute('aria-pressed', String(i === selected));
    });
    const left = sites.flatMap((s,i) => log.has(i) ? [] : ['ABC'[i]]);
    $('next').textContent = left.length
      ? 'Select '+left.join(', ').replace(/, ([ABC])$/, ' and $1')+' on the campus to record '+(left.length===1?'the last reading.':'light levels. Your map appears after all three stops.')
      : compared() ? 'At the entrance, switching off the lamp reduced simulated light from 41.62 to 0.62 lx. Compare the other two stops on your map.'
      : 'Your map is ready. Switch the entrance lamp '+(on?'off':'on')+' to measure the same spot again.';
    $('hint').textContent = !open ? 'Select A, B or C to take a reading' : complete() ? 'Light map · Larger circles mean more light' : log.size+' of 3 locations recorded';
    hero.classList.toggle('mapped',open && complete());
    $('export').hidden = !complete();
    $('export').href = 'data:text/csv;charset=utf-8,'+encodeURIComponent(rows.join('\r\n')+'\r\n');
    $('reset').hidden = log.size===0;
    draw();
  }
  function setSurvey(active) {
    open = active;
    $('introduction').hidden = open;
    $('survey-log').hidden = !open;
    start.setAttribute('aria-expanded',String(open));
    start.textContent = open ? 'Exit survey' : 'Try it';
    if (!open) selected = null;
    if (!open) focusPoint(1);
    updateLog();
  }
  function record(i) {
    if (!open) setSurvey(true);
    selected=i;
    if (!log.has(i)) log.set(i,new Map());
    log.get(i).set(i===2 && !on ? 'off':'on',value(i));
    focusPoint(i);
    updateLog();
    $('status').textContent=sites[i].name+', '+value(i).toFixed(2)+' simulated lux. '+$('next').textContent;
  }
  function lighting(enabled) {
    on = enabled;
    hero.classList.toggle('dim',!on);
    lamp.setAttribute('aria-pressed',String(on));
    lamp.querySelector('b').textContent = on?'on':'off';
    $('campus').src = on?'assets/night-atlas.webp':'assets/night-atlas-curfew.webp';
    $('thermal').src = on?'assets/night-atlas-spectrum.webp':'assets/night-atlas-curfew-spectrum.webp';
  }
  start.onclick = () => {
    if (!open || scrollY <= hero.offsetHeight * .5) setSurvey(!open);
    window.scrollTo({top:0,behavior:'instant'});
    if (open) $('survey-log').querySelector('h2').focus({preventScroll:true});

  };
  pins.forEach((pin,i) => {
    pin.onclick = () => record(i);
    pin.onpointerenter = () => {if(selected===null) focusPoint(i)};
  });
  lamp.onclick = () => {
    if (!log.has(2)) record(2);
    lighting(!on);
    record(2);
  };
  $('reset').onclick = () => {
    selected = null;
    log.clear();
    lighting(true);
    updateLog();
    focusPoint(1);
    $('status').textContent = 'Survey cleared. Choose a campus marker.';
    pins[0].focus({preventScroll:true});
  };
  scope.onpointermove = event => {
    if (selected!==null || event.pointerType!=='mouse' || event.target.closest('button') || (open && complete())) return;
    const box=scope.getBoundingClientRect();
    const x=(event.clientX-box.left)/box.width, y=(event.clientY-box.top)/box.height;
    const distances=sites.map(s=>Math.hypot(x-s.x,y-s.y));
    const closest=Math.min(...distances);
    const lux=Math.max(.12,...distances.map((d,i)=>value(i)*Math.exp(-.5*(d/.09)**2)));
    aim(x,y,closest<.14 ? sites[distances.indexOf(closest)].name:'Open field',lux);
  };
  scope.onpointerleave = () => {if(selected===null) focusPoint(1)};
  new ResizeObserver(draw).observe(scope);

  // Retain the source photograph inside a hand-traced silhouette, including the PCB and screen.
  function photograph(id) {
    return `<svg viewBox="85 319 1100 1068" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The assembled StellarGaze prototype held in one hand">
    <defs>
     <radialGradient id="bg-${id}" cx=".78" cy=".2" r=".95"><stop stop-color="#525456"/><stop offset="1" stop-color="#1c2024"/></radialGradient>
     <clipPath id="cut-${id}"><path d="M0 1081 Q83 1018 147 951 Q188 911 252 858 Q348 743 385 724 L435 705 L364 573 Q412 539 736 493 Q978 447 1050 457 L975 677 Q963 719 963 739 L1001 961 Q1014 1069 1030 1161 Q1038 1202 1018 1225 Q851 1324 693 1307 Q605 1290 590 1251 L567 1133 Q514 1153 474 1150 Q408 1168 335 1256 Q201 1351 124 1357 L0 1374 Z"/></clipPath>
    </defs><rect width="1280" height="1707" fill="url(#bg-${id})"/>
    <g style="filter:drop-shadow(0px 14px 20px #0a0e1250)"><image href="assets/prototype.jpg" width="1280" height="1707" clip-path="url(#cut-${id})" style="filter:saturate(.78) brightness(.96)"/></g>
    </svg>`;
  }
  $('photo').innerHTML=photograph('full');
  $('miniature').innerHTML=photograph('small');
  const views = [...document.querySelectorAll('[data-view]')];
  views.forEach(button => button.onclick = () => {
    const photo = button.dataset.view === 'photo';
    views.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    $('photo').hidden=!photo;
    document.querySelector('.terminal-motion').hidden=$('model-help').hidden=photo;
  });
  const nav = [...document.querySelectorAll('nav a')];
  function highlight() {
    const end=scrollY+innerHeight>=document.documentElement.scrollHeight-3;
    const active=nav.filter(a=>end || document.querySelector(a.hash).getBoundingClientRect().top<Math.max(innerHeight*.36,140)).pop();
    nav.forEach(a=>a===active ? a.setAttribute('aria-current','location') : a.removeAttribute('aria-current'));
    if (scrollY>hero.offsetHeight * .5 && open) start.textContent='My survey';
    else start.textContent=open?'Exit survey':'Try it';
  }
  document.querySelector('.brand').onclick=()=>{setSurvey(false);focusPoint(1)};
  window.addEventListener('scroll',highlight,{passive:true});
  new ResizeObserver(highlight).observe(document.body);
  highlight();
})();
