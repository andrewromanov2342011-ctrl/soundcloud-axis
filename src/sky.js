// The same seed gives each theme a stable sky in the picker and on SoundCloud.
globalThis.AxisSky=(()=>{
  'use strict';
  function random(seed){
    let s=seed;
    return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
  }
  const rng=random(57443);
  const grid=Float32Array.from({length:65536},rng);
  const smooth=x=>x*x*(3-2*x);
  function noise(x,y){
    const ix=Math.floor(x),iy=Math.floor(y);
    const i=ix+iy*256, u=smooth(x-ix), v=smooth(y-iy);
    const a=grid[i&65535]*(1-u)+grid[(i+1)&65535]*u;
    const b=grid[(i+256)&65535]*(1-u)+grid[(i+257)&65535]*u;
    return a+(b-a)*v;
  }
  const bell=d=>Math.exp(-d*d);
  const masks=new Map();
  function cloud(id,small){
    const key=id*2+Number(small);
    if(masks.has(key)) return masks.get(key);
    const w=small?160:448,h=w*9/16;
    const data=new Uint8ClampedArray(w*h);
    for(let i=0;i<data.length;i++){
      const x=(i%w)/w, y=Math.floor(i/w)/h;
      const u=x*5+id*17, v=y*3;
      const warp=noise(u,v)-.5;
      const cloud=.5*noise(u*2+warp,v*2)+.28*noise(u*5,v*5)+.15*noise(u*13,v*13)+.07*noise(u*31,v*31);
      let value;
      if(id===0){
        const dust=.4*noise(u*9,v*9)+.6*cloud;
        value=.34*Math.pow(dust,3.8);
      }else if(id===1){
        // A broad violet band rises from the lower left towards the bright corner.
        const d=y-.73+.77*x+.14*warp;
        value=(.26*bell(d*3.9)+.28*bell((d+.32)*1.95)+.29*x*bell(d*6))*(.49+.84*cloud+.23*warp);
      }else if(id===2){
        const d=y-.37-.21*Math.sin(x*5+.75)+.2*warp+.08*cloud;
        value=(.29*bell(d*5)+.24*bell((d+.18)*3)+.21*bell(d*23))*(.24+cloud+.3*warp);
      }else{
        const r=Math.hypot((x-.88)*1.6,y-1.18)+warp*.15+cloud*.085;
        value=(.38*bell((r-.85)*5)+.38*bell((r-.85)*13)+.21*bell((r-1.15)*3))*(.22+cloud);
      }
      data[i]=255*value;
    }
    const result={w,h,data};
    masks.set(key,result);
    return result;
  }
  function haze(ctx,t,small){
    const {w,h,data}=cloud(t.id,small);
    const c=document.createElement('canvas');
    c.width=w;c.height=h;
    const layer=c.getContext('2d'), pixels=layer.createImageData(w,h);
    const [red,green,blue]=t.glow.slice(1).match(/../g).map(s=>parseInt(s,16));
    for(let i=0;i<data.length;i++){
      const j=4*i;
      pixels.data[j]=red;
      pixels.data[j+1]=green;
      pixels.data[j+2]=blue;
      pixels.data[j+3]=data[i];
    }
    layer.putImageData(pixels,0,0);
    ctx.drawImage(c,0,0,ctx.canvas.width,ctx.canvas.height);
  }
  function draw(canvas,t,width=1920){
    const small=width<=480;
    const height=Math.round(width*9/16);
    const key=[t.id,t.bg,t.glow,t.stars,width].join('/');
    if(canvas.axisSky===key) return;
    canvas.axisSky=key;
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=t.bg;
    ctx.fillRect(0,0,width,height);
    if(!t.glow) return;
    haze(ctx,t,small);
    stars(ctx,t,small,false);
  }
  function stars(ctx,t,small,separateBright){
    const {width,height}=ctx.canvas;
    const rand=random(6857+499*t.id);
    // Small previews keep the bright stars and sample fewer of the faint ones.
    const n=small?480:4700;
    for(let i=0;i<n;i++){
      const x=rand()*width,y=rand()*height;
      const power=rand()**5;
      const r=(.42+.92*power)*(small?.67:1);
      const bright=i<(t.id===0?36:20);
      if(bright && separateBright) {rand();continue}
      if(bright||power>.88){
        const radius=(bright?(t.id===0?22:14):5)*(small?.48:1)*(.5+rand());
        const halo=ctx.createRadialGradient(x,y,0,x,y,radius);
        halo.addColorStop(0,t.stars);
        halo.addColorStop(.16,t.stars+'72');
        halo.addColorStop(.42,t.stars+'21');
        halo.addColorStop(.72,t.stars+'06');
        halo.addColorStop(1,t.stars+'00');
        ctx.fillStyle=halo;
        ctx.globalAlpha=bright?.69:.17;
        ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
      }
      ctx.fillStyle=t.stars;
      ctx.globalAlpha=bright?1:.22+.55*power;
      ctx.beginPath();
      ctx.arc(x,y,bright?(small?.94:1.6+power):r,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }
  // Only transforms and opacity change between frames. The noise mask and star
  // field are rasterised once, including when a user changes an unrelated setting.
  const paths=[
    ['scale(1.13) rotate(-3deg)','scale(1.21) rotate(4deg)',28],
    ['translate(-4%,4%) scale(1.12)','translate(4%,-4%) scale(1.15)',18],
    ['translate(-5%,3%) scale(1.2) skewY(2deg)','translate(5%,-3%) scale(1.2) skewY(-2deg)',12],
    ['scale(.94)','scale(1.23)',8]
  ];
  function scene(host,width=1920){
    const small=width<=480;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let active='', theme, motion, effects=[];
    function sync(){
      for(const effect of effects) document.hidden?effect.pause():effect.play();
    }
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',()=>paint(theme,motion));
    function animate(el,frames,seconds,phase=0){
      effects.push(el.animate(frames,{duration:seconds*1000,delay:-phase*seconds*1000,
        iterations:Infinity,direction:'alternate',easing:'ease-in-out'}));
    }
    function layer(tag,style={}){
      const el=document.createElement(tag);
      Object.assign(el.style,{position:'absolute',inset:'0',width:'100%',height:'100%',objectFit:'cover'},style);
      host.append(el);
      return el;
    }
    function paint(t,moving=false,strength=+host.style.opacity*100){
      theme=t;
      motion=moving;
      const live=moving&&!reduced.matches;
      const key=t?[t.id,t.bg,t.glow,t.stars,live].join('/'):'';
      host.style.opacity=String(strength/100);
      host.hidden=!t;
      if(active===key) return;
      active=key;
      for(const effect of effects) effect.cancel();
      effects=[];
      host.replaceChildren();
      if(!t) return;
      host.style.background=t.bg;
      if(!live){
        draw(layer('canvas'),t,width);
        return;
      }
      const mist=layer('canvas');
      mist.width=small?160:448;
      mist.height=mist.width*9/16;
      haze(mist.getContext('2d'),t,small);
      const [from,to,seconds]=paths[t.id];
      if(t.id===3) mist.style.transformOrigin='88% 100%';
      animate(mist,[{transform:from,opacity:t.id===3?.67:.86},{transform:to,opacity:1}],seconds,.32);
      if(t.id===2){
        // A second, offset curtain crosses the first in the opposite direction.
        const veil=layer('canvas');
        veil.width=mist.width;
        veil.height=mist.height;
        veil.getContext('2d').drawImage(mist,0,0);
        animate(veil,[{transform:'translate(8%,-6%) scale(1.25,1.42)',opacity:.16},
          {transform:'translate(-8%,8%) scale(1.32,1.1)',opacity:.43}],9,.61);
      }
      const far=layer('canvas');
      far.width=width;
      far.height=Math.round(width*9/16);
      stars(far.getContext('2d'),t,small,true);
      const near=layer('div');
      const travel=[
        ['rotate(-2deg)','rotate(2deg)'],
        ['translate(-2%,2%)','translate(2%,-2%)'],
        ['translate(-2%,-1%)','translate(2%,1%)'],
        ['scale(1)','scale(1.11)']
      ][t.id];
      if(t.id===3) far.style.transformOrigin=near.style.transformOrigin='88% 100%';
      animate(far,travel.map(step=>({transform:'scale(1.09) '+step})),33,.38);
      animate(near,travel.map(step=>({transform:step})),15,.38);
      const rand=random(8244+t.id*131);
      for(let i=0;i<(small?15:t.id===0?42:28);i++){
        const point=document.createElement('span');
        const size=(small?1.6:2.1)+rand()*(small?1:1.75);
        const glow=small?5:t.id===0?11:7;
        Object.assign(point.style,{position:'absolute',left:rand()*100+'%',top:rand()*100+'%',
          borderRadius:'50%',width:size+'px',height:size+'px',background:t.stars,
          boxShadow:'0 0 3px '+t.stars+',0 0 '+glow+'px 2px '+t.stars+'99'});
        near.append(point);
        animate(point,[{opacity:.13+rand()*.21,transform:'scale(.64)'},{opacity:.94,transform:'scale(1.13)'}],
          1.6+rand()*3.2,rand()*2);
      }
      if(document.hidden) sync();
    }
    return paint;
  }
  return {draw,scene};
})();
