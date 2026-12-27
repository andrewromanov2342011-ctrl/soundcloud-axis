// Snow is independent of the wallpaper so changing a cover doesn't restart it.
globalThis.AxisSnow=(()=>{
  'use strict';
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // Only an explicit local choice can enable snow under reduced motion.
  // This exception is deliberately kept out of theme files.
  const selected=p=>!!(p?.snow && (!reduced.matches || p.snowWhenReduced));
  const tau=Math.PI*2;
  const textures=new Map();
  function sprites(light){
    if(textures.has(light))return textures.get(light);
    const color=light?'#6587B1':'#F2F9FF';
    const set=['powder','crystal','soft'].map(kind=>{
      const c=document.createElement('canvas');
      c.width=c.height=kind==='crystal'?28:20;
      const g=c.getContext('2d');
      g.scale(c.width/64,c.height/64);
      g.translate(32,32);
      if(kind==='crystal'){
        g.strokeStyle=color;
        g.lineWidth=5.5;
        g.lineCap='round';
        g.beginPath();
        for(let i=0;i<6;i++){
          g.moveTo(0,0);g.lineTo(0,-27);
          g.moveTo(-7,-21);g.lineTo(0,-14);g.lineTo(7,-21);
          g.rotate(tau/6);
        }
        g.stroke();
      }else{
        const fill=g.createRadialGradient(0,0,0,0,0,32);
        fill.addColorStop(0,color);
        fill.addColorStop(kind==='powder' ? .45 : .24,color+(kind==='powder'?'ED':'AF'));
        fill.addColorStop(.79,color+(kind==='powder'?'35':'26'));
        fill.addColorStop(1,color+'00');
        g.fillStyle=fill;
        g.fillRect(-32,-32,64,64);
      }
      return c;
    });
    textures.set(light,set);
    return set;
  }
  function scene(canvas,host=null){
    const ctx=canvas.getContext('2d');
    const flakes=[];
    let prefs=null,density=0,light=false,active=false,visible=false,away=false;
    let width=0,height=0,frame=0,last=0,wind=0;
    function populate(){
      const small=height<85;
      const area=width*height;
      const count=Math.min(440,Math.round((small?17:Math.max(28,area/8250))*(.12+density/45)));
      flakes.length=Math.min(flakes.length,count);
      while(flakes.length<count){
        const depth=Math.random();
        const kind=depth>.92?2:depth>.62 && Math.random()<.45?1:0;
        const size=kind===1?8+depth*6:kind===2?9+Math.random()*8:1.9+depth*3.8;
        flakes.push({
          x:Math.random()*width,y:Math.random()*height,
          phase:Math.random()*tau,spin:Math.random()*.8-.4,
          speed:(17+depth*depth*66)*(small ? .43 : 1),
          opacity:(kind===2 ? .29 : .48+depth*.39)*(.65+.35*Math.random()),
          size:size*(small ? .68 : 1),kind
        });
      }
    }
    function resize(){
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w||!h||!active)return;
      for(const f of flakes){f.x*=w/width;f.y*=h/height}
      width=w;height=h;
      const scale=Math.min(2,window.devicePixelRatio||1,Math.sqrt(3000000/(w*h)));
      canvas.width=Math.round(width*scale);
      canvas.height=Math.round(height*scale);
      ctx.setTransform(scale,0,0,scale,0,0);
      ctx.imageSmoothingQuality='medium';
      populate();
    }
    function draw(now){
      frame=0;
      if(!active || !visible || document.hidden || away)return;
      if(host && !chrome.runtime?.id){prefs=null;sync();return}
      frame=requestAnimationFrame(draw);
      if(!width || !height || (last && now-last<1000/30-1))return;
      const dt=last?Math.min(.075,(now-last)/1000):0;
      last=now;
      wind+=dt;
      const breeze=5+9*Math.sin(wind*.54)+4*Math.cos(wind*1.14);
      const fade=Math.min(38,height*.18);
      const set=sprites(light);
      ctx.clearRect(0,0,width,height);
      for(const f of flakes){
        f.phase+=dt*(.68+f.speed*.012);
        f.y+=dt*f.speed;
        f.x+=dt*(breeze+Math.sin(f.phase)*(.22*f.speed+6));
        if(f.y>height){f.y-=height;f.x=Math.random()*width}
        if(f.x>width+10)f.x=-10;
        if(f.x< -10)f.x=width+10;
        ctx.globalAlpha=f.opacity*Math.min(1,f.y/fade,(height-f.y)/fade);
        const s=f.size;
        if(f.kind===1){
          ctx.save();
          ctx.translate(f.x,f.y);
          ctx.rotate(f.phase*f.spin);
          ctx.drawImage(set[1],-s/2,-s/2,s,s);
          ctx.restore();
        }else ctx.drawImage(set[f.kind],f.x-s/2,f.y-s/2,s,s);
      }
    }
    const sizeObserver=new ResizeObserver(resize);
    const visibility=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      sync();
    });
    let mounted=false;
    function sync(){
      const show=selected(prefs) && prefs.enabled && prefs.motion;
      active=show;
      if(host && show && !document.documentElement){
        document.addEventListener('DOMContentLoaded',sync,{once:true});
        return;
      }
      if(show!==mounted){
        mounted=show;
        if(show){
          if(host)document.documentElement.append(host);
          canvas.hidden=false;
          resize();
          sizeObserver.observe(canvas);
          visibility.observe(canvas);
        }else{
          visibility.disconnect();
          sizeObserver.disconnect();
          visible=false;
          canvas.hidden=true;
          host?.remove();
          canvas.width=canvas.height=0;
          width=height=flakes.length=0;
        }
      }
      if(!show || !visible || document.hidden || away){
        cancelAnimationFrame(frame);
        frame=last=0;
      }else if(!frame)frame=requestAnimationFrame(draw);
    }
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',sync);
    window.addEventListener('pagehide',()=>{away=true;sync()});
    window.addEventListener('pageshow',()=>{away=false;sync()});
    return (p,isLight)=>{
      prefs=p;
      light=isLight;
      if(p && p.snowDensity!==density){
        density=p.snowDensity;
        if(width&&height)populate();
      }
      sync();
    };
  }
  function site(){
    const host=document.createElement('div');
    host.id='axis-snow';
    host.setAttribute('aria-hidden','true');
    const root=host.attachShadow({mode:'closed'});
    const style=new CSSStyleSheet();
    // Reserve the fixed navigation and transport bars even on zoomed pages.
    style.replaceSync(
      ':host{all:initial!important;display:block!important;position:fixed!important;inset:48px 0 52px!important;'+
      'z-index:3!important;pointer-events:none!important;contain:strict!important;user-select:none!important}'+
      'canvas{display:block;width:100%;height:100%;pointer-events:none}'
    );
    root.adoptedStyleSheets=[style];
    const canvas=document.createElement('canvas');
    root.append(canvas);
    return scene(canvas,host);
  }
  return {scene,site,reduced,selected};
})();
