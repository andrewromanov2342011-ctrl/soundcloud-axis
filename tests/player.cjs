const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const dir=path.resolve('SoundCloud Axis');
const results=path.resolve('tests/results');
fs.mkdirSync(results,{recursive:true});
async function check(){
  const c=await chromium.launchPersistentContext('',{
    channel:'msedge',headless:true,chromiumSandbox:true,viewport:{width:1290,height:840},colorScheme:'dark',
    ignoreDefaultArgs:['--disable-extensions'],args:['--disable-extensions-except='+dir,'--load-extension='+dir,'--disable-sync']
  });
  try{
    const worker=c.serviceWorkers()[0]||await c.waitForEvent('serviceworker',{timeout:6000});
    const change=async props=>worker.evaluate(data=>chrome.storage.local.set(data),props);
    await change({skyCollection:true,theme:4,launcher:false});
    const p=await c.newPage();
    await p.route('**/*',r=>{
      const req=r.request(),url=new URL(req.url());
      if(!['http:','https:'].includes(url.protocol)) return r.continue();
      if(!['soundcloud.com','sndcdn.com'].some(domain=>url.hostname===domain||url.hostname.endsWith('.'+domain)) ||
         ['media','image'].includes(req.resourceType())|| /\/media\/|\/stream\/|\/audio\/|\.m3u8|\.mp3|\.aac/i.test(req.url()))return r.abort();
      return r.continue();
    });
    await p.goto('https://soundcloud.com/discover',{waitUntil:'domcontentloaded'});
    await p.waitForSelector('.playControls__elements .playControls__next',{state:'attached',timeout:16000});
    await p.waitForSelector('.playableTile__playButton .playButton svg',{state:'attached',timeout:16000});
    // Reveal the idle bar without selecting, fetching or playing a track.
    await p.evaluate(()=>{
      document.querySelector('.playControls').classList.add('m-visible');
      document.querySelector('.playControls__play').classList.remove('disabled');
      document.querySelector('.shuffleControl').classList.add('m-shuffling');
      document.querySelector('.repeatControl').classList.add('m-one');
      const badge=document.querySelector('.playControls__soundBadge');
      if(!badge.querySelector('button')) {
        const demo=document.createElement('div');
        demo.className='playbackSoundBadge m-queueVisible';
        for(const name of ['sc-button-like sc-button-selected','sc-button-follow sc-button-selected','playbackSoundBadge__showQueue']){
          const button=document.createElement('button');
          button.className='sc-button sc-button-icon '+name;
          button.innerHTML='<svg class="playbackSoundBadge__queueIcon" viewBox="0 0 16 16" style="fill:orange"><path fill="orange" d="M3 5H13V10H3Z"/></svg>';
          demo.append(button);
        }
        badge.append(demo);
      }
    });
    const themes=['#FF7033','#CB4400','#F3F3F5','#CD9AFF','#60EBC9','#FF729F','#2F84AF'];
    for (const [i,color] of themes.entries()) {
      await change({theme:[4,5,0,1,2,3,4][i],colors4:i===6?{a:color}:{}});
      await p.waitForFunction(a=>getComputedStyle(document.body).getPropertyValue('--axis-accent').trim()===a,color,{timeout:3500});
      await p.waitForTimeout(380);
      const data=await p.evaluate(()=>{
        const buttons=['.playControls__prev','.playControls__next','.shuffleControl','.repeatControl','.volume__button','.playControls__elements .sc-button-like','.playControls__elements .sc-button-follow','.playControls__elements .playbackSoundBadge__showQueue'];
        const controls=buttons.map(q=>{
          const node=document.querySelector(q);
          const style=getComputedStyle(node);
          return [q,getComputedStyle(node.querySelector('svg path')).fill,style.backgroundColor,style.opacity,style.backgroundImage!=='none'];
        });
        const circles=['.playControls__play','.playableTile__playButton .playButton'].map(q=>{
          const node=document.querySelector(q);
          return [getComputedStyle(node).backgroundColor,getComputedStyle(node.querySelector('svg path')).fill];
        });
        const times=['timePassed','duration'].map(part=>{
          const el=document.querySelector('.playControls .playbackTimeline__'+part);
          return getComputedStyle(el.querySelector('[aria-hidden="true"]')||el).color;
        });
        return {controls,circles,times};
      });
      if(!i)console.log(JSON.stringify(data));
      const rgb='rgb('+color.slice(1).match(/../g).map(c=>parseInt(c,16)).join(', ')+')';
      for (const [q,fill,bg,opacity,dot] of data.controls) {
        assert.equal(fill,rgb,q);
        assert.equal(bg,'rgba(0, 0, 0, 0)',q);
        assert.equal(opacity,'1',q);
        if(q.includes('shuffle')||q.includes('repeat')||q.includes('showQueue'))assert.ok(dot,q);
      }
      assert.equal(data.circles[0][0],rgb);
      assert.deepEqual(data.times,[rgb,rgb]);
      assert.deepEqual(...data.circles);
      assert.notEqual(...data.circles[0]);
      if(!i){
        await p.locator('.playControls__prev').hover({timeout:3000});
        await p.waitForTimeout(350);
        assert.equal(await p.locator('.playControls__prev svg path').first().evaluate(n=>getComputedStyle(n).fill),rgb);
        await p.locator('.playControls__elements').screenshot({path:path.join(results,'controls.png'),timeout:5000});
      }
    }
    await change({enabled:false});
    await p.waitForFunction(()=>!getComputedStyle(document.body).getPropertyValue('--axis-accent'),null,{timeout:3500});
    assert.equal(await p.locator('.playControls__next').evaluate(n=>getComputedStyle(n).opacity),'0.3');
    console.log('All six themes, custom accent, hover and native reset OK');
  }finally{await c.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
