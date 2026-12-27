// Shared by the settings page, the quick panel and the website.
(() => {
  'use strict';
  const themes = [
    // Name, accent, page, panels, controls, text, secondary text, nebula and stars.
    ['Galaxy', '#F3F3F5', '#040405', '#141416', '#2B2B2F', '#FAFAFA', '#B1B1B8', '#83838C', '#F7F7FF'],
    ['Violet', '#CD9AFF', '#06062C', '#15132D', '#302952', '#FAF6FF', '#B9B2D1', '#7022DC', '#FFC2FF'],
    ['Aurora', '#60EBC9', '#030F1E', '#0C1D2A', '#1A3645', '#EFFDFF', '#A5C3CF', '#0AAB96', '#96F7FF'],
    ['Nova', '#FF729F', '#19091A', '#231320', '#432639', '#FFF5F9', '#D6B0C0', '#C72758', '#FFD3A7'],
    ['Тёмная', '#FF7033', '#121213', '#1B1B1D', '#303034', '#F5F5F6', '#B6B6BC'],
    ['Светлая', '#CB4400', '#F7F7F8', '#FFFFFF', '#E6E6E9', '#18181C', '#595960']
  ].map(([name,a,bg,panel,control,fg,muted,glow,stars],id)=>({name,a,bg,panel,control,fg,muted,glow,stars,id}));
  const groups = [
    ['Страница',{bg:'Фон',panel:'Панели и меню',titleBar:'Заголовок окна',header:'Верхняя панель',control:'Поля и кнопки',line:'Разделители'}],
    ['Текст и действия',{fg:'Текст',muted:'Подписи',link:'Ссылки',a:'Акцент',ink:'Текст на акценте'}],
    ['Плеер',{player:'Фон плеера',title:'Название трека',artist:'Исполнитель',icons:'Иконки',play:'Фон кнопки Play',glyph:'Значки Play и Pause',progress:'Время, прогресс и громкость',track:'Дорожка'}],
    ['Звёздное небо',{glow:'Свечение',stars:'Звёзды'}]
  ];
  const keys=groups.flatMap(([,items])=>Object.keys(items));
  const colorKey=id=>'colors'+id;
  const defaults = {
    theme:0, enabled:true, backdrop:true, strength:95, radius:10, zoom:100,
    ...Object.fromEntries(themes.map(t=>[colorKey(t.id),{}])),
    compact:false, sidebar:true, motion:true, launcher:true, profileBanners:true, side:'right',
    wallpaper:'', useWallpaper:false, photoStrength:40, fit:'cover',
    snow:true, snowDensity:40, snowWhenReduced:false,
    photoAccent:'', autoAccent:true, coverMode:'theme', skyMotion:true, blockAds:true, filterError:false
  };
  const routes = {home:'/discover', feed:'/feed', likes:'/you/likes', library:'/you/library', history:'/you/history'};
  const origin = 'https://soundcloud.com';
  const hex = s => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
  const rgb = color => [1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
  const lum = color => rgb(color).reduce((sum,c,i)=>{
    const n=c/255;
    return sum + [0.2126,0.7152,0.0722][i]*(n<=0.04045 ? n/12.92 : ((n+0.055)/1.055)**2.4);
  },0);
  function readable(color, bg, minimum=4.5) {
    const l=lum(bg);
    for (let i=0; i<=20; i++){
      const shade = '#' + rgb(color).map(c=>Math.round(c+(l>0.18?-c:255-c)*i/20).toString(16).padStart(2,'0')).join('');
      const a=lum(shade);
      if ((Math.max(a,l)+0.05)/(Math.min(a,l)+0.05)>=minimum) return shade;
    }
    return l > 0.18 ? '#000000' : '#FFFFFF';
  }
  function normalize(input) {
    const raw = input || {};
    const out = {...defaults};
    for (const [k,v] of Object.entries(defaults)) {
      if (typeof v==='boolean' && typeof raw[k]==='boolean') out[k]=raw[k];
    }
    for (const [k,min,max] of [['theme',0,themes.length-1],['zoom',75,130],['strength',5,100],['radius',0,24],['photoStrength',5,100],['snowDensity',5,100]]) {
      if (Number.isInteger(raw[k])) out[k]=Math.max(min, Math.min(max,raw[k]));
    }
    for(const theme of themes){
      const k=colorKey(theme.id), saved=raw[k];
      if (!saved || typeof saved!=='object') continue;
      out[k]={};
      for (const field of keys) {
        if (!theme.glow && (field==='glow'||field==='stars')) continue;
        if (hex(saved[field])) out[k][field]=saved[field].toUpperCase();
      }
    }
    if (raw.side==='left') out.side='left';
    if (raw.fit==='contain') out.fit='contain';
    if (['off','accent','theme'].includes(raw.coverMode)) out.coverMode=raw.coverMode;
    if (typeof raw.wallpaper==='string' && raw.wallpaper.startsWith('data:image/webp;base64,') && raw.wallpaper.length<=4000000) out.wallpaper=raw.wallpaper;
    if (!out.wallpaper) out.useWallpaper=false;
    else if(hex(raw.photoAccent)) out.photoAccent=raw.photoAccent.toUpperCase();
    return out;
  }
  const inkOn=bg=>lum(bg) > 0.18 ? '#101012' : '#FFFFFF';
  const canSample=p=>!!(p.useWallpaper && p.backdrop && p.photoAccent);
  const fromPhoto=p=>canSample(p) && p.autoAccent;
  function palette(prefs,id=prefs.theme) {
    const c=prefs[colorKey(id)]||{};
    const t={...themes[id],...c};
    // Keep the manual palette intact while the picture supplies the accent.
    if(fromPhoto(prefs)) t.a=readable(prefs.photoAccent,t.player||t.panel,3).toUpperCase();
    const light=lum(t.bg)>0.18;
    const play=t.play||t.a;
    const titleBar=t.titleBar||t.header||t.panel;
    // Unedited colours follow their parent, including the transport buttons.
    return {header:t.panel,titleBar,caption:inkOn(titleBar),player:t.panel,title:t.fg,artist:t.muted,icons:t.a,play,
      progress:t.a,track:light?'#D0D0D5':'#474750',line:light?'#DEDEE3':'#34343D',
      ink:inkOn(t.a),glyph:inkOn(play),link:readable(t.a,t.panel).toUpperCase(),light,...t};
  }
  function colorPatch(p,field,value) {
    const key=colorKey(p.theme), edits={...p[key]};
    if(hex(value)) edits[field]=value.toUpperCase();
    else delete edits[field];
    const patch={[key]:edits,enabled:true};
    if(field==='a' || p.coverMode==='theme') patch.coverMode='off';
    if(field==='a' && p.useWallpaper && p.backdrop) patch.autoAccent=false;
    return patch;
  }

  // This copy belongs to one player. Never persist it or edit it in place.
  function withCover(p,tones) {
    if(!p.enabled || p.coverMode==='off' || !hex(tones?.accent) || !hex(tones.secondary)) return p;
    const key=colorKey(p.theme), base=palette(p);
    const {accent,secondary}=tones;
    const mix=(first,second,amount)=>{
      const target=rgb(second);
      return '#'+rgb(first).map((c,i)=>Math.round(c+(target[i]-c)*amount)
        .toString(16).padStart(2,'0')).join('').toUpperCase();
    };
    let colors={...p[key]};
    if(p.coverMode==='theme'){
      const light=base.light;
      const shade=mix(accent,secondary,.43);
      colors={
        bg:mix(light?'#FFFFFF':'#060709',shade,.075),
        panel:mix(light?'#FFFFFF':'#111216',shade,light ? .035 : .125),
        control:mix(light?'#E9E9EE':'#28292F',shade,.16),
        line:mix(light?'#D9DADE':'#323337',shade,.19),
        track:mix(light?'#CBCCD1':'#47474A',accent,.18),
        fg:light?'#19191C':'#F8F8FA', muted:light?'#53535B':'#BBBCC5'
      };
      if(themes[p.theme].glow){
        colors.glow=mix('#090A15',secondary,.73);
        colors.stars=mix(accent,'#FFFFFF',.55);
      }
    }
    colors.a=readable(accent,p.coverMode==='theme'?colors.panel:base.player,4.5).toUpperCase();
    return {...p,autoAccent:false,[key]:colors};
  }

  function playerCSS(t) {
    // Keep SoundCloud's controls and hit areas intact. The art and transport
    // use different wrappers for the same play/pause glyph.
    const iconButton=':is(.playControls__elements :is(button,.sc-button,[role="button"]),.playableTile__actions .sc-button-icon,.soundActions .sc-button-icon,.soundActions .sc-button-like,.soundActions .sc-button-follow,.queue__hide,.sc-button-icon):not(.sc-button-play,.playControls__play,.sc-button-primary,.sc-button-cta)';
    const playButton=':is(.playControls__play,.sc-button-play.playButton,.playControls__elements .playControl)';
    const contrast=(Math.max(lum(t.icons),lum(t.player))+.05)/(Math.min(lum(t.icons),lum(t.player))+.05);
    return `
      html body ${iconButton} {
        --axis-icon:${t.icons};
        color:var(--axis-icon)!important;
        --button-secondary-font-color:var(--axis-icon)!important;
        --button-secondary-hover-font-color:var(--axis-icon)!important;
        --button-secondary-selected-font-color:var(--axis-icon)!important;
        --button-secondary-selected-hover-font-color:var(--axis-icon)!important;
      }
      html body .playControls__elements ${iconButton} {
        background:transparent!important;border-color:transparent!important;
        box-shadow:none!important;opacity:1!important;
      }
      html body .playControls__elements ${iconButton}:is(.disabled,:disabled,[aria-disabled=true]) {
        cursor:not-allowed;
      }
      html body ${iconButton} :is(svg,svg *, .playbackSoundBadge__queueIcon, .playControls__repeatIcon) {
        color:var(--axis-icon)!important;
      }
      html body ${iconButton} :is(svg:not([fill=none]),svg [fill]:not([fill=none]),.playbackSoundBadge__queueIcon) {
        fill:var(--axis-icon)!important;
      }
      html body ${iconButton} svg [stroke]:not([stroke=none]) {stroke:var(--axis-icon)!important}
      html body .playControls__elements ${iconButton} svg {
        opacity:1!important;filter:${contrast<3?'drop-shadow(0 0 1px '+inkOn(t.icons)+') drop-shadow(0 0 1px '+inkOn(t.icons)+')':'none'}!important
      }
      html body ${playButton} {
        background:${t.play}!important;border-color:transparent!important;color:${t.glyph}!important;
        border-radius:50%!important;
      }
      html body ${playButton} :is(svg,svg *) {color:${t.glyph}!important}
      html body ${playButton} svg [fill]:not([fill=none]) {fill:${t.glyph}!important}
      html body .playControls__elements ${iconButton}:is(.m-shuffling,.m-one,.m-all,.sc-button-selected,[aria-pressed=true],[aria-checked=true]),
      html body .playbackSoundBadge.m-queueVisible :is(button,.sc-button):has(.playbackSoundBadge__queueIcon) {
        background-image:radial-gradient(circle at center, ${t.icons} 1.65px, transparent 2px)!important;
        background-size:5px 5px!important;background-repeat:no-repeat!important;
        background-position:center bottom!important;
      }
      html body .playControls__elements ${iconButton}:hover:not(.disabled,:disabled,[aria-disabled=true]) svg {scale:1.09}
      html body .playControls__elements ${iconButton}:focus-visible,html body ${playButton}:focus-visible {
        outline:2px solid ${t.link}!important;outline-offset:2px;
      }
    `;
  }

  // Keep ordinary tracks, creator tools, track limits and account menus intact.
  const adCSS=`
    html body :is(.bannerAd,.adVisualContainer,.adVisualHtml,.adVisualImage,
      .adSlot,.sidebarAd,.audioAdVisual,.header__creatorUpsell,.header__fanUpsell,
      .header__upsellWrapper,[id^="div-gpt-ad-"],iframe[id^="google_ads_iframe_"]),
    html body .l-product-banners .banner:is(.m-promotion,:has(.targetedGoUpsellBanner__link)),
    html body .l-product-banners:has(> .banner.m-promotion:only-child),
    html body :is(.soundList__item,.stream__list > li,.playableTile,.userSuggestion):has(
      .sc-promoted-icon-medium,.promotedBadge,.soundContext__promoted,.userSuggestion__promoted),
    html body :is(.mixedModularHome__item,.sidebarModule):has(> .bannerAd) {
      display:none!important;
    }
  `;
  function siteCSS(raw,coverActive=false) {
    const p=normalize(raw);
    const ads=p.blockAds?adCSS:'';
    if (!p.enabled) return ads;
    const t=palette(p);
    const colors={
      'surface':t.bg, 'background-surface':t.bg, 'highlight':t.control,'background-highlight':t.control,
      'border':t.line, 'background-border':t.line, 'divider':t.line, 'background-elevated':t.panel,
      'primary':t.fg, 'secondary':t.muted, 'special':t.a, 'link':t.link, 'font-primary':t.fg, 'font-secondary':t.muted,
      'font-link':t.link, 'font-special':t.link, 'link-standard':t.link, 'link-primary':t.fg, 'link-secondary':t.muted,
      'link-primary-hover':t.link, 'link-secondary-hover':t.link, 'link-standard-hover':t.link,
      'button-primary-background':t.a, 'button-primary-font':t.ink, 'button-primary-hover-font':t.ink,
      'button-special-background':t.a, 'button-special-font':t.ink, 'button-secondary-background':t.control,
      'button-secondary-font':t.fg, 'button-secondary-hover-font':t.fg, 'button-tertiary-font':t.fg,
      'button-tertiary-hover-font':t.link, 'input-default-background':t.control, 'input-default-font':t.fg,
      'input-placeholder-background':t.control, 'input-placeholder-font':t.muted, 'input-focused-background':t.control,
      'input-focused-font':t.fg, 'input-focused-border':t.link, 'tag-default-background':t.control,
      'tag-default-font':t.fg, 'toggle-on-body':t.a, 'checkbox-checked-background':t.a
    };
    const vars=Object.entries(colors).map(([k,v])=>'--'+k+'-color:'+v+'!important;--'+k+'-rgb:'+rgb(v)+'!important;').join('');
    let css=`
      :root, html body, html body.theme-dark, html body.theme-light {
        ${vars}
        color-scheme:${t.light?'light':'dark'}!important;
        --axis-accent:${t.a};--axis-panel:${t.panel};--axis-wall:${t.bg};
        --imageBorder-color:${t.line}!important;
        scrollbar-color:${t.muted} ${t.bg};
      }
      html, html body {background-color:${t.bg}!important;color:${t.fg}!important}
      body .header {background-color:${t.header}!important;color:${t.fg}!important}
      body .playControls__inner, body .playControls__wrapper, body .playControls {
        background-color:${t.player}!important; color:${t.title}!important;border-color:${t.line}!important;
      }
      html body .playControls :is(.playbackSoundBadge__titleLink,.playbackSoundBadge__titleLink *) {color:${t.title}!important}
      html body .playControls :is(.playbackSoundBadge__lightLink,.playbackSoundBadge__titleContextContainer a,.playbackSoundBadge__titleContextContainer a *) {color:${t.artist}!important}
      html body .playControls :is(.playbackTimeline__timePassed,.playbackTimeline__duration),
      html body .playControls :is(.playbackTimeline__timePassed,.playbackTimeline__duration) * {color:${t.progress}!important}
      body :is(.playbackTimeline__progressBackground,.volume__sliderBackground) {background-color:${t.track}!important}
      body :is(.l-main,.l-sidebar-right,.sidebarModule__title,.soundList__item,.compactTrackListItem,[class*="sc-border-light"]) {border-color:${t.line}!important}
      body .queue__panel, body .dropdownContent {
        background-color:${t.panel}!important; color:${t.fg}!important;
      }
      body .header__navMenuItem.selected a,body .header__navMenuItem.selected,
      body .sc-button-like.sc-button-selected,
      body .sc-link-primary:hover,body .sc-link-secondary:hover {color:${t.link}!important}
      body .playbackTimeline__progressBar, body .playbackTimeline__progressHandle,
      body .volume__sliderProgress,body .volume__sliderHandle {background-color:${t.progress}!important}
      body .sc-button-cta,body .sc-button-primary {background-color:${t.a}!important;color:${t.ink}!important}
      body .headerSearch__input {background-color:${t.control}!important;color:${t.fg}!important}
      body :is(.playableTile__artwork,.playableTile__artworkLink,.playableTile__image,.playableTile__imageOverlay,
        .sound__coverArt,.sound__artwork,.sound__artwork .image,.sound__artwork .sc-artwork,
        .playbackSoundBadge__avatar,.compactTrackListItem__image,.soundBadge__artwork,.listenArtworkWrapper__artwork) {
          border-radius:${p.radius}px!important;overflow:hidden;
      }
      body ::selection {background-color:${t.a};color:${t.ink}}
      body [data-axis-studio] {
        height:var(--axis-studio-height)!important;max-height:none!important;
        background-color:transparent!important;
      }
      body .sidebarModule__webiEmbeddedModule:has(iframe[data-axis-studio]){
        max-height:none!important;background:transparent!important;
      }
      body .webiEmbeddedModule:has(iframe[data-axis-studio]) > .loading {display:none!important}
    `;
    if (p.backdrop && (p.useWallpaper || t.glow)) {
      css+=`
        html body {min-height:100vh;background:transparent!important}
        body #app, body #content, body .l-container.l-content, body .l-fluid-fixed, body .l-main, body .l-sidebar, body .l-sidebar-right {
          background-color:transparent!important;
        }`;
    }
    if (p.compact) css+=`
      body .soundList__item,body .stream__list > li,body .mixedModularHome__item,body .playableTile {margin-bottom:14px!important}
      body .mixedSelectionModule__title {padding-top:10px!important}
      body .compactTrackListItem,body .trackList__item {padding-block:2px!important}
      body .sound__header {margin-bottom:3px!important}
    `;
    if (!p.sidebar) css+=`
      body .l-fluid-fixed > :is(.l-sidebar-right,.l-sidebar,.l-listen-sidebar) {display:none!important}
      body .l-fluid-fixed:has(> :is(.l-sidebar-right,.l-sidebar,.l-listen-sidebar)) {padding-right:0!important;margin-right:0!important;grid-template-columns:1fr!important}
      body .l-fluid-fixed:has(> :is(.l-sidebar-right,.l-sidebar,.l-listen-sidebar)) > .l-main {width:100%!important;max-width:none!important;padding-right:0!important;border-right:none!important;margin-right:0!important;flex:1 1 100%!important}
    `;
    if (!p.motion) css+='*,*::after,*::before{transition-duration:0s!important;animation-duration:0.01ms!important;animation-iteration-count:1!important;scroll-behavior:auto!important}';
    if (p.zoom!==100) css+='html{zoom:'+p.zoom+'%!important}body .l-container{max-width:100%!important}body #content.l-container{max-width:calc(100% - 32px)!important}';
    if(p.motion && coverActive) css+=`
      @media (prefers-reduced-motion:no-preference) {
        html, html body, body .header, body .playControls, body .playControls__inner, body .playControls__wrapper {
          transition:background-color .32s ease-out;
        }
      }`;
    return css+playerCSS(t)+ads;
  }
  Object.defineProperty(globalThis,'Axis',{value:{themes,defaults,groups,colorKey,colorPatch,canSample,fromPhoto,routes,origin,hex,normalize,palette,withCover,siteCSS}});
})();
