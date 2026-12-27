// Artist Tools is its own same-origin document. SoundCloud can leave both its
// iframe and its positioning wrapper at the 123px placeholder height.
globalThis.AxisStudio=(()=>{
  const active=new Map();
  const selector='iframe.webiEmbeddedModuleIframe,iframe[src*="/embeds/credit-tracker"],iframe[id$="credit-tracker"]';
  let settings;
  function detach(frame){
    const item=active.get(frame);
    if(!item) return;
    active.delete(frame);
    if(!active.size) cleanup.disconnect();
    item.resize.disconnect();
    item.changes.disconnect();
    for (const node of item.boxes) {
      node.style.removeProperty('--axis-studio-height');
      node.removeAttribute('data-axis-studio');
    }
    if(item.doc.defaultView) {
      item.doc.adoptedStyleSheets=item.doc.adoptedStyleSheets.filter(s=>s!==item.sheet);
    }
  }
  function attach(frame){
    if(!settings?.enabled || !frame.isConnected) return;
    const doc=frame.contentDocument;
    if(!doc?.body || !/^\/(?:n\/)?embeds\/credit-tracker\/?$/.test(doc.location.pathname)) return;
    if(active.get(frame)?.doc===doc) return;
    detach(frame);
    const sheet=new frame.contentWindow.CSSStyleSheet();
    doc.adoptedStyleSheets.push(sheet);
    const boxes=[frame];
    if(frame.parentElement?.style.height || getComputedStyle(frame).position==='absolute'){
      boxes.push(frame.parentElement);
    }
    let content;
    function measure(){
      if (!frame.isConnected || frame.contentDocument!==doc) return detach(frame);
      if(!content?.isConnected) return;
      const height=Math.ceil(content.getBoundingClientRect().bottom + doc.defaultView.scrollY);
      if (height>0 && height<2400) {
        for(const box of boxes) {
          box.style.setProperty('--axis-studio-height',height+'px');
          box.toggleAttribute('data-axis-studio',true);
        }
      }
    }
    const resize=new ResizeObserver(measure);
    function bindContent(){
      const next=doc.querySelector('body > .MuiBox-root') || doc.querySelector('body > div:has(a[href*="/artists"], .MuiCard-root)');
      if(next===content) return;
      resize.disconnect();
      content=next;
      if(content) {resize.observe(content,{box:'border-box'});measure()}
    }
    const changes=new MutationObserver(bindContent);
    changes.observe(doc.body,{childList:true,subtree:true});
    const item={doc,boxes,sheet,resize,changes};
    active.set(frame,item);
    cleanup.observe(document.documentElement,{childList:true,subtree:true});
    bindContent();
    paint(item);
  }
  function paint({sheet}){
    const t=Axis.palette(settings);
    sheet.replaceSync(`
      html,body,body > .MuiBox-root,body > div:has(.MuiCard-root){
        background:transparent!important;color:${t.fg}!important;color-scheme:${t.light?'light':'dark'};
      }
      body .MuiCard-root {
        background:color-mix(in srgb,${t.panel} 54%,transparent)!important;
        color:${t.fg}!important;border-color:color-mix(in srgb,${t.fg} 16%,transparent)!important;
        border-radius:6px!important;box-shadow:none!important;
      }
      body .MuiCard-root:hover{background:${t.control}!important}
      body :is(.MuiButton-outlined,.MuiIconButton-root,.MuiTypography-root,h2){color:${t.fg}!important}
      body :is(.MuiButton-root,.MuiTypography-root){font-family:var(--font-main,"Segoe UI"),Arial,sans-serif}
      body .MuiCard-root :is(svg,img){filter:brightness(0) ${t.light?'':'invert(1)'}!important}
      body .MuiButton-outlined{box-sizing:border-box!important;box-shadow:none!important;border:1px solid color-mix(in srgb,${t.fg} 30%,transparent)!important;
        background:transparent!important;border-radius:6px!important;}
      body .MuiButton-outlined::before,body .MuiButton-outlined::after{border-color:transparent!important;box-shadow:none!important}
      body .MuiButton-outlined:hover{background:${t.control}!important}
      body :is(.MuiButton-outlined,.MuiCard-root):focus-visible{outline:2px solid ${t.link}!important;outline-offset:-3px}
    `);
  }
  function scan(){
    for(const frame of active.keys()) if(!frame.isConnected || !settings?.enabled || frame.contentDocument!==active.get(frame).doc) detach(frame);
    if(settings?.enabled) document.querySelectorAll(selector).forEach(attach);
  }
  // Capturing 'load' includes iframes added during in-app navigation.
  function onFrame(event){
    const frame=event.target;
    if(frame instanceof HTMLIFrameElement && frame.matches(selector)){
      if(active.get(frame)?.doc!==frame.contentDocument) detach(frame);
      attach(frame);
    }
  }
  document.addEventListener('axis-studio-ready',onFrame,true);
  document.addEventListener('load',onFrame,true);
  const cleanup=new MutationObserver(()=>{
    for(const frame of active.keys()) if(!frame.isConnected) detach(frame);
  });
  document.addEventListener('DOMContentLoaded',scan,{once:true});
  return p=>{
    settings=p;
    scan();
    for (const item of active.values()) paint(item);
  };
})();
