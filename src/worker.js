chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(sender.id!==chrome.runtime.id) return;
  if(message==='open-options') chrome.runtime.openOptionsPage();
  if(message?.type==='axis-profile' && sender.frameId===0 && sender.tab &&
     /^https:\/\/(www\.)?soundcloud\.com\//.test(sender.url) &&
     typeof message.artist==='string' && /^[a-z0-9_-]{1,100}$/.test(message.artist)){
    chrome.tabs.create({url:chrome.runtime.getURL('index.html#profiles/'+message.artist)});
    return;
  }
  if(message?.type!=='axis-ad' || typeof message.playing!=='boolean' ||
      sender.frameId!==0 || !sender.tab || !/^https:\/\/(www\.)?soundcloud\.com\//.test(sender.url)) return;
  muteAd(sender.tab.id,message.playing).then(reply);
  return true;
});

// A late ad can already be buffered. Only undo a mute owned by this extension.
// Serialise transitions so a very short ad cannot leave the tab muted.
const muteQueue=new Map();
const owned=info=>info?.muted && info.extensionId===chrome.runtime.id;
function muteAd(id,playing){
  const task=(muteQueue.get(id)||Promise.resolve()).then(async()=>{
    const {mutedInfo}=await chrome.tabs.get(id);
    if(!mutedInfo) return;
    const shouldChange=playing ? !mutedInfo.muted : owned(mutedInfo);
    if(shouldChange){
      await chrome.tabs.update(id,{muted:playing});
    }
  }).catch(()=>{ /* The tab may already have closed. */ }).finally(()=>{
    if(muteQueue.get(id)===task) muteQueue.delete(id);
  });
  muteQueue.set(id,task);
  return task;
}
chrome.tabs.onUpdated.addListener((id,change,tab)=>{
  if(change.status==='loading' && owned(tab.mutedInfo)) muteAd(id,false);
});

// Browser updates reset static rulesets to their manifest defaults. Reconcile
// from local preferences in order, including during rapid switch changes.
const ruleId='soundcloud_ads';
let pending=Promise.resolve();
function syncFilter(){
  pending=pending.then(async()=>{
    const {blockAds,filterError}=await chrome.storage.local.get({blockAds:true,filterError:false});
    const dnr=chrome.declarativeNetRequest;
    const enabled=(await dnr.getEnabledRulesets()).includes(ruleId);
    if(enabled!==blockAds){
      await dnr.updateEnabledRulesets(blockAds?{enableRulesetIds:[ruleId]}:{disableRulesetIds:[ruleId]});
    }
    if(filterError) await chrome.storage.local.set({filterError:false});
  }).catch(async error=>{
    console.error('Axis ad filter',error.message);
    await chrome.storage.local.set({filterError:true});
  });
}
chrome.runtime.onInstalled.addListener(syncFilter);
chrome.runtime.onStartup.addListener(syncFilter);
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local' && changes.blockAds) syncFilter();
});
