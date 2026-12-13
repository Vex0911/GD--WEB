(function () {
  'use strict';
  if (window.VexMods) return;

  var STORAGE_KEY = 'vexModsState';
  var SOURCES_KEY = 'vexModsSources';
  var MAX_SOURCE_SIZE = 512 * 1024;
  var sources = readSources();
  var registry = Object.create(null);
  var listeners = [];
  var state = readState();

  function readState() {
    try {
      var value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return value && typeof value === 'object' ? value : {};
    } catch (e) { return {}; }
  }
  function readSources() {
    try {
      var value = JSON.parse(localStorage.getItem(SOURCES_KEY) || '{}');
      return value && typeof value === 'object' ? value : {};
    } catch (e) { return {}; }
  }
  function saveSources() {
    localStorage.setItem(SOURCES_KEY, JSON.stringify(sources));
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.warn('[VexMods] Could not save mod state:', e); }
  }
  function emit(type, mod) {
    var detail = { type: type, mod: publicInfo(mod) };
    window.dispatchEvent(new CustomEvent('vex:mods-change', { detail: detail }));
    listeners.slice().forEach(function (fn) {
      try { fn(detail); } catch (e) { console.error('[VexMods] Listener failed:', e); }
    });
  }
  function publicInfo(mod) {
    return {
      id: mod.id,
      name: mod.name,
      version: mod.version,
      description: mod.description,
      author: mod.author,
      enabled: !!mod.enabled,
      status: mod.status || (mod.enabled ? 'enabled' : 'disabled'),
      error: mod.error || null
    };
  }
  function makeModApi(mod) {
    return Object.freeze({
      id: mod.id,
      version: '1.0.0',
      getGameState: function () {
        return {
          inLevel: window.gdInLevel === true,
          levelComplete: window.gdLevelComplete === true,
          runtimeReady: window.__gdRuntimeReady === true
        };
      },
      getSetting: function (key, fallback) {
        var values = state[mod.id] && state[mod.id].settings;
        return values && Object.prototype.hasOwnProperty.call(values, key) ? values[key] : fallback;
      },
      setSetting: function (key, value) {
        if (typeof key !== 'string' || !key || key.length > 80) throw new TypeError('Invalid setting key');
        if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) {
          throw new TypeError('Settings must be primitive values');
        }
        state[mod.id] = state[mod.id] || {};
        state[mod.id].settings = state[mod.id].settings || {};
        state[mod.id].settings[key] = value;
        saveState();
        emit('setting', mod);
      },
      on: function (eventName, callback) {
        if (typeof callback !== 'function') throw new TypeError('Callback required');
        window.addEventListener(eventName, callback);
        return function () { window.removeEventListener(eventName, callback); };
      },
      log: function () {
        var args = Array.prototype.slice.call(arguments);
        console.log.apply(console, ['[VexMod:' + mod.id + ']'].concat(args));
      }
    });
  }
  function register(definition) {
    if (!definition || typeof definition !== 'object') throw new TypeError('Mod definition required');
    var id = String(definition.id || '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{1,47}$/.test(id)) throw new Error('Mod id must be 2–48 lowercase letters, numbers, dots, underscores or hyphens');
    if (registry[id]) throw new Error('A mod with id "' + id + '" is already registered');
    if (typeof definition.onEnable !== 'function' && typeof definition.onDisable !== 'function') {
      throw new Error('Mod must provide onEnable or onDisable');
    }
    var mod = {
      id: id,
      name: String(definition.name || id).slice(0, 80),
      version: String(definition.version || '1.0.0').slice(0, 32),
      description: String(definition.description || 'No description provided.').slice(0, 240),
      author: String(definition.author || 'Unknown').slice(0, 80),
      onEnable: definition.onEnable,
      onDisable: definition.onDisable,
      enabled: false,
      status: 'disabled',
      error: null,
      api: null
    };
    mod.api = makeModApi(mod);
    registry[id] = mod;
    var saved = state[id];
    if (saved && saved.enabled) setEnabled(id, true);
    emit('registered', mod);
    return publicInfo(mod);
  }
  function setEnabled(id, enabled) {
    var mod = registry[id];
    if (!mod) throw new Error('Unknown mod: ' + id);
    enabled = enabled === true;
    if (mod.enabled === enabled && mod.status !== 'error') return publicInfo(mod);
    try {
      if (enabled) {
        if (mod.onEnable) mod.onEnable(mod.api);
        mod.enabled = true;
        mod.status = 'enabled';
        mod.error = null;
      } else {
        if (mod.onDisable) mod.onDisable(mod.api);
        mod.enabled = false;
        mod.status = 'disabled';
        mod.error = null;
      }
      state[id] = state[id] || {};
      state[id].enabled = mod.enabled;
      saveState();
      emit(mod.enabled ? 'enabled' : 'disabled', mod);
    } catch (error) {
      mod.enabled = false;
      mod.status = 'error';
      mod.error = String(error && error.message || error);
      state[id] = state[id] || {};
      state[id].enabled = false;
      saveState();
      console.error('[VexMods] ' + id + ' failed:', error);
      emit('error', mod);
    }
    return publicInfo(mod);
  }
  function installSource(source, filename) {
    if (typeof source !== 'string' || !source.trim()) throw new Error('The selected file is empty.');
    if (source.length > MAX_SOURCE_SIZE) throw new Error('Mod files must be 512 KB or smaller.');
    var before = Object.keys(registry);
    try {
      (new Function(source))();
    } catch (error) {
      throw new Error('Mod script failed: ' + String(error && error.message || error));
    }
    var added = Object.keys(registry).filter(function (id) { return before.indexOf(id) === -1; });
    if (added.length !== 1) {
      throw new Error(added.length ? 'Each file must register exactly one mod.' : 'No mod registered. Check that the file calls VexMods.register(...).');
    }
    var id = added[0];
    sources[id] = { source: source, filename: String(filename || (id + '.js')).slice(0, 180) };
    try { saveSources(); }
    catch (error) {
      delete sources[id];
      try { if (registry[id].enabled) setEnabled(id, false); } catch (e) {}
      delete registry[id];
      throw new Error('Could not save this mod in browser storage. Try a smaller file or remove another mod.');
    }
    emit('installed', registry[id]);
    return publicInfo(registry[id]);
  }
  function installFromUrl(url) {
    var parsed;
    try { parsed = new URL(String(url)); } catch (e) { return Promise.reject(new Error('Enter a valid direct URL.')); }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return Promise.reject(new Error('Only HTTP and HTTPS URLs are supported.'));
    }
    return fetch(parsed.href, { credentials: 'omit', cache: 'no-store' }).then(function (response) {
      if (!response.ok) throw new Error('Download failed: HTTP ' + response.status);
      return response.text();
    }).then(function (source) {
      return installSource(source, parsed.pathname.split('/').pop() || 'remote-mod.js');
    });
  }
  function uninstall(id) {
    var mod = registry[id];
    if (!mod) throw new Error('Unknown mod: ' + id);
    if (mod.enabled) setEnabled(id, false);
    delete registry[id];
    delete sources[id];
    delete state[id];
    saveState();
    saveSources();
    window.dispatchEvent(new CustomEvent('vex:mods-change', { detail: { type: 'uninstalled', mod: { id: id } } }));
    listeners.slice().forEach(function (fn) {
      try { fn({ type: 'uninstalled', mod: { id: id } }); } catch (e) { console.error('[VexMods] Listener failed:', e); }
    });
    return true;
  }
  function restoreInstalled() {
    Object.keys(sources).forEach(function (id) {
      var entry = sources[id];
      if (!entry || typeof entry.source !== 'string') return;
      try {
        var before = Object.keys(registry);
        (new Function(entry.source))();
        if (before.indexOf(id) === -1 || !registry[id]) throw new Error('Saved file did not register its original mod id.');
      } catch (error) {
        console.error('[VexMods] Could not restore ' + id + ':', error);
      }
    });
  }
  function getMods() { return Object.keys(registry).map(function (id) { return publicInfo(registry[id]); }); }
  function getMod(id) { return registry[id] ? publicInfo(registry[id]) : null; }
  function subscribe(callback) {
    if (typeof callback !== 'function') throw new TypeError('Callback required');
    listeners.push(callback);
    return function () { listeners = listeners.filter(function (fn) { return fn !== callback; }); };
  }

  window.VexMods = Object.freeze({
    version: '1.0.0',
    register: register,
    enable: function (id) { return setEnabled(id, true); },
    disable: function (id) { return setEnabled(id, false); },
    toggle: function (id) { return setEnabled(id, !registry[id] || !registry[id].enabled); },
    get: getMod,
    list: getMods,
    subscribe: subscribe,
    install: installSource,
    installFromUrl: installFromUrl,
    uninstall: uninstall
  });
  restoreInstalled();
  window.dispatchEvent(new CustomEvent('vex:mods-ready'));
})();
