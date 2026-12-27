globalThis.AxisThemeTransfer=function(current,save,preview){
  'use strict';
  const $=q=>document.querySelector(q);
  const api=AxisThemeFile;
  const dialog=$('#themeTransfer'),scope=$('#themeScope'),input=$('#themeFile');
  const include=$('#includePhoto'),name=$('#themeFilename'),submit=$('#confirmTransfer');
  const status=$('#transferStatus'),undo=$('#undoTheme');
  const sample=$('#sample').cloneNode(true);
  sample.removeAttribute('id');
  const sky=sample.querySelector('.sampleSky');
  sky.removeAttribute('id');
  const draw=AxisSky.scene(sky,480);
  const snow=AxisSnow.scene(sample.querySelector('.sampleSnow'));
  let snapshot,imported,history,busy=false;
  const title=id=>Axis.themes[api.ids.indexOf(id)].name;
  const take=(p,keys)=>Object.fromEntries(keys.map(k=>[k,p[k]]));
  const filename=()=>name.value.trim().replace(/(?:\.axis)?\.json$/i,'')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/[. ]+$/,'').trim();
  function notify(message,failed=false){
    status.hidden=false;
    status.classList.toggle('failed',failed);
    status.querySelector('span').textContent=message;
    undo.hidden=!history;
  }
  function warn(message=''){
    $('#transferError').textContent=message;
    $('#transferError').hidden=!message;
  }
  function render(){
    warn();
    const all=scope.value==='*';
    const doc=imported||api.create(snapshot,all,include.checked);
    const delta=api.patch(doc,scope.value,include.checked);
    const p=Axis.normalize({...snapshot,...delta});
    const t=Axis.palette(p);
    preview(p,t,sample,draw,snow);
    const note=[];
    if(imported){
      note.push(all?'Заменит палитры всех шести тем. Активной станет «'+t.name+'».':
        'Заменит палитру «'+t.name+'» и применит параметры оформления из файла.');
      if(snapshot.wallpaper && !delta.useWallpaper)note.push('Ваш рисунок останется сохранённым.');
      if(p.coverMode!=='off')note.push('Цвета будут меняться по обложке трека.');
    }else{
      note.push('В файл войдут цвета, настройки фона и снега, скругление обложек и режим «По обложке».');
      if(Axis.fromPhoto(snapshot) && !include.checked)note.push(all?
        'Вместо цвета рисунка сохранятся исходные акценты каждой темы.':'Акцент из рисунка сохранится как обычный цвет.');
      else if(!include.checked)note.push('Личные изображения в файл не попадут.');
    }
    $('#transferNote').textContent=note.join(' ');
  }
  function show(doc){
    $('#transferPreview').append(sample);
    imported=doc;
    snapshot=current();
    const id=doc?.base||api.ids[snapshot.theme];
    const bundle=doc && Object.keys(doc.palettes).length>1;
    const entries=doc?Object.keys(doc.palettes):[id];
    scope.replaceChildren(...entries.map(key=>new Option(title(key),key)));
    if(!doc||bundle)scope.add(new Option('Все 6 тем','*'));
    scope.value=bundle?'*':id;
    $('#transferTitle').textContent=doc?(bundle?'Импорт тем':'Импорт темы'):'Экспорт темы';
    $('#transferChoice span').textContent=doc?(bundle?'Что применить':'Тема'):'Что сохранить';
    scope.disabled=!!doc&&!bundle;
    $('#transferName').hidden=!!doc;
    name.value='Axis - '+title(id);
    $('#transferPhoto').hidden=doc?!doc.photo:!(snapshot.backdrop&&snapshot.useWallpaper);
    include.checked=!!doc?.photo && !snapshot.wallpaper;
    $('#photoAction').textContent=doc?'Применить фон из файла':'Добавить фон в файл';
    $('#transferPhoto small').textContent=doc?
      (snapshot.wallpaper?'При включении рисунок из файла заменит ваш сохранённый фон.':'Рисунок из файла станет фоном SoundCloud.'):
      'Изображение увидят все, кому вы передадите файл.';
    submit.textContent=doc?'Применить':'Скачать JSON';
    render();
    dialog.showModal();
  }
  function lock(value){
    busy=value;
    $('#importTheme').disabled=$('#exportTheme').disabled=submit.disabled=$('#cancelTransfer').disabled=undo.disabled=value;
  }
  async function open(file){
    if(!file || dialog.open || busy)return;
    lock(true);
    let doc;
    try{doc=await api.read(file)}
    catch(e){notify(e.message,true);return}
    finally{lock(false)}
    show(doc);
  }
  function download(){
    if(!filename()){warn('Введите имя файла.');name.focus();return}
    const doc=api.create(snapshot,scope.value==='*',include.checked);
    const url=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)+'\n'],{type:'application/json'}));
    const a=document.createElement('a');
    a.download=filename()+'.axis.json';
    a.href=url;
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    dialog.close();
  }
  async function apply(){
    const delta={...api.patch(imported,scope.value,include.checked),enabled:true};
    const keys=Object.keys(delta);
    const before=take(current(),keys);
    const after=take(Axis.normalize({...current(),...delta}),keys);
    lock(true);
    try{
      if(!await save(delta,{transactional:true}))return warn('Не удалось сохранить тему. Проверьте свободное место в браузере.');
      history={before,after};
      notify(scope.value==='*'?'Импортированы все шесть тем.':'Тема «'+title(scope.value)+'» применена.');
      dialog.close();
    }finally{lock(false)}
  }
  undo.onclick=async()=>{
    if(!history || busy)return;
    const {before,after}=history;
    if(Object.keys(after).some(k=>JSON.stringify(current()[k])!==JSON.stringify(after[k]))){
      history=null;
      return notify('После импорта оформление изменилось. Новые правки сохранены.');
    }
    lock(true);
    try{
      if(!await save(before,{transactional:true}))return notify('Не удалось отменить импорт.',true);
      history=null;
      notify('Прежнее оформление восстановлено.');
    }finally{lock(false)}
  };
  $('#exportTheme').onclick=()=>show(null);
  $('#importTheme').onclick=()=>input.click();
  input.onchange=()=>{const file=input.files[0];input.value='';open(file)};
  const cards=$('#cards');
  cards.ondragover=e=>{
    if(!e.dataTransfer.types.includes('Files'))return;
    e.preventDefault();
    e.dataTransfer.dropEffect='copy';
    cards.classList.add('receiving');
  };
  cards.ondragleave=e=>{if(!cards.contains(e.relatedTarget))cards.classList.remove('receiving')};
  cards.ondrop=e=>{
    e.preventDefault();
    cards.classList.remove('receiving');
    if(e.dataTransfer.files.length!==1)return notify('Перетащите один файл темы.',true);
    open(e.dataTransfer.files[0]);
  };
  scope.onchange=()=>{
    if(!imported && ['Axis - '+Axis.themes[snapshot.theme].name,'Axis - Все темы'].includes(name.value))
      name.value=scope.value==='*'?'Axis - Все темы':'Axis - '+title(scope.value);
    render();
  };
  include.onchange=render;
  $('#cancelTransfer').onclick=()=>dialog.close();
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  dialog.onclose=()=>{
    draw(null);
    snow(null);
    sample.querySelector('img').removeAttribute('src');
    sample.remove();
    snapshot=imported=null;
  };
  dialog.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    if(!busy)imported?apply():download();
  };
  name.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit.click()}};
};
