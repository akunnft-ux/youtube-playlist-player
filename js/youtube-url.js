/* youtube-url.js — aturan format URL YouTube → videoId 11 karakter. Namespace: YTPP.youtubeUrl */
(function (global) {
  'use strict';

  var ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;

  function invalid(reason) {
    return { valid: false, reason: reason || 'format' };
  }

  function parseUrl(input) {
    var text = String(input == null ? '' : input).trim();
    if (!text) return invalid('kosong');
    if (!/^https?:\/\//i.test(text)) text = 'https://' + text;

    var url;
    try {
      url = new URL(text);
    } catch (err) {
      return invalid('format');
    }

    var host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    var id = null;
    var parts = url.pathname.split('/').filter(Boolean);

    if (host === 'youtu.be') {
      id = parts[0] || null;
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch' || url.pathname === '/watch/') {
        id = url.searchParams.get('v');
      } else if (parts.length > 1 && ['embed', 'shorts', 'v'].indexOf(parts[0]) !== -1) {
        id = parts[1];
      }
    }

    if (!id || !ID_PATTERN.test(id)) return invalid('format');
    return {
      valid: true,
      videoId: id,
      canonical: 'https://www.youtube.com/watch?v=' + id
    };
  }

  function parseMany(text) {
    var lines = String(text || '').split(/\r?\n/);
    var valid = [];
    var invalidLines = [];
    lines.forEach(function (line, index) {
      var trimmed = line.trim();
      if (!trimmed) return;
      var result = parseUrl(trimmed);
      if (result.valid) {
        valid.push(result);
      } else {
        invalidLines.push({ line: index + 1, value: trimmed, reason: result.reason });
      }
    });
    return { valid: valid, invalid: invalidLines };
  }

  global.YTPP = global.YTPP || {};
  global.YTPP.youtubeUrl = {
    parseUrl: parseUrl,
    parseMany: parseMany,
    ID_PATTERN: ID_PATTERN
  };
})(window);
