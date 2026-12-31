/* player.js — adapter IFrame API + state machine playback. Namespace: YTPP.player */
(function (global) {
  'use strict';

  var store = global.YTPP.store;
  var API_SRC = 'https://www.youtube.com/iframe_api';
  var EMBED_HOST = 'https://www.youtube-nocookie.com';

  var player = null;
  var ready = false;
  var loading = null;
  var handlers = {};
  var queue = [];
  var index = -1;
  var activeVideoId = null;
  var pendingIndex = -1;

  function loadApi() {
    if (global.YT && global.YT.Player) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(function (resolve, reject) {
      var previous = global.onYouTubeIframeAPIReady;
      global.onYouTubeIframeAPIReady = function () {
        if (typeof previous === 'function') previous();
        resolve();
      };
      var script = document.createElement('script');
      script.src = API_SRC;
      script.async = true;
      script.onerror = function () { reject(new Error('Gagal memuat YouTube IFrame API')); };
      document.head.appendChild(script);
      global.setTimeout(function () { reject(new Error('Timeout memuat YouTube IFrame API')); }, 10000);
    });
    return loading;
  }

  function init(element, callbacks) {
    handlers = callbacks || {};
    return loadApi().then(function () {
      if (player) return player;
      var vars = { playsinline: 1, rel: 0 };
      if (/^https?:$/.test(global.location.protocol)) vars.origin = global.location.origin;
      player = new global.YT.Player(element, {
        host: EMBED_HOST,
        playerVars: vars,
        events: {
          onReady: function (event) {
            ready = true;
            var pending = pendingIndex;
            pendingIndex = -1;
            var target = (event && event.target) || player;
            if (pending >= 0 && pending < queue.length && target && target.loadVideoById) {
              index = pending;
              activeVideoId = queue[pending];
              target.loadVideoById(activeVideoId);
              if (handlers.onTrackChange) handlers.onTrackChange(activeVideoId);
            }
            if (handlers.onReady) handlers.onReady();
          },
          onStateChange: function (event) {
            if (event.data === 0) handleEnded();
            if (handlers.onStateChange) handlers.onStateChange(event.data);
          },
          onError: function (event) {
            if (handlers.onError) handlers.onError(event.data);
          }
        }
      });
      return player;
    });
  }

  function loadByIndex(nextIndex) {
    if (!player || nextIndex < 0 || nextIndex >= queue.length) return false;
    index = nextIndex;
    activeVideoId = queue[index];
    if (handlers.onTrackChange) handlers.onTrackChange(activeVideoId);
    // IFrame API belum siap: tunda pemuatan sampai onReady, jangan diamkan index di -1.
    if (!ready) {
      pendingIndex = nextIndex;
      return true;
    }
    pendingIndex = -1;
    player.loadVideoById(activeVideoId);
    return true;
  }

  function resolveNext(manual) {
    var settings = store.getState().settings;
    if (!manual && settings.repeatMode === 'one' && index >= 0) return index;
    var target;
    if (settings.shuffle && queue.length > 1) {
      do {
        target = Math.floor(Math.random() * queue.length);
      } while (target === index);
    } else {
      target = index + 1;
    }
    if (target >= queue.length) {
      return settings.repeatMode === 'all' ? 0 : -1;
    }
    return target;
  }

  function handleEnded() {
    var target = resolveNext(false);
    if (target === -1) {
      if (handlers.onFinishedAll) handlers.onFinishedAll();
      return;
    }
    loadByIndex(target);
  }

  function play(videoId, videoIds) {
    queue = Array.isArray(videoIds) ? videoIds.slice() : [];
    if (videoId && queue.indexOf(videoId) === -1) queue.unshift(videoId);
    pendingIndex = -1;
    return loadByIndex(videoId ? queue.indexOf(videoId) : 0);
  }

  // Perbarui queue tanpa memuat ulang video yang sedang diputar.
  // Video aktif yang sudah dihapus tetap diputar sampai selesai; index jadi -1.
  function syncQueue(videoIds) {
    if (!Array.isArray(videoIds)) return false;
    var active = activeVideoId;
    queue = videoIds.slice();
    index = active ? queue.indexOf(active) : -1;
    if (pendingIndex >= 0) {
      pendingIndex = index;
      if (pendingIndex < 0 && queue.length) {
        // video yang tertunda dihapus sebelum player siap → jangan mulai dari -1
        pendingIndex = 0;
        index = 0;
        activeVideoId = queue[0];
      }
    }
    return true;
  }

  function next() {
    // Saat player belum siap, index sudah menunjuk video yang tertunda,
    // jadi Next = mulai dari video pertama, bukan melompati ke video kedua.
    if (!ready && pendingIndex >= 0) return loadByIndex(pendingIndex);
    return loadByIndex(resolveNext(true));
  }

  function prev() {
    var settings = store.getState().settings;
    if (!ready && pendingIndex >= 0) return loadByIndex(pendingIndex);
    if (index <= 0) {
      if (settings.repeatMode === 'all' && queue.length) return loadByIndex(queue.length - 1);
      return false;
    }
    return loadByIndex(index - 1);
  }

  function togglePlay() {
    if (!player) return false;
    if (!ready) return loadByIndex(pendingIndex >= 0 ? pendingIndex : 0);
    if (player.getPlayerState() === 1) {
      player.pauseVideo();
    } else if (queue.length) {
      if (activeVideoId) player.playVideo();
      else loadByIndex(0);
    } else {
      return false;
    }
    return true;
  }

  function getStatus() {
    var settings = store.getState().settings;
    return {
      index: index >= 0 ? index + 1 : (pendingIndex >= 0 ? pendingIndex + 1 : 0),
      total: queue.length,
      activeVideoId: activeVideoId,
      shuffle: settings.shuffle,
      repeatMode: settings.repeatMode
    };
  }

  function describeError(code) {
    if (code === 100) return 'Video tidak ditemukan atau sudah private.';
    if (code === 101 || code === 150) return 'Pemilik video tidak mengizinkan pemutaran di embedded player.';
    if (code === 153) return 'Embed ditolak karena Referer tidak terkirim. Buka lewat GitHub Pages (https) atau server lokal.';
    if (code === 2 || code === 5) return 'Video tidak dapat diputar di pemutar ini.';
    return 'Terjadi kesalahan pada pemutar video.';
  }

  function watchUrl(videoId) {
    return 'https://www.youtube.com/watch?v=' + encodeURIComponent(videoId || '');
  }

  global.YTPP = global.YTPP || {};
  global.YTPP.player = {
    init: init,
    play: play,
    syncQueue: syncQueue,
    next: next,
    prev: prev,
    togglePlay: togglePlay,
    getStatus: getStatus,
    describeError: describeError,
    watchUrl: watchUrl,
    isReady: function () { return ready; }
  };
})(window);
