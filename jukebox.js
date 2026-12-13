(function () {
  'use strict';

  var DB_NAME = 'gd-webport-jukebox';
  var STORE = 'tracks';
  var TARGET_ID = -1;
  var TARGET_NAME = 'stereomadness.mp3';
  var replacementBuffer = null;
  var replacementMeta = null;
  var originalSounds = Object.create(null);
  var dbPromise = null;
  var installed = false;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      var request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = function () {
        var db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error('Could not open local song storage.')); };
    });
    return dbPromise;
  }

  function dbAction(mode, action) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE, mode);
        var request = action(tx.objectStore(STORE));
        request.onsuccess = function () { resolve(request.result); };
        request.onerror = function () { reject(request.error || new Error('Local song storage failed.')); };
      });
    });
  }

  function getAudioContext() {
    return window.Module && (window.Module.gdAudioContext ||
      (window.Module.__gdAudio && window.Module.__gdAudio.ctx));
  }

  function basename(path) {
    return String(path || '').replace(/\\/g, '/').split('/').pop().toLowerCase();
  }

  function applyReplacementToSounds() {
    var audio = window.Module && window.Module.__gdAudio;
    var sounds = audio && audio.sounds;
    if (!replacementBuffer || !sounds) return 0;

    var applied = 0;
    Object.keys(sounds).forEach(function (id) {
      var sound = sounds[id];
      if (!sound || basename(sound.name) !== TARGET_NAME) return;
      if (!Object.prototype.hasOwnProperty.call(originalSounds, id)) {
        originalSounds[id] = { buf: sound.buf, len: sound.len };
      }
      sound.buf = replacementBuffer;
      sound.len = Math.round(replacementBuffer.duration * 1000);
      applied++;
    });
    if (applied) {
      console.info('[Jukebox] Replacement buffer assigned to ' + applied + ' loaded sound(s).');
    }
    return applied;
  }

  function status(message, isError) {
    var el = document.getElementById('gdJukeboxStatus');
    if (!el) return;
    el.textContent = message;
    el.style.color = isError ? '#ff8b8b' : '#b7f7c5';
  }

  function installAudioHook() {
    if (installed || !window.AudioBufferSourceNode) return;
    var proto = window.AudioBufferSourceNode.prototype;
    var original = proto.start;
    if (typeof original !== 'function' || original.__gdJukeboxWrapped) return;

    var wrapped = function () {
      try {
        if (replacementBuffer && this.buffer) {
          var audio = window.Module && window.Module.__gdAudio;
          var sounds = audio && audio.sounds;
          if (sounds) {
            var ids = Object.keys(sounds);
            for (var i = 0; i < ids.length; i++) {
              var sound = sounds[ids[i]];
              if (sound && sound.buf === this.buffer &&
                  basename(sound.name) === TARGET_NAME) {
                this.buffer = replacementBuffer;
                break;
              }
            }
          }
        }
      } catch (error) {
        console.warn('[Jukebox] Could not substitute the selected song:', error);
      }
      return original.apply(this, arguments);
    };
    wrapped.__gdJukeboxWrapped = true;
    proto.start = wrapped;
    installed = true;
  }

  function loadSavedTrack() {
    return dbAction('readonly', function (store) { return store.get(TARGET_ID); })
      .then(function (record) {
        if (!record || !record.blob) return null;
        var ctx = getAudioContext();
        if (!ctx) return null;
        return record.blob.arrayBuffer().then(function (bytes) {
          return ctx.decodeAudioData(bytes);
        }).then(function (buffer) {
          replacementBuffer = buffer;
          replacementMeta = record;
          applyReplacementToSounds();
          return record;
        });
      });
  }

  function createPanel() {
    if (document.getElementById('gdJukeboxToggle')) return;
    var style = document.createElement('style');
    style.textContent = [
      '#gdJukeboxToggle{position:fixed;left:12px;bottom:12px;z-index:10020;border:1px solid #777;border-radius:9px;background:rgba(20,20,25,.94);color:#fff;padding:9px 13px;font:13px Arial,sans-serif;cursor:pointer}',
      '#gdJukeboxPanel{position:fixed;left:12px;bottom:56px;z-index:10021;width:min(320px,calc(100vw - 24px));box-sizing:border-box;padding:14px;border:1px solid #666;border-radius:12px;background:rgba(18,18,24,.97);color:#eee;font:13px/1.45 Arial,sans-serif;box-shadow:0 8px 28px #0008;display:none}',
      '#gdJukeboxPanel h3{margin:0 0 8px;font-size:16px}#gdJukeboxPanel p{margin:7px 0}',
      '#gdJukeboxPanel input{max-width:100%;margin:7px 0;color:#eee}',
      '#gdJukeboxPanel button{border:1px solid #777;border-radius:7px;background:#333;color:#fff;padding:6px 10px;cursor:pointer}',
      '#gdJukeboxStatus{min-height:18px;color:#b7f7c5;overflow-wrap:anywhere}'
    ].join('');
    document.head.appendChild(style);

    var toggle = document.createElement('button');
    toggle.id = 'gdJukeboxToggle';
    toggle.type = 'button';
    toggle.textContent = '♫ Jukebox';
    toggle.addEventListener('click', function () {
      var panel = document.getElementById('gdJukeboxPanel');
      panel.style.display = panel.style.display === 'block' ? 'none' : 'block';
    });

    var panel = document.createElement('section');
    panel.id = 'gdJukeboxPanel';
    panel.innerHTML =
      '<h3>Jukebox — audio test</h3>' +
      '<p>Target: <b>Stereo Madness</b> (RobTop track ID -1)</p>' +
      '<p>Choose an MP3 or OGG file. It is stored locally in this browser.</p>' +
      '<input id="gdJukeboxFile" type="file" accept="audio/mpeg,audio/ogg,audio/wav,.mp3,.ogg,.wav">' +
      '<p id="gdJukeboxCurrent">No replacement selected.</p>' +
      '<p id="gdJukeboxStatus" role="status">Waiting for the game audio engine…</p>' +
      '<button id="gdJukeboxClear" type="button">Remove replacement</button>';
    document.body.appendChild(toggle);
    document.body.appendChild(panel);

    document.getElementById('gdJukeboxFile').addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      if (!file) return;
      var ctx = getAudioContext();
      if (!ctx) {
        status('The game audio context is not ready. Try again after the game loads.', true);
        return;
      }
      status('Decoding ' + file.name + '…');
      file.arrayBuffer().then(function (bytes) {
        return ctx.decodeAudioData(bytes);
      }).then(function (buffer) {
        return dbAction('readwrite', function (store) {
          return store.put({
            blob: file,
            name: file.name,
            type: file.type || 'audio/unknown',
            size: file.size,
            savedAt: Date.now()
          }, TARGET_ID);
        }).then(function () { return buffer; });
      }).then(function (buffer) {
        replacementBuffer = buffer;
        replacementMeta = { name: file.name, size: file.size };
        var applied = applyReplacementToSounds();
        document.getElementById('gdJukeboxCurrent').textContent =
          'Selected: ' + file.name + ' (' + Math.round(file.size / 1024) + ' KB)';
        status(applied
          ? 'Saved and assigned to the loaded Stereo Madness sound. Restart the level to hear it.'
          : 'Saved. The Stereo Madness sound is not loaded yet; enter the level, then reselect the file if needed.');
      }).catch(function (error) {
        console.error('[Jukebox] Import failed:', error);
        status('Import failed: ' + (error && error.message ? error.message : error), true);
      });
    });

    document.getElementById('gdJukeboxClear').addEventListener('click', function () {
      dbAction('readwrite', function (store) { return store.delete(TARGET_ID); })
        .then(function () {
          var audio = window.Module && window.Module.__gdAudio;
          var sounds = audio && audio.sounds;
          if (sounds) Object.keys(sounds).forEach(function (id) {
            var sound = sounds[id];
            var original = originalSounds[id];
            if (sound && original && sound.buf === replacementBuffer) {
              sound.buf = original.buf;
              sound.len = original.len;
              delete originalSounds[id];
            }
          });
          replacementBuffer = null;
          replacementMeta = null;
          document.getElementById('gdJukeboxCurrent').textContent = 'No replacement selected.';
          status('Replacement removed. The original game song will play next time.');
        }).catch(function (error) {
          status('Could not remove the saved track: ' + error.message, true);
        });
    });
  }

  function boot() {
    installAudioHook();
    createPanel();
    loadSavedTrack().then(function (record) {
      if (record) {
        document.getElementById('gdJukeboxCurrent').textContent =
          'Selected: ' + record.name + ' (' + Math.round(record.size / 1024) + ' KB)';
        var applied = applyReplacementToSounds();
        status(applied
          ? 'Saved replacement loaded and assigned. Restart the level to hear it.'
          : 'Saved replacement loaded. Enter Stereo Madness, then reselect the file if it does not apply.');
      } else {
        status('Ready. Import an MP3 or OGG to test replacement.');
      }
    }).catch(function (error) {
      console.warn('[Jukebox] Could not restore saved track:', error);
      status('Local song storage is unavailable: ' + error.message, true);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
  window.GDWebJukebox = {
    targetSongId: TARGET_ID,
    targetSoundName: TARGET_NAME,
    get selectedTrack() { return replacementMeta; }
  };
})();
