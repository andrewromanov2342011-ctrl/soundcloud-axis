const {chromium}=require('playwright');
const path=require('node:path');
const fs=require('node:fs');
const os=require('node:os');
const assert=require('node:assert/strict');
const sharp=require('sharp');
const dir=path.resolve('SoundCloud Axis');
const output=path.resolve('tests/results');
fs.mkdirSync(output,{recursive:true});
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'axis-wallpaper-check-'));
const errors=[];
const launch=async()=>{
  const c=await chromium.launchPersistentContext(profile,{
    channel:'msedge',headless:true,chromiumSandbox:true,viewport:{width:1120,height:840},
    ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--disable-sync']
  });
  c.on('weberror',e=>errors.push(e.error().message));
  return c;
};
const fixture='https://soundcloud.com/axis-wallpaper-local-test';
async function open(c,root){
  await c.route('**/*',r=>{
    const url=r.request().url();
    if(url===fixture)return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#101012}</style><main id="content">Axis</main>'});
    if(/^https?:/.test(url))return r.abort();
    return r.continue();
  });
  const p=await c.newPage();
  await p.goto(root+'index.html');
  await p.waitForSelector('.card[aria-pressed=true]',{timeout:5000});
  const sc=await c.newPage();
  await sc.goto(fixture);
  return [p,sc];
}
const color=async(sc,x,y)=>[...await sharp(await sc.screenshot({clip:{x,y,width:1,height:1}})).removeAlpha().raw().toBuffer()];
const waitForLayer=(sc,visible)=>sc.waitForFunction(show=>!!document.querySelector('#axis-wallpaper')===show,visible,{timeout:4000});
const picture=async()=>({name:'test.png',mimeType:'image/png',buffer:await sharp({create:{width:1800,height:480,channels:3,background:'#369add'}}).png().toBuffer()});
async function main(){
  let c=await launch();
  try{
    const worker=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker',{timeout:6000});
    const root=new URL('.',worker.url()).href;
    await worker.evaluate(()=>chrome.storage.local.set({skyCollection:true,theme:4}));
    let [p,sc]=await open(c,root);
    await p.screenshot({path:path.join(output,'bg-before.png')});
    const chooser=p.waitForEvent('filechooser',{timeout:3000});
    await p.click('#upload');
    await (await chooser).setFiles(await picture());
    await waitForLayer(sc,true);
    await p.locator('[data-pref=photoStrength]').press('End');
    await p.waitForTimeout(300);
    const pixels=await color(sc,540,435);
    console.log('Uploaded RGB',pixels);
    assert.ok(pixels[2]>210 && pixels[0]<65);
    assert.equal(await sc.evaluate(()=>document.documentElement.outerHTML.includes('data:image/webp')),false);
    await p.locator('[data-pref=fit]').selectOption('contain');
    await p.waitForTimeout(180);
    assert.ok((await color(sc,540,40))[2]<80);
    await p.locator('[data-theme="1"]').click();
    await p.locator('#wallFile').setInputFiles({name:'broken.png',mimeType:'image/png',buffer:Buffer.from('bad data')});
    await p.waitForSelector('#fileError',{timeout:3500});
    assert.deepEqual(await color(sc,540,430),pixels);
    await c.close();
    c=await launch();
    [p,sc]=await open(c,root);
    await waitForLayer(sc,true);
    await p.waitForTimeout(300);
    assert.equal(await p.locator('[data-pref=fit]').inputValue(),'contain');
    assert.equal(await p.locator('[data-pref=photoStrength]').inputValue(),'100');
    assert.deepEqual(await color(sc,540,430),pixels);
    console.log('Restart and theme change OK');
    await p.click('#wallToggle');
    await waitForLayer(sc,false);
    await sc.waitForSelector('#axis-sky',{timeout:3500});
    await p.click('#wallToggle');
    await waitForLayer(sc,true);
    await p.locator('[data-pref=backdrop]').click();
    await waitForLayer(sc,false);
    await p.locator('[data-pref=backdrop]').click();
    await waitForLayer(sc,true);
    const bytes=(await sharp({create:{width:1024,height:1536,channels:3,background:'#965faa'}}).png().toBuffer()).toString('base64');
    await p.evaluate(data=>{
      const transfer=new DataTransfer();
      transfer.items.add(new File([Uint8Array.fromBase64(data)],'atlas.png',{type:'image/png'}));
      document.querySelector('#wallpaperRow').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));
    },bytes);
    await p.waitForFunction(()=>document.querySelector('#photo').naturalHeight===1536,null,{timeout:6000});
    await p.locator('[data-pref=fit]').selectOption('cover');
    await p.waitForTimeout(350);
    await p.screenshot({path:path.join(output,'bg-after.png')});
    await p.setViewportSize({width:380,height:840});
    await p.screenshot({path:path.join(output,'bg-narrow.png')});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await p.locator('#removePhoto').click();
    await waitForLayer(sc,false);
    assert.equal(await p.evaluate(async()=>(await chrome.storage.local.get('wallpaper')).wallpaper),'');
    for (const format of ['jpeg','webp','avif']){
      const buffer=await sharp({create:{width:420,height:280,channels:3,background:'#369add'}}).toFormat(format).toBuffer();
      await p.locator('#wallFile').setInputFiles({name:'file.'+format,mimeType:'image/'+format,buffer});
      await waitForLayer(sc,true);
      assert.equal(await p.locator('#photo').evaluate(image=>image.naturalWidth),420);
      await p.locator('#removePhoto').click();
      await waitForLayer(sc,false);
    }
    console.log('JPEG, WebP and AVIF OK');
    assert.deepEqual(errors,[]);
    console.log('Switch, drag and drop, replacement, removal, invalid image and narrow layout OK');
  }finally{
    await c.close();
    const resolved=fs.realpathSync(profile);
    if(path.dirname(resolved)===fs.realpathSync(os.tmpdir()) && /^axis-wallpaper-check-[a-zA-Z0-9]{6}$/.test(path.basename(resolved))) {
      fs.rmSync(resolved,{recursive:true,force:true,maxRetries:3});
    }
  }
}
main().catch(e=>{console.error(e);process.exitCode=1});
