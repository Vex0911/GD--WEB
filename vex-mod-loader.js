(function () {
  'use strict';
  if (window.VexMods) return;

  var STORAGE_KEY = 'vexModsState';
  var registry = Object.create(null);
  var listeners = [];
  var state = readState();

  function readState() {
    try {
      var value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return value && typeof value === 'object' ? value : {};
    } catch (e) { return {}; }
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
    subscribe: subscribe
  });
  window.dispatchEvent(new CustomEvent('vex:mods-ready'));
})();
