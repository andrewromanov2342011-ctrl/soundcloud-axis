const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const dir=path.resolve('SoundCloud Axis');
const origin='https://soundcloud.com';
const fixture=origin+'/axis-test';
async function checkUserMute(){
  const vm=require('node:vm');
  const fs=require('node:fs');
  const event={addListener(){}};
  const tab={mutedInfo:{muted:true,reason:'user'}};
  const calls=[];
  const ctx=vm.createContext({chrome:{
    runtime:{id:'axis',onMessage:event,onInstalled:event,onStartup:event},
    storage:{onChanged:event},
    tabs:{onUpdated:event,get:async()=>tab,update:async(id,{muted})=>{
      calls.push(muted);tab.mutedInfo={muted,reason:'extension',extensionId:'axis'};
    }}
  }});
  vm.runInContext(fs.readFileSync(path.join(dir,'worker.js'),'utf8'),ctx);
  const ad=playing=>ctx.muteAd(5,playing);
  await ad(true);
  await ad(false);
  assert.deepEqual(calls,[],'Pre-muted user tab');
  tab.mutedInfo={muted:false};
  await Promise.all([ad(true),ad(false)]);
  assert.deepEqual(calls,[true,false],'Rapid ad transitions');
  await ad(true);
  tab.mutedInfo={muted:true,reason:'extension',extensionId:'other'};
  await ad(false);
  assert.equal(tab.mutedInfo.extensionId,'other');
  console.log('Manual mute, another extension and fast ad transitions preserved.');
}
const cases=[
  [1,'https://api-v2.soundcloud.com/audio-ads?country=US'],
  [1,'https://api-v2.soundcloud.com/audio-ads?country=DE','xmlhttprequest','https://www.soundcloud.com'],
  [1,'https://api.soundcloud.com/audio-ad'],
  [1,'https://api-v2.soundcloud.com/promoted/users'],
  [2,'https://promoted.soundcloud.com/promo'],
  [2,'https://securepubads.g.doubleclick.net/tag/js/gpt.js','script'],
  [2,'https://cdn.adswizz.com/adswizz/js/SynchroClient2.js','script'],
  [2,'https://pubads.g.doubleclick.net/gampad/ads','sub_frame'],
  [0,'https://api-v2.soundcloud.com/stream'],
  [0,'https://api-v2.soundcloud.com/tracks/1000'],
  [0,'https://api-v2.soundcloud.com/search?q=audio-ads'],
  [0,'https://api-v2.soundcloud.com/users/1000/tracks'],
  [0,'https://api-v2.soundcloud.com/likes'],
  [0,'https://cf-media.sndcdn.com/media/example','media'],
  [0,'https://i1.sndcdn.com/artworks/test.jpg','image'],
  [0,'https://a-v2.sndcdn.com/assets/app.js','script'],
  [0,'https://soundcloud.com/promoted/some-track','main_frame'],
  [0,'https://securepubads.g.doubleclick.net/tag/js/gpt.js','script','https://example.org'],
  [0,'https://cdn.adswizz.com/ad','media','https://soundcloud.com.example.org'],
  [0,'https://api-v2.soundcloud.com/audio-ads','xmlhttprequest','https://artists.soundcloud.com']
];
async function run(){
  await checkUserMute();
  const c=await chromium.launchPersistentContext('',{
    channel:'msedge',headless:true,chromiumSandbox:true,viewport:{width:1100,height:800},
    ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--disable-sync']
  });
  c.setDefaultTimeout(5500);
  const errors=[];
  c.on('weberror',e=>errors.push(e.error().message));
  try{
    const w=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');
    const root=new URL('.',w.url()).href;
    await c.route('**/*',r=>{
      if(r.request().url()===fixture)return r.fulfill({contentType:'text/html',body:`<!doctype html><meta charset="utf-8">
        <div class="header"><div class="header__upsellWrapper">Go+</div><input class="headerSearch__input"></div>
        <div class="l-product-banners"><div class="banner m-promotion">Go+ trial</div><div class="banner notice">Service message</div></div>
        <div class="l-product-banners" id="onlyPromo"><div class="banner m-promotion">Artist Pro</div></div>
        <ul class="stream__list">
          <li id="sponsored"><i class="soundContext__promoted"></i>Paid</li>
          <li id="ordinary">Advertisement - My Song</li>
        </ul>
        <div class="sidebarModule"><div class="bannerAd">Ad</div></div>
        <div class="playControls"><div class="playbackSoundBadge">Test</div></div>`});
      return /^https?:/.test(r.request().url())?r.abort():r.continue();
    });
    async function checkRules(active){
      const hits=await w.evaluate(async({cases,origin})=>{
        return Promise.all(cases.map(async([,url,type='xmlhttprequest',initiator=origin])=>{
          const {matchedRules}=await chrome.declarativeNetRequest.testMatchOutcome({url,type,initiator});
          return matchedRules.find(rule=>rule.rulesetId==='soundcloud_ads')?.ruleId||0;
        }));
      },{cases,origin});
      assert.deepEqual(hits,cases.map(([id])=>active?id:0));
    }
    await checkRules(true);
    console.log('20 network cases passed. No requests sent.');
    const settings=await c.newPage();
    await settings.goto(root+'index.html');
    await settings.click('[data-tab=layout]');
    const toggle=settings.locator('[data-pref=blockAds]');
    const enabled=async active=>settings.waitForFunction(async b=>(await chrome.declarativeNetRequest.getEnabledRulesets()).includes('soundcloud_ads')===b,active);
    assert.ok(await toggle.isChecked());
    const sc=await c.newPage();
    await sc.goto(fixture);
    await sc.waitForSelector('#soundcloud-axis',{state:'attached'});
    await sc.bringToFront();
    const id=await w.evaluate(async()=> (await chrome.tabs.query({active:true,lastFocusedWindow:true}))[0].id);
    const muted=async value=>settings.waitForFunction(async({id,value})=>(await chrome.tabs.get(id)).mutedInfo.muted===value,{id,value});
    const ad=on=>sc.locator('.playbackSoundBadge').evaluate((b,on)=>b.classList.toggle('is-adPlaying',on),on);
    for(const q of ['#sponsored','.sidebarModule','.header__upsellWrapper','#onlyPromo','.m-promotion'])assert.equal(await sc.locator(q).first().isVisible(),false,q);
    for(const q of ['#ordinary','.headerSearch__input','.playbackSoundBadge','.notice'])assert.ok(await sc.locator(q).isVisible(),q);
    await muted(false);
    await ad(true);
    await muted(true);
    await ad(false);
    await muted(false);
    await ad(true);
    await muted(true);
    await toggle.click();
    await enabled(false);
    await muted(false);
    await checkRules(false);
    await sc.waitForSelector('#sponsored');
    await settings.reload();
    await settings.click('[data-tab=layout]');
    assert.equal(await toggle.isChecked(),false);
    await toggle.click();
    await enabled(true);
    await checkRules(true);
    await muted(true);
    await sc.locator('.playbackSoundBadge').evaluate(n=>n.remove());
    await muted(false);
    await sc.locator('.playControls').evaluate(n=>n.innerHTML='<div class="playbackSoundBadge is-adPlaying">Replacement</div>');
    await muted(true);
    await sc.reload();
    await muted(false);
    await sc.waitForSelector('#sponsored',{state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('Visual filtering, existing player, ad mute and restore, switch, replacement and navigation passed.');
  }finally{await c.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
