(function () {
  'use strict';
  if (window.__vexMenuLoaded) return;
  window.__vexMenuLoaded = true;

  var tabs = [
    { id: 'player', label: 'Player', icon: '◈', description: 'Player behavior and gameplay options.' },
    { id: 'performance', label: 'Performance', icon: '⌁', description: 'Frame rate and performance controls.' },
    { id: 'visuals', label: 'Visuals', icon: '◉', description: 'Visual adjustments and interface options.' },
    { id: 'jukebox', label: 'Jukebox', icon: '♫', description: 'Custom music and song management.' },
    { id: 'mods', label: 'Mods', icon: '⬡', description: 'Manage installed JavaScript mods.' },
    { id: 'settings', label: 'Settings', icon: '⚙', description: 'VEX MENU configuration.' }
  ];
  var root, win, nav, content, activeTab = 'player', drag = null;

  // Experimental Solid Wave Trail hook.
  // This only works if the renderer exposes drawPolygon on window.
  function installSolidWaveTrailHook() {
    if (window.__vexSolidWaveTrailHookInstalled) return;
    window.__vexSolidWaveTrailHookInstalled = true;

    function wrapDrawPolygon(fn) {
      if (typeof fn !== 'function' || fn.__vexSolidWaveTrailWrapped) return fn;
      function wrappedDrawPolygon(points, color) {
        var visuals = window.VexVisuals || {};
        var normalized = String(color).toLowerCase().replace(/\\s+/g, '');
        var isWhite = normalized === '#fff' || normalized === '#ffffff' ||
          normalized === 'white' || normalized === 'rgb(255,255,255)';
        if (visuals.solidWaveTrail && isWhite) return;
        return fn.apply(this, arguments);
      }
      wrappedDrawPolygon.__vexSolidWaveTrailWrapped = true;
      return wrappedDrawPolygon;
    }

    if (typeof window.drawPolygon === 'function') {
      window.drawPolygon = wrapDrawPolygon(window.drawPolygon);
      window.__vexSolidWaveTrailHookStatus = 'hooked';
      return;
    }

    // If the game assigns a global drawPolygon after this script loads, wrap it then.
    var descriptor = Object.getOwnPropertyDescriptor(window, 'drawPolygon');
    if (!descriptor || descriptor.configurable) {
      var current = descriptor && descriptor.get ? descriptor.get.call(window) : window.drawPolygon;
      Object.defineProperty(window, 'drawPolygon', {
        configurable: true,
        enumerable: true,
        get: function () { return current; },
        set: function (fn) {
          current = wrapDrawPolygon(fn);
          window.__vexSolidWaveTrailHookStatus =
            current && current.__vexSolidWaveTrailWrapped ? 'hooked' : 'waiting';
        }
      });
    }
    window.__vexSolidWaveTrailHookStatus = 'waiting';
  }

  installSolidWaveTrailHook();

  function build() {
    if (document.getElementById('vexMenuRoot')) return;
    root = document.createElement('div');
    root.id = 'vexMenuRoot';
    /* The page's text scrambler (inline loader in index.html) rewrites every text node with a
       substitution cipher and tags the parent `.sc-f` so the ScSans cipher font can draw it.
       Menu text is plain readable text in a normal font, so opt the whole menu out. The scrambler
       skips any node that has a `[data-noscramble]` ancestor, which also covers every element
       this menu creates later. Without this, menu text is scrambled and shows as gibberish in
       any font other than ScSans. Setting it before the root is attached keeps even the first
       pass from touching it. Note: the scrambler still rewrites `alt` / `aria-label` on nodes
       added later, so give those to nodes that exist when the menu is built. */
    root.setAttribute('data-noscramble', '');
    root.innerHTML =
      '<section id="vexMenuWindow" role="dialog" aria-label="VEX MENU" aria-modal="false">' +
        '<header id="vexMenuHeader"><div id="vexMenuBrand"><span id="vexMenuMark">V</span><span>VEX MENU</span><span id="vexMenuVersion">0.1.0</span></div><button id="vexMenuClose" type="button" aria-label="Close menu">×</button></header>' +
        '<div id="vexMenuBody"><nav id="vexMenuNav" aria-label="Menu categories"><div class="vexMenuNavLabel">CATEGORIES</div></nav><main id="vexMenuContent"></main></div>' +
        '<footer id="vexMenuFooter"><span>VEX MOD FRAMEWORK</span><span>TOGGLE <b>F4</b></span></footer>' +
      '</section>';
    document.body.appendChild(root);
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

    setupNoclipControl();
    setupSolidWaveTrailControl();
    setupModsPage();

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

  function setupNoclipControl() {
    var emptyCard = content.querySelector('[data-page="player"] .vexMenuEmpty');
    if (!emptyCard) return;

    emptyCard.className = 'vexMenuControl';
    emptyCard.innerHTML =
      '<div class="vexMenuControlInfo">' +
        '<strong>Noclip</strong>' +
        '<span>Collision bypass (game hook still pending).</span>' +
      '</div>' +
      '<button class="vexMenuToggle" type="button" aria-pressed="false">OFF</button>';

    var toggle = emptyCard.querySelector('.vexMenuToggle');

    function syncToggle() {
      var enabled = window.noclip === 1;
      toggle.textContent = enabled ? 'ON' : 'OFF';
      toggle.setAttribute('aria-pressed', String(enabled));
    }

    toggle.addEventListener('click', function () {
      window.noclip = window.noclip === 1 ? 0 : 1;
      if (window.AutoSafeMode) {
        window.AutoSafeMode.onNoclipToggle(window.noclip);
      }
      syncToggle();
    });

    syncToggle();
  }

  function setupSolidWaveTrailControl() {
    var playerPage = content.querySelector('[data-page="player"]');
    if (!playerPage) return;

    var card = document.createElement('div');
    card.className = 'vexMenuControl vexMenuWaveTrail';
    card.innerHTML =
      '<div class="vexMenuControlInfo">' +
        '<strong>Solid Wave Trail</strong>' +
        '<span>Cosmetic setting — does not count as a cheat.</span>' +
      '</div>' +
      '<div class="vexMenuWaveOptions">' +
        '<label class="vexMenuColorLabel">COLOR <input class="vexMenuColor" type="color" value="#ffffff"></label>' +
        '<button class="vexMenuToggle" type="button" aria-pressed="false">OFF</button>' +
      '</div>';

    playerPage.appendChild(card);

    var toggle = card.querySelector('.vexMenuToggle');
    var color = card.querySelector('.vexMenuColor');
    var enabled = localStorage.getItem('vexSolidWaveTrail') === '1';
    var savedColor = localStorage.getItem('vexSolidWaveTrailColor');
    if (savedColor && /^#[0-9a-f]{6}$/i.test(savedColor)) color.value = savedColor;

    function publish() {
      window.VexVisuals = window.VexVisuals || {};
      window.VexVisuals.solidWaveTrail = enabled;
      window.VexVisuals.solidWaveTrailColor = color.value;
      toggle.textContent = enabled ? 'ON' : 'OFF';
      toggle.setAttribute('aria-pressed', String(enabled));
      window.dispatchEvent(new CustomEvent('vex:solid-wave-trail-change', {
        detail: { enabled: enabled, color: color.value }
      }));
    }

    toggle.addEventListener('click', function () {
      enabled = !enabled;
      localStorage.setItem('vexSolidWaveTrail', enabled ? '1' : '0');
      publish();
    });

    color.addEventListener('input', function () {
      localStorage.setItem('vexSolidWaveTrailColor', color.value);
      publish();
    });

    publish();
  }

  function setupModsPage() {
    var page = content.querySelector('[data-page="mods"]');
    if (!page) return;
    var empty = page.querySelector('.vexMenuEmpty');
    if (empty) empty.remove();
    var list = document.createElement('div');
    list.className = 'vexModsList';
    list.innerHTML =
      '<div class="vexModsInstaller">' +
        '<div class="vexModsInstallTitle">INSTALL A MOD</div>' +
        '<label class="vexModsFileLabel">UPLOAD JAVASCRIPT FILE<input class="vexModsFile" type="file" accept=".js,text/javascript,application/javascript"></label>' +
        '<div class="vexModsUrlRow"><input class="vexModsUrl" type="url" placeholder="https://example.com/mod.js" aria-label="Direct mod URL"><button type="button" class="vexModsInstallUrl">INSTALL URL</button></div>' +
        '<div class="vexModsStatus" role="status">Choose a .js file or enter a direct URL.</div>' +
      '</div>' +
      '<div class="vexModsToolbar"><span class="vexModsCount">0 installed</span><button type="button" class="vexModsRefresh">REFRESH</button></div>' +
      '<div class="vexModsItems"></div>' +
      '<p class="vexModsNote">Only install mods from sources you trust. JavaScript mods can access game data and browser storage. Each file must register exactly one VEX mod.</p>';
    page.appendChild(list);
    var items = list.querySelector('.vexModsItems');
    var count = list.querySelector('.vexModsCount');
    var status = list.querySelector('.vexModsStatus');
    var fileInput = list.querySelector('.vexModsFile');
    var urlInput = list.querySelector('.vexModsUrl');
    function setStatus(message, isError) {
      status.textContent = message;
      status.classList.toggle('is-error', !!isError);
    }
    function installSource(source, filename) {
      try {
        var mod = window.VexMods.install(source, filename);
        setStatus('Installed ' + mod.name + ' (' + mod.id + ').', false);
        render();
      } catch (error) {
        setStatus(error.message || String(error), true);
      }
    }
    fileInput.addEventListener('change', function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      if (!/\.js$/i.test(file.name)) {
        setStatus('Please select a .js file.', true);
        fileInput.value = '';
        return;
      }
      if (file.size > 512 * 1024) {
        setStatus('Mod files must be 512 KB or smaller.', true);
        fileInput.value = '';
        return;
      }
      var reader = new FileReader();
      reader.onload = function () { installSource(String(reader.result || ''), file.name); fileInput.value = ''; };
      reader.onerror = function () { setStatus('Could not read that file.', true); fileInput.value = ''; };
      reader.readAsText(file);
    });
    list.querySelector('.vexModsInstallUrl').addEventListener('click', function () {
      var url = urlInput.value.trim();
      if (!url) { setStatus('Enter a direct URL to a JavaScript file.', true); return; }
      setStatus('Downloading mod…', false);
      window.VexMods.installFromUrl(url).then(function (mod) {
        setStatus('Installed ' + mod.name + ' (' + mod.id + ').', false);
        urlInput.value = '';
        render();
      }).catch(function (error) {
        setStatus(error.message || String(error), true);
      });
    });
    function render() {
      var api = window.VexMods;
      var mods = api && api.list ? api.list() : [];
      count.textContent = mods.length + (mods.length === 1 ? ' mod installed' : ' mods installed');
      items.innerHTML = '';
      var problems = api && api.problems ? api.problems() : [];
      problems.slice(-3).forEach(function (problem) {
        var notice = document.createElement('div');
        notice.className = 'vexModsProblem';
        notice.textContent = (problem.phase === 'restore' ? 'Could not restore ' + (problem.id || 'a saved mod') : 'Install failed') + ': ' + problem.message;
        items.appendChild(notice);
      });
      if (!mods.length) {
        var emptyState = document.createElement('div');
        emptyState.className = 'vexModsEmpty';
        emptyState.textContent = 'No mods installed yet. Upload a .js file or install one from a direct URL.';
        items.appendChild(emptyState);
        return;
      }
      mods.forEach(function (mod) {
        var card = document.createElement('article');
        card.className = 'vexModCard';
        var info = document.createElement('div');
        info.className = 'vexModInfo';
        var name = document.createElement('strong');
        name.textContent = mod.name;
        var meta = document.createElement('span');
        meta.textContent = 'v' + mod.version + ' · ' + mod.author;
        var description = document.createElement('p');
        description.textContent = mod.description;
        info.appendChild(name); info.appendChild(meta); info.appendChild(description);
        if (mod.error) {
          var error = document.createElement('small');
          error.className = 'vexModError';
          error.textContent = 'Error' + (mod.errorPhase ? ' in ' + mod.errorPhase : '') + ': ' + mod.error;
          info.appendChild(error);
        }
        var lines = api.logs ? api.logs(mod.id).slice(-5) : [];
        if (lines.length) {
          var log = document.createElement('pre');
          log.className = 'vexModLog';
          log.textContent = lines.map(function (line) {
            return (line.level === 'log' ? '' : line.level.toUpperCase() + ': ') + line.text;
          }).join('\n');
          info.appendChild(log);
        }
        var actions = document.createElement('div');
        actions.className = 'vexModActions';
        var button = document.createElement('button');
        button.type = 'button'; button.className = 'vexMenuToggle';
        button.textContent = mod.enabled ? 'ON' : 'OFF';
        button.setAttribute('aria-pressed', String(mod.enabled));
        button.addEventListener('click', function () {
          try { window.VexMods.toggle(mod.id); } catch (e) { console.error('[VEX MENU] Mod toggle failed:', e); }
          render();
        });
        var remove = document.createElement('button');
        remove.type = 'button'; remove.className = 'vexModsRemove'; remove.textContent = 'REMOVE';
        remove.addEventListener('click', function () {
          if (!window.confirm('Remove "' + mod.name + '"? Its saved code and settings will be deleted.')) return;
          try { window.VexMods.uninstall(mod.id); setStatus('Removed ' + mod.name + '.', false); }
          catch (error) { setStatus(error.message || String(error), true); }
          render();
        });
        actions.appendChild(button); actions.appendChild(remove);
        card.appendChild(info); card.appendChild(actions); items.appendChild(card);
      });
    }
    list.querySelector('.vexModsRefresh').addEventListener('click', render);
    window.addEventListener('vex:mods-ready', render);
    window.addEventListener('vex:mods-change', render);
    render();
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