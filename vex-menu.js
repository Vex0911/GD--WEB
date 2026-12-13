(function () {
  'use strict';
  if (window.__vexMenuLoaded) return;
  window.__vexMenuLoaded = true;

  var tabs = [
    { id: 'player', label: 'Player', icon: '◈', description: 'Player behavior and gameplay options.' },
    { id: 'performance', label: 'Performance', icon: '⌁', description: 'Frame rate and performance controls.' },
    { id: 'visuals', label: 'Visuals', icon: '◉', description: 'Visual adjustments and interface options.' },
    { id: 'jukebox', label: 'Jukebox', icon: '♫', description: 'Custom music and song management.' },
    { id: 'settings', label: 'Settings', icon: '⚙', description: 'VEX MENU configuration.' }
  ];
  var root, win, nav, content, activeTab = 'player', drag = null;

  function enforceMenuFont(node) {
    if (!node || node.nodeType !== 1) return;
    function forceFont(el) {
      if (el.style.getPropertyValue('font-family') !== 'Arial, Helvetica, sans-serif' ||
          el.style.getPropertyPriority('font-family') !== 'important') {
        el.style.setProperty('font-family', 'Arial, Helvetica, sans-serif', 'important');
      }
    }
    forceFont(node);
    Array.prototype.forEach.call(node.querySelectorAll('*'), forceFont);
  }

  function build() {
    if (document.getElementById('vexMenuRoot')) return;
    root = document.createElement('div');
    root.id = 'vexMenuRoot';
    root.innerHTML =
      '<section id="vexMenuWindow" role="dialog" aria-label="VEX MENU" aria-modal="false">' +
        '<header id="vexMenuHeader"><div id="vexMenuBrand"><span id="vexMenuMark">V</span><span>VEX MENU</span><span id="vexMenuVersion">0.1.0</span></div><button id="vexMenuClose" type="button" aria-label="Close menu">×</button></header>' +
        '<div id="vexMenuBody"><nav id="vexMenuNav" aria-label="Menu categories"><div class="vexMenuNavLabel">CATEGORIES</div></nav><main id="vexMenuContent"></main></div>' +
        '<footer id="vexMenuFooter"><span>VEX MOD FRAMEWORK</span><span>TOGGLE <b>F4</b></span></footer>' +
      '</section>';
    document.body.appendChild(root);
    enforceMenuFont(root);
    /* Explicitly force the visible brand text, matching the successful console override. */
    var brandText = root.querySelector('#vexMenuBrand span:nth-child(2)');
    if (brandText) brandText.style.setProperty('font-family', 'Arial, Helvetica, sans-serif', 'important');
    var fontObserver = new MutationObserver(function (records) {
      records.forEach(function (record) {
        if (record.type === 'attributes') {
          enforceMenuFont(record.target);
          return;
        }
        record.addedNodes.forEach(function (node) {
          if (node.nodeType === 1) enforceMenuFont(node);
        });
      });
    });
    fontObserver.observe(root, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style']
    });
    win = root.querySelector('#vexMenuWindow');
    nav = root.querySelector('#vexMenuNav');
    content = root.querySelector('#vexMenuContent');

    tabs.forEach(function (tab) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'vexMenuTab';
      button.dataset.tab = tab.id;
      button.setAttribute('aria-selected', 'false');
      button.innerHTML = '<span class="vexMenuTabIcon" aria-hidden="true">' + tab.icon + '</span><span>' + tab.label + '</span>';
      button.addEventListener('click', function () { selectTab(tab.id); });
      nav.appendChild(button);

      var page = document.createElement('section');
      page.className = 'vexMenuPage';
      page.dataset.page = tab.id;
      page.innerHTML =
        '<div class="vexMenuEyebrow">VEX MOD FRAMEWORK / ' + tab.label.toUpperCase() + '</div>' +
        '<h2>' + tab.label + '</h2>' +
        '<p class="vexMenuDescription">' + tab.description + '</p>' +
        '<div class="vexMenuEmpty"><div class="vexMenuEmptyIcon">' + tab.icon + '</div><div><strong>Nothing here yet</strong><span>Mods and controls for this category will appear here.</span></div></div>';
      content.appendChild(page);
    });

    root.querySelector('#vexMenuClose').addEventListener('click', close);
    root.addEventListener('pointerdown', function (event) {
      if (event.target === root) close();
    });
    var header = root.querySelector('#vexMenuHeader');
    header.addEventListener('pointerdown', function (event) {
      if (event.target.closest('button')) return;
      var rect = win.getBoundingClientRect();
      drag = { x: event.clientX, y: event.clientY, left: rect.left, top: rect.top };
      win.style.left = rect.left + 'px';
      win.style.top = rect.top + 'px';
      win.style.transform = 'none';
      header.setPointerCapture(event.pointerId);
    });
    header.addEventListener('pointermove', function (event) {
      if (!drag) return;
      var left = drag.left + event.clientX - drag.x;
      var top = drag.top + event.clientY - drag.y;
      var maxLeft = Math.max(0, window.innerWidth - win.offsetWidth);
      var maxTop = Math.max(0, window.innerHeight - win.offsetHeight);
      win.style.left = Math.max(0, Math.min(maxLeft, left)) + 'px';
      win.style.top = Math.max(0, Math.min(maxTop, top)) + 'px';
    });
    function stopDrag() { drag = null; }
    header.addEventListener('pointerup', stopDrag);
    header.addEventListener('pointercancel', stopDrag);
    selectTab(activeTab);
  }

  function selectTab(id) {
    activeTab = id;
    Array.prototype.forEach.call(nav.querySelectorAll('.vexMenuTab'), function (button) {
      button.setAttribute('aria-selected', String(button.dataset.tab === id));
    });
    Array.prototype.forEach.call(content.querySelectorAll('.vexMenuPage'), function (page) {
      page.classList.toggle('vex-active', page.dataset.page === id);
    });
  }
  function open() { if (!root) build(); root.classList.add('vex-open'); }
  function close() { if (root) root.classList.remove('vex-open'); }
  function toggle() { if (!root) build(); root.classList.toggle('vex-open'); }

  window.addEventListener('keydown', function (event) {
    if (event.code !== 'F4' && event.key !== 'F4') return;
    event.preventDefault();
    event.stopPropagation();
    if (event.stopImmediatePropagation) event.stopImmediatePropagation();
    if (event.repeat) return;
    toggle();
  }, true);

  window.VexMenu = {
    open: open,
    close: close,
    toggle: toggle,
    selectTab: selectTab,
    get activeTab() { return activeTab; }
  };
})();