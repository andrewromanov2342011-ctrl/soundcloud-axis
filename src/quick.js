// The same isolated panel works in the installed SoundCloud window and in the browser popup.
globalThis.AxisQuick=function(host, onSite){
  'use strict';
  const {icon,cards,swatches,paint,controls}=AxisUI;
  const root=host.attachShadow({mode:'closed'});
  const css=new CSSStyleSheet();
  css.replaceSync(`
    :host{all:initial!important;display:block!important;isolation:isolate!important;${onSite?'position:fixed!important;z-index:2147483640!important;width:0!important;height:0!important;':''}}
    *{box-sizing:border-box}
    [hidden]{display:none!important}
    .axis{--line:color-mix(in srgb,var(--fg) 14%,transparent);font:14px/1.4 "Segoe UI Variable Text","Segoe UI",sans-serif;color:var(--fg);text-align:left;letter-spacing:normal;direction:ltr}
    .float{position:fixed;bottom:67px;width:max-content;right:17px}
    .float.left{left:17px;right:auto}
    section{background:var(--bg);width:340px;padding:0 18px}
    .float section{max-height:calc(100vh - 84px);max-width:calc(100vw - 34px);overflow:auto;scrollbar-width:thin;box-shadow:0 6px 24px #0004;border-radius:8px;border:1px solid var(--line)}
    button,input{color:inherit;background:none;border:none;margin:0;padding:0;cursor:pointer;font:inherit}
    button{display:inline-flex;align-items:center;justify-content:center;gap:8px;font-weight:550;line-height:1.25}
    :focus-visible{outline:2px solid var(--link);outline-offset:3px}
    header,footer,label,.swatches,.caption{display:flex;align-items:center;justify-content:space-between}
    header{border-bottom:1px solid var(--line);height:51px;gap:16px}
    header label{flex:1;font-size:16px;font-weight:650;letter-spacing:-.4px}
    svg,i{display:block;width:17px;height:17px}
    .close{color:var(--muted);height:26px;width:22px}
    .close:hover{color:var(--fg)}
    .caption{margin:14px 0 10px;font-weight:550;font-size:13px}
    .caption span{color:var(--muted);font-weight:400}
    .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px 10px}
    .card{display:block;min-width:0;border-radius:5px;font-size:12px;text-align:left;color:var(--muted)}
    .thumb{width:100%;aspect-ratio:2.17;display:block;overflow:hidden;border-radius:5px;outline:1px solid var(--line);outline-offset:-1px}
    canvas{display:block;width:100%;height:100%;object-fit:cover}
    .card>span:last-child{display:flex;align-items:center;justify-content:space-between;margin-top:5px}
    .card i,.card svg{width:14px;height:14px;stroke-width:3}
    [aria-pressed=false] i{display:none}
    .card[aria-pressed=true],.card:hover{color:var(--fg)}
    .card:hover .thumb{outline-color:var(--muted)}
    .colors{margin:14px 0 17px}
    .accent{display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:550;margin-bottom:12px}
    .picker{display:flex;gap:8px;align-items:center;padding:0 6px;border:1px solid var(--line);border-radius:5px;height:29px}
    .picker:focus-within{outline:2px solid var(--link);outline-offset:1px}
    .picker label{display:block;position:relative;min-height:0;width:18px;height:18px;background:var(--a);border-radius:3px;box-shadow:0 0 0 1px var(--line)}
    .picker input[type=color]{position:absolute;inset:0;opacity:0;width:100%;height:100%}
    .picker input[type=text]{min-width:0;width:55px;cursor:text;outline:none;font:13px/1 Consolas,monospace}
    .swatches{padding:0 3px}
    .swatch{background:var(--color);color:var(--ink);border-radius:50%;width:21px;height:21px;box-shadow:inset 0 0 0 1px #8883}
    .swatch i,.swatch svg{width:13px;height:13px;stroke-width:3}
    .swatch[aria-pressed=true]{outline:1.5px solid var(--fg);outline-offset:2px}
    .prefs{padding:6px 0;border-block:1px solid var(--line)}
    label{min-height:33px;font-weight:450;cursor:pointer}
    select{font:inherit;font-size:13px;color:var(--fg);background:var(--panel);border:1px solid var(--line);border-radius:5px;padding:3px 5px;cursor:pointer}
    input[type=checkbox]{appearance:none;position:relative;border-radius:15px;width:32px;height:18px;background:color-mix(in srgb,var(--fg) 27%,var(--bg))}
    input[type=checkbox]:before{content:'';position:absolute;top:3px;left:3px;background:white;width:12px;height:12px;border-radius:50%}
    input:checked{background:var(--a);outline:1px solid var(--line)}
    input:checked:before{left:17px;background:var(--ink)}
    footer{height:46px;color:var(--muted);font-size:13px}
    .axis:not(.float) .prefs label{min-height:29px}
    .axis:not(.float) footer{height:40px}
    footer button{font-size:13px;color:var(--fg);min-height:32px}
    footer button:hover{color:var(--link)}
    .anchor{display:flex;background:var(--panel);border:1px solid var(--line);color:var(--fg);gap:6px;border-radius:5px;font-weight:600;height:30px;font-size:13px;padding:0 10px}
    .anchor svg{color:var(--link);width:16px}
    .anchor:hover{background:var(--control)}
    .error{color:#ed5555;font-size:13px}
  `);
  root.adoptedStyleSheets=[css];
  root.innerHTML=`
    <div class="axis ${onSite?'float':''}" lang="ru">
      <button class="anchor" hidden title="Открыть SoundCloud Axis (Shift + X)" aria-label="Открыть SoundCloud Axis" aria-haspopup="dialog">${icon('brand')} Axis</button>
      <section role="dialog" aria-label="SoundCloud Axis" ${onSite?'hidden':''}>
        <header><label>SoundCloud Axis<input type="checkbox" role="switch" aria-label="Оформление Axis" data-pref="enabled"></label>
          ${onSite?'<button class="close" title="Закрыть (Esc)" aria-label="Закрыть">'+icon('close')+'</button>':''}
        </header>
        <div class="caption">Тема<span aria-live="polite"></span></div>
        <div class="grid">${cards}</div>
        <div class="colors">
          <div class="accent"><span>Цвет акцента</span>
            <div class="picker">
              <label title="Выбрать цвет акцента"><input type="color" aria-label="Цвет акцента"></label>
              <input type="text" maxlength="7" spellcheck="false" aria-label="Акцент в формате HEX">
            </div>
          </div>
          <div class="swatches" role="group" aria-label="Акцентный цвет">${swatches}</div>
        </div>
        <div class="prefs">
          <label>По обложке<select data-pref="coverMode" aria-label="По обложке">
            <option value="theme">Вся тема</option><option value="accent">Только акцент</option><option value="off">Выкл.</option>
          </select></label>
          <label>Блокировать рекламу<input type="checkbox" role="switch" data-pref="blockAds"></label>
          <label hidden>Акцент из фона<input type="checkbox" role="switch" data-pref="autoAccent"></label>
          <label><span class="backgroundName">Фоновый рисунок</span><input type="checkbox" role="switch" data-pref="backdrop"></label>
          <label hidden>Анимация фона<input type="checkbox" role="switch" data-pref="skyMotion"></label>
          <label>Снег<input type="checkbox" role="switch" data-pref="snow"></label>
          <label>Компактный вид<input type="checkbox" role="switch" data-pref="compact"></label>
          <label>Боковая колонка<input type="checkbox" role="switch" data-pref="sidebar"></label>
        </div>
        <div class="error" data-filter-error hidden role="alert">Не удалось применить сетевой фильтр.</div>
        <div class="error" hidden role="alert">Настройки не сохранены. Обновите страницу.</div>
        <footer>
          <button class="options">${icon('sliders')}Все настройки</button>
          ${onSite?'<span>Shift + X</span>':'<button class="open">'+icon('cloud')+'SoundCloud</button>'}
        </footer>
      </section>
    </div>`;
  const $=q=>root.querySelector(q);
  const main=$('.axis'), panel=$('section'), button=$('.anchor');
  const picker=$('input[type=color]'),hex=$('input[type=text]');
  let visible=true;
  function show(open){
    panel.hidden=!open;
    button.hidden=open||!visible;
    if(open) $('.close').focus({preventScroll:true,focusVisible:false});
    else if(visible) button.focus({preventScroll:true});
  }
  function render(p,tones){
    const t=paint(main,p,tones);
    $('.accent span').textContent=p.enabled && tones && p.coverMode!=='off'?'Акцент с обложки':'Цвет акцента';
    if(picker.value!==t.a.toLowerCase()) picker.value=t.a;
    if(root.activeElement!==hex) hex.value=t.a;
    $('.caption span').textContent=p.enabled?t.name:'Выключено';
    $('.backgroundName').textContent=p.useWallpaper?'Свой фон':'Звёздное небо';
    $('.backgroundName').parentElement.hidden=!p.useWallpaper&&!t.glow;
    main.classList.toggle('left',p.side==='left');
    visible=p.launcher&&onSite;
    button.hidden=!visible||!panel.hidden;
    if (onSite) {
      // Keep the controls the same physical size when SoundCloud is zoomed.
      main.style.zoom=p.enabled?100/p.zoom:1;
    }
  }
  function bind(save){
    controls(main,save);
    AxisUI.bindColor(main,'a',picker,hex,save);
    $('.options').onclick=()=>{
      if(onSite){chrome.runtime.sendMessage('open-options');show(false)}
      else chrome.runtime.openOptionsPage();
    };
    if(!onSite){
      $('.open').onclick=()=>chrome.tabs.create({url:Axis.origin+Axis.routes.home});
      return;
    }
    button.onclick=()=>show(true);
    $('.close').onclick=()=>show(false);
    document.addEventListener('keydown',e=>{
      if(!chrome.runtime?.id) return;
      const target=e.composedPath()[0];
      const editable=target?.isContentEditable || target?.matches?.('input,textarea,select,[role="textbox"]');
      const axisKey=e.code==='KeyX' || /^(x|ч)$/i.test(e.key);
      if(!editable && axisKey && (e.altKey!==e.shiftKey) && !e.ctrlKey && !e.metaKey && !e.repeat && !e.isComposing){
        e.preventDefault();e.stopImmediatePropagation();show(panel.hidden);
      }else if(!panel.hidden && e.key==='Escape'){
        e.preventDefault();e.stopImmediatePropagation();show(false);
      }
    },true);
    document.addEventListener('pointerdown',e=>{
      if(!panel.hidden && !e.composedPath().includes(host)){
        panel.hidden=true;
        button.hidden=!visible;
      }
    },true);
    for (const type of ['keydown','keyup','keypress','click']) main.addEventListener(type,e=>e.stopPropagation());
  }
  return {render,bind,status:ok=>$('.error:not([data-filter-error])').hidden=ok};
};
