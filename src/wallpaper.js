// Only the extension's options page sees the selected file. Re-encoding
// removes its metadata, normalizes orientation and bounds the stored copy.
globalThis.AxisWallpaper=function(){
  'use strict';
  const $=q=>document.querySelector(q);
  const area=$('#wallpaperRow'),picker=$('#wallFile'),upload=$('#upload');
  const hint=$('#fileHint'),error=$('#fileError'),image=$('#photo');
  const remove=$('#removePhoto'),toggle=$('#wallToggle');
  const emptyHint=hint.textContent;
  let state,busy=false,previous='';
  function render(p){
    state=p;
    const has=!!p.wallpaper,active=p.useWallpaper&&p.backdrop;
    if(previous!==p.wallpaper){
      previous=p.wallpaper;
      if(has) image.src=p.wallpaper;
      else image.removeAttribute('src');
    }
    image.style.objectFit=p.fit;
    image.style.opacity=active?p.photoStrength/100:1;
    $('#preview').hidden=remove.hidden=toggle.hidden=!has;
    toggle.textContent=active?'Вернуть фон темы':'Использовать свой фон';
    const plain=!Axis.themes[p.theme].glow;
    $('[data-pref=backdrop]').hidden=plain&&!p.useWallpaper;
    $('#strengthRow').hidden=plain||!p.backdrop||p.useWallpaper;
    $('#fitRow').hidden=$('#photoStrengthRow').hidden=!active;
    hint.textContent=has?(active?'Свой фон':'Свой фон сохранён'):emptyHint;
    $('#upload span').textContent=busy?'Обработка…':has?'Заменить':'Загрузить фон';
    upload.disabled=remove.disabled=toggle.disabled=busy;
  }
  function message(text){
    error.textContent=text;
    error.hidden=!text;
  }
  async function encode(file){
    if(!['image/jpeg','image/png','image/webp','image/avif'].includes(file.type)){
      throw new Error('Выберите изображение JPG, PNG, WebP или AVIF.');
    }
    if(!file.size) throw new Error('Файл пуст. Выберите другое изображение.');
    if(file.size>32*1024*1024) throw new Error('Выберите изображение размером до 32 МБ.');
    const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'}).catch(()=>null);
    if(!bitmap) throw new Error('Не удалось прочитать изображение. Проверьте файл и попробуйте снова.');
    const canvas=document.createElement('canvas');
    try {
      const {width:w,height:h}=bitmap;
      const photoAccent=AxisSample(bitmap)?.accent||'';
      let scale=Math.min(1,3840/Math.max(w,h),Math.sqrt(8294400/(w*h)));
      for (const quality of [.91,.83,.76,.72]){
        canvas.width=Math.max(1,Math.round(w*scale));
        canvas.height=Math.max(1,Math.round(h*scale));
        const ctx=canvas.getContext('2d');
        ctx.imageSmoothingQuality='high';
        ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));
        if(blob && blob.type==='image/webp' && blob.size<=2950000){
          const wallpaper=await new Promise((resolve,reject)=>{
            const reader=new FileReader();
            reader.onload=()=>resolve(reader.result);
            reader.onerror=()=>reject(new Error('Ошибка чтения файла.'));
            reader.readAsDataURL(blob);
          });
          return {wallpaper,photoAccent};
        }
        scale*=.82;
      }
      throw new Error('Не удалось подготовить фон. Выберите изображение поменьше.');
    } finally {bitmap.close();canvas.width=canvas.height=0}
  }
  function bind(save){
    // Older versions saved the image without the palette. Analyse it once.
    if(state.wallpaper && !state.photoAccent){
      const previousImage=state.wallpaper;
      image.decode().then(()=>{
        if(state.wallpaper!==previousImage || busy || state.photoAccent) return;
        const photoAccent=sampleAccent(image);
        if(photoAccent) save({photoAccent});
      }).catch(()=>{ /* The existing manual palette still works. */ });
    }
    async function importFile(file){
      if(busy||!file) return;
      busy=true;
      message('');
      render(state);
      $('#reset').disabled=true;
      try{
        const {wallpaper,photoAccent}=await encode(file);
        if(!await save({wallpaper,photoAccent,autoAccent:true,coverMode:'off',useWallpaper:true,backdrop:true,enabled:true})){
          message('Не удалось сохранить фон в браузере. Попробуйте изображение поменьше.');
        }
      }catch(e){message(e.message||'Не удалось загрузить фон.')}
      finally{busy=false;render(state);$('#reset').disabled=false}
    }
    upload.onclick=()=>picker.click();
    picker.onchange=()=>{
      const file=picker.files[0];
      picker.value='';
      importFile(file);
    };
    toggle.onclick=()=>{
      message('');
      save({useWallpaper:!(state.useWallpaper&&state.backdrop),backdrop:true,enabled:true});
    };
    remove.onclick=async()=>{
      message('');
      if(!await save({wallpaper:'',photoAccent:'',autoAccent:true,useWallpaper:false,photoStrength:Axis.defaults.photoStrength,fit:Axis.defaults.fit})){
        message('Не удалось удалить фон из браузера.');
      }
    };
    area.ondragover=e=>{
      if(!e.dataTransfer.types.includes('Files'))return;
      e.preventDefault();
      e.dataTransfer.dropEffect='copy';
      area.classList.add('dragging');
    };
    area.ondragleave=e=>{if(!area.contains(e.relatedTarget))area.classList.remove('dragging')};
    area.ondrop=e=>{
      e.preventDefault();
      area.classList.remove('dragging');
      if(e.dataTransfer.files.length!==1) return message('Перетащите одно изображение.');
      importFile(e.dataTransfer.files[0]);
    };
    for (const name of ['dragover','drop']) document.addEventListener(name,e=>{
      if(e.dataTransfer.types.includes('Files'))e.preventDefault();
    });
  }
  return {render,bind};
};
