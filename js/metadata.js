/* metadata.js — adapter oEmbed tanpa API key, dengan cache & fallback. Namespace: YTPP.metadata */
(function (global) {
  'use strict';

  var store = global.YTPP.store;
  var bus = global.YTPP.bus;
  var ENDPOINT = 'https://www.youtube.com/oembed?format=json&url=';
  var TIMEOUT_MS = 5000;
  var RETRY_DELAY_MS = 1000;
  var inflight = Object.create(null);

  function sleep(ms) {
    return new Promise(function (resolve) { global.setTimeout(resolve, ms); });
  }

  function fetchJson(url) {
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = null;
    var options = { credentials: 'omit', referrerPolicy: 'strict-origin-when-cross-origin' };
    if (controller) {
      options.signal = controller.signal;
      timer = global.setTimeout(function () { controller.abort(); }, TIMEOUT_MS);
    }
    return global.fetch(url, options).then(function (response) {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    }).then(function (json) {
      if (timer !== null) global.clearTimeout(timer);
      return json;
    }).catch(function (err) {
      if (timer !== null) global.clearTimeout(timer);
      throw err;
    });
  }

  function fallback(video) {
    return {
      title: String(video.videoId || '').slice(0, 120) || 'Video tanpa judul',
      thumbnail: '',
      metadataStatus: 'fallback'
    };
  }

  function enrich(video) {
    if (!video || !video.videoId) return Promise.resolve(fallback(video || {}));

    var cached = store.getMeta(video.videoId);
    if (cached) {
      return Promise.resolve({
        title: cached.title,
        thumbnail: cached.thumbnail,
        metadataStatus: 'fetched'
      });
    }
    if (inflight[video.videoId]) return inflight[video.videoId];

    var url = ENDPOINT + encodeURIComponent(video.url || ('https://www.youtube.com/watch?v=' + video.videoId));
    var task = fetchJson(url)
      .catch(function () { return sleep(RETRY_DELAY_MS).then(function () { return fetchJson(url); }); })
      .then(function (json) {
        var patch = {
          title: String(json.title || video.videoId).slice(0, 120),
          thumbnail: String(json.thumbnail_url || '').slice(0, 500),
          metadataStatus: 'fetched'
        };
        store.setMeta(video.videoId, patch);
        bus.emit('metadata-fetched', { videoId: video.videoId, patch: patch });
        return patch;
      })
      .catch(function (err) {
        console.warn('[YTPP] oEmbed gagal untuk ' + video.videoId, err);
        return fallback(video);
      })
      .then(function (patch) {
        delete inflight[video.videoId];
        return patch;
      });

    inflight[video.videoId] = task;
    return task;
  }

  global.YTPP = global.YTPP || {};
  global.YTPP.metadata = { enrich: enrich, ENDPOINT: ENDPOINT };
})(window);
