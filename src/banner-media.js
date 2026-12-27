// Files stay as blobs in extension storage. The synchronised controls only need
// a random identifier and the crop, brightness and motion settings.
globalThis.AxisBannerMedia=(()=>{
  'use strict';
  let database;
  function open(){
    if(!database) database=new Promise((resolve,reject)=>{
      const req=indexedDB.open('axis-profile-media',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('files');
      req.onerror=()=>{database=null;reject(req.error)};
      req.onsuccess=()=>resolve(req.result);
    });
    return database;
  }
  async function file(action,id,blob){
    const db=await open();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('files',action==='get'?'readonly':'readwrite');
      const store=tx.objectStore('files');
      const req=action==='put'?store.put(blob,id):store[action](id);
      tx.oncomplete=()=>resolve(req.result);
      tx.onabort=()=>reject(tx.error);
    });
  }

  async function read(entry){
    if(!entry.preset)return file('get',entry.id);
    const path=entry.preset==='polar'?'polar.webm':'pulse.gif';
    const response=await fetch(chrome.runtime.getURL(path));
    if(!response.ok)throw new Error('Не удалось прочитать встроенный фон.');
    return response.blob();
  }
  // Decode before replacing the previous banner. A valid container may still
  // have no video track or use a codec unavailable in this browser.
  async function prepare(blob){
    if(!blob || !blob.size || !['image/gif','video/webm','video/mp4'].includes(blob.type))
      throw new Error('Выберите файл MP4, WebM или GIF.');
    if(blob.size>64*1024*1024) throw new Error('Выберите файл до 64 МБ.');
    const gif=blob.type==='image/gif';
    if(gif && !/^GIF8[79]a$/.test(await blob.slice(0,6).text())) throw new Error('Не удалось прочитать GIF.');
    const media=document.createElement(gif?'img':'video');
    const url=URL.createObjectURL(blob);
    if(!gif){
      media.muted=media.defaultMuted=media.loop=media.playsInline=true;
      media.disablePictureInPicture=media.disableRemotePlayback=true;
      media.preload='auto';
    }else media.alt='';
    const destroy=()=>{
      if(!gif)media.pause();
      media.removeAttribute('src');
      if(!gif) media.load();
      URL.revokeObjectURL(url);
    };
    let timer;
    try{
      await new Promise((resolve,reject)=>{
        media.onerror=reject;
        if(gif)media.onload=resolve;
        else media.onloadeddata=resolve;
        timer=setTimeout(reject,15000);
        media.src=url;
      });
      if(!gif && (!media.videoWidth || !media.videoHeight)) throw new Error();
    }catch{
      destroy();
      throw new Error(gif?'Не удалось открыть GIF.':'Не удалось открыть видео. Попробуйте MP4 с H.264 или WebM с VP9.');
    }finally{
      clearTimeout(timer);
      media.onerror=media.onload=media.onloadeddata=null;
    }
    let poster;
    if(gif){
      poster=document.createElement('canvas');
      const ratio=Math.min(1,1920/media.naturalWidth,1080/media.naturalHeight);
      poster.width=Math.max(1,Math.round(media.naturalWidth*ratio));
      poster.height=Math.max(1,Math.round(media.naturalHeight*ratio));
      poster.getContext('2d').drawImage(media,0,0,poster.width,poster.height);
    }
    return {media,poster,url,destroy};
  }

  function player(container){
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let source,entry,visible=false,motion=true;
    function sync(){
      if(!source || !entry) return;
      const {media,poster,url}=source;
      const run=visible && !document.hidden && motion && entry.animate && !reduced.matches;
      const node=poster && !run ? poster : media;
      node.style.objectPosition='50% '+entry.y+'%';
      node.style.filter='brightness('+entry.light+'%)';
      if(container.firstChild!==node) container.replaceChildren(node);
      if(poster){
        if(!run) media.removeAttribute('src');
        else if(!media.hasAttribute('src'))media.src=url;
      }else if(!run) media.pause();
      else if(media.paused) media.play().catch(()=>{});
    }
    const observer=new IntersectionObserver(([event])=>{visible=event.isIntersecting;sync()});
    observer.observe(container);
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',sync);
    function stop(){
      container.replaceChildren();
      source?.destroy();
      source=null;
    }
    window.addEventListener('pagehide',e=>{if(!e.persisted)stop()});
    return {
      stop,
      show(item,options,animate){
        stop();
        source=item;
        this.update(options,animate);
      },
      update(options,animate){
        entry=options;
        motion=animate;
        sync();
      }
    };
  }
  return {file,read,prepare,player};
})();
