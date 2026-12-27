const {chromium}=require('playwright');
const sharp=require('sharp');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const dir=path.resolve('SoundCloud Axis');
const results=path.resolve('tests/results');
fs.mkdirSync(results,{recursive:true});
const fixture='https://soundcloud.com/test-snow';
async function run(){
  const c=await chromium.launchPersistentContext('',{
    channel:'msedge',headless:true,chromiumSandbox:true,viewport:{width:1140,height:760},reducedMotion:'no-preference',
    ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--disable-sync']
  });
  const errors=[];
  c.on('weberror',e=>errors.push(e.error().message));
  try{
    c.setDefaultTimeout(5000);
    const worker=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');
    const root=new URL('.',worker.url()).href;
    const set=data=>worker.evaluate(d=>chrome.storage.local.set(d),data);
    await set({theme:4,skyCollection:true,launcher:false});
    await c.route('**/*',r=>{
      if(r.request().url()===fixture)return r.fulfill({contentType:'text/html',body:
        '<!doctype html><style>.header,.playControls{position:fixed;inset:0 0 auto;height:48px}.playControls{inset:auto 0 0;height:52px}button{position:absolute;top:50%;left:50%}</style>'+
        '<body><div class="header"></div><button onclick="this.textContent=2">1</button><div class="playControls"></div></body>'});
      return /^https?:/.test(r.request().url())?r.abort():r.continue();
    });
    const options=await c.newPage();
    await options.goto(root+'index.html');
    const sc=await c.newPage();
    await sc.goto(fixture);
    const snow=on=>sc.waitForSelector('#axis-snow',{state:on?'visible':'detached'});
    await snow(true);
    assert.equal(await sc.locator('#axis-snow').evaluate(el=>getComputedStyle(el).pointerEvents),'none');
    await sc.click('button');
    assert.equal(await sc.textContent('button'),'2');
    const changes=async()=>{
      await sc.bringToFront();
      await sc.waitForTimeout(140);
      const a=await sharp(await sc.screenshot()).greyscale().raw().toBuffer({resolveWithObject:true});
      await sc.waitForTimeout(330);
      const b=await sharp(await sc.screenshot()).greyscale().raw().toBuffer();
      let count=0;
      for(let i=0;i<b.length;i++)if(Math.abs(a.data[i]-b[i])>6){
        const y=Math.floor(i/a.info.width);
        assert.ok(y>=48&&y<a.info.height-52,'No flakes over fixed bars');
        count++;
      }
      return count;
    };
    const slider=options.locator('[data-pref=snowDensity]');
    assert.equal(await slider.inputValue(),'40');
    const normal=await changes();
    await sc.screenshot({path:path.join(results,'snow-dark.png')});
    await slider.fill('100');
    const heavy=await changes();
    await slider.fill('5');
    const light=await changes();
    console.log('Animated pixels at low, default and high densities',light,normal,heavy);
    assert.ok(heavy>normal && normal>light && light>0);
    await slider.fill('60');
    await options.click('#snowSwitch');
    await snow(false);
    assert.equal(await changes(),0);
    await options.click('#snowSwitch');
    await snow(true);
    await sc.emulateMedia({reducedMotion:'reduce'});
    await snow(false);
    await options.emulateMedia({reducedMotion:'reduce'});
    await options.waitForSelector('#snowNote');
    assert.equal(await options.isChecked('#snowSwitch'),false);
    await options.click('#snowSwitch');
    await options.waitForSelector('#snowPreview');
    await snow(true);
    assert.ok(await changes(),'Manual opt-in works with reduced motion');
    await sc.reload();
    await options.reload();
    await snow(true);
    await options.waitForSelector('#snowPreview');
    assert.ok(await options.isChecked('#snowSwitch'));
    await set({motion:false});
    await snow(false);
    await set({motion:true});
    await snow(true);
    await options.click('#snowSwitch');
    await snow(false);
    assert.equal(await worker.evaluate(async()=>(await chrome.storage.local.get('snowWhenReduced')).snowWhenReduced),false);
    await options.emulateMedia({reducedMotion:'no-preference'});
    await sc.emulateMedia({reducedMotion:'no-preference'});
    await options.click('#snowSwitch');
    await snow(true);
    await set({motion:false});
    await snow(false);
    await set({motion:true,enabled:false});
    await snow(false);
    await set({enabled:true,theme:5});
    await snow(true);
    assert.ok(await changes());
    await sc.screenshot({path:path.join(results,'snow-light.png')});
    const buffer=await sharp({create:{width:400,height:400,channels:3,background:'#369add'}}).png().toBuffer();
    await options.locator('#wallFile').setInputFiles({name:'sample.png',mimeType:'image/png',buffer});
    await sc.waitForSelector('#axis-wallpaper');
    await snow(true);
    assert.ok(await changes());
    await sc.reload();
    await snow(true);
    await options.reload();
    await options.waitForSelector('#snowPreview');
    assert.equal(await slider.inputValue(),'60');
    await set({theme:1,useWallpaper:false,launcher:true});
    await sc.waitForSelector('#axis-sky');
    await sc.bringToFront();
    await sc.keyboard.press('Shift+x');
    await sc.waitForTimeout(400);
    await sc.screenshot({path:path.join(results,'snow-panel.png')});
    await options.bringToFront();
    await options.screenshot({path:path.join(results,'snow-options.png'),fullPage:true});
    await options.setViewportSize({width:340,height:780});
    assert.ok(await options.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await options.screenshot({path:path.join(results,'snow-small.png'),fullPage:true});
    const popup=await c.newPage();
    await popup.setViewportSize({width:340,height:600});
    await popup.goto(root+'popup.html');
    await popup.waitForTimeout(210);
    assert.ok(await popup.evaluate(()=>document.documentElement.scrollHeight<=600));
    await popup.screenshot({path:path.join(results,'snow-popup.png')});
    assert.deepEqual(errors,[]);
    console.log('Pointer events, motion controls, wallpaper, persistence, light mode, small window and popup OK');
  }finally{await c.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
