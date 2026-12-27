// Files contain the saved overrides, not a transient palette derived from a track.
// Stable ids keep a file portable when the display language changes.
globalThis.AxisThemeFile=(()=>{
  'use strict';
  const format='soundcloud-axis.theme';
  const ids=['galaxy','violet','aurora','nova','dark','light'];
  const originalSettings=['backdrop','strength','skyMotion','radius','coverMode'];
  const settings=[...originalSettings,'snow','snowDensity'];
  const fieldsFor=doc=>doc.version===1?originalSettings:settings;
  const photoFields=['wallpaper','fit','photoStrength','autoAccent','photoAccent'];
  const fields=new Set(Axis.groups.flatMap(([,group])=>Object.keys(group)));
  const pick=(data,keys)=>Object.fromEntries(keys.map(k=>[k,data[k]]));
  const object=value=>value!==null && typeof value==='object' && !Array.isArray(value);
  const exact=(value,keys)=>object(value) && Object.keys(value).length===keys.length &&
    keys.every(k=>Object.hasOwn(value,k));
  function check(ok,reason='Некорректный файл темы. Выберите файл .axis.json из SoundCloud Axis.'){
    if(!ok)throw new Error(reason);
  }

  function create(p,all,includePhoto){
    const base=ids[p.theme];
    const doc={format,version:2,base,palettes:{},appearance:pick(p,settings)};
    const withPhoto=includePhoto && p.backdrop && p.useWallpaper && p.wallpaper;
    for(const t of Axis.themes){
      if(!all && t.id!==p.theme)continue;
      const edits={...p[Axis.colorKey(t.id)]};
      // Share the visible accent for a single theme, but keep all six
      // independent manual accents intact in a full backup.
      if(!all && !withPhoto && Axis.fromPhoto(p))edits.a=Axis.palette(p,t.id).a;
      doc.palettes[ids[t.id]]=edits;
    }
    if(withPhoto)doc.photo=pick(p,photoFields);
    return doc;
  }

  async function checkImage(value){
    const invalid='Фоновый рисунок повреждён или слишком большой.';
    const prefix='data:image/webp;base64,';
    check(typeof value==='string' && value.startsWith(prefix) && value.length<=4000000,invalid);
    let bitmap;
    try{
      const data=value.slice(prefix.length);
      const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
      const tag=(i,n)=>String.fromCharCode(...bytes.slice(i,i+n));
      const size=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
      check(tag(0,4)==='RIFF' && tag(8,4)==='WEBP' && size.getUint32(4,true)===bytes.length-8,invalid);
      // Bound the frame before decoding. Axis only exports still WebP images.
      let w,h;
      switch(tag(12,4)){
        case 'VP8 ': w=size.getUint16(26,true)&16383;h=size.getUint16(28,true)&16383;break;
        case 'VP8L': {
          const info=size.getUint32(21,true);
          w=(info&16383)+1;h=((info>>>14)&16383)+1;break;
        }
        case 'VP8X':
          check(!(bytes[20]&2),invalid);
          w=(size.getUint32(24,true)&0xffffff)+1;
          h=(size.getUint32(27,true)&0xffffff)+1;break;
      }
      check(w>0 && h>0 && w<=3840 && h<=3840 && w*h<=8300000,invalid);
      bitmap=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));
      check(bitmap.width===w && bitmap.height===h,invalid);
    }catch{throw new Error(invalid)}
    finally{bitmap?.close()}
  }

  async function read(file){
    check(file.size>0 && file.size<=4*1024*1024,'Нужен непустой файл темы до 4 МБ.');
    let doc;
    try{doc=JSON.parse((await file.text()).replace(/^\uFEFF/,''))}
    catch{throw new Error('Не удалось прочитать JSON. Проверьте файл темы.')}
    check(object(doc) && doc.format===format);
    check(doc.version===1||doc.version===2,'Эта версия файла темы не поддерживается.');
    const hasPhoto=Object.hasOwn(doc,'photo');
    check(exact(doc,['format','version','base','palettes','appearance',...(hasPhoto?['photo']:[])]));
    check(ids.includes(doc.base) && (exact(doc.palettes,ids) || exact(doc.palettes,[doc.base])));
    for(const [key,edits] of Object.entries(doc.palettes)){
      const theme=Axis.themes[ids.indexOf(key)];
      check(object(edits) && Object.entries(edits).every(([k,v])=>fields.has(k) &&
        (theme.glow || !['glow','stars'].includes(k)) && Axis.hex(v)),'Проверьте цвета темы. Нужен формат #RRGGBB.');
    }
    const a=doc.appearance;
    check(exact(a,fieldsFor(doc)) && ['off','accent','theme'].includes(a.coverMode));
    const valid=Axis.normalize(a);
    check(fieldsFor(doc).every(k=>valid[k]===a[k]),'Некорректные настройки оформления.');
    if(hasPhoto){
      const photo=doc.photo;
      check(exact(photo,photoFields) && a.backdrop && typeof photo.autoAccent==='boolean' &&
        ['cover','contain'].includes(photo.fit) && Number.isInteger(photo.photoStrength) &&
        photo.photoStrength>=5 && photo.photoStrength<=100 && (photo.photoAccent==='' || Axis.hex(photo.photoAccent)));
      await checkImage(photo.wallpaper);
    }
    return doc;
  }

  // Never apply unrelated browser, profile or playback settings from a file.
  function patch(doc,scope,includePhoto){
    const theme=ids.indexOf(scope==='*'?doc.base:scope);
    const delta={theme,...pick(doc.appearance,fieldsFor(doc)),useWallpaper:false};
    for(const [key,colors] of Object.entries(doc.palettes)){
      if(scope==='*' || key===scope)delta[Axis.colorKey(ids.indexOf(key))]={...colors};
    }
    if(doc.photo){
      if(includePhoto)Object.assign(delta,pick(doc.photo,photoFields),{useWallpaper:true});
      else if(scope!=='*' && doc.photo.autoAccent && doc.photo.photoAccent){
        const original=Axis.normalize({...delta,...doc.photo,useWallpaper:true});
        for(const t of Axis.themes){
          const key=Axis.colorKey(t.id);
          if(delta[key])delta[key].a=Axis.palette(original,t.id).a;
        }
      }
    }
    return delta;
  }
  return {create,read,patch,ids};
})();
