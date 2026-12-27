// Optional generator for the two original silent loops packaged in src/.
// Run from the project root with playwright, sharp and @napi-rs/canvas.
const {chromium}=require('playwright');
const {createCanvas}=require('@napi-rs/canvas');
const fs=require('node:fs');
const sharp=require('sharp');
const poster=(image,name)=>sharp(image).resize(480,101,{fit:'fill'}).png().toFile('src/'+name+'.png');

async function pulse(){
  const width=960,h=202,count=54;
  const canvas=createCanvas(width,h),ctx=canvas.getContext('2d'),frames=[];
  for(let f=0;f<count;f++){
    const t=2*Math.PI*f/count;
    ctx.fillStyle='#0d0714';ctx.fillRect(0,0,width,h);
    const g=ctx.createLinearGradient(0,0,width,0);
    for(const [x,c] of [[0,'#65196c'],[.38,'#d72c95'],[.55,'#ffb18e'],[.72,'#e73577'],[.89,'#a844ef'],[1,'#5632ae']])g.addColorStop(x,c);
    ctx.strokeStyle=g;
    for(let i=0;i<36;i++){
      const q=i/35;
      ctx.globalAlpha=.46+.53*Math.cos(q*3.14159)**2;
      ctx.lineWidth=i<3?1.45:.86;
      ctx.beginPath();
      for(let x=0;x<=width;x+=2){
        const u=x/width;
        const center=.67+.048*Math.sin(t);
        const env=.18+.82*Math.exp(-Math.pow((u-center)/.265,2));
        const wave=60*Math.sin(16*u-t+.9*q)+20*Math.sin(23*u+t-5*q)+10*Math.sin(29*u+t*2+q);
        const y=h/2+env*wave+15*(q-.5)*Math.cos(25*u+2*t);
        ctx.lineTo(x,y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha=1;
    if(f===0)await poster(canvas.toBuffer('image/png'),'pulse');
    frames.push(Buffer.from(ctx.getImageData(0,0,width,h).data));
  }
  await sharp(Buffer.concat(frames),{raw:{width,height:h*count,pageHeight:h,channels:4}}).gif({
    delay:Array(count).fill(60),loop:0,colours:48,dither:0,effort:3
  }).toFile('src/pulse.gif');
}

async function landscape(){
  const browser=await chromium.launch({channel:'msedge',headless:true,chromiumSandbox:true});
  try{
    const page=await browser.newPage();
    const [image,video]=await page.evaluate(async()=>{
      const W=1440,H=304,tau=Math.PI*2;
      const canvas=()=>Object.assign(document.createElement('canvas'),{width:W,height:H});
      const surface=canvas(),ctx=surface.getContext('2d');
      const sky=canvas(),space=sky.getContext('2d'),ridge=canvas(),land=ridge.getContext('2d');
      let seed=87369;
      const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
      const gradient=space.createLinearGradient(0,0,0,H);
      ['#020519','#081537','#273162','#7187ac'].forEach((col,i)=>gradient.addColorStop(i/3,col));
      space.fillStyle=gradient;space.fillRect(0,0,W,H);
      const stars=[];
      for(let i=0;i<1380;i++){
        const x=random()*W,y=random()*H,r=.24+random()**3*.9;
        if(i<65)stars.push([x,y,random()*tau]);
        space.fillStyle='rgba(225,243,255,'+(.18+random()*.72)+')';
        space.beginPath();space.arc(x,y,r,0,tau);space.fill();
      }
      for(let j=0;j<4;j++){
        const heights=[.56,.66,.72,.81,.45,.69,.78,.74,.85,.67,.59,.78,.55];
        const peaks=Array.from({length:14},(_,i)=>(heights[i%13]+random()*.21)*H+15*j);
        function slope(x,y,x1,y1,w){
          if(x1-x<1.6){land.lineTo(x1,y1);return}
          const y2=(y+y1)/2+(random()-.5)*w;
          slope(x,y,(x+x1)/2,y2,w*.62);
          slope((x+x1)/2,y2,x1,y1,w*.62);
        }
        land.beginPath();land.moveTo(0,H);
        land.lineTo(0,peaks[0]);
        for(let i=0;i<13;i++)slope(i*W/13,peaks[i],(i+1)*W/13,peaks[i+1],53);
        land.lineTo(W,H);land.closePath();
        land.fillStyle=['#34446e','#17264c','#0c1735','#060b1e'][j];land.fill();
      }
      for(let i=0;i<450;i++){
        const x=random()*W,base=H-24*(.55+.45*Math.cos(x/103)),h=(12+random()**3*56)*(.65+.35*Math.cos(x/74));
        land.fillStyle='#030717';land.fillRect(x-2,base-3,5,50);
        for(let j=0;j<9;j++){
          const y=base-h*(1-.105*j),span=h*(.035+j*.011);
          land.beginPath();land.moveTo(x,y);land.lineTo(x-span,y+.23*h);land.lineTo(x+span,y+.23*h);land.fill();
        }
      }
      const veil=canvas(),v=veil.getContext('2d');
      function draw(t){
        ctx.drawImage(sky,0,0);
        v.clearRect(0,0,W,H);
        for(let i=0;i<2;i++){
          const glow=v.createLinearGradient(0,-195,0,1);
          const rgb=i?'44,243,198':'127,83,255';
          for(const [h,a] of [[0,0],[.5,.07],[.81,.39],[.95,.72],[1,0]])glow.addColorStop(h,'rgba('+rgb+','+a+')');
          v.fillStyle=glow;
          for(let x=-32;x<W+140;x+=2){
            const u=x/W,phase=t+i*1.6;
            const y=115+54*Math.sin(8*u+.42*Math.cos(phase))+32*Math.sin(13*u+.52*Math.sin(phase)+i)-28*u+26*Math.cos(4*u+phase)+8*Math.sin(28*u+phase);
            const strands=.85+.10*Math.sin(133*u+phase)+.05*Math.cos(365*u+phase);
            v.globalAlpha=strands*(.68+.26*Math.cos(11*u+phase));
            v.setTransform(1,0,.37+.12*Math.sin(phase+u*5),1,x,y);
            v.fillRect(0,-195,3,196);
          }
          v.resetTransform();
        }
        ctx.globalCompositeOperation='screen';
        ctx.filter='blur(8px)';ctx.drawImage(veil,0,0);
        ctx.filter='blur(1px)';ctx.globalAlpha=.65;ctx.drawImage(veil,0,0);
        ctx.filter='none';
        for(const [x,y,phase] of stars){
          ctx.globalAlpha=.5+.4*Math.sin(phase+2*t);ctx.fillStyle='#e7fcff';
          ctx.fillRect(x-2,y,5,1);ctx.fillRect(x,y-2,1,5);
        }
        ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.drawImage(ridge,0,0);
      }
      draw(0);
      const still=surface.toDataURL().split(',')[1];
      const stream=surface.captureStream(30),chunks=[];
      const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:2400000});
      recorder.ondataavailable=event=>chunks.push(event.data);
      const done=new Promise(resolve=>recorder.onstop=resolve);
      recorder.start();
      const start=performance.now();
      await new Promise(resolve=>{
        const render=now=>{
          const fraction=(now-start)/8200;
          if(fraction>=1)return resolve();
          draw(fraction*tau);
          requestAnimationFrame(render);
        };
        requestAnimationFrame(render);
      });
      recorder.stop();await done;
      const reader=new FileReader();
      const data=new Promise(resolve=>reader.onload=()=>resolve(reader.result.split(',')[1]));
      reader.readAsDataURL(new Blob(chunks));
      return [still,await data];
    });
    await poster(Buffer.from(image,'base64'),'polar');
    fs.writeFileSync('src/polar.webm',Buffer.from(video,'base64'));
  }finally{await browser.close()}
}
Promise.all([landscape(),pulse()]).catch(e=>{console.error(e);process.exitCode=1});
