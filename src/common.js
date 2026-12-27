(() => {
  'use strict';
  const {normalize,themes,palette}=Axis;
  const ext = !!globalThis.chrome?.runtime?.id;
  const colors = ['#F3F3F5','#FF7033','#FFB42E','#60EBC9','#39D4D9','#4FAAFF','#CD9AFF','#FF729F','#F95056'];
  const names = ['Белый','Оранжевый','Янтарный','Мятный','Бирюзовый','Голубой','Лиловый','Розовый','Красный'];
  const icons = {
    upload:'M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    download:'M12 3v13m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
    check:'M5 12l4 4L19 6',
    checkCircle:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6',
    right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',arrow:'M4 12h16m-6-6 6 6-6 6',
    palette:'M12 3a9 9 0 0 0 0 18c1.9 0 2.4-1.6 1.5-2.9-1.2-1.8-.2-3.1 1.6-3.1h1.7C23.8 15 22 3 12 3ZM7 11h.2M10 7.7h.2M14.4 7.7h.2M17 11h.2',
    sliders:'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0m7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    keyboard:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15.5h8',
    home:'M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-4v-8H9v8H5a2 2 0 0 1-2-2Z',
    feed:'M3 10v4m4-8v12m5-15v18m5-14v10m4-8v6',
    heart:'M12 21S2 14.5 2 8.5a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3C22 14.5 12 21 12 21Z',
    library:'M4 4v16M9 4v16M14 5l6-1 2 15-6 1Z',
    history:'M3 5v5h5m-5 0a9 9 0 1 1 1.2 7M12 7v5l3 2',
    reset:'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
    eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    dropper:'m4 17 10-10 3 3L7 20 3 21ZM12 5l7 7m-2-2 4-4a2.2 2.2 0 0 0-3-3l-4 4',
    image:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 4-5 5 5M14 8h.1',
    zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6M7 10h6m-3-3v6',
    radius:'M4 20v-8a8 8 0 0 1 8-8h8M10 20h.1M15 20h.1M20 20h.1M20 15h.1M20 10h.1',
    compact:'M4 6h16M4 10h16M4 14h16M4 18h16',
    sidebar:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM15 4v16',
    corner:'M4 5v12a2 2 0 0 0 2 2h14m-5-5 5 5-5 4',
    spark:'m12 2 1.7 6.3L20 10l-6.3 1.7L12 18l-1.7-6.3L4 10l6.3-1.7ZM5 15v6M2 18h6',
    close:'M6 6l12 12M6 18 18 6',
  };
  function icon(name){
    if (name==='cloud') return '<svg viewBox="0 0 30 18" fill="currentColor" aria-hidden="true"><path d="M13 3a7.5 7.5 0 0 1 12 5 4.2 4.2 0 1 1 .8 8.4H13z"/><path d="M1 11v3m3-5v7m3-9v9m3-11v11" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    if (name==='brand') return '<svg viewBox="0 0 42 36" fill="currentColor" aria-hidden="true"><path d="M1 34 18 2h8L9 34zm13 0 13-24 14 24h-9l-5-9-5 9z"/></svg>';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
  }
  const cards = themes.map(t=>`<button class="card" data-theme="${t.id}" aria-label="${t.name}" title="${t.name}">
    <span class="thumb"><canvas aria-hidden="true"></canvas></span><span>${t.name}<i>${icon('check')}</i></span></button>`).join('');
  const swatches = colors.map((color,i)=>`<button class="swatch" aria-label="${names[i]}" title="${names[i]}" style="--color:${color}" data-color="${color}"><i>${icon('check')}</i></button>`).join('');
  const states=new WeakMap();
  const displayed=new WeakMap();
  function bindColor(root,key,picker,hex,save,reset){
    const change=value=>save(Axis.colorPatch(states.get(root),key,value));
    picker.oninput=()=>change(picker.value);
    hex.oninput=()=>{
      const value='#'+hex.value.trim().replace(/^#/,'');
      if(Axis.hex(value)) change(value);
    };
    hex.onkeydown=e=>{if(e.key==='Enter'||e.key==='Escape') hex.blur()};
    hex.onblur=()=>hex.value=displayed.get(root)[key];
    if(reset) reset.onclick=()=>change('');
  }
  function paint(root,p,tones){
    states.set(root,p);
    const t=palette(Axis.withCover(p,tones));
    displayed.set(root,t);
    // Keep the editor legible even when the user gives text and background the same colour.
    const editor=palette({theme:p.theme,[Axis.colorKey(p.theme)]:{a:t.a}});
    for (const key of ['bg','panel','control','fg','muted','a','link','ink']) root.style.setProperty('--'+key,editor[key]);
    root.style.colorScheme=editor.light?'light':'dark';
    root.querySelectorAll('[data-theme]').forEach(b=>{
      const id=+b.dataset.theme;
      b.setAttribute('aria-pressed',id===p.theme);
      AxisSky.draw(b.querySelector('canvas'),palette(p,id),288);
    });
    root.querySelectorAll('[data-color]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.color===t.a));
    root.querySelectorAll('[data-filter-error]').forEach(el=>el.hidden=!p.filterError);
    root.querySelectorAll('[data-pref]').forEach(el=>{
      const key=el.dataset.pref;
      if (key==='autoAccent') el.closest('label').hidden=!Axis.canSample(p);
      if (key==='skyMotion') el.closest('label').hidden=!t.glow||p.useWallpaper||!p.backdrop||!p.motion;
      if (key==='snow') el.checked=AxisSnow.selected(p);
      else if (el.type==='checkbox') el.checked=p[key] && (key!=='autoAccent'||p.coverMode==='off');
      else el.value=p[key];
      if (el.type==='range') el.nextElementSibling.textContent=p[key]+(key==='radius'?' px':'%');
    });
    return t;
  }
  function controls(root,change){
    const snowSwitch=root.querySelector('[data-pref=snow]');
    if(snowSwitch) AxisSnow.reduced.addEventListener('change',()=>{
      snowSwitch.checked=AxisSnow.selected(states.get(root));
    });
    root.querySelectorAll('[data-theme]').forEach(b=>b.onclick=()=>change({theme:+b.dataset.theme,enabled:true}));
    root.querySelectorAll('[data-color]').forEach(b=>b.onclick=()=>change(Axis.colorPatch(states.get(root),'a',b.dataset.color)));
    root.querySelectorAll('[data-pref]').forEach(el=>el.oninput=()=>{
      const v=el.type==='checkbox'?el.checked:el.type==='range'?+el.value:el.value;
      const delta={[el.dataset.pref]:v};
      if(el.dataset.pref==='snow') delta.snowWhenReduced=v && AxisSnow.reduced.matches;
      if(el.dataset.pref==='autoAccent' && v) Object.assign(delta,{enabled:true,coverMode:'off'});
      if(el.dataset.pref==='coverMode' && v!=='off') delta.enabled=true;
      change(delta);
    });
  }
  // Each key is stored independently so an open popup cannot overwrite changes from another window.
  async function connect(onPaint, status=()=>{}){
    let prefs=normalize();
    const update=delta=>{prefs=normalize({...prefs,...delta});onPaint(prefs)};
    try {
      if (ext) {
        const saved=await chrome.storage.local.get(null);
        if(!saved.skyCollection){
          // Old theme numbers and background opacity refer to the retired artwork.
          const first={skyCollection:true,theme:0,strength:Axis.defaults.strength};
          if(Axis.hex(saved.accent)) first.colors0={a:saved.accent};
          await chrome.storage.local.set(first);
          Object.assign(saved,first);
        }
        update(saved);
        chrome.storage.onChanged.addListener((changes,area)=>{
          if (area!=='local') return;
          const delta={};
          for (const [k,v] of Object.entries(changes)) if (Object.hasOwn(Axis.defaults,k)) delta[k]=v.newValue;
          if(Object.keys(delta).length) update(delta);
        });
      } else {
        update(JSON.parse(localStorage.getItem('axis')||'{}'));
        window.addEventListener('storage',e=>{if(e.key==='axis') update(JSON.parse(e.newValue||'{}'))});
      }
    }catch{onPaint(prefs);status(false)}
    return async (delta,{transactional=Object.hasOwn(delta,'wallpaper')}={})=>{
      // Only display an imported theme or image once its local write succeeds.
      if (!transactional) update(delta);
      try {
        if (ext) await chrome.storage.local.set(delta);
        else localStorage.setItem('axis',JSON.stringify({...prefs,...delta}));
        if (transactional) update(delta);
        status(true);
        return true;
      }catch{status(false);return false}
    };
  }
  Object.defineProperty(globalThis,'AxisUI',{value:{ext,icon,paint,cards,swatches,controls,bindColor,connect}});
})();
