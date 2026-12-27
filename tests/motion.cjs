const {chromium}=require('playwright');
const sharp=require('sharp');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const dir=path.resolve('SoundCloud Axis');
const results=path.resolve('tests/results');
fs.mkdirSync(results,{recursive:true});
const fixture='https://soundcloud.com/test-motion';
async function main(){
  const c=await chromium.launchPersistentContext('',{
    channel:'msedge',headless:true,chromiumSandbox:true,viewport:{width:980,height:680},reducedMotion:'no-preference',
    ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--disable-sync']
  });
  const errors=[];
  c.on('weberror',e=>errors.push(e.error().message));
  try{
    c.setDefaultTimeout(5000);
    const worker=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');
    const root=new URL('.',worker.url()).href;
    // Isolate the sky's own motion from the independent snow layer.
    await worker.evaluate(()=>chrome.storage.local.set({skyCollection:true,launcher:false,snow:false}));
    await c.route('**/*',r=>{
      if(r.request().url()===fixture) return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><body></body>'});
      return /^https?:/.test(r.request().url())?r.abort():r.continue();
    });
    const p=await c.newPage();
    await p.goto(root+'index.html');
    const sc=await c.newPage();
    await sc.goto(fixture);
    await sc.waitForSelector('#axis-sky');
    const accent=value=>sc.waitForFunction(a=>getComputedStyle(document.body).getPropertyValue('--axis-accent').trim()===a,value);
    const changes=async(name,moving)=>{
      await sc.bringToFront();
      await sc.waitForTimeout(230);
      const a=await sc.screenshot();
      await sc.waitForTimeout(660);
      const b=await sc.screenshot();
      assert.equal(!a.equals(b),moving,name);
      if(moving)fs.writeFileSync(path.join(results,name+'.png'),b);
    };
    for(let i=0;i<4;i++){
      await p.click('[data-theme="'+i+'"]');
      await changes('moving-'+i,true);
    }
    await p.click('[data-pref=skyMotion]');
    await changes('off',false);
    await p.click('[data-pref=skyMotion]');
    await sc.emulateMedia({reducedMotion:'reduce'});
    await changes('reduced',false);
    await sc.emulateMedia({reducedMotion:'no-preference'});
    await changes('back-on',true);
    await p.click('[data-theme="4"]');
    await sc.waitForSelector('#axis-sky',{state:'detached'});
    await changes('basic',false);
    console.log('Four distinct animated backgrounds, stop, reduced motion, resume and static basic theme OK');
    await p.click('[data-theme="1"]');
    await p.fill('#hex','#3CD66C');
    await p.press('#hex','Enter');
    await accent('#3CD66C');
    const blue=await sharp({create:{width:400,height:400,channels:3,background:'#369add'}}).png().toBuffer();
    const load=async buffer=>p.locator('#wallFile').setInputFiles({name:'test.png',mimeType:'image/png',buffer});
    await load(blue);
    await sc.waitForSelector('#axis-wallpaper');
    await accent('#369ADD');
    await changes('picture',false);
    const auto=p.locator('#themes [data-pref=autoAccent]');
    assert.equal(await auto.isChecked(),true);
    assert.equal(await p.locator('#hex').inputValue(),'#369ADD');
    await p.screenshot({fullPage:true,path:path.join(results,'auto-color.png')});
    await auto.click();
    await accent('#3CD66C');
    await auto.click();
    await accent('#369ADD');
    // Set an arbitrary hex value entirely through the in-page quick panel.
    await sc.keyboard.press('Shift+x');
    for(let i=0;i<8;i++)await sc.keyboard.press('Tab');
    await sc.keyboard.press('Control+a');
    await sc.keyboard.insertText('#B7F160');
    await sc.keyboard.press('Enter');
    await accent('#B7F160');
    assert.equal(await auto.isChecked(),false);
    await sc.keyboard.press('Escape');
    await p.reload();
    await p.waitForSelector('#themes [data-pref=autoAccent]');
    assert.equal(await p.locator('#hex').inputValue(),'#B7F160');
    const rose=await sharp({create:{width:80,height:80,channels:3,background:'#030303'}})
      .composite([{input:await sharp({create:{width:40,height:40,channels:3,background:'#E74689'}}).png().toBuffer(),left:20,top:20}]).png().toBuffer();
    await load(rose);
    await accent('#E74689');
    assert.equal(await auto.isChecked(),true);
    await p.click('#wallToggle');
    await accent('#B7F160');
    await sc.waitForSelector('#axis-sky');
    await p.click('#wallToggle');
    await accent('#E74689');
    await p.click('#removePhoto');
    await accent('#B7F160');
    await sc.waitForSelector('#axis-sky');
    await changes('after-photo',true);
    await p.click('[data-tab=colors]');
    await p.waitForFunction(()=>document.querySelector('#sampleSky').getAnimations({subtree:true}).length>2);
    await p.click('[data-tab=themes]');
    assert.equal(await p.evaluate(()=>document.querySelector('#sampleSky').getAnimations({subtree:true}).length),0);
    assert.deepEqual(errors,[]);
    console.log('Auto accent, restore, quick custom HEX, manual persistence, replacement, near-black borders and animation cleanup OK');
  }finally{await c.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
