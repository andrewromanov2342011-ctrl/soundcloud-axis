const {chromium}=require('playwright');
const sharp=require('sharp');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const dir=path.resolve('SoundCloud Axis');
const results=path.resolve('tests/results');
fs.mkdirSync(results,{recursive:true});
const fixture='https://soundcloud.com/axis-tester';
const live=process.argv.includes('--live');
const profile=live?'https://soundcloud.com/nettspend':fixture;
const slug=new URL(profile).pathname.slice(1);
const body='<!doctype html><meta charset="utf-8"><style>.profileHeader{position:relative;width:90%;height:240px;margin:60px auto}.profileHeader__info{position:relative;z-index:1;padding:44px}.profileHeaderBackground{position:absolute;inset:0;background:#555}</style>'+
  '<div class="profileHeader"><div class="profileHeader__info"><a href="/axis-tester/tracks">Artist</a></div><div class="profileHeaderBackground"></div></div><main style="height:1400px"></main>';
async function gif(){
  const raw=Buffer.alloc(120*60*2*3);
  raw.fill(Buffer.from([40,90,232]),0,raw.length/2);
  raw.fill(Buffer.from([228,20,76]),raw.length/2);
  return sharp(raw,{raw:{width:120,height:120,channels:3,pageHeight:60}}).gif({loop:0,delay:[260,260]}).toBuffer();
}
async function webm(p){
  const bytes=await p.evaluate(async()=>{
    const canvas=document.createElement('canvas');
    canvas.width=480;canvas.height=270;
    const ctx=canvas.getContext('2d');
    const stream=canvas.captureStream(24);
    const record=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'});
    const chunks=[];
    record.ondataavailable=e=>chunks.push(e.data);
    const finished=new Promise(resolve=>record.onstop=resolve);
    record.start();
    for(let i=0;i<20;i++){
      const g=ctx.createLinearGradient(0,0,canvas.width,canvas.height);
      g.addColorStop(0,'#182450');g.addColorStop(.52,'#613594');g.addColorStop(1,'#ef6272');
      ctx.fillStyle=g;ctx.fillRect(0,0,480,270);
      ctx.fillStyle='#ffcd75';ctx.beginPath();ctx.arc(300+i*4,140,37,0,2*Math.PI);ctx.fill();
      await new Promise(resolve=>setTimeout(resolve,42));
    }
    record.stop();
    await finished;
    stream.getTracks().forEach(t=>t.stop());
    return [...new Uint8Array(await new Blob(chunks).arrayBuffer())];
  });
  return Buffer.from(bytes);
}
async function run(){
  const c=await chromium.launchPersistentContext('',{channel:'msedge',headless:true,chromiumSandbox:true,viewport:{width:1360,height:840},reducedMotion:'no-preference',ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--disable-sync']});
  const errors=[];
  c.on('weberror',e=>{if(!live||e.page()?.url().startsWith('chrome-extension://'))errors.push(e.error().message)});
  let p,sc;
  try{
    c.setDefaultTimeout(7500);
    const worker=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');
    const root=new URL('.',worker.url()).href;
    await worker.evaluate(()=>chrome.storage.local.set({skyCollection:true,theme:4,launcher:false}));
    await c.route('**/*',r=>{
      const req=r.request(),url=new URL(req.url());
      if(!['http:','https:'].includes(url.protocol))return r.continue();
      if(!live && req.url()===fixture)return r.fulfill({contentType:'text/html',body});
      if(!live || !/(^|\.)(soundcloud\.com|sndcdn\.com)$/.test(url.hostname)||
        !['document','script','stylesheet','xhr','fetch'].includes(req.resourceType())||
        /\/media\/|\/stream\/|\/audio\/|\.m3u8|\.mp3|\.aac|\.m4a|\.ogg|hls|media-stream/i.test(req.url()))return r.abort();
      return r.continue();
    });
    p=await c.newPage();
    await p.goto(root+'index.html');
    await p.click('[data-tab=profiles]');
    await p.screenshot({path:path.join(results,'profiles-empty.png')});
    const video=await webm(p);
    const animated=await gif();
    assert.equal((await sharp(animated).metadata()).pages,2);
    const upload=async(page,buffer,mimeType,name)=>page.locator('#bannerFile').setInputFiles({buffer,mimeType,name});
    sc=await c.newPage();
    sc.on('console',msg=>{if(/Content Security|frame-ancestors|chrome-extension|IndexedDB|NotAllowedError/.test(msg.text()))console.log('Page',msg.text().slice(0,170))});
    await sc.goto(profile,{waitUntil:'domcontentloaded',timeout:60000});
    await sc.waitForSelector('.profileHeader',{timeout:live?35000:5000});
    const panel=async(media)=>{
      await sc.bringToFront();
      const f=sc.frames().find(f=>f.url().includes('/banner.html#'))||await sc.waitForEvent('framenavigated',{predicate:f=>f.url().includes('/banner.html#')});
      await f.waitForSelector(media);
      return f;
    };
    await upload(p,animated,'image/gif','motion.gif');
    await p.waitForSelector('#bannerPreview img');
    const universal=await panel('img');
    await universal.waitForFunction(()=>document.querySelector('img')?.naturalWidth===120);
    const grab=()=>sc.locator('.profileHeader').screenshot();
    const pix=async()=>[...await sharp(await grab()).resize(1,1,{fit:'fill'}).removeAlpha().raw().toBuffer()];
    let colors=[];
    for(let i=0;i<5;i++){colors.push(await pix());await sc.waitForTimeout(90)}
    console.log('GIF samples',colors);
    assert.ok(colors.some(c=>c[0]>c[2]+30)&&colors.some(c=>c[2]>c[0]+30),'GIF frames visible on the profile');
    await sc.emulateMedia({reducedMotion:'reduce'});
    await universal.waitForSelector('canvas');
    await sc.emulateMedia({reducedMotion:'no-preference'});
    await universal.waitForSelector('img');
    console.log('Shared GIF and reduced motion OK');
    const openEditor=c.waitForEvent('page');
    await sc.locator('.profileHeader').evaluate(el=>el.scrollIntoView({block:'center'}));
    const box=await sc.locator('.profileHeader').boundingBox();
    await sc.mouse.click(box.x+box.width-64,box.y+box.height-30);
    const edit=await openEditor;
    await edit.waitForSelector('#profiles');
    assert.equal(await edit.inputValue('#bannerScope'),slug);
    await upload(edit,video,'video/webm','motion.webm');
    await edit.waitForSelector('#bannerPreview video');
    await edit.waitForTimeout(150);
    await edit.screenshot({path:path.join(results,'profiles-edit.png')});
    await edit.setViewportSize({width:370,height:810});
    await edit.screenshot({path:path.join(results,'profiles-mobile.png')});
    assert.ok(await edit.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const movie=await panel('video');
    await movie.waitForFunction(()=>{const v=document.querySelector('video');return v.muted && v.loop && !v.paused && v.currentTime>0});
    await sc.waitForTimeout(250);
    fs.writeFileSync(path.join(results,live?'profiles-live.png':'profiles-mock.png'),await grab());
    console.log('Individual silent looping video OK');
    await edit.locator('#bannerY').fill('25');
    await edit.locator('#bannerLight').fill('67');
    await movie.waitForFunction(()=>{const s=document.querySelector('video')?.style;return s?.objectPosition==='50% 25%'&&s?.filter==='brightness(67%)'});
    await edit.click('#bannerMotion');
    await movie.waitForFunction(()=>document.querySelector('video').paused);
    await edit.click('#bannerMotion');
    await sc.bringToFront();
    await movie.waitForFunction(()=>!document.querySelector('video').paused);
    await upload(edit,Buffer.from('bad data'),'video/mp4','broken.mp4');
    await edit.waitForSelector('#bannerError');
    assert.equal(await movie.locator('video').count(),1);
    if(!live){
      await sc.evaluate(()=>window.scrollTo(0,960));
      await movie.waitForFunction(()=>document.querySelector('video').paused);
      await sc.evaluate(()=>window.scrollTo(0,0));
      await movie.waitForFunction(()=>!document.querySelector('video').paused);
      const route=async dest=>sc.evaluate(url=>history.pushState({},'',url),dest);
      await route('/other-artist');
      await sc.waitForEvent('framedetached',{predicate:f=>f===movie,timeout:900}).catch(()=>{});
      await panel('img');
      await sc.goto(fixture);
      await panel('video');
      await route('/axis-tester/tracks');
      await sc.waitForTimeout(180);
      assert.equal(sc.frames().filter(f=>f.url().includes('/banner.html#')).length,1);
      await edit.locator('[data-pref=profileBanners]').click();
      await sc.waitForFunction(()=>!document.querySelector('.profileHeader > [aria-hidden=true]'));
      await edit.locator('[data-pref=profileBanners]').click();
      await panel('video');
    }
    await edit.click('#bannerRemove');
    await edit.waitForSelector('#bannerPick');
    await panel('img');
    await p.click('#bannerRemove');
    await p.waitForSelector('#bannerPick');
    await sc.waitForFunction(()=>!document.querySelector('.profileHeader > [aria-hidden=true]'));
    assert.equal(await sc.locator('.profileHeaderBackground').count(),1);
    await p.click('[data-banner="polar"]');
    await p.waitForSelector('#bannerPreview video');
    const polar=await panel('video');
    await polar.waitForFunction(()=>document.querySelector('video').currentTime>.18);
    fs.writeFileSync(path.join(results,live?'polar-live.png':'polar-mock.png'),await grab());
    await p.click('[data-banner="pulse"]');
    await p.waitForSelector('#bannerPreview img');
    await panel('img');
    await sc.waitForTimeout(300);
    fs.writeFileSync(path.join(results,live?'pulse-live.png':'pulse-mock.png'),await grab());
    await p.click('#bannerRemove');
    await p.waitForSelector('#bannerPick');
    console.log('Both built-in loops OK');
    assert.deepEqual(errors,[]);
    console.log('Crop, dimming, pause, failure handling and restoration OK');
  }catch(e){
    console.log('errors',errors,sc?.frames().map(f=>f.url().split('#')[0]).slice(0,4),p&&await p.locator('#bannerError').textContent({timeout:500}).catch(()=>''));
    throw e;
  }finally{await c.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
