(function(){
  if (document.getElementById('gdAredlButton')) return;

  var style=document.createElement('style');
  style.textContent=
    '#gdAredlButton,#gdAredlOverlay,#gdAredlOverlay *{font-family:Arial,Helvetica,sans-serif!important}' +
    '#gdAredlButton{position:fixed;z-index:2147483000;top:12px;right:12px;padding:8px 13px;border:1px solid rgba(255,156,53,.8);border-radius:10px;background:rgba(24,25,33,.94);color:#ffd09a;font:800 13px/1.2 system-ui,Arial,sans-serif;box-shadow:0 3px 14px #0008;backdrop-filter:blur(8px);cursor:pointer}' +
    '#gdAredlOverlay{position:fixed;inset:0;z-index:2147483001;display:none;align-items:center;justify-content:center;padding:3vh 2vw;background:rgba(0,0,0,.78);backdrop-filter:blur(5px)}' +
    '#gdAredlOverlay.gd-aredl-open{display:flex}' +
    '#gdAredlWindow{width:min(1200px,96vw);height:94vh;max-height:100%;display:flex;flex-direction:column;overflow:hidden;border:1px solid #55515c;border-radius:16px;background:#101116;box-shadow:0 20px 80px #000b}' +
    '#gdAredlBar{height:48px;flex:0 0 48px;display:flex;align-items:center;justify-content:space-between;padding:0 14px;background:#1b1d26;color:#f4f5fb;font:800 14px system-ui,Arial,sans-serif}' +
    '#gdAredlClose{border:1px solid #55515c;border-radius:8px;background:#292c37;color:white;padding:6px 12px;font:700 13px system-ui;cursor:pointer}' +
    '#gdAredlFrame{display:block;width:100%;height:calc(100% - 48px);border:0;background:#101116}' +
    '@media(max-width:600px){#gdAredlOverlay{padding:0}#gdAredlWindow{width:100vw;height:100dvh;border-radius:0;border:0}}';
  document.head.appendChild(style);

  var button=document.createElement('button');
  button.id='gdAredlButton';
  button.type='button';
  button.textContent='AREDL';
  button.setAttribute('aria-label','Open the All Rated Extreme Demons List');
  button.setAttribute('aria-haspopup','dialog');

  var overlay=document.createElement('div');
  overlay.id='gdAredlOverlay';
  overlay.setAttribute('role','dialog');
  overlay.setAttribute('aria-modal','true');
  overlay.setAttribute('aria-label','All Rated Extreme Demons List');
  var win=document.createElement('div');
  win.id='gdAredlWindow';
  var bar=document.createElement('div');
  bar.id='gdAredlBar';
  var title=document.createElement('span');
  title.textContent='ALL RATED EXTREME DEMONS LIST';
  var close=document.createElement('button');
  close.id='gdAredlClose';
  close.type='button';
  close.textContent='Close ✕';
  close.setAttribute('aria-label','Close AREDL popup');
  bar.appendChild(title);
  bar.appendChild(close);
  var frame=document.createElement('iframe');
  frame.id='gdAredlFrame';
  frame.title='AREDL level browser';
  frame.allow='clipboard-write';
  frame.loading='lazy';
  frame.src=new URL('./aredl.html',location.href).href;
  win.appendChild(bar);
  win.appendChild(frame);
  overlay.appendChild(win);
  document.body.appendChild(overlay);
  document.body.appendChild(button);

  var oldOverflow='';
  function open(){
    oldOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    overlay.classList.add('gd-aredl-open');
    close.focus();
  }
  function shut(){
    overlay.classList.remove('gd-aredl-open');
    document.body.style.overflow=oldOverflow;
    button.focus();
  }
  button.addEventListener('click',open);
  close.addEventListener('click',shut);
  overlay.addEventListener('click',function(e){if(e.target===overlay)shut();});
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'&&overlay.classList.contains('gd-aredl-open'))shut();
  });
})();