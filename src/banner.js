// A matching opaque file id is required even on the allowed embed origin.
(async()=>{
  'use strict';
  if(window.top===window)return;
  const match=location.hash.match(/^#([0-9a-f-]{36})\/(banner:(?:\*|[a-z0-9_-]{1,100}))$/);
  if(!match)return;
  const [,id,key]=match;
  const settings=await chrome.storage.local.get([key,'motion']);
  let entry=settings[key],motion=settings.motion!==false;
  if(entry?.id!==id)return;
  const player=AxisBannerMedia.player(document.body);
  chrome.storage.onChanged.addListener((items,area)=>{
    if(area!=='local') return;
    if(items.motion)motion=items.motion.newValue!==false;
    if(items[key])entry=items[key].newValue;
    if(entry?.id!==id)player.stop();
    else if(items[key]||items.motion)player.update(entry,motion);
  });
  const blob=await AxisBannerMedia.read(entry);
  if(!blob)return;
  const source=await AxisBannerMedia.prepare(blob);
  if(entry?.id===id) player.show(source,entry,motion);
  else source.destroy();
})().catch(()=>{/* Keep the original SoundCloud banner visible. */});
