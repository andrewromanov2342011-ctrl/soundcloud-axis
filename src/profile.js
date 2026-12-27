// A profile is reused across its Tracks, Albums and Playlists routes.
globalThis.AxisProfile=(()=>{
  'use strict';
  const prefix='banner:';
  const shared=prefix+'*';
  let enabled=false,header,artist='',button,layer,frame,revision=0;
  let previousPath='';
  const changes=new MutationObserver(records=>{
    if(header?.isConnected && button?.isConnected && (!layer||layer.isConnected) && previousPath===location.pathname) return;
    if(!header && previousPath===location.pathname &&
       !records.some(r=>Array.from(r.addedNodes).some(n=>n.nodeType===1 &&
          (n.matches('.profileHeader')||n.querySelector('.profileHeader'))))) return;
    scan();
  });

  function clear(){
    revision++;
    layer?.remove();
    button?.remove();
    header=button=layer=frame=null;
    artist='';
  }
  async function refresh(){
    if(!header || !chrome.runtime?.id) return;
    const seq=++revision;
    const personal=prefix+artist;
    const entries=await chrome.storage.local.get([personal,shared]).catch(()=>null);
    if(seq!==revision || !entries || !header.isConnected) return;
    const key=entries[personal]?personal:shared;
    const entry=entries[key];
    if(!entry){
      layer?.remove();
      layer=frame=null;
      return;
    }
    const url=chrome.runtime.getURL('banner.html#'+entry.id+'/'+key);
    if(frame?.src===url && layer.isConnected) return;
    layer?.remove();
    layer=document.createElement('div');
    layer.setAttribute('aria-hidden','true');
    layer.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;border-radius:inherit;z-index:0';
    // The local file stays in the extension's origin, behind the site's name and avatar.
    frame=document.createElement('iframe');
    frame.src=url;
    frame.title='Фон профиля Axis';
    frame.tabIndex=-1;
    frame.allow='autoplay';
    frame.referrerPolicy='no-referrer';
    frame.style.cssText='display:block;width:100%;height:100%;border:0;pointer-events:none';
    layer.attachShadow({mode:'closed'}).append(frame);
    header.append(layer);
  }
  function mountButton(){
    button=document.createElement('div');
    button.style.cssText='position:absolute;right:14px;bottom:14px;z-index:4';
    const root=button.attachShadow({mode:'closed'});
    const style=new CSSStyleSheet();
    style.replaceSync(
      'button{display:flex;align-items:center;gap:7px;padding:7px 11px;font:500 13px/16px "Segoe UI",sans-serif;'+
      'color:white;background:#101012c9;border:1px solid #ffffff3b;border-radius:6px;cursor:pointer}'+
      'button:hover{background:#101012}button:focus-visible{outline:2px solid white;outline-offset:3px}'+
      'svg{width:16px;height:16px}@media(max-width:600px){span{display:none}button{padding:7px}}'
    );
    root.adoptedStyleSheets=[style];
    root.innerHTML='<button type="button" aria-label="Фон профиля" title="Выбрать видео или GIF в Axis">'+
      AxisUI.icon('image')+'<span>Фон профиля</span></button>';
    root.querySelector('button').onclick=e=>{
      e.stopPropagation();
      if(e.isTrusted && chrome.runtime?.id) chrome.runtime.sendMessage({type:'axis-profile',artist}).catch(()=>{});
    };
    header.append(button);
  }
  function scan(){
    previousPath=location.pathname;
    const slug=previousPath.split('/')[1].toLowerCase();
    const target=enabled && /^[a-z0-9_-]{1,100}$/.test(slug) && document.querySelector('.profileHeader');
    if(!target){if(header) clear();return}
    if(target===header && slug===artist && button?.isConnected && (!layer||layer.isConnected)) return;
    clear();
    header=target;
    artist=slug;
    mountButton();
    refresh();
  }
  chrome.storage.onChanged.addListener((items,area)=>{
    if(area==='local' && header && (items[prefix+artist]||items[shared])) refresh();
  });
  window.addEventListener('popstate',scan);
  window.navigation?.addEventListener('currententrychange',scan);
  window.addEventListener('pageshow',scan);
  return p=>{
    const active=p.enabled && p.profileBanners;
    if(enabled===active)return;
    enabled=active;
    if(enabled) changes.observe(document,{subtree:true,childList:true});
    else changes.disconnect();
    scan();
  };
})();
