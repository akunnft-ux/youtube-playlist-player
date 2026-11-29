/* ui.js — render & DOM events. Tidak menyentuh state/localStorage/API langsung. Namespace: YTPP.ui */
(function (global) {
  'use strict';

  var doc = global.document;
  var handlers = {};
  var confirmAction = null;
  var editAction = null;
  var pending = Object.create(null);
  var renderLimit = 50;

  function $(id) { return doc.getElementById(id); }

  function el(tag, attrs, children) {
    var node = doc.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      var value = attrs[key];
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'hidden') node.hidden = !!value;
      else if (key === 'disabled') node.disabled = !!value;
      else node.setAttribute(key, value);
    });
    (children || []).forEach(function (child) {
      if (child) node.appendChild(typeof child === 'string' ? doc.createTextNode(child) : child);
    });
    return node;
  }

  function safeThumbnail(url) {
    try {
      var parsed = new URL(url, global.location.href);
      return parsed.protocol === 'https:' && /(^|\.)ytimg\.com$/.test(parsed.hostname);
    } catch (err) {
      return false;
    }
  }

  function emptyState(message, hint, button) {
    return el('div', { class: 'empty-state' }, [
      el('p', { text: message }),
      el('p', { text: hint }),
      button || null
    ]);
  }

  function renderPlaylists(state) {
    var list = $('playlistList');
    list.textContent = '';
    if (!state.playlists.length) {
      var cta = el('button', { class: 'btn btn-primary btn-sm', type: 'button', text: '+ Buat playlist pertama' });
      cta.addEventListener('click', function () { if (handlers.newPlaylist) handlers.newPlaylist(); });
      list.appendChild(emptyState('Belum ada playlist', 'Buat playlist lalu tempel URL YouTube.', cta));
      return;
    }
    state.playlists.forEach(function (playlist) {
      var select = el('button', {
        class: 'playlist-name', type: 'button', text: playlist.name,
        'aria-current': playlist.id === state.activePlaylistId ? 'true' : 'false',
        'data-action': 'select', 'data-id': playlist.id,
        title: playlist.name + ' — ' + playlist.videos.length + ' video'
      });
      var count = el('span', { class: 'video-count', text: String(playlist.videos.length) });
      var rename = el('button', { class: 'btn btn-sm', type: 'button', text: '✎', 'data-action': 'rename', 'data-id': playlist.id, 'aria-label': 'Ganti nama ' + playlist.name });
      var remove = el('button', { class: 'btn btn-sm', type: 'button', text: '✕', 'data-action': 'delete', 'data-id': playlist.id, 'aria-label': 'Hapus ' + playlist.name });
      list.appendChild(el('div', { class: 'playlist-item' }, [select, count, rename, remove]));
    });
  }

  function videoRow(video, playlistId, isActive, isFirst, isLast) {
    var isPending = !!pending[video.id];
    var thumb = isPending
      ? el('div', { class: 'video-thumb skeleton-line', 'aria-hidden': 'true' })
      : safeThumbnail(video.thumbnail)
        ? el('img', { class: 'video-thumb', src: video.thumbnail, alt: '', loading: 'lazy' })
        : el('div', { class: 'video-thumb-fallback', 'aria-hidden': 'true', text: '▶' });

    var titleNode = isPending
      ? el('div', { class: 'skeleton-line', 'aria-label': 'Mengambil judul…' })
      : el('div', { class: 'video-title', text: video.title });
    var metaText = isPending
      ? 'Mengambil judul…'
      : video.videoId + (video.metadataStatus === 'fallback' ? ' · judul default' : '');
    var info = el('span', { class: 'video-info' }, [
      titleNode,
      el('span', { class: 'video-meta', text: metaText }),
      video.note ? el('span', { class: 'video-note', text: video.note }) : null
    ]);
    var play = el('button', { class: 'video-info', type: 'button', 'data-action': 'play', 'data-id': video.id, 'aria-label': 'Putar ' + video.title });
    play.appendChild(info.cloneNode(true));

    var actions = el('div', { class: 'video-actions' }, [
      el('button', { class: 'btn', type: 'button', text: '▲', 'data-action': 'up', 'data-id': video.id, disabled: isFirst, 'aria-label': 'Naikkan ' + video.title }),
      el('button', { class: 'btn', type: 'button', text: '▼', 'data-action': 'down', 'data-id': video.id, disabled: isLast, 'aria-label': 'Turunkan ' + video.title }),
      el('button', { class: 'btn', type: 'button', text: '✎', 'data-action': 'edit', 'data-id': video.id, 'aria-label': 'Edit ' + video.title }),
      el('button', { class: 'btn', type: 'button', text: '✕', 'data-action': 'remove', 'data-id': video.id, 'aria-label': 'Hapus ' + video.title })
    ]);

    return el('div', { class: 'video-row' + (isActive ? ' is-active' : ''), 'data-video-id': video.id }, [
      thumb, play, actions
    ]);
  }

  function renderVideos(state, status) {
    var list = $('videoList');
    list.textContent = '';
    var playlist = state.playlists.find(function (p) { return p.id === state.activePlaylistId; });
    if (!playlist) {
      $('videoCount').textContent = '';
      renderLimit = 50;
      list.appendChild(emptyState('Playlist masih kosong', 'Pilih atau buat playlist, lalu tempel URL YouTube di atas.'));
      return;
    }
    var query = $('videoSearch').value;
    if (query !== renderVideos.lastQuery) {
      renderVideos.lastQuery = query;
      renderLimit = 50;
    }
    var videos = global.YTPP.playlists.search(playlist.id, query);
    $('videoCount').textContent = query ? videos.length + ' / ' + playlist.videos.length + ' video' : playlist.videos.length + ' video';
    if (!videos.length) {
      list.appendChild(emptyState(
        query ? 'Tidak ada video cocok' : 'Playlist masih kosong',
        query ? 'Coba kata kunci lain.' : 'Tempel satu atau beberapa URL YouTube lalu klik Tambah.'
      ));
      return;
    }
    var fragment = doc.createDocumentFragment();
    videos.slice(0, renderLimit).forEach(function (video) {
      var realIndex = playlist.videos.indexOf(video);
      fragment.appendChild(videoRow(
        video, playlist.id, video.videoId === status.activeVideoId,
        realIndex === 0, realIndex === playlist.videos.length - 1
      ));
    });
    list.appendChild(fragment);
    if (videos.length > renderLimit) {
      var more = el('button', {
        class: 'btn btn-ghost', type: 'button',
        text: 'Tampilkan ' + Math.min(50, videos.length - renderLimit) + ' video berikutnya'
      });
      more.addEventListener('click', function () {
        renderLimit += 50;
        if (handlers.render) handlers.render();
      });
      list.appendChild(more);
    }
  }

  function renderControls(status) {
    $('nowPlaying').textContent = 'Video ke-' + (status.index || 0) + ' dari ' + status.total;
    $('playbackPosition').textContent = status.index + ' / ' + status.total;
    $('btnPlay').textContent = global.YTPP.player.isReady() && status.activeVideoId ? '⏸ Jeda' : '▶ Putar';
    $('btnPrev').disabled = status.total === 0;
    $('btnNext').disabled = status.total === 0;
    $('btnShuffle').setAttribute('aria-pressed', status.shuffle ? 'true' : 'false');
    var labels = { off: 'mati', all: 'semua', one: 'satu' };
    $('btnRepeat').setAttribute('aria-pressed', status.repeatMode === 'off' ? 'false' : 'true');
    $('btnRepeat').textContent = '🔁 Ulang: ' + labels[status.repeatMode];
  }

  function render(state, status) {
    renderPlaylists(state);
    renderVideos(state, status);
    renderControls(status);
  }

  function toast(message, type) {
    var node = el('div', { class: 'toast', 'data-type': type || 'info', text: message });
    $('toastRegion').appendChild(node);
    global.setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 4000);
  }

  function showPlayerPlaceholder(show) { $('playerEmpty').hidden = !show; }

  function showPlayerError(message, videoId) {
    $('playerErrorText').textContent = message;
    var link = $('btnOpenYoutube');
    link.href = global.YTPP.player.watchUrl(videoId);
    link.hidden = !videoId;
    $('playerError').hidden = false;
    $('playerEmpty').hidden = true;
  }

  function clearPlayerError() { $('playerError').hidden = true; }

  function showConfirm(message, onYes) {
    confirmAction = onYes;
    $('confirmText').textContent = message;
    var dialog = $('confirmDialog');
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else if (global.confirm(message)) onYes();
  }

  function showEdit(video, onSave) {
    editAction = onSave;
    $('editTitle').value = video.title;
    $('editNote').value = video.note || '';
    var dialog = $('editDialog');
    if (typeof dialog.showModal === 'function') dialog.showModal();
  }

  function bindEvents(h) {
    handlers = h;

    $('btnNewPlaylist').addEventListener('click', h.newPlaylist);
    $('newPlaylistForm').addEventListener('submit', function (event) {
      event.preventDefault();
      var value = $('newPlaylistInput').value;
      try {
        h.createPlaylist(value);
        $('newPlaylistInput').value = '';
        $('newPlaylistForm').hidden = true;
        $('playlistFormError').hidden = true;
      } catch (err) {
        $('playlistFormError').textContent = err.message;
        $('playlistFormError').hidden = false;
      }
    });
    $('btnCancelPlaylist').addEventListener('click', function () {
      $('newPlaylistForm').hidden = true;
      $('playlistFormError').hidden = true;
    });

    $('playlistList').addEventListener('click', function (event) {
      var button = event.target.closest('[data-action]');
      if (!button) return;
      var action = button.getAttribute('data-action');
      var id = button.getAttribute('data-id');
      if (action === 'select') h.selectPlaylist(id);
      else if (action === 'rename') {
        var playlist = global.YTPP.playlists.findPlaylist(id);
        var name = global.prompt('Nama playlist baru:', playlist ? playlist.name : '');
        if (name !== null) h.renamePlaylist(id, name);
      } else if (action === 'delete') h.deletePlaylist(id);
    });

    $('addVideoForm').addEventListener('submit', function (event) {
      event.preventDefault();
      var value = $('videoInput').value;
      if (!value.trim()) return;
      h.addVideos(value);
      $('videoInput').value = '';
    });
    $('videoSearch').addEventListener('input', h.render);

    $('videoList').addEventListener('click', function (event) {
      var button = event.target.closest('[data-action]');
      if (!button) return;
      var id = button.getAttribute('data-id');
      var action = button.getAttribute('data-action');
      if (action === 'play') h.playVideo(id);
      else if (action === 'up') h.moveVideo(id, 'up');
      else if (action === 'down') h.moveVideo(id, 'down');
      else if (action === 'edit') h.editVideo(id);
      else if (action === 'remove') h.deleteVideo(id);
    });

    $('btnPlay').addEventListener('click', h.togglePlay);
    $('btnPrev').addEventListener('click', h.prev);
    $('btnNext').addEventListener('click', h.next);
    $('btnShuffle').addEventListener('click', h.toggleShuffle);
    $('btnRepeat').addEventListener('click', h.cycleRepeat);
    $('btnExport').addEventListener('click', h.exportJSON);
    $('btnImport').addEventListener('click', function () { $('importFile').click(); });
    $('importFile').addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      if (file) h.importFile(file);
      event.target.value = '';
    });

    $('confirmYes').addEventListener('click', function () {
      $('confirmDialog').close();
      if (confirmAction) confirmAction();
      confirmAction = null;
    });
    $('confirmNo').addEventListener('click', function () {
      $('confirmDialog').close();
      confirmAction = null;
    });
    $('editForm').addEventListener('submit', function (event) {
      event.preventDefault();
      $('editDialog').close();
      if (editAction) editAction({ title: $('editTitle').value, note: $('editNote').value });
      editAction = null;
    });
    $('editCancel').addEventListener('click', function () {
      $('editDialog').close();
      editAction = null;
    });
  }

  global.YTPP = global.YTPP || {};
  global.YTPP.ui = {
    bindEvents: bindEvents,
    render: render,
    toast: toast,
    showPlayerPlaceholder: showPlayerPlaceholder,
    showPlayerError: showPlayerError,
    clearPlayerError: clearPlayerError,
    showConfirm: showConfirm,
    showEdit: showEdit,
    setPending: function (ids, value) {
      (Array.isArray(ids) ? ids : [ids]).forEach(function (id) {
        if (value) pending[id] = true;
        else delete pending[id];
      });
    }
  };
})(window);
