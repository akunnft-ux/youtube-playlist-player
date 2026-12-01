/*
 * Smoke test logika inti tanpa browser: menjalankan modul dengan stub window/localStorage/fetch.
 * Cara: node tests/smoke.js   (Node >= 18, tidak perlu dependency)
 */
'use strict';

const vm = require('vm');
const fs = require('fs');
const path = require('path');
const nodeCrypto = require('crypto');

const root = path.join(__dirname, '..');
const storage = new Map();

function assert(condition, message) {
  if (!condition) throw new Error('FAIL: ' + message);
  console.log('  PASS  ' + message);
}

function stubNode() {
  return {
    textContent: '', value: '', hidden: false, disabled: false, className: '', href: '',
    setAttribute: () => {}, getAttribute: () => null,
    appendChild: () => {}, removeChild: () => {}, cloneNode: () => stubNode(),
    addEventListener: () => {}, closest: () => null, focus: () => {}, click: () => {},
    showModal: () => {}, close: () => {}
  };
}
const domNodes = Object.create(null);

const sandbox = {
  console,
  setTimeout,
  clearTimeout,
  Date,
  Math,
  JSON,
  URL,
  Set,
  Promise,
  Error,
  AbortController,
  crypto: { randomUUID: () => nodeCrypto.randomUUID() },
  location: { protocol: 'https:', origin: 'https://user.github.io', href: 'https://user.github.io/ytpp/' },
  localStorage: {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
    clear: () => storage.clear()
  },
  fetch: () => Promise.reject(new Error('offline (disengaja untuk uji fallback)')),
  addEventListener: () => {},
  confirm: () => true,
  FileReader: function () {
    this.readAsText = function (file) { this.result = file.text; this.onload(); };
  },
  YT: {
    Player: function (_element, config) {
      this.loadVideoById = () => {};
      this.getPlayerState = () => 1;
      this.pauseVideo = () => {};
      this.playVideo = () => {};
      config.events.onReady();
    }
  },
  document: {
    readyState: 'loading',
    addEventListener: () => {},
    createElement: () => stubNode(),
    createDocumentFragment: () => stubNode(),
    getElementById: (id) => (domNodes[id] || (domNodes[id] = stubNode())),
    head: stubNode(),
    body: stubNode()
  }
};
sandbox.window = sandbox;
vm.createContext(sandbox);

const files = [
  'js/store.js', 'js/youtube-url.js', 'js/playlists.js',
  'js/metadata.js', 'js/player.js', 'js/ui.js', 'js/main.js'
];
files.forEach((file) => {
  const code = fs.readFileSync(path.join(root, file), 'utf8');
  vm.runInContext(code, sandbox, { filename: file });
});

const { store, youtubeUrl: url, playlists, metadata, player, ui, main } = sandbox.YTPP;

(async function run() {
  console.log('\n[1] Validasi & normalisasi URL');
  assert(url.parseUrl('https://youtu.be/dQw4w9WgXcQ?t=10').videoId === 'dQw4w9WgXcQ', 'format youtu.be + timestamp');
  assert(url.parseUrl('youtube.com/watch?v=dQw4w9WgXcQ&si=abc').videoId === 'dQw4w9WgXcQ', 'format watch tanpa protokol');
  assert(url.parseUrl('https://www.youtube.com/embed/dQw4w9WgXcQ').valid, 'format /embed/');
  assert(url.parseUrl('https://www.youtube.com/shorts/dQw4w9WgXcQ').valid, 'format /shorts/');
  assert(url.parseUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ').valid, 'format m.youtube.com');
  assert(!url.parseUrl('https://example.com/video').valid, 'URL non-YouTube ditolak');
  assert(!url.parseUrl('https://youtu.be/short').valid, 'videoId bukan 11 karakter ditolak');

  console.log('\n[2] Playlist CRUD & deduplikasi');
  const id = playlists.createPlaylist('Belajar');
  assert(store.getState().playlists.length === 1 && store.getState().activePlaylistId === id, 'playlist dibuat & menjadi aktif');
  const parsed = url.parseMany([
    'https://youtu.be/dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/watch?v=aaaaaaaaaaa',
    'baris yang salah'
  ].join('\n'));
  assert(parsed.valid.length === 3 && parsed.invalid.length === 1, 'parseMany memisahkan 3 URL valid & 1 invalid');
  const result = playlists.addVideos(id, parsed.valid);
  assert(result.added.length === 2 && result.skipped.length === 1, 'duplikat videoId dilewati saat disimpan');

  console.log('\n[3] Urutan & metadata fallback');
  const second = playlists.addVideos(id, [url.parseUrl('https://youtu.be/bbbbbbbbbbb')]);
  assert(second.added.length === 1, 'video kedua ditambahkan');
  let videos = playlists.getActive().videos;
  assert(videos[0].order === 0 && videos[1].order === 1, 'order dinormalisasi 0..N-1');
  const lastVideo = videos[videos.length - 1];
  playlists.moveVideo(id, lastVideo.id, 'up');
  videos = playlists.getActive().videos;
  assert(videos[videos.length - 2].id === lastVideo.id, 'tombol naik memindahkan posisi video terakhir');
  const targetId = videos[0].id;
  const targetVideoId = videos[0].videoId;
  const patch = await metadata.enrich(videos[0]);
  assert(patch.metadataStatus === 'fallback' && patch.title === targetVideoId, 'oEmbed gagal → fallback videoId');
  playlists.updateVideo(id, targetId, patch);
  assert(playlists.getActive().videos[0].title === targetVideoId, 'patch metadata tersimpan');

  console.log('\n[4] Persistensi, export & import');
  const backup = store.exportJSON();
  await new Promise((resolve) => setTimeout(resolve, 400));
  assert(storage.has('ytpp.state.v1'), 'auto-save debounce menulis localStorage');
  playlists.createPlaylist('Sementara');
  assert(store.getState().playlists.length === 2, 'playlist kedua dibuat');
  store.importJSON(backup, 'replace');
  assert(store.getState().playlists.length === 1, 'import mode=ganti mengembalikan state');
  store.importJSON(backup, 'merge');
  assert(store.getState().playlists.length === 2, 'import mode=gabung menambah playlist');
  let rejected = false;
  try { store.importJSON('{"schemaVersion":99}', 'replace'); } catch (err) { rejected = true; }
  assert(rejected, 'import schema invalid ditolak tanpa mengubah state');
  assert(store.getState().playlists.length === 2, 'state lama utuh setelah import gagal');

  console.log('\n[5] Validasi state & XSS safety');
  const bad = { schemaVersion: 1, activePlaylistId: 'tidak-ada', settings: { repeatMode: 'off' }, playlists: [] };
  assert(!store.validateState(bad).ok, 'activePlaylistId orphan ditolak validator');
  assert(!store.validateState({ schemaVersion: 1, activePlaylistId: null, settings: { repeatMode: 'off' }, playlists: [{ id: 'x', name: '<img src=x onerror=alert(1)>', videos: [] }] }).errors.length, 'nama berisi HTML tetap diterima sebagai teks (render via textContent)');

  console.log('\n[6] Performa domain layer (NFR-001)');
  const perfId = playlists.createPlaylist('Perf');
  const items = Array.from({ length: 500 }, (_, i) => url.parseUrl('https://youtu.be/v' + String(i).padStart(10, '0')));
  const t0 = Date.now();
  playlists.addVideos(perfId, items);
  const commitMs = Date.now() - t0;
  assert(commitMs < 200, 'commit 500 video < 200 ms (terukur ' + commitMs + ' ms)');
  const t1 = Date.now();
  const found = playlists.search(perfId, 'v0000000010');
  const searchMs = Date.now() - t1;
  assert(found.length === 1 && searchMs < 200, 'pencarian pada 500 video < 200 ms (terukur ' + searchMs + ' ms)');

  console.log('\n[7] Adversarial checks');
  store.commit(function (s) { s.activePlaylistId = 'orphan-id'; });
  const repaired = store.getState().activePlaylistId === store.getState().playlists[0].id;
  assert(repaired && store.validateState(store.getState()).ok, 'activePlaylistId orphan diperbaiki otomatis ke playlist pertama');

  let rolledBack = false;
  try {
    store.commit(function (s) { s.playlists[0].videos.push({ id: 'x', videoId: 'bad' }); });
  } catch (err) {
    rolledBack = true;
  }
  const hasBadVideo = store.getState().playlists[0].videos.some(function (v) { return v.videoId === 'bad'; });
  assert(rolledBack && !hasBadVideo, 'commit dengan videoId invalid di-rollback ke state semula');

  sandbox.fetch = function () {
    return Promise.resolve({ ok: true, json: function () { return Promise.reject(new Error('JSON rusak')); } });
  };
  const weird = url.parseUrl('https://youtu.be/ccccccccccc');
  const weirdPatch = await metadata.enrich({ videoId: weird.videoId, url: weird.canonical });
  assert(weirdPatch.metadataStatus === 'fallback' && weirdPatch.title === weird.videoId, 'respons oEmbed malformed → fallback, tidak crash');

  assert(player.describeError(153).indexOf('Referer') !== -1, 'error 153 memiliki pesan panduan HTTPS/server lokal');
  assert(player.describeError(101).indexOf('embed') !== -1, 'error 101 dijelaskan sebagai embed diblokir');

  console.log('\n[8] Queue playback mengikuti video yang ditambahkan saat pemutaran');
  let handlers;
  const bindEvents = ui.bindEvents;
  ui.bindEvents = (h) => { handlers = h; };
  main.init();
  ui.bindEvents = bindEvents;

  const liveId = playlists.createPlaylist('Sedang diputar');
  playlists.addVideos(liveId, [
    url.parseUrl('https://youtu.be/dQw4w9WgXcQ'),
    url.parseUrl('https://youtu.be/aaaaaaaaaaa')
  ]);
  handlers.togglePlay();
  await new Promise((resolve) => setTimeout(resolve, 0));
  const beforeAdd = player.getStatus();
  assert(beforeAdd.total === 2 && beforeAdd.index === 1, 'pemutaran dimulai dengan 2 video');

  handlers.addVideos('https://youtu.be/bbbbbbbbbbb');
  await new Promise((resolve) => setTimeout(resolve, 0));
  const afterAdd = player.getStatus();
  assert(afterAdd.total === 3, 'video baru masuk queue tanpa refresh');
  assert(afterAdd.activeVideoId === beforeAdd.activeVideoId && afterAdd.index === beforeAdd.index,
    'video yang sedang diputar tidak berubah setelah penambahan');

  playlists.createPlaylist('Playlist lain');
  handlers.addVideos('https://youtu.be/ccccccccccc');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert(player.getStatus().total === 3, 'tambah di playlist lain tidak mengubah queue yang diputar');

  let reachable = false;
  for (let i = 0; i < 3 && !reachable; i += 1) {
    player.next();
    reachable = player.getStatus().activeVideoId === 'bbbbbbbbbbb';
  }
  assert(reachable, 'video baru dapat diputar lewat kontrol next');

  console.log('\n[9] Queue mengikuti hapus, urutan, dan import');
  const mutId = playlists.createPlaylist('Mutasi');
  playlists.addVideos(mutId, [
    url.parseUrl('https://youtu.be/dQw4w9WgXcQ'),
    url.parseUrl('https://youtu.be/aaaaaaaaaaa'),
    url.parseUrl('https://youtu.be/bbbbbbbbbbb')
  ]);
  handlers.playVideo(playlists.getActive().videos[0].id);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert(player.getStatus().total === 3, 'pemutaran mutasi dimulai dengan 3 video');

  const showConfirm = ui.showConfirm;
  ui.showConfirm = (_message, onYes) => onYes();
  handlers.deleteVideo(playlists.getActive().videos[2].id);
  assert(player.getStatus().total === 2, 'video dihapus langsung keluar dari queue');
  assert(player.getStatus().activeVideoId === 'dQw4w9WgXcQ', 'video yang sedang diputar tetap berjalan');

  handlers.moveVideo(playlists.getActive().videos[1].id, 'up');
  player.prev();
  assert(player.getStatus().activeVideoId === 'aaaaaaaaaaa', 'prev mengikuti urutan baru');

  const importBackup = JSON.parse(store.exportJSON());
  const imported = importBackup.playlists.find((p) => p.id === mutId);
  const template = imported.videos[1];
  imported.videos.push(Object.assign({}, template, {
    id: store.uid(), videoId: 'ccccccccccc', title: 'ccccccccccc', order: imported.videos.length
  }));
  handlers.importFile({ size: 100, text: JSON.stringify(importBackup) });
  await new Promise((resolve) => setTimeout(resolve, 0));
  const activeBeforeDelete = player.getStatus().activeVideoId;
  assert(player.getStatus().total === 3, 'import replace langsung menyinkronkan queue');

  handlers.deleteVideo(imported.videos[0].id);
  ui.showConfirm = showConfirm;
  assert(player.getStatus().activeVideoId === activeBeforeDelete, 'video aktif yang dihapus tetap diputar sampai selesai');
  player.next();
  assert(player.getStatus().activeVideoId === 'dQw4w9WgXcQ', 'next setelah video aktif terhapus masuk ke video tersisa');

  console.log('\nSemua smoke test lulus.');
})().catch((err) => {
  console.error('\n' + err.message);
  process.exit(1);
});
