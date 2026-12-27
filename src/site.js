(async()=>{
  'use strict';
  // Keep the page's own preferred theme and account settings untouched.
  const skin=new CSSStyleSheet();
  const host=document.createElement('div');
  host.id='soundcloud-axis';
  const panel=AxisQuick(host,true);
  // SoundCloud marks ad playback on the player badge. Never guess from
  // track names, cover art or elapsed time.
  let settings,tones=null,filtering=false,tracking=false,adPlaying=false,badge=null;
  const popups=new Set();
  chrome.runtime.onConnect.addListener(port=>{
    if(port.name!=='axis-cover' || port.sender?.id!==chrome.runtime.id) return;
    popups.add(port);
    port.onDisconnect.addListener(()=>popups.delete(port));
    port.postMessage(tones);
  });
  const updateCover=AxisCover(next=>{
    if(next===tones) return;
    tones=next;
    for(const port of popups) port.postMessage(tones);
    render();
  });
  const badgeState=new MutationObserver(checkPlayer);
  const playerMount=new MutationObserver(()=>{if(!badge?.isConnected) findBadge()});
  function reportAd(playing){
    if(playing===adPlaying) return;
    adPlaying=playing;
    if(chrome.runtime?.id) chrome.runtime.sendMessage({type:'axis-ad',playing}).catch(()=>{});
  }
  function checkPlayer(){
    const ad=badge?.isConnected && badge.classList.contains('is-adPlaying');
    reportAd(!!(filtering && ad));
    updateCover(tracking && !ad && badge?.isConnected ? badge : null);
  }
  function findBadge(){
    badgeState.disconnect();
    badge?.removeEventListener('load',checkPlayer,true);
    badge=filtering||tracking?document.querySelector('.playControls .playbackSoundBadge'):null;
    if(tracking) badge?.addEventListener('load',checkPlayer,true);
    if(badge) badgeState.observe(badge,{
      attributes:true,attributeFilter:tracking?['class','style','src','srcset']:['class'],
      subtree:tracking,childList:tracking
    });
    checkPlayer();
  }
  function watchPlayer(p){
    const follow=p.enabled && p.coverMode!=='off';
    if(filtering===p.blockAds && tracking===follow) return;
    filtering=p.blockAds;
    tracking=follow;
    playerMount.disconnect();
    if(filtering || tracking) playerMount.observe(document,{subtree:true,childList:true});
    findBadge();
  }
  window.addEventListener('pagehide',()=>reportAd(false));
  window.addEventListener('pageshow',checkPlayer);
  // Edge uses the first matching theme-color for the installed window. Keep
  // SoundCloud's own tags untouched so disabling Axis restores them immediately.
  const bar=document.createElement('meta');
  bar.name='theme-color';
  let barColor='';
  const watchHead=new MutationObserver(syncBar);
  function syncBar(){
    watchHead.disconnect();
    if(!barColor || !chrome.runtime?.id){
      bar.remove();
      return;
    }
    // At document_start even the head can still be missing.
    const head=document.head;
    watchHead.observe(document.documentElement||document,{childList:true});
    if(!head) return;
    if(bar.name!=='theme-color') bar.name='theme-color';
    if(bar.content!==barColor) bar.content=barColor;
    if(head.querySelector('meta[name="theme-color" i]')!==bar) head.prepend(bar);
    watchHead.observe(head,{childList:true});
    watchHead.observe(bar,{attributes:true,attributeFilter:['name','content']});
  }
  // Keep the picture out of the site's HTML, readable CSS and network requests.
  const layer=document.createElement('div');
  layer.id='axis-wallpaper';
  const shadow=layer.attachShadow({mode:'closed'});
  const canvas=document.createElement('canvas');
  const skyBox=document.createElement('div');
  const drawSky=AxisSky.scene(skyBox);
  const snow=AxisSnow.site();
  const style=new CSSStyleSheet();
  style.replaceSync(`
    :host{all:initial!important;display:block!important;position:fixed!important;inset:0!important;
      z-index:-1!important;pointer-events:none!important;overflow:hidden!important}
    :host>canvas,:host>div{display:block;width:100%;height:100%;position:absolute;inset:0;overflow:hidden}
    [hidden]{display:none!important}
  `);
  shadow.adoptedStyleSheets=[style];
  shadow.append(skyBox,canvas);
  let current='',revision=0;
  async function background(p){
    const t=Axis.palette(p);
    const visible=p.enabled&&p.backdrop;
    const sky=visible&&!p.useWallpaper&&t.glow;
    drawSky(sky?t:null,p.motion&&p.skyMotion,p.strength);
    canvas.style.objectFit=p.fit;
    canvas.style.opacity=String(p.photoStrength/100);
    const data=sky?'sky':visible&&p.useWallpaper?p.wallpaper:'';
    canvas.hidden=!data||!!sky;
    if (current===data) return;
    current=data;
    const seq=++revision;
    if(!data){
      layer.remove();
      canvas.width=canvas.height=0;
      return;
    }
    let bitmap;
    try {
      if(sky) canvas.width=canvas.height=0;
      else {
        const base64=data.slice(data.indexOf(',')+1);
        const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(base64):Uint8Array.from(atob(base64),c=>c.charCodeAt(0));
        bitmap=await createImageBitmap(new Blob([bytes],{type:'image/webp'}));
        if(seq!==revision) return;
        canvas.width=bitmap.width;
        canvas.height=bitmap.height;
        canvas.getContext('2d').drawImage(bitmap,0,0);
      }
      layer.id=sky?'axis-sky':'axis-wallpaper';
      if(!document.documentElement) await new Promise(resolve=>document.addEventListener('DOMContentLoaded',resolve,{once:true}));
      if(seq===revision && !layer.isConnected) document.documentElement.append(layer);
    }catch{
      if(seq===revision){layer.remove();current=''}
    }finally{bitmap?.close()}
  }
  function render(){
    const p=Axis.withCover(settings,tones);
    barColor=p.enabled?Axis.palette(p).titleBar:'';
    syncBar();
    skin.replaceSync(Axis.siteCSS(p,p!==settings));
    if(!document.adoptedStyleSheets.includes(skin)) document.adoptedStyleSheets.push(skin);
    AxisStudio(p);
    background(p);
    snow(p,Axis.palette(p).light);
    panel.render(settings,tones);
  }
  function apply(p){
    settings=p;
    watchPlayer(p);
    AxisProfile(p);
    render();
  }
  const save=await AxisUI.connect(apply,panel.status);
  panel.bind(save);
  function mount(){
    const old=document.getElementById('soundcloud-axis');
    if (old && old!==host) old.remove();
    document.documentElement.append(host);
  }
  if(document.documentElement) mount();
  else document.addEventListener('DOMContentLoaded',mount,{once:true});
})();
