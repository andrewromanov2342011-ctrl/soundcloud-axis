(async()=>{
  const panel=AxisQuick(document.body,false);
  let settings,tones;
  const save=await AxisUI.connect(p=>{
    settings=p;
    panel.render(p,tones);
  },panel.status);
  panel.bind(save);
  if(!AxisUI.ext) return;
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if(!tab?.id) return;
  // Only the current tab can supply the live colours. No track metadata is sent.
  const port=chrome.tabs.connect(tab.id,{name:'axis-cover',frameId:0});
  port.onMessage.addListener(next=>{
    tones=next;
    panel.render(settings,tones);
  });
  port.onDisconnect.addListener(()=>{void chrome.runtime.lastError});
})();
