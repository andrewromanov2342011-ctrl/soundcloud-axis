const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const dir=path.resolve('SoundCloud Axis');
const results=path.resolve('tests/results');
fs.mkdirSync(results,{recursive:true});
const shot=(p,name)=>p.screenshot({path:path.join(results,name+'.png'),fullPage:true});
async function check(){
  const c=await chromium.launchPersistentContext('',{
    channel:'msedge',headless:true,chromiumSandbox:true,viewport:{width:1290,height:840},
    ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--disable-sync']
  });
  const errors=[];
  c.on('weberror',e=>errors.push(e.error().message));
  try{
    const w=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker',{timeout:6000});
    const root=new URL('.',w.url()).href;
    await w.evaluate(()=>chrome.storage.local.set({theme:4,strength:14,zoom:105,launcher:false}));
    await c.route('**/*',r=>{
      if(r.request().url()==='https://soundcloud.com/test-axis'){
        return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><header class="header"></header><div class="playControls"><div class="playControls__elements"><button class="playControls__next"><svg><path/></svg></button><button class="playControls__play"></button><div class="playbackTimeline__progressBar"></div></div></div>'});
      }
      return /^https?:/.test(r.request().url())?r.abort():r.continue();
    });
    const p=await c.newPage();
    p.setDefaultTimeout(4500);
    await p.goto(root+'index.html');
    await p.waitForSelector('[data-theme="0"][aria-pressed=true]');
    assert.equal(await p.locator('[data-pref=zoom]').inputValue(),'105');
    assert.equal(await p.locator('[data-pref=strength]').inputValue(),'95');
    const sc=await c.newPage();
    await sc.goto('https://soundcloud.com/test-axis');
    await sc.waitForSelector('#axis-sky',{timeout:4000});
    const sky=()=>sc.waitForSelector('#axis-sky',{timeout:3000});
    const pick=id=>p.click('[data-theme="'+id+'"]');
    const tab=name=>p.click('[data-tab='+name+']');
    const hex=k=>p.locator('[data-hex='+k+']');
    const set=async(k,value)=>{await hex(k).fill(value);await hex(k).press('Enter')};
    for(let id=0;id<6;id++){
      await pick(id);
      await sc.waitForTimeout(170);
      if(id<4){
        await sky();
        await shot(sc,'sky'+id);
      }else assert.equal(await sc.locator('#axis-sky').count(),0);
    }
    await tab('colors');
    assert.equal(await p.locator('.tone:visible').count(),19);
    await tab('themes');await pick(1);
    await tab('colors');
    assert.equal(await p.locator('.tone:visible').count(),21);
    const bar=value=>sc.waitForFunction(value=>document.head.querySelector('meta[name=theme-color]')?.content===value,value,{timeout:3500});
    await bar('#15132D');
    await set('header','#291253');
    await bar('#291253');
    await set('titleBar','#EE7744');
    await bar('#EE7744');
    await set('header','#102030');
    await bar('#EE7744');
    assert.equal(await p.locator('.sampleWindow').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(238, 119, 68)');
    // Simulate an in-app navigation which reorders or replaces the site's head tags.
    await sc.evaluate(()=>{
      const meta=document.createElement('meta');
      meta.name='theme-color';meta.content='#333333';meta.id='native-theme';
      document.head.prepend(meta);
    });
    await bar('#EE7744');
    await sc.evaluate(()=>document.head.querySelector('meta[name=theme-color]').remove());
    await bar('#EE7744');
    await tab('layout');
    await p.click('[data-pref=enabled]');
    await bar('#333333');
    assert.equal(await sc.locator('head meta[name=theme-color]').count(),1);
    await p.click('[data-pref=enabled]');
    await bar('#EE7744');
    await tab('colors');
    await hex('titleBar').locator('../..').locator('button').click();
    await bar('#102030');
    await p.click('#clearColors');
    await bar('#15132D');
    assert.equal(await sc.locator('#native-theme').getAttribute('content'),'#333333');
    await shot(p,'colors');
    const keys=await p.locator('[data-hex]').evaluateAll(nodes=>nodes.map(el=>el.dataset.hex));
    for(const [i,key] of keys.entries()){
      await set(key,'#'+(0x102030+i*0x050405).toString(16));
    }
    await p.reload();
    await tab('colors');
    for(const [i,key] of keys.entries()){
      assert.equal(await hex(key).inputValue(),'#'+(0x102030+i*0x050405).toString(16).toUpperCase(),key);
    }
    await set('bg','#06062c');
    await set('fg','06062c');
    assert.notEqual(await p.evaluate(()=>getComputedStyle(document.documentElement).color), 'rgb(6, 6, 44)');
    await set('header','#113355');
    await set('icons','#ff7042');
    await set('play','#215580');
    await set('progress','#62b81c');
    await p.waitForTimeout(200);
    const color=(q,prop)=>sc.locator(q).evaluate((el,prop)=>getComputedStyle(el)[prop],prop);
    assert.equal(await color('.header','backgroundColor'),'rgb(17, 51, 85)');
    assert.equal(await color('svg path','fill'),'rgb(255, 112, 66)');
    assert.equal(await color('.playControls__play','backgroundColor'),'rgb(33, 85, 128)');
    assert.equal(await color('.playbackTimeline__progressBar','backgroundColor'),'rgb(98, 184, 28)');
    await tab('themes');await pick(3);
    await tab('colors');assert.equal(await hex('icons').inputValue(),'#FF729F');
    await set('a','#3178CF');
    assert.equal(await hex('icons').inputValue(),'#3178CF');
    await tab('themes');await pick(1);await tab('colors');
    assert.equal(await hex('icons').inputValue(),'#FF7042');
    await hex('icons').locator('../..').locator('button').click();
    assert.equal(await hex('icons').inputValue(),await hex('a').inputValue());
    await p.click('#clearColors');
    assert.equal(await hex('icons').inputValue(),'#CD9AFF');
    await p.setViewportSize({width:360,height:800});
    await shot(p,'colors-narrow');
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await tab('themes');await pick(3);
    assert.equal(await p.locator('#hex').inputValue(),'#3178CF');
    assert.deepEqual(errors,[]);
    console.log('Migration, 4 skies, 2 solid themes, 21 controls, title bar sync and restoration, persistence and narrow layout OK');
  }finally{await c.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
