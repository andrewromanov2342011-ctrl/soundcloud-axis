const {chromium}=require('playwright');
const sharp=require('sharp');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const dir=path.resolve('SoundCloud Axis');
const results=path.resolve('tests/results');
const errors=[];
const launch=async defaults=>{
  const c=await chromium.launchPersistentContext('',{
    channel:'msedge',headless:true,chromiumSandbox:true,viewport:{width:1080,height:840},acceptDownloads:true,
    ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--disable-sync']
  });
  c.setDefaultTimeout(5200);
  c.on('weberror',e=>errors.push(e.error().message));
  const w=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker');
  const root=new URL('.',w.url()).href;
  const set=data=>w.evaluate(d=>chrome.storage.local.set(d),data);
  const state=()=>w.evaluate(()=>chrome.storage.local.get(null));
  await set({skyCollection:true,...defaults});
  await c.route('**/*',r=>{
    if(r.request().url()==='https://soundcloud.com/test-file')
      return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><header class="header"></header><div class="playControls"></div>'});
    return /^https?:/.test(r.request().url())?r.abort():r.continue();
  });
  const p=await c.newPage();
  await p.goto(root+'index.html');
  await p.waitForSelector('[data-theme][aria-pressed=true]');
  return {c,p,state,set};
};
const source={theme:3,colors3:{a:'#56C9FA',progress:'#B6FD59',bg:'#060917',glow:'#6427C7'},colors0:{fg:'#EEF2FF'},
    radius:19,strength:48,skyMotion:false,snow:true,snowDensity:65,snowWhenReduced:true,coverMode:'off',zoom:120,blockAds:false,compact:true,'banner:sample':{id:'secret'}};
const share=async(p,all=false,photo=false)=>{
  await p.click('#exportTheme');
  if(all)await p.selectOption('#themeScope','*');
  if(photo){
    assert.equal(await p.isChecked('#includePhoto'),false);
    await p.check('#includePhoto');
  }
  await p.fill('#themeFilename','Мой закат');
  const pending=p.waitForEvent('download');
  await p.click('#confirmTransfer');
  const download=await pending;
  assert.equal(download.suggestedFilename(),'Мой закат.axis.json');
  return JSON.parse(await fs.readFile(await download.path(),'utf8'));
};
const upload=(p,data)=>p.setInputFiles('#themeFile',{name:'test.axis.json',mimeType:'application/json',buffer:Buffer.from(typeof data==='string'?data:JSON.stringify(data))});
async function run(){
  await fs.mkdir(results,{recursive:true});
  let single,all,photo,privateCopy,wallpaper;
  const a=await launch(source);
  try{
    const p=a.p;
    await p.screenshot({path:path.join(results,'theme-files.png')});
    single=await share(p);
    all=await share(p,true);
    assert.deepEqual(single.palettes,{nova:source.colors3});
    assert.equal(Object.keys(all.palettes).length,6);
    assert.equal(all.appearance.radius,19);
    assert.equal(all.appearance.snow,true);
    assert.equal(all.appearance.snowDensity,65);
    assert.ok(!JSON.stringify(all).includes('snowWhenReduced'),'Motion exception stays local');
    assert.equal(all.appearance.coverMode,'off');
    for(const word of ['blockAds','zoom','compact','banner:','secret','useWallpaper','autoAccent'])
      assert.equal(JSON.stringify(all).includes(word),false);
    const buffer=await sharp({create:{width:420,height:150,channels:4,background:{r:231,g:139,b:114,alpha:.79}}}).png().toBuffer();
    await p.setInputFiles('#wallFile',{name:'photo.png',mimeType:'image/png',buffer});
    await p.waitForSelector('#preview img');
    wallpaper=(await a.state()).wallpaper;
    privateCopy=await share(p);
    assert.ok(!privateCopy.photo && !JSON.stringify(privateCopy).includes('base64'));
    assert.equal(privateCopy.palettes.nova.a,await p.inputValue('#hex'));
    assert.deepEqual((await share(p,true)).palettes,all.palettes);
    photo=await share(p,false,true);
    assert.equal(photo.photo.wallpaper,wallpaper);
    assert.equal(photo.palettes.nova.a,source.colors3.a);
    console.log('Single palette, collection, optional embedded image and private export OK');
  }finally{await a.c.close()}
  const original={theme:0,colors0:{a:'#E8BC3A'},colors3:{player:'#54332C'},radius:5,zoom:90,blockAds:true,compact:false,profileBanners:false};
  const b=await launch(original);
  try{
    const {p,state}=b;
    const sc=await b.c.newPage();
    await sc.goto('https://soundcloud.com/test-file');
    await sc.waitForSelector('#axis-sky');
    const base=await state();
    const accent=value=>sc.waitForFunction(a=>getComputedStyle(document.body).getPropertyValue('--axis-accent').trim()===a,value);
    const apply=async doc=>{
      await upload(p,doc);
      await p.click('#confirmTransfer');
      await p.waitForSelector('#undoTheme');
    };
    await p.bringToFront();
    await upload(p,single);
    await p.waitForSelector('#themeTransfer[open]');
    await p.screenshot({path:path.join(results,'theme-import.png')});
    await p.keyboard.press('Escape');
    await p.waitForSelector('#themeTransfer',{state:'hidden'});
    assert.deepEqual(await state(),base);
    await apply(single);
    await accent('#56C9FA');
    const result=await state();
    assert.deepEqual(result.colors3,source.colors3);
    for(const k of ['zoom','blockAds','compact','profileBanners','colors0'])assert.deepEqual(result[k],original[k]);
    assert.equal(result.theme,3);
    await p.click('#undoTheme');
    await accent(original.colors0.a);
    assert.deepEqual((await state()).colors3,original.colors3);
    await upload(p,all);
    await p.selectOption('#themeScope','galaxy');
    await p.click('#confirmTransfer');
    await p.waitForSelector('#undoTheme');
    assert.deepEqual((await state()).colors3,original.colors3);
    assert.deepEqual((await state()).colors0,source.colors0);
    await p.click('#undoTheme');
    await apply(all);
    await accent('#56C9FA');
    assert.deepEqual((await state()).colors0,source.colors0);
    await p.reload();
    await p.waitForSelector('[data-theme="3"][aria-pressed=true]');
    assert.equal(await p.inputValue('#hex'),'#56C9FA');
    console.log('Move to second Edge profile, preview, cancellation, undo, selective import, live tab and restart OK');
    const invalid=async data=>{
      const before=await state();
      await upload(p,data);
      await p.waitForSelector('#transferStatus.failed');
      assert.equal(await p.locator('#themeTransfer').isVisible(),false);
      assert.deepEqual(await state(),before);
      await p.evaluate(()=>document.querySelector('#transferStatus').classList.remove('failed'));
    };
    for(const broken of ['{not JSON}',{...single,version:3},{...single,blockAds:false},
      {...single,appearance:{...single.appearance,snowDensity:101}},
      {...single,palettes:{nova:{a:'not-a-color'}}},{...single,palettes:{other:{}}},
      {...all,appearance:{...all.appearance,radius:1000}},
      {...photo,photo:{...photo.photo,wallpaper:'https://example.com/image.jpg'}},
      {...photo,photo:{...photo.photo,wallpaper:'data:image/webp;base64,IA=='}},
      JSON.stringify(single).replace('"nova":{','"nova":{"__proto__":{},'),
      ' '.repeat(4194305)])await invalid(broken);
    await p.setViewportSize({width:355,height:700});
    await upload(p,photo);
    await p.waitForSelector('#themeTransfer[open]');
    await p.screenshot({path:path.join(results,'theme-import-mobile.png')});
    assert.equal(await p.evaluate(()=>[document.documentElement,document.querySelector('#themeTransfer')].every(el=>el.scrollWidth<=el.clientWidth)),true);
    await p.click('#confirmTransfer');
    await sc.waitForSelector('#axis-wallpaper');
    assert.equal((await state()).wallpaper,wallpaper);
    await apply(single);
    assert.equal((await state()).wallpaper,wallpaper);
    assert.equal((await state()).useWallpaper,false);
    await p.click('#undoTheme');
    await sc.waitForSelector('#axis-wallpaper');
    await upload(p,photo);
    await p.waitForSelector('#themeTransfer[open]');
    assert.equal(await p.isChecked('#includePhoto'),false);
    await p.click('#cancelTransfer');
    await p.setInputFiles('#themeFile',path.resolve('examples/Midnight Peach.axis.json'));
    await p.click('#confirmTransfer');
    await accent('#FFA780');
    assert.equal((await state()).snowDensity,65,'Old files preserve existing snow settings');
    assert.equal((await state()).theme,1);
    assert.deepEqual(errors,[]);
    console.log('Damaged and unsafe files refused, narrow screen, image round-trip and saved photo preserved OK');
  }finally{await b.c.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
