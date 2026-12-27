const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const base=path.resolve('SoundCloud Axis');
const folder=path.resolve('tests/results');
fs.mkdirSync(folder,{recursive:true});
const shot=(p,name)=>p.screenshot({path:path.join(folder,name+'.png')});
async function main(){
  const context=await chromium.launchPersistentContext('',{
    channel:'msedge',headless:true,chromiumSandbox:true,viewport:{width:1290,height:840},
    ignoreDefaultArgs:['--disable-extensions'],
    args:['--disable-extensions-except='+base,'--load-extension='+base,'--disable-sync']
  });
  try{
    const errors=[];
    context.on('weberror',e=>{errors.push(e.error().message);console.error(e.error())});
    const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker',{timeout:4500}).catch(()=>null);
    const root=worker?new URL('.',worker.url()).href:pathToFileURL(base+path.sep).href;
    console.log('Test root',root);
    const settings=await context.newPage();
    await settings.goto(root+'index.html');
    await settings.waitForSelector('.card[aria-pressed=true]',{timeout:4000});
    await settings.waitForTimeout(500);
    await shot(settings,'options');
    await settings.locator('[data-theme="1"]').click();
    await settings.locator('[data-color="#39D4D9"]').click();
    await settings.reload();
    await settings.waitForSelector('[data-theme="1"][aria-pressed=true]',{timeout:4000});
    assert.equal(await settings.locator('#hex').inputValue(),'#39D4D9');
    await settings.locator('#hex').fill('#1263FF');
    await settings.locator('#hex').press('Enter');
    await settings.waitForTimeout(200);
    assert.equal(await settings.locator('#custom').inputValue(),'#1263ff');
    await settings.locator('[data-tab=layout]').click();
    await settings.locator('[data-pref=compact]').click();
    await settings.locator('[data-pref=side]').selectOption('left');
    await settings.locator('[data-pref=zoom]').press('ArrowRight');
    await shot(settings,'layout');
    await settings.locator('[data-tab=themes]').click();
    await settings.locator('[data-theme="5"]').click();
    await settings.setViewportSize({width:980,height:720});
    await shot(settings,'light');
    await settings.setViewportSize({width:380,height:840});
    await shot(settings,'narrow');
    await settings.locator('#reset').click();
    await settings.locator('dialog button[value=yes]').click();
    await settings.waitForSelector('[data-theme="0"][aria-pressed=true]');
    await settings.setViewportSize({width:1290,height:840});
    const popup=await context.newPage();
    await popup.setViewportSize({width:340,height:570});
    await popup.goto(root+'popup.html');
    await popup.waitForTimeout(400);
    await shot(popup,'popup');
    if(!worker) {assert.deepEqual(errors,[]);console.log('Local pages OK. No extension worker supported.');return}
    await context.route('**/*',r=>{
      const req=r.request(),url=new URL(req.url());
      if(url.protocol!=='https:' && url.protocol!=='http:') return r.continue();
      const allowed=['soundcloud.com','sndcdn.com'].some(domain=>url.hostname===domain||url.hostname.endsWith('.'+domain));
      if(!allowed || req.resourceType()==='media' || /\/media\/|\/stream\/|\/audio\/|\.m3u8|\.mp3|\.aac/i.test(req.url())) return r.abort();
      return r.continue();
    });
    const site=await context.newPage();
    await site.goto('https://soundcloud.com/discover',{waitUntil:'domcontentloaded',timeout:30000});
    await site.waitForSelector('#soundcloud-axis',{state:'attached',timeout:6000});
    await site.waitForSelector('.header',{timeout:12000});
    await site.waitForSelector('.playableTile',{timeout:15000});
    await site.waitForTimeout(950);
    assert.equal(await site.locator('.l-product-banners .banner.m-promotion:visible').count(),0);
    console.log('Structure',await site.evaluate(()=>[...document.querySelectorAll('.l-fluid-fixed, .l-fluid-fixed > *, [class*="sidebar" i]')].slice(0,16).map(n=>[n.className,getComputedStyle(n).padding,getComputedStyle(n).width,n.getBoundingClientRect().x])));
    await site.keyboard.press('h');
    await site.waitForTimeout(950);
    console.log('Keyboard help',await site.evaluate(()=>document.body.innerText.match(/.{0,100}(?:shortcut|track|Pause|Next|Предыдущ|клавиш).{0,80}/ig)?.slice(-22)));
    await shot(site,'keys');
    await site.keyboard.press('Escape');
    await site.waitForTimeout(650);
    await shot(site,'site');
    const read=()=>site.evaluate(()=>[getComputedStyle(document.body).getPropertyValue('--axis-accent').trim(),getComputedStyle(document.body).backgroundImage,getComputedStyle(document.querySelector('.header')).backgroundColor]);
    console.log('Live site',await read());
    assert.equal((await read())[0],'#F3F3F5');
    await site.keyboard.press('Shift+x');
    await site.waitForTimeout(400);
    await shot(site,'panel');
    await site.keyboard.press('Tab');
    await site.keyboard.press('Tab');
    await site.keyboard.press('Enter');
    await site.waitForTimeout(300);
    assert.equal((await read())[0],'#CD9AFF');
    await site.keyboard.press('Escape');
    await site.waitForTimeout(250);
    await settings.waitForSelector('[data-theme="1"][aria-pressed=true]',{timeout:4000});
    await shot(site,'purple');
    await settings.locator('[data-tab=layout]').click();
    await settings.locator('[data-pref=sidebar]').click();
    await settings.locator('[data-pref=compact]').click();
    await settings.locator('[data-pref=zoom]').press('ArrowRight');
    await site.waitForTimeout(350);
    assert.equal(await site.locator('.l-sidebar-right').first().isVisible(),false);
    console.log('Live changes',await site.evaluate(()=>['.l-sidebar-right','.l-main','.playableTile','.playableTile__artwork','html'].map(q=>{
      const n=document.querySelector(q);if(!n)return q+' absent';const s=getComputedStyle(n);return [q,s.display,s.width,s.marginBottom,s.borderRadius,s.zoom]
    })));
    await shot(site,'compact');
    await settings.locator('[data-tab=themes]').click();
    await settings.locator('[data-theme="5"]').click();
    await site.waitForTimeout(350);
    await shot(site,'basic-light');
    await settings.locator('#wallFile').setInputFiles(path.join(folder,'options.png'));
    await site.waitForSelector('#axis-wallpaper',{timeout:8500});
    await site.waitForTimeout(300);
    await shot(site,'custom-live');
    assert.equal(await site.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgba(0, 0, 0, 0)');
    await settings.locator('#removePhoto').click();
    await site.waitForSelector('#axis-wallpaper',{state:'detached',timeout:3500});
    await settings.locator('[data-tab=layout]').click();
    await settings.locator('[data-pref=enabled]').click();
    await site.waitForFunction(()=>!getComputedStyle(document.body).getPropertyValue('--axis-accent'),null,{timeout:4000});
    console.log('Disabled style restored',await read());
    assert.deepEqual(errors,[]);
    console.log('OK');
  }finally{await context.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
