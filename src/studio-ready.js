// The regular iframe load event can be delayed by unrelated network requests.
// Tell the parent as soon as the Artist Tools document has a body.
(()=>{
  const frame=window.frameElement;
  if(!frame) return;
  const ready=()=>{
    if(!document.body) return;
    observer.disconnect();
    frame.dispatchEvent(new Event('axis-studio-ready',{bubbles:true}));
  };
  const observer=new MutationObserver(ready);
  observer.observe(document,{subtree:true,childList:true});
  ready();
})();
