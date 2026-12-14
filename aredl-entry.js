(function(){
  if (document.getElementById('gdAredlButton')) return;
  var b=document.createElement('a');
  b.id='gdAredlButton';
  b.href=new URL('./aredl.html', location.href).href;
  b.textContent='AREDL';
  b.setAttribute('aria-label','Open the All Rated Extreme Demons List');
  b.style.cssText='position:fixed;z-index:2147483000;top:12px;right:12px;padding:8px 13px;border:1px solid rgba(255,156,53,.8);border-radius:10px;background:rgba(24,25,33,.94);color:#ffd09a;font:800 13px/1.2 system-ui,Arial,sans-serif;text-decoration:none;box-shadow:0 3px 14px #0008;backdrop-filter:blur(8px)';
  document.body.appendChild(b);
})();