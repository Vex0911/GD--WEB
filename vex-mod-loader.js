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
  var logs = Object.create(null);      // id -> recent log lines
  var problems = [];                   // install/restore failures that left no registry entry
  var MAX_LOG_LINES = 100;
  var MAX_PROBLEMS = 50;
  // index.html silences console.log/info/debug outside ?debug and keeps the real
  // functions in window.__vexConsole. Loader and mod output goes through them so it
  // stays visible. If they are missing, fall back to console.warn rather than a
  // silenced console.log.
  var nativeConsole = window.__vexConsole && typeof window.__vexConsole.log === 'function' ? window.__vexConsole : null;
  // True when console.log has not been replaced by a no-op (e.g. ?debug mode).
  function consoleLogIsReal() {
    try { return /\[native code\]/.test(Function.prototype.toString.call(console.log)); }
    catch (e) { return false; }
  }
  function out(level, args) {
    var fn;
    if (level === 'error') fn = console.error;
    else if (level === 'warn') fn = console.warn;
    else fn = nativeConsole ? nativeConsole.log : (consoleLogIsReal() ? console.log : console.warn);
    try { fn.apply(console, args); } catch (e) {}
  }
  function describeError(error) {
    return String(error && error.message || error);
  }
  function recordProblem(phase, id, error) {
    problems.push({ phase: phase, id: id || null, message: describeError(error), time: Date.now() });
    if (problems.length > MAX_PROBLEMS) problems.shift();
    var detail = { type: 'problem', mod: { id: id || null }, problem: { phase: phase, message: describeError(error) } };
    try { window.dispatchEvent(new CustomEvent('vex:mods-change', { detail: detail })); } catch (e) {}
    listeners.slice().forEach(function (fn) {
      try { fn(detail); } catch (err) { console.error('[VexMods] Listener failed:', err); }
    });
  }
  function pushLog(id, level, args) {
    var list = logs[id] = logs[id] || [];
    var text = args.map(function (value) {
      if (typeof value === 'string') return value;
      try { return value instanceof Error ? value.stack || value.message : JSON.stringify(value); }
      catch (e) { return String(value); }
    }).join(' ');
    list.push({ level: level, text: text, time: Date.now() });
    if (list.length > MAX_LOG_LINES) list.shift();
  }
  function loaderLog(level, message, extra) {
    var args = ['[VexMods] ' + message];
    if (extra !== undefined) args.push(extra);
    out(level, args);
  }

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
      error: mod.error || null,
      errorPhase: mod.errorPhase || null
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
      log: function () { modLog(mod, 'log', arguments); },
      warn: function () { modLog(mod, 'warn', arguments); },
      error: function () { modLog(mod, 'error', arguments); }
    });
  }
  function modLog(mod, level, argList) {
    var args = Array.prototype.slice.call(argList);
    pushLog(mod.id, level, args);
    out(level, ['[VexMod:' + mod.id + ']'].concat(args));
  }
  function register(definition) {
    if (!definition || typeof definition !== 'object') throw new TypeError('Mod definition required');
    var id = String(definition.id || '').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{1,47}$/.test(id)) throw new Error('Mod id must be 2–48 lowercase letters, numbers, dots, underscores or hyphens');
    if (registry[id]) throw new Error('A mod with id "' + id + '" is already registered');
    ['onEnable', 'onDisable'].forEach(function (hook) {
      if (definition[hook] !== undefined && typeof definition[hook] !== 'function') {
        throw new TypeError(hook + ' must be a function (got ' + typeof definition[hook] + ')');
      }
    });
    if (typeof definition.onEnable !== 'function' && typeof definition.onDisable !== 'function') {
      throw new Error('Mod must provide onEnable or onDisable');
    }
    var mod = {
      id: id,
      name: String(definition.name || id).slice(0, 80),
      version: String(definition.version || '1.0.0').slice(0, 32),
      description: String(definition.description || 'No description provided.').slice(0, 240),
      author: String(definition.author || 'Unknown').slice(0, 80),
      definition: definition,
      onEnable: definition.onEnable,
      onDisable: definition.onDisable,
      enabled: false,
      status: 'disabled',
      error: null,
      errorPhase: null,
      api: null
    };
    mod.api = makeModApi(mod);
    registry[id] = mod;
    loaderLog('log', 'registered "' + id + '" v' + mod.version);
    emit('registered', mod);
    var saved = state[id];
    if (saved && saved.enabled) setEnabled(id, true);
    return publicInfo(mod);
  }
  function setEnabled(id, enabled) {
    var mod = registry[id];
    if (!mod) throw new Error('Unknown mod: ' + id);
    enabled = enabled === true;
    if (mod.enabled === enabled && mod.status !== 'error') return publicInfo(mod);
    var phase = enabled ? 'onEnable' : 'onDisable';
    var hook = enabled ? mod.onEnable : mod.onDisable;
    var started = Date.now();
    loaderLog('log', (enabled ? 'enabling "' : 'disabling "') + id + '"' + (hook ? '' : ' (no ' + phase + ' callback)'));
    try {
      if (hook) hook.call(mod.definition, mod.api);
      mod.enabled = enabled;
      mod.status = enabled ? 'enabled' : 'disabled';
      mod.error = null;
      mod.errorPhase = null;
      state[id] = state[id] || {};
      state[id].enabled = mod.enabled;
      saveState();
      loaderLog('log', (enabled ? 'enabled "' : 'disabled "') + id + '" in ' + (Date.now() - started) + ' ms');
      emit(mod.enabled ? 'enabled' : 'disabled', mod);
    } catch (error) {
      mod.enabled = false;
      mod.status = 'error';
      mod.error = describeError(error);
      mod.errorPhase = phase;
      state[id] = state[id] || {};
      state[id].enabled = false;
      saveState();
      pushLog(id, 'error', [phase + ' threw: ' + (error && error.stack || mod.error)]);
      loaderLog('error', '"' + id + '" failed in ' + phase + ':', error);
      emit('error', mod);
    }
    return publicInfo(mod);
  }
  // Remove mods a script registered but that must not stay (failed install/restore).
  function discardRegistered(ids) {
    ids.forEach(function (id) {
      var mod = registry[id];
      if (!mod) return;
      if (mod.enabled) { try { if (mod.onDisable) mod.onDisable(mod.api); } catch (e) {} }
      delete registry[id];
      delete logs[id];
    });
  }
  // Run mod source. The sourceURL makes the file show up by name in devtools stack traces.
  function runSource(source, filename) {
    var name = String(filename || 'mod.js').replace(/[^\w.\-]/g, '_');
    (new Function(source + '\n//# sourceURL=vex-mod://' + name))();
  }
  function installSource(source, filename) {
    if (typeof source !== 'string' || !source.trim()) throw new Error('The selected file is empty.');
    if (source.length > MAX_SOURCE_SIZE) throw new Error('Mod files must be 512 KB or smaller.');
    var before = Object.keys(registry);
    function newIds() { return Object.keys(registry).filter(function (id) { return before.indexOf(id) === -1; }); }
    function fail(message, error) {
      discardRegistered(newIds());
      recordProblem('install', null, message);
      loaderLog('error', 'install of ' + (filename || 'mod') + ' failed: ' + message);
      var wrapped = new Error(message);
      if (error && error.stack) wrapped.cause = error;
      throw wrapped;
    }
    try {
      runSource(source, filename);
    } catch (error) {
      var msg = describeError(error);
      if (/already registered/.test(msg)) msg += ' Remove the existing mod first.';
      fail('Mod script failed: ' + msg, error);
    }
    var added = newIds();
    if (added.length !== 1) {
      fail(added.length ? 'Each file must register exactly one mod (it registered ' + added.length + ': ' + added.join(', ') + ').'
                        : 'No mod registered. Check that the file calls VexMods.register(...).');
    }
    var id = added[0];
    sources[id] = { source: source, filename: String(filename || (id + '.js')).slice(0, 180) };
    try { saveSources(); }
    catch (error) {
      delete sources[id];
      discardRegistered([id]);
      recordProblem('install', id, 'Could not save to browser storage: ' + describeError(error));
      throw new Error('Could not save this mod in browser storage. Try a smaller file or remove another mod.');
    }
    loaderLog('log', 'installed "' + id + '" from ' + sources[id].filename + ' (' + source.length + ' chars)');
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
    delete logs[id];
    saveState();
    try { saveSources(); } catch (e) { loaderLog('error', 'could not update saved mod list:', e); }
    loaderLog('log', 'uninstalled "' + id + '"');
    window.dispatchEvent(new CustomEvent('vex:mods-change', { detail: { type: 'uninstalled', mod: { id: id } } }));
    listeners.slice().forEach(function (fn) {
      try { fn({ type: 'uninstalled', mod: { id: id } }); } catch (e) { console.error('[VexMods] Listener failed:', e); }
    });
    return true;
  }
  function restoreInstalled() {
    var ids = Object.keys(sources);
    if (ids.length) loaderLog('log', 'restoring ' + ids.length + ' installed mod' + (ids.length === 1 ? '' : 's'));
    ids.forEach(function (id) {
      var entry = sources[id];
      if (!entry || typeof entry.source !== 'string') {
        recordProblem('restore', id, 'Saved source is missing or not text.');
        loaderLog('error', 'could not restore "' + id + '": saved source is missing');
        return;
      }
      var before = Object.keys(registry);
      try {
        runSource(entry.source, entry.filename || (id + '.js'));
        if (!registry[id]) throw new Error('Saved file did not register its original mod id.');
      } catch (error) {
        discardRegistered(Object.keys(registry).filter(function (key) { return before.indexOf(key) === -1; }));
        recordProblem('restore', id, error);
        loaderLog('error', 'could not restore "' + id + '":', error);
      }
    });
  }
  function getLogs(id) {
    return (logs[id] || []).map(function (line) { return { level: line.level, text: line.text, time: line.time }; });
  }
  function getProblems() {
    return problems.map(function (p) { return { phase: p.phase, id: p.id, message: p.message, time: p.time }; });
  }
  function diagnostics() {
    return {
      loaderVersion: '1.1.0',
      consoleLogVisible: !!nativeConsole || consoleLogIsReal(),
      installedSources: Object.keys(sources),
      mods: getMods(),
      problems: getProblems()
    };
  }
  function getMods() { return Object.keys(registry).map(function (id) { return publicInfo(registry[id]); }); }
  function getMod(id) { return registry[id] ? publicInfo(registry[id]) : null; }
  function subscribe(callback) {
    if (typeof callback !== 'function') throw new TypeError('Callback required');
    listeners.push(callback);
    return function () { listeners = listeners.filter(function (fn) { return fn !== callback; }); };
  }

  window.VexMods = Object.freeze({
    version: '1.1.0',
    register: register,
    enable: function (id) { return setEnabled(id, true); },
    disable: function (id) { return setEnabled(id, false); },
    toggle: function (id) { return setEnabled(id, !registry[id] || !registry[id].enabled); },
    get: getMod,
    list: getMods,
    subscribe: subscribe,
    install: installSource,
    installFromUrl: installFromUrl,
    uninstall: uninstall,
    logs: getLogs,
    problems: getProblems,
    diagnostics: diagnostics
  });
  restoreInstalled();
  window.dispatchEvent(new CustomEvent('vex:mods-ready'));
})();
