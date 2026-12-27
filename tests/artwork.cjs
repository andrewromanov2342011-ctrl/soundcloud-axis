const {chromium}=require('playwright');
const sharp=require('sharp');
const path=require('node:path');
const assert=require('node:assert/strict');
const dir=path.resolve('SoundCloud Axis');
const fixture='https://soundcloud.com/test-cover';
const art='https://i1.sndcdn.com/artworks-';
async function main(){
  const c=await chromium.launchPersistentContext('',{
    channel:'msedge',headless:true,chromiumSandbox:true,viewport:{width:880,height:730},
    ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--disable-sync']
  });
  const errors=[];
  c.on('weberror',e=>errors.push(e.error().message));
  try{
    c.setDefaultTimeout(5200);
    const worker=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');
    const root=new URL('.',worker.url()).href;
    const save=patch=>worker.evaluate(p=>chrome.storage.local.set(p),patch);
    const custom={a:'#D49AFF',panel:'#1F1728',icons:'#FFFFEE'};
    await save({skyCollection:true,colors0:custom,skyMotion:false});
    const red='#FF6285',green='#3EE298',blue='#66C8FF';
    const png=(background,width=64)=>sharp({create:{width,height:64,channels:3,background}}).png().toBuffer();
    const samples={'red':await png(red),'green':await png(green),'slow':await png(blue),'bad':await png(blue)};
    const badge='<div class="playbackSoundBadge"><a class="playbackSoundBadge__avatar"><span class="image__full"></span></a></div>';
    const times='<div class="playbackTimeline__timePassed">0:31</div><div class="playbackTimeline__duration"><span style="color:white">2:26</span></div>';
    const html='<!doctype html><meta charset="utf-8"><body><div class="playControls">'+badge+times+'</div><div style="background-image:url('+art+'green.jpg)"></div></body>';
    await c.route('**/*',async r=>{
      const url=r.request().url();
      if(url===fixture)return r.fulfill({contentType:'text/html',body:html});
      if(url.startsWith(art)){
        const key=url.slice(art.length,-4);
        if(!samples[key])return r.abort();
        if(key==='slow')await new Promise(resolve=>setTimeout(resolve,780));
        return r.fulfill({contentType:'image/png',body:samples[key],headers:{'Access-Control-Allow-Origin':key==='bad'?'https://example.com':'*'}});
      }
      return /^https?:/.test(url)?r.abort():r.continue();
    });
    const p=await c.newPage();
    await p.goto(root+'index.html');
    const mode=p.locator('[data-pref=coverMode]');
    assert.equal(await mode.inputValue(),'theme');
    const sc=await c.newPage();
    await sc.goto(fixture);
    const accent=async color=>{
      try{await sc.waitForFunction(value=>getComputedStyle(document.body).getPropertyValue('--axis-accent').trim()===value,color)}
      catch(e){console.error('Expected',color,'got',await palette(),errors);throw e}
    };
    const palette=()=>sc.evaluate(()=>{
      const style=getComputedStyle(document.body);
      return ['--axis-wall','--axis-panel','--axis-accent'].map(name=>style.getPropertyValue(name).trim()).concat(document.querySelector('meta[name="theme-color"]')?.content);
    });
    const setArt=key=>sc.locator('.image__full').evaluate((node,url)=>node.style.backgroundImage=url?'url("'+url+'")':'none',key?art+key+'.jpg':'');
    await accent(custom.a);
    const base=await palette();
    await setArt('red');
    await accent(red);
    const first=await palette();
    const clockColors=()=>sc.locator('.playbackTimeline__timePassed,.playbackTimeline__duration span').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).color));
    assert.deepEqual(await clockColors(),['rgb(255, 98, 133)','rgb(255, 98, 133)']);
    assert.notEqual(first[0],base[0]);
    assert.notEqual(first[1],base[1]);
    assert.equal(first[1],first[3]);
    await sc.bringToFront();
    await p.evaluate(async()=>{
      const [tab]=await chrome.tabs.query({currentWindow:true,active:true});
      const port=chrome.tabs.connect(tab.id,{name:'axis-cover',frameId:0});
      port.onMessage.addListener(tones=>window.popupPalette=tones);
      window.popupPort=port;
    });
    await p.waitForFunction(value=>window.popupPalette?.accent===value,red);
    await sc.keyboard.press('Shift+x');
    await sc.waitForTimeout(360);
    await sc.screenshot({path:'tests/results/cover-panel.png'});
    await sc.keyboard.press('Escape');
    await setArt('slow');
    await sc.waitForTimeout(180);
    await setArt('green');
    await accent(green);
    await p.waitForFunction(value=>window.popupPalette?.accent===value,green);
    await p.evaluate(()=>window.popupPort.disconnect());
    await sc.waitForTimeout(850);
    const next=await palette();
    assert.deepEqual(await clockColors(),['rgb(62, 226, 152)','rgb(62, 226, 152)']);
    assert.equal(next[2],green);
    assert.notEqual(next[0],first[0]);
    assert.notEqual(next[3],first[3]);
    await mode.selectOption('accent');
    await sc.waitForFunction(panel=>getComputedStyle(document.body).getPropertyValue('--axis-panel').trim()===panel,base[1]);
    assert.deepEqual(await palette(),[base[0],base[1],green,base[3]]);
    await mode.selectOption('off');
    await accent(custom.a);
    assert.deepEqual(await palette(),base);
    await save({blockAds:false});
    await setArt('red');
    await sc.waitForTimeout(300);
    assert.deepEqual(await palette(),base);
    await mode.selectOption('theme');
    await accent(red);
    const ad=on=>sc.locator('.playbackSoundBadge').evaluate((node,v)=>node.classList.toggle('is-adPlaying',v),on);
    await ad(true);
    await setArt('green');
    await accent(custom.a);
    await ad(false);
    await accent(green);
    await setArt('bad');
    await accent(custom.a);
    await sc.locator('.playbackSoundBadge').evaluate((node,html)=>node.outerHTML=html,badge);
    await sc.locator('.playbackSoundBadge__avatar').evaluate((node,src)=>{const img=new Image();img.src=src;node.replaceChildren(img)},art+'red.jpg');
    await accent(red);
    await sc.locator('.playbackSoundBadge__avatar img').evaluate((img,src)=>img.src=src,art+'green.jpg');
    await accent(green);
    await sc.locator('.playbackSoundBadge__avatar img').evaluate(img=>img.remove());
    await accent(custom.a);
    const stored=await worker.evaluate(()=>chrome.storage.local.get(null));
    assert.deepEqual(stored.colors0,custom);
    assert.equal(JSON.stringify(stored).includes('sndcdn'),false);
    await sc.locator('.playbackSoundBadge__avatar').evaluate((el,url)=>el.style.backgroundImage='url('+url+')',art+'red.jpg');
    await accent(red);
    await p.click('[data-theme="5"]');
    await sc.waitForFunction(()=>getComputedStyle(document.body).colorScheme==='light');
    const light=await palette();
    assert.notEqual(light[2],red);
    assert.equal(light[1],light[3]);
    await p.click('[data-theme="0"]');
    await accent(red);
    await p.fill('#hex','#6ED9BD');
    await accent('#6ED9BD');
    assert.equal(await mode.inputValue(),'off');
    assert.deepEqual(await palette(),[base[0],base[1],'#6ED9BD',base[3]]);
    const buffer=await png(blue);
    await p.locator('#wallFile').setInputFiles({name:'sample.png',mimeType:'image/png',buffer});
    await accent(blue);
    await mode.selectOption('theme');
    await accent(red);
    await sc.waitForSelector('#axis-wallpaper');
    await mode.selectOption('off');
    await accent(blue);
    await sc.waitForSelector('#axis-wallpaper');
    assert.deepEqual(errors,[]);
    console.log('Track palettes, late artwork, ads, CORS fallback, manual colours, light mode and wallpaper OK.');
  }finally{await c.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
