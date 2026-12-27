(async()=>{
  'use strict';
  const {icon,paint,cards,swatches,controls,connect}=AxisUI;
  const $=q=>document.querySelector(q);
  const $$=q=>document.querySelectorAll(q);
  const root=document.documentElement;
  const dialog=$('#dialog');
  const wallpaper=AxisWallpaper();
  const profiles=AxisProfiles();
  const sampleSky=AxisSky.scene($('#sampleSky'),480);
  const sampleSnow=AxisSnow.scene($('#sample .sampleSnow'));
  const snowPreview=AxisSnow.scene($('#snowPreview'));
  let state,tab='themes';
  $$('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
  $('#cards').innerHTML=cards;
  $('#swatches').innerHTML=swatches;
  const fields=[];
  for (const [index,[title,entries]] of Axis.groups.entries()) {
    const group=document.createElement('section');
    group.innerHTML='<h3>'+title+'</h3>';
    for (const [key,label] of Object.entries(entries)){
      const row=document.createElement('div');
      row.className='tone';
      row.innerHTML=`<label for="pick-${key}">${label}</label>
        <div class="picker"><label><input id="pick-${key}" type="color"></label>
          <input type="text" maxlength="7" spellcheck="false" aria-label="${label} в формате HEX" data-hex="${key}"></div>
        <button type="button" aria-label="Вернуть исходный цвет — ${label}" title="Вернуть исходный цвет">${icon('reset')}</button>`;
      group.append(row);
      fields.push({key,group,picker:row.querySelector('input'),hex:row.querySelector('[data-hex]'),reset:row.querySelector('button')});
    }
    $('#colorGroups').children[index<2?0:1].append(group);
  }
  function preview(p,t,sample=$('#sample'),draw=sampleSky,snow=sampleSnow){
    sample.style.setProperty('--caption',t.caption);
    for(const {key} of fields) sample.style.setProperty('--'+key,t[key]||'transparent');
    draw(p.backdrop&&!p.useWallpaper&&t.glow?t:null,p.motion&&p.skyMotion,p.strength);
    snow(p,t.light);
    const photo=sample.querySelector('img');
    photo.hidden=!p.backdrop||!p.useWallpaper;
    if(!photo.hidden){
      if(photo.getAttribute('src')!==p.wallpaper) photo.src=p.wallpaper;
      photo.style.opacity=p.photoStrength/100;
      photo.style.objectFit=p.fit;
    }else photo.removeAttribute('src');
  }
  function showSnow(){
    const t=Axis.palette(state);
    const note=$('#snowNote');
    note.textContent=!state.enabled?'Оформление Axis отключено.':
      !state.motion?'Включите анимации во вкладке «Интерфейс».':
      !AxisSnow.selected(state)?'В системе ограничены анимации. Снег можно включить здесь.':'';
    note.hidden=!state.snow || !note.textContent;
    $('#snowAmount').hidden=$('#snowPreview').hidden=!state.snow || !note.hidden;
    $('#snowPreview').style.background=t.bg;
    snowPreview(state,t.light);
  }
  AxisSnow.reduced.addEventListener('change',showSnow);
  function updateField(key,picker,hex,reset,t,edits){
    if(!t[key]) return;
    picker.parentElement.style.background=t[key];
    if(picker.value!==t[key].toLowerCase()) picker.value=t[key];
    if(document.activeElement!==hex) hex.value=t[key];
    reset.disabled=!edits[key] && !(key==='a' && Axis.fromPhoto(state));
  }
  function render(p){
    state=p;
    const t=paint(root,p);
    document.body.classList.toggle('still',!p.motion);
    $('#paused').hidden=p.enabled;
    $('#themeName').textContent=t.name;
    const edits=p[Axis.colorKey(p.theme)];
    updateField('a',$('#custom'),$('#hex'),$('#original'),t,edits);
    wallpaper.render(p);
    showSnow();
    profiles.render(p);
    $('#original').hidden=!edits.a&&!Axis.fromPhoto(p);
    $('#editing').textContent=t.name;
    $('#coverHint').hidden=p.coverMode==='off';
    $('#coverHint').textContent=p.coverMode==='theme'
      ?'Здесь показаны базовые цвета. Правка цвета отключит подбор по обложке.'
      :'Акцент зависит от обложки. Выберите свой акцент, чтобы отключить подбор.';
    $('#clearColors').disabled=!Object.keys(edits).length&&!Axis.fromPhoto(p);
    for(const {key,picker,hex,reset,group} of fields){
      group.hidden=!t[key];
      updateField(key,picker,hex,reset,t,edits);
    }
    if(tab==='colors') preview(p,t);
    $('[data-pref=side]').disabled=!p.launcher;
  }
  const save=await connect(render,ok=>{
    $('#saved').classList.toggle('failed',!ok);
    $('#saved').textContent=ok?'Сохранено':'Не удалось сохранить';
  });
  AxisThemeTransfer(()=>state,save,preview);
  controls(root,save);
  wallpaper.bind(save);
  const step=n=>save({theme:(state.theme+Axis.themes.length+n)%Axis.themes.length,enabled:true});
  fields.forEach(({key,picker,hex,reset})=>AxisUI.bindColor(root,key,picker,hex,save,reset));
  AxisUI.bindColor(root,'a',$('#custom'),$('#hex'),save,$('#original'));
  $('#clearColors').onclick=()=>save({[Axis.colorKey(state.theme)]:{},coverMode:'off',...(Axis.fromPhoto(state)?{autoAccent:false}:{})});
  $('#resumeStyle').onclick=()=>save({enabled:true});
  $('#reset').onclick=()=>{dialog.returnValue='';dialog.showModal()};
  dialog.onclose=()=>{if(dialog.returnValue==='yes') save({...Axis.defaults,wallpaper:state.wallpaper,photoAccent:state.photoAccent})};
  function switchTab(b){
    tab=b.dataset.tab;
    $$('[data-tab]').forEach(item=>item===b?item.setAttribute('aria-current','page'):item.removeAttribute('aria-current'));
    $$('main>section').forEach(s=>s.hidden=s.id!==tab);
    profiles.show(tab==='profiles');
    if(tab==='colors') preview(state,Axis.palette(state));
    else {sampleSky(null);sampleSnow(null)}
    window.scrollTo(0,0);
  }
  $$('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b));
  if(/^#profiles(?:\/|$)/.test(location.hash))switchTab($('[data-tab=profiles]'));
  $$('[data-route]').forEach(b=>b.onclick=()=>{
    $('details').open=false;
    const url=Axis.origin+(Axis.routes[b.dataset.route]||Axis.routes.home);
    window.open(url,'_blank','noopener,noreferrer');
  });
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('details')) $('details').open=false});
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape') $('details').open=false;
    if(document.querySelector('dialog[open]') || e.altKey || e.metaKey || e.shiftKey || e.target.matches('input,select,textarea')) return;
    if (e.ctrlKey && e.key==='Enter') $('[data-route=home]').click();
    else if (!e.ctrlKey && tab==='themes' && ['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault();
      step(e.key==='ArrowLeft'?-1:1);
      if (e.target.closest('.card')) $('.card[aria-pressed=true]').focus();
    }
  });
})();
