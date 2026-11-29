/* store.js — satu-satunya pemilik AppState & localStorage. Namespace: YTPP.store */
(function (global) {
  'use strict';

  var KEY = 'ytpp.state.v1';
  var META_KEY = 'ytpp.meta.v1';
  var VERSION = 1;
  var MAX_CHARS = 4 * 1024 * 1024;
  var META_TTL = 7 * 24 * 60 * 60 * 1000;

  var listeners = Object.create(null);
  var bus = {
    on: function (type, fn) {
      if (!listeners[type]) listeners[type] = [];
      listeners[type].push(fn);
    },
    emit: function (type, detail) {
      (listeners[type] || []).forEach(function (fn) {
        try { fn(detail); } catch (err) { console.error('[YTPP] listener error', err); }
      });
    }
  };

  var state = defaultState();
  var saveTimer = null;
  var storageAvailable = true;

  function defaultState() {
    return {
      schemaVersion: VERSION,
      activePlaylistId: null,
      settings: { shuffle: false, repeatMode: 'off', volume: 80 },
      playlists: []
    };
  }

  function uid() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function isVideo(v) {
    return !!v && typeof v.id === 'string' && typeof v.videoId === 'string' &&
      /^[A-Za-z0-9_-]{11}$/.test(v.videoId);
  }

  function validateState(s) {
    var errors = [];
    if (!s || typeof s !== 'object') return { ok: false, errors: ['state bukan objek'] };
    if (s.schemaVersion !== VERSION) errors.push('schemaVersion tidak dikenali');
    if (!Array.isArray(s.playlists)) {
      errors.push('playlists bukan array');
    } else {
      s.playlists.forEach(function (p, i) {
        if (!p || typeof p.id !== 'string' || typeof p.name !== 'string') {
          errors.push('playlist #' + i + ' tidak valid');
        } else if (!Array.isArray(p.videos)) {
          errors.push('video playlist "' + p.name + '" bukan array');
        } else {
          p.videos.forEach(function (v, j) {
            if (!isVideo(v)) errors.push('video #' + j + ' di "' + p.name + '" tidak valid');
          });
        }
      });
    }
    if (!s.settings || typeof s.settings !== 'object' ||
        ['off', 'all', 'one'].indexOf(s.settings.repeatMode) === -1) {
      errors.push('repeatMode tidak valid');
    }
    if (s.activePlaylistId !== null &&
        (!Array.isArray(s.playlists) || !s.playlists.some(function (p) { return p.id === s.activePlaylistId; }))) {
      errors.push('activePlaylistId tidak ditemukan');
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function normalize(s) {
    if (s.activePlaylistId === undefined) s.activePlaylistId = null;
    if (!Array.isArray(s.playlists)) s.playlists = [];
    s.playlists.forEach(function (p) {
      if (!Array.isArray(p.videos)) p.videos = [];
      p.videos.forEach(function (v, i) {
        v.order = i;
        v.title = String(v.title || v.videoId).slice(0, 120);
        v.note = typeof v.note === 'string' ? v.note.slice(0, 500) : '';
        v.url = String(v.url || ('https://www.youtube.com/watch?v=' + v.videoId));
        v.thumbnail = typeof v.thumbnail === 'string' ? v.thumbnail : '';
        v.addedAt = typeof v.addedAt === 'string' ? v.addedAt : new Date().toISOString();
        v.metadataStatus = v.metadataStatus === 'fetched' ? 'fetched' : 'fallback';
      });
    });
    if (!s.settings || typeof s.settings !== 'object') s.settings = {};
    s.settings.shuffle = !!s.settings.shuffle;
    if (['off', 'all', 'one'].indexOf(s.settings.repeatMode) === -1) s.settings.repeatMode = 'off';
    if (typeof s.settings.volume !== 'number' || s.settings.volume < 0 || s.settings.volume > 100) {
      s.settings.volume = 80;
    }
    if (s.activePlaylistId && !s.playlists.some(function (p) { return p.id === s.activePlaylistId; })) {
      s.activePlaylistId = s.playlists.length ? s.playlists[0].id : null;
    }
  }

  function load() {
    try {
      var raw = global.localStorage.getItem(KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        var check = validateState(parsed);
        if (check.ok) {
          state = parsed;
          normalize(state);
        } else {
          console.error('[YTPP] state tersimpan tidak valid', check.errors);
          bus.emit('toast', { message: 'Data tersimpan tidak valid — muat backup JSON bila perlu', type: 'error' });
        }
      }
    } catch (err) {
      storageAvailable = false;
      console.warn('[YTPP] localStorage tidak tersedia', err);
      bus.emit('toast', { message: 'Penyimpanan browser tidak tersedia — data hanya untuk sesi ini', type: 'warning' });
    }
    purgeMeta();
    return state;
  }

  function saveNow() {
    saveTimer = null;
    if (!storageAvailable) return;
    try {
      var text = JSON.stringify(state);
      if (text.length > MAX_CHARS) throw new Error('QUOTA_EXCEEDED');
      global.localStorage.setItem(KEY, text);
      bus.emit('saved', state);
    } catch (err) {
      console.error('[YTPP] gagal menyimpan', err);
      bus.emit('toast', { message: 'Penyimpanan penuh — unduh JSON sekarang', type: 'error' });
      bus.emit('storage-error', err);
    }
  }

  function scheduleSave() {
    if (saveTimer !== null) global.clearTimeout(saveTimer);
    saveTimer = global.setTimeout(saveNow, 300);
  }

  function commit(mutator) {
    var before = JSON.stringify(state);
    try {
      mutator(state);
      normalize(state);
      var check = validateState(state);
      if (!check.ok) throw new Error(check.errors.join('; '));
    } catch (err) {
      state = JSON.parse(before);
      throw err;
    }
    scheduleSave();
    bus.emit('state-changed', state);
    return state;
  }

  function exportJSON() {
    return JSON.stringify(state, null, 2);
  }

  function importJSON(text, mode) {
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      throw new Error('File bukan JSON yang valid');
    }
    var check = validateState(parsed);
    if (!check.ok) throw new Error('Format tidak dikenali: ' + check.errors[0]);
    normalize(parsed);
    if (mode === 'replace') {
      state = parsed;
    } else {
      parsed.playlists.forEach(function (p) {
        p.id = uid();
        p.videos.forEach(function (v) { v.id = uid(); });
        state.playlists.push(p);
      });
    }
    normalize(state);
    saveNow();
    bus.emit('state-changed', state);
    return state;
  }

  function getMeta(videoId) {
    try {
      var raw = global.localStorage.getItem(META_KEY);
      if (!raw) return null;
      var map = JSON.parse(raw);
      var item = map[videoId];
      if (!item || Date.now() - item.fetchedAt > META_TTL) return null;
      return item;
    } catch (err) {
      return null;
    }
  }

  function setMeta(videoId, patch) {
    try {
      var raw = global.localStorage.getItem(META_KEY);
      var map = raw ? JSON.parse(raw) : {};
      map[videoId] = { title: patch.title, thumbnail: patch.thumbnail, fetchedAt: Date.now() };
      global.localStorage.setItem(META_KEY, JSON.stringify(map));
    } catch (err) {
      console.warn('[YTPP] cache metadata gagal', err);
    }
  }

  function purgeMeta() {
    try {
      var raw = global.localStorage.getItem(META_KEY);
      if (!raw) return;
      var map = JSON.parse(raw);
      var changed = false;
      Object.keys(map).forEach(function (key) {
        if (!map[key] || Date.now() - map[key].fetchedAt > META_TTL) {
          delete map[key];
          changed = true;
        }
      });
      if (changed) global.localStorage.setItem(META_KEY, JSON.stringify(map));
    } catch (err) {
      console.warn('[YTPP] purge metadata gagal', err);
    }
  }

  function isStorageAvailable() { return storageAvailable; }

  global.YTPP = global.YTPP || {};
  global.YTPP.bus = bus;
  global.YTPP.store = {
    KEY: KEY,
    uid: uid,
    load: load,
    getState: function () { return state; },
    commit: commit,
    validateState: validateState,
    exportJSON: exportJSON,
    importJSON: importJSON,
    getMeta: getMeta,
    setMeta: setMeta,
    isStorageAvailable: isStorageAvailable
  };
})(window);
