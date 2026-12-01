/* main.js — composition root. Namespace: YTPP.main */
(function (global) {
  'use strict';

  var Y = global.YTPP;
  var store = Y.store;
  var player = Y.player;
  var ui = Y.ui;
  var bus = Y.bus;
  var playlists = Y.playlists;

  var playerInitPromise = null;
  var currentVideoId = null;
  var playingPlaylistId = null;

  function render() {
    ui.render(store.getState(), player.getStatus());
  }

  function syncPlayingQueue(playlistId) {
    if (playlistId !== playingPlaylistId) return;
    var playing = playlists.findPlaylist(playingPlaylistId);
    if (playing) {
      player.syncQueue(playing.videos.map(function (v) { return v.videoId; }));
    }
  }

  function ensurePlayer() {
    if (playerInitPromise) return playerInitPromise;
    playerInitPromise = player.init(document.getElementById('player'), {
      onReady: function () {
        ui.showPlayerPlaceholder(false);
        render();
      },
      onTrackChange: function (videoId) {
        currentVideoId = videoId;
        ui.clearPlayerError();
        render();
      },
      onError: function (code) {
        ui.showPlayerError(player.describeError(code), currentVideoId);
      },
      onFinishedAll: function () {
        ui.toast('Playlist selesai diputar', 'success');
        render();
      }
    }).catch(function (err) {
      playerInitPromise = null;
      ui.showPlayerError(err.message, null);
      throw err;
    });
    return playerInitPromise;
  }

  function startPlayback(videoId) {
    var playlist = playlists.getActive();
    if (!playlist || !playlist.videos.length) {
      ui.toast('Tambahkan video terlebih dahulu', 'warning');
      return;
    }
    var ids = playlist.videos.map(function (v) { return v.videoId; });
    var target = videoId || ids[0];
    playingPlaylistId = playlist.id;
    ensurePlayer().then(function () {
      ui.showPlayerPlaceholder(false);
      if (!player.play(target, ids)) ui.toast('Video tidak dapat dimuat', 'error');
      render();
    }).catch(function (err) {
      ui.toast(err.message, 'error');
    });
  }

  function enrichVideo(playlistId, videoId) {
    var found = playlists.findVideo(videoId);
    if (!found || found.playlist.id !== playlistId) return Promise.resolve();
    return Y.metadata.enrich(found.video).then(function (patch) {
      playlists.updateVideo(playlistId, videoId, patch);
    }).catch(function (err) {
      console.warn('[YTPP] metadata gagal', err);
    }).then(function () {
      ui.setPending([videoId], false);
      render();
    });
  }

  var handlers = {
    render: render,

    newPlaylist: function () {
      var form = document.getElementById('newPlaylistForm');
      form.hidden = false;
      document.getElementById('newPlaylistInput').focus();
    },

    createPlaylist: function (name) {
      playlists.createPlaylist(name);
      ui.toast('Playlist dibuat', 'success');
      render();
    },

    selectPlaylist: function (id) {
      playlists.setActive(id);
      render();
    },

    renamePlaylist: function (id, name) {
      if (name === null) return;
      try {
        playlists.renamePlaylist(id, name);
        render();
      } catch (err) {
        ui.toast(err.message, 'error');
      }
    },

    deletePlaylist: function (id) {
      var playlist = playlists.findPlaylist(id);
      if (!playlist) return;
      ui.showConfirm('Hapus playlist "' + playlist.name + '" beserta semua videonya?', function () {
        playlists.removePlaylist(id);
        ui.toast('Playlist dihapus', 'success');
        render();
      });
    },

    addVideos: function (text) {
      var playlist = playlists.getActive();
      if (!playlist) {
        ui.toast('Buat atau pilih playlist terlebih dahulu', 'warning');
        return;
      }
      var parsed = Y.youtubeUrl.parseMany(text);
      if (!parsed.valid.length) {
        ui.toast('Tidak ada URL YouTube yang valid', 'error');
        return;
      }
      var result = playlists.addVideos(playlist.id, parsed.valid);
      if (result.added.length) syncPlayingQueue(playlist.id);
      ui.setPending(result.added, true);
      render();
      if (result.added.length) {
        ui.toast('Ditambah ' + result.added.length + ' video' +
          (result.skipped.length ? ', ' + result.skipped.length + ' duplikat dilewati' : ''), 'success');
        result.added.forEach(function (videoInternalId) {
          enrichVideo(playlist.id, videoInternalId);
        });
      }
      if (parsed.invalid.length) {
        ui.toast(parsed.invalid.length + ' baris bukan URL YouTube yang valid', 'warning');
      }
    },

    playVideo: function (videoInternalId) {
      var found = playlists.findVideo(videoInternalId);
      if (!found) return;
      if (store.getState().activePlaylistId !== found.playlist.id) {
        playlists.setActive(found.playlist.id);
      }
      startPlayback(found.video.videoId);
    },

    togglePlay: function () {
      if (!player.isReady() || !player.getStatus().activeVideoId) {
        var playlist = playlists.getActive();
        if (playlist && playlist.videos.length) startPlayback(playlist.videos[0].videoId);
        else ui.toast('Tambahkan video terlebih dahulu', 'warning');
        return;
      }
      player.togglePlay();
      render();
    },

    next: function () {
      if (!player.next()) ui.toast('Tidak ada video berikutnya', 'info');
      render();
    },

    prev: function () {
      if (!player.prev()) ui.toast('Masih di video pertama', 'info');
      render();
    },

    toggleShuffle: function () {
      store.commit(function (state) { state.settings.shuffle = !state.settings.shuffle; });
      render();
    },

    cycleRepeat: function () {
      var order = ['off', 'all', 'one'];
      store.commit(function (state) {
        var current = order.indexOf(state.settings.repeatMode);
        state.settings.repeatMode = order[(current + 1) % order.length];
      });
      render();
    },

    moveVideo: function (id, direction) {
      var playlist = playlists.getActive();
      if (!playlist) return;
      playlists.moveVideo(playlist.id, id, direction);
      syncPlayingQueue(playlist.id);
      render();
    },

    editVideo: function (id) {
      var found = playlists.findVideo(id);
      if (!found) return;
      ui.showEdit(found.video, function (patch) {
        playlists.updateVideo(found.playlist.id, id, patch);
        ui.toast('Video diperbarui', 'success');
        render();
      });
    },

    deleteVideo: function (id) {
      var found = playlists.findVideo(id);
      if (!found) return;
      ui.showConfirm('Hapus video "' + found.video.title + '" dari playlist?', function () {
        playlists.removeVideo(found.playlist.id, id);
        syncPlayingQueue(found.playlist.id);
        ui.toast('Video dihapus', 'success');
        render();
      });
    },

    exportJSON: function () {
      try {
        var blob = new Blob([store.exportJSON()], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var link = document.createElement('a');
        link.href = url;
        link.download = 'ytpp-backup-' + new Date().toISOString().slice(0, 10) + '.json';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        global.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        ui.toast('Backup JSON diunduh', 'success');
      } catch (err) {
        ui.toast('Gagal membuat backup: ' + err.message, 'error');
      }
    },

    importFile: function (file) {
      if (file.size > 5 * 1024 * 1024) {
        ui.toast('File terlalu besar (maksimal 5 MB)', 'error');
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var replace = global.confirm('Timpa semua playlist? OK = ganti semua, Cancel = gabungkan.');
          var previousPlaylistId = playingPlaylistId;
          store.importJSON(String(reader.result), replace ? 'replace' : 'merge');
          if (replace && !playlists.findPlaylist(previousPlaylistId)) {
            playingPlaylistId = null;
            player.syncQueue([]);
          } else {
            syncPlayingQueue(previousPlaylistId);
          }
          ui.toast('Data berhasil dimuat', 'success');
          render();
        } catch (err) {
          ui.toast('Import gagal: ' + err.message, 'error');
        }
      };
      reader.onerror = function () { ui.toast('Gagal membaca file', 'error'); };
      reader.readAsText(file);
    }
  };

  function init() {
    bus.on('toast', function (detail) { ui.toast(detail.message, detail.type); });
    store.load();
    ui.bindEvents(handlers);
    render();
    global.addEventListener('storage', function (event) {
      if (event.key === store.KEY) {
        store.load();
        render();
        ui.toast('Data disinkronkan dari tab lain', 'info');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  Y.main = { init: init, render: render };
})(window);
