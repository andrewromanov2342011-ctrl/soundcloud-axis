const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const dir=path.resolve('SoundCloud Axis');
const folder=path.resolve('tests/results');
fs.mkdirSync(folder,{recursive:true});
async function check(){
  const c=await chromium.launchPersistentContext('',{
    channel:'msedge',headless:true,chromiumSandbox:true,viewport:{width:366,height:338},colorScheme:'dark',
    ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--disable-sync']
  });
  try{
    c.on('weberror',e=>console.error(e.error()));
    const worker=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker',{timeout:6000});
    const change=async props=>worker.evaluate(data=>chrome.storage.local.set(data),props);
    await change({skyCollection:true,theme:4,launcher:false});
    const p=await c.newPage();
    let holdFrame;
    await p.route('**/*',r=>{
      const req=r.request(),url=new URL(req.url());
      if(url.pathname==='/axis-wait.png'){holdFrame=r;return}
      if(url.pathname==='/n/embeds/credit-tracker' && req.resourceType()==='document'){
        return r.fetch().then(async response=>r.fulfill({response,body:(await response.text()).replace('</body>','<img hidden src="/axis-wait.png"></body>')}));
      }
      if(url.pathname==='/axis-sidebar-test')return r.fulfill({contentType:'text/html',body:`<!doctype html>
      <meta charset="utf-8"><style>body{margin:0;padding:20px 19px;font:700 12px Arial;background:#121212;color:white}
        iframe{position:absolute;border:0;width:100%;display:block}
        h2{font-size:12px;margin:24px 0 0}</style>
      <div class="l-sidebar-right"><div class="sidebarModule__webiEmbeddedModule"><div class="webiEmbeddedModule"><div class="loading">Loading</div><div class="webiEmbeddedModuleContainer"><div style="position:relative;height:123px;overflow:hidden">
        <iframe class="webiEmbeddedModuleIframe" title="Artist tools" id="webi-credit-tracker" src="/n/embeds/credit-tracker?studio=1&embedded=module" height="123"></iframe>
      </div></div></div></div><h2>NEW TRACKS</h2></div>`});
      if(!['http:','https:'].includes(url.protocol)) return r.continue();
      if(!['soundcloud.com','sndcdn.com'].some(domain=>url.hostname===domain||url.hostname.endsWith('.'+domain)) ||
         req.resourceType()==='media'|| /\/media\/|\/stream\/|\/audio\/|\.m3u8|\.mp3|\.aac/i.test(req.url()))return r.abort();
      return r.continue();
    });
    await p.goto('https://soundcloud.com/axis-sidebar-test',{waitUntil:'domcontentloaded'});
    await p.frameLocator('iframe').locator('.MuiCard-root').first().waitFor({timeout:18000});
    const read=()=>p.evaluate(()=>{
      const f=document.querySelector('iframe');
      const target=f.contentDocument.querySelector('body > .MuiBox-root');
      return [f.offsetHeight,f.parentElement.offsetHeight,Math.ceil(target.getBoundingClientRect().bottom),getComputedStyle(target).backgroundColor];
    });
    await p.waitForTimeout(700);
    const result=await read();
    console.log('Frame, container, content and background:',result);
    console.log('Delayed load:',!!holdFrame);
    if(holdFrame)await holdFrame.abort();
    await p.screenshot({path:path.join(folder,'studio-final.png'),timeout:6000});
    assert.deepEqual(result,[result[2],result[2],result[2],'rgba(0, 0, 0, 0)']);
    assert.equal(await p.locator('.loading').isVisible(),false);
    await p.frameLocator('iframe').locator('body > .MuiBox-root').evaluate(el=>el.style.paddingBottom='44px');
    await p.waitForTimeout(200);
    assert.equal((await read())[0],result[0]+44);
    await change({theme:5,zoom:110});
    await p.waitForTimeout(240);
    await p.screenshot({path:path.join(folder,'studio-light.png'),timeout:6000});
    await change({enabled:false});
    await p.waitForTimeout(260);
    const reset=await read();console.log('Native after disabling:',reset);
    assert.equal(reset[0],123);assert.equal(reset[1],123);
    assert.equal(await p.locator('.loading').isVisible(),true);
    await change({enabled:true,theme:1,zoom:100});
    await p.waitForTimeout(300);
    assert.equal((await read())[0],result[0]+44);
    console.log('Artist Tools OK');
  }finally{await c.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
