globalThis.AxisProfiles=function(){
  'use strict';
  const $=sel=>document.querySelector(sel);
  const scope=$('#bannerScope'),stage=$('#bannerStage'),input=$('#bannerFile');
  const pick=$('#bannerPick'),replace=$('#bannerReplace'),remove=$('#bannerRemove');
  const y=$('#bannerY'),light=$('#bannerLight'),animate=$('#bannerMotion');
  const presets=document.querySelectorAll('[data-banner]');
  const {file,read,prepare,player}=AxisBannerMedia;
  const preview=player($('#bannerPreview'));
  const storage=AxisUI.ext?chrome.storage.local:null;
  const target=location.hash.match(/^#profiles\/([a-z0-9_-]{1,100})$/)?.[1];
  const prefix='banner:';
  let active=target||'*',entry=null,prefs,shown=false,revision=0,busy=false;
  const key=()=>prefix+active;
  const error=text=>{
    $('#bannerError').hidden=!text;
    $('#bannerError').textContent=text;
  };
  function lock(value){
    busy=value;
    for(const el of [scope,pick,replace,remove,light,y,animate,...presets])el.disabled=value;
    stage.setAttribute('aria-busy',value);
  }
  function update(){
    if(!entry)return;
    for(const control of [y,light])control.nextElementSibling.textContent=control.value+'%';
    $('#bannerMotionNote').textContent=!prefs.motion?'Анимации отключены на вкладке «Интерфейс».':
      matchMedia('(prefers-reduced-motion: reduce)').matches?'В системе включено уменьшение движения.':
      entry.format==='GIF'?'При отключении останется первый кадр.':'Видео повторяется без звука.';
    preview.update(entry,prefs.motion);
  }
  function render(p){
    prefs=p;
    if(shown)update();
  }
  function display(values){
    const artists=new Set([target,active,...Object.keys(values).filter(k=>k.startsWith(prefix)).map(k=>k.slice(prefix.length))]);
    scope.replaceChildren(new Option('Все профили','*'));
    for(const name of [...artists].filter(v=>v && v!=='*').sort()){
      scope.add(new Option('@'+name,name));
    }
    scope.value=active;
    entry=values[key()]||null;
    for(const el of presets)el.setAttribute('aria-pressed',el.dataset.banner===entry?.preset);
    $('#bannerActions').hidden=$('#bannerAdjust').hidden=!entry;
    pick.hidden=!!entry;
    $('#bannerHint').textContent=active==='*'
      ?'Для одного артиста нажмите «Фон профиля» в правом нижнем углу его шапки на SoundCloud.'
      :entry?'Этот фон виден только на странице @'+active+'.':
        values[prefix+'*']?'Сейчас у @'+active+' общий фон. Выберите файл, чтобы заменить его только здесь.':
        'Выбранный фон будет виден только на странице @'+active+'.';
    if(!entry)return;
    const size=entry.size<1048576?Math.ceil(entry.size/1024)+' КБ':
      (entry.size/1048576).toLocaleString('ru-RU',{maximumFractionDigits:1})+' МБ';
    $('#bannerFileInfo').textContent=entry.format+' · '+size;
    y.value=entry.y;
    light.value=entry.light;
    animate.checked=entry.animate;
    update();
  }
  async function load(){
    const token=++revision;
    error('');
    preview.stop();
    if(!storage){
      lock(true);
      return error('Откройте настройки установленного расширения Axis в браузере.');
    }
    try{
      const data=await storage.get(null);
      if(token!==revision)return;
      display(data);
      if(!entry)return;
      const media=await prepare(await read(entry));
      if(token!==revision)return media.destroy();
      preview.show(media,entry,prefs.motion);
    }catch{if(token===revision)error('Не удалось открыть сохранённый фон. Выберите файл заново.')}
  }
  async function changeFile(chosen,preset=''){
    if(busy||!storage)return;
    const slot=key();
    const previous=entry;
    let candidate,storedId,committed=false;
    ++revision;
    lock(true);
    error('');
    try{
      let next=null;
      if(preset)chosen=await read({preset});
      if(chosen){
        candidate=await prepare(chosen);
        const id=crypto.randomUUID();
        const format=chosen.type==='video/webm'?'WebM':chosen.type.split('/')[1].toUpperCase();
        next={id,preset,format,size:chosen.size,y:50,light:90,animate:true};
        if(!preset){
          // Copy the bytes, not a handle to the user's original path.
          await file('put',id,new Blob([await chosen.arrayBuffer()],{type:chosen.type}));
          storedId=id;
        }
        await storage.set({[slot]:next,enabled:true,profileBanners:true});
      }else await storage.remove(slot);
      committed=true;
      if(previous&&!previous.preset)await file('delete',previous.id).catch(()=>{});
      if(shown){
        const values=await storage.get(null);
        display(values);
        if(next && next.id===entry?.id){
          preview.show(candidate,entry,prefs.motion);
          candidate=null;
        }else preview.stop();
      }
    }catch(e){
      if(storedId&&!committed)await file('delete',storedId).catch(()=>{});
      error(e.message && /[А-Яа-я]/.test(e.message)?e.message:'Не удалось сохранить фон. Проверьте свободное место в браузере.');
    }finally{
      candidate?.destroy();
      lock(false);
    }
  }
  function adjust(){
    entry={...entry,y:+y.value,light:+light.value,animate:animate.checked};
    update();
  }
  for(const control of [y,light,animate]){
    control.oninput=adjust;
    control.onchange=async()=>{
      if(!entry || !storage)return;
      const slot=key(),revisionId=entry.id;
      const current=(await storage.get(slot))[slot];
      if(current?.id!==revisionId || slot!==key())return;
      try{await storage.set({[slot]:entry})}
      catch{error('Не удалось сохранить настройки фона.')}
    };
  }
  pick.onclick=replace.onclick=()=>input.click();
  for(const el of presets)el.onclick=()=>{
    if(entry?.preset!==el.dataset.banner)changeFile(null,el.dataset.banner);
  };
  input.onchange=()=>{
    const chosen=input.files[0];
    input.value='';
    if(chosen)changeFile(chosen);
  };
  remove.onclick=()=>changeFile(null);
  scope.onchange=()=>{active=scope.value;load()};
  stage.ondragover=e=>{
    if(!e.dataTransfer.types.includes('Files')||busy)return;
    e.preventDefault();
    e.dataTransfer.dropEffect='copy';
    stage.classList.add('dragging');
  };
  stage.ondragleave=e=>{if(!stage.contains(e.relatedTarget))stage.classList.remove('dragging')};
  stage.ondrop=e=>{
    e.preventDefault();
    stage.classList.remove('dragging');
    if(e.dataTransfer.files.length!==1)return error('Перетащите один файл.');
    changeFile(e.dataTransfer.files[0]);
  };
  if(storage)chrome.storage.onChanged.addListener((items,area)=>{
    if(area==='local' && shown && !busy && Object.keys(items).some(k=>k.startsWith(prefix)&&
        items[k].newValue?.id!==items[k].oldValue?.id))load();
  });
  return {render,show(value){
    shown=value;
    if(value)load();
    else {revision++;preview.stop()}
  }};
};
