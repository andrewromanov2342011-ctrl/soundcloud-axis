// Sample a small local copy. Grouping by hue keeps shadows and highlights of
// the same colour together. Greys remain useful on monochrome backgrounds.
globalThis.AxisSample=function(source){
  'use strict';
  const tile=document.createElement('canvas');
  tile.width=tile.height=80;
  const ctx=tile.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(source,0,0,80,80);
  const pixels=ctx.getImageData(0,0,80,80).data;
  const bins=Array.from({length:25},()=>({weight:0,r:0,g:0,b:0}));
  for(let i=0;i<pixels.length;i+=4){
    const r=pixels[i],g=pixels[i+1],b=pixels[i+2],a=pixels[i+3]/255;
    if(a<.3) continue;
    const high=Math.max(r,g,b), low=Math.min(r,g,b), spread=high-low;
    const light=(high+low)/510;
    let bin=24;
    if(spread>=20){
      const hue=high===r?(g-b)/spread:high===g?2+(b-r)/spread:4+(r-g)/spread;
      bin=(Math.round(4*hue)+24)%24;
    }
    const weight=a*(.065+spread/128)*(.18+4*light*(1-light));
    const group=bins[bin];
    group.weight+=weight;
    group.r+=weight*r;
    group.g+=weight*g;
    group.b+=weight*b;
  }
  const best=bins.reduce((chosen,bin)=>bin.weight>chosen.weight?bin:chosen);
  if(!best.weight) return null;
  const toHex=b=>'#'+[b.r,b.g,b.b].map(n=>Math.round(n/b.weight).toString(16).padStart(2,'0')).join('').toUpperCase();
  // Pick a genuinely different second hue for the sky. Ignore stray pixels.
  const primary=bins.indexOf(best);
  let second=null;
  for(let i=0;i<24;i++){
    const distance=Math.abs(primary-i);
    if(primary!==24 && Math.min(distance,24-distance)<4) continue;
    if(bins[i].weight<best.weight*.14 || bins[i].weight<=(second?.weight||0)) continue;
    second=bins[i];
  }
  return {accent:toHex(best),secondary:toHex(second||best)};
};
