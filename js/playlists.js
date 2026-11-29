/* playlists.js — aturan bisnis playlist/video. Namespace: YTPP.playlists */
(function (global) {
  'use strict';

  var store = global.YTPP.store;

  function getActive() {
    var state = store.getState();
    return state.playlists.find(function (p) { return p.id === state.activePlaylistId; }) || null;
  }

  function findPlaylist(id) {
    return store.getState().playlists.find(function (p) { return p.id === id; }) || null;
  }

  function createPlaylist(name) {
    var clean = String(name || '').trim().slice(0, 80);
    if (!clean) throw new Error('Nama playlist tidak boleh kosong');
    var id = store.uid();
    var now = new Date().toISOString();
    store.commit(function (state) {
      state.playlists.push({
        id: id,
        name: clean,
        createdAt: now,
        updatedAt: now,
        videos: []
      });
      state.activePlaylistId = id;
    });
    return id;
  }

  function renamePlaylist(id, name) {
    var clean = String(name || '').trim().slice(0, 80);
    if (!clean) throw new Error('Nama playlist tidak boleh kosong');
    store.commit(function (state) {
      var target = state.playlists.find(function (p) { return p.id === id; });
      if (!target) throw new Error('Playlist tidak ditemukan');
      target.name = clean;
      target.updatedAt = new Date().toISOString();
    });
  }

  function removePlaylist(id) {
    store.commit(function (state) {
      var index = state.playlists.findIndex(function (p) { return p.id === id; });
      if (index === -1) throw new Error('Playlist tidak ditemukan');
      state.playlists.splice(index, 1);
      if (state.activePlaylistId === id) {
        state.activePlaylistId = state.playlists.length ? state.playlists[0].id : null;
      }
    });
  }

  function setActive(id) {
    store.commit(function (state) {
      if (id !== null && !state.playlists.some(function (p) { return p.id === id; })) {
        throw new Error('Playlist tidak ditemukan');
      }
      state.activePlaylistId = id;
    });
  }

  function addVideos(playlistId, parsedItems) {
    var added = [];
    var skipped = [];
    store.commit(function (state) {
      var playlist = state.playlists.find(function (p) { return p.id === playlistId; });
      if (!playlist) throw new Error('Playlist tidak ditemukan');
      var existing = new Set(playlist.videos.map(function (v) { return v.videoId; }));
      parsedItems.forEach(function (item) {
        if (!item || !item.valid || existing.has(item.videoId)) {
          skipped.push(item && item.videoId ? item.videoId : item);
          return;
        }
        existing.add(item.videoId);
        var video = {
          id: store.uid(),
          videoId: item.videoId,
          url: item.canonical,
          title: item.videoId,
          thumbnail: '',
          note: '',
          addedAt: new Date().toISOString(),
          order: playlist.videos.length,
          metadataStatus: 'fallback'
        };
        playlist.videos.push(video);
        added.push(video.id);
      });
      if (added.length) playlist.updatedAt = new Date().toISOString();
    });
    return { added: added, skipped: skipped };
  }

  function removeVideo(playlistId, videoId) {
    store.commit(function (state) {
      var playlist = state.playlists.find(function (p) { return p.id === playlistId; });
      if (!playlist) throw new Error('Playlist tidak ditemukan');
      var index = playlist.videos.findIndex(function (v) { return v.id === videoId; });
      if (index === -1) throw new Error('Video tidak ditemukan');
      playlist.videos.splice(index, 1);
      playlist.updatedAt = new Date().toISOString();
    });
  }

  function moveVideo(playlistId, videoId, direction) {
    store.commit(function (state) {
      var playlist = state.playlists.find(function (p) { return p.id === playlistId; });
      if (!playlist) throw new Error('Playlist tidak ditemukan');
      var index = playlist.videos.findIndex(function (v) { return v.id === videoId; });
      var target = index + (direction === 'up' ? -1 : 1);
      if (index === -1 || target < 0 || target >= playlist.videos.length) return;
      var item = playlist.videos.splice(index, 1)[0];
      playlist.videos.splice(target, 0, item);
      playlist.updatedAt = new Date().toISOString();
    });
  }

  function updateVideo(playlistId, videoId, patch) {
    store.commit(function (state) {
      var playlist = state.playlists.find(function (p) { return p.id === playlistId; });
      if (!playlist) throw new Error('Playlist tidak ditemukan');
      var video = playlist.videos.find(function (v) { return v.id === videoId; });
      if (!video) return;
      if (typeof patch.title === 'string') video.title = patch.title.trim().slice(0, 120) || video.videoId;
      if (typeof patch.note === 'string') video.note = patch.note.slice(0, 500);
      if (typeof patch.thumbnail === 'string') video.thumbnail = patch.thumbnail;
      if (patch.metadataStatus) video.metadataStatus = patch.metadataStatus;
      playlist.updatedAt = new Date().toISOString();
    });
  }

  function findVideo(videoId) {
    var state = store.getState();
    for (var i = 0; i < state.playlists.length; i++) {
      var found = state.playlists[i].videos.find(function (v) { return v.id === videoId || v.videoId === videoId; });
      if (found) return { playlist: state.playlists[i], video: found };
    }
    return null;
  }

  function search(playlistId, query) {
    var playlist = findPlaylist(playlistId);
    if (!playlist) return [];
    var needle = String(query || '').trim().toLowerCase();
    if (!needle) return playlist.videos;
    return playlist.videos.filter(function (v) {
      return (v.title + ' ' + v.note + ' ' + v.videoId).toLowerCase().indexOf(needle) !== -1;
    });
  }

  global.YTPP = global.YTPP || {};
  global.YTPP.playlists = {
    getActive: getActive,
    findPlaylist: findPlaylist,
    createPlaylist: createPlaylist,
    renamePlaylist: renamePlaylist,
    removePlaylist: removePlaylist,
    setActive: setActive,
    addVideos: addVideos,
    removeVideo: removeVideo,
    moveVideo: moveVideo,
    updateVideo: updateVideo,
    findVideo: findVideo,
    search: search
  };
})(window);
