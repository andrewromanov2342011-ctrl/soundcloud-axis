// Only the artwork in the transport bar belongs to the current track.
// Never fall back to a playlist tile or an artist's profile picture.
globalThis.AxisCover=function(onChange){
  'use strict';
  const cache=new Map();
  let source='',timer,loading;

  function artwork(badge){
    const avatar=badge?.querySelector('.playbackSoundBadge__avatar, .playbackSoundBadge__artwork');
    if(!avatar) return '';
    const nodes=[...avatar.querySelectorAll('img, .sc-artwork, .image__full, [style*="background"]'),avatar];
    for(const node of nodes){
      // currentSrc can still name the previous song until the new image loads.
      let url=(node.srcset && node.currentSrc) || node.src;
      if(!url){
        const style=node.style.backgroundImage || getComputedStyle(node).backgroundImage;
        url=style.match(/url\(\s*["']?([^"')]+)["']?\s*\)/i)?.[1];
      }
      if(!url) continue;
      let image;
      try{image=new URL(url,document.baseURI)}catch{continue}
      if(/^https:\/\/i\d+\.sndcdn\.com$/.test(image.origin) && !image.username && !image.password &&
         /^\/artworks[-_]/.test(image.pathname)) return image.href;
    }
    return '';
  }

  function cancel(){
    clearTimeout(timer);
    if(loading){
      loading.onload=loading.onerror=null;
      loading.removeAttribute('src');
      loading=null;
    }
  }
  function read(url){
    if(!url) return onChange(null);
    if(cache.has(url)) return onChange(cache.get(url));
    const image=loading=new Image();
    image.crossOrigin='anonymous';
    image.referrerPolicy='no-referrer';
    function finish(tones){
      if(image!==loading) return;
      cancel();
      if(tones){
        cache.set(url,tones);
        if(cache.size>20) cache.delete(cache.keys().next().value);
      }
      onChange(tones);
    }
    image.onload=()=>{
      let tones=null;
      try{tones=AxisSample(image)}catch{/* A blocked canvas leaves the saved theme intact. */}
      finish(tones);
    };
    image.onerror=()=>finish(null);
    timer=setTimeout(()=>finish(null),5000);
    image.src=url;
  }
  return function update(badge){
    const next=artwork(badge);
    if(next===source) return;
    cancel();
    source=next;
    // SoundCloud can briefly remove the old thumbnail before mounting the new one.
    timer=setTimeout(()=>read(next),next?60:220);
  };
};
