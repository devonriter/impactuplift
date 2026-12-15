// Donation links, shared by the app, the Promotion Center and the design board.
// This site never takes money. Gifts happen on the partner's own page. A partner can send a special
// "tracking" link so they can tell which gifts came from a class. We use that link exactly as it was pasted.
// QR codes are made right in the page with the small open-source library in /js/qrcode.js (no outside service).
(function () {
  var OFFICIAL = {
    bwd: 'https://www.betterwaydetroit.org/donate',
    drmm: 'https://giving.drmm.org/-/XKQZFXJS'
  };
  var NAMES = { bwd: 'Better Way Detroit', drmm: 'Detroit Rescue Mission Ministries' };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // A pasted link is only used if it is a normal web link (https or http). It is never changed.
  function validLink(s) {
    s = typeof s === 'string' ? s.trim() : '';
    if (!s || /\s/.test(s) || s.length > 1000) return '';
    try { var u = new URL(s); return u.protocol === 'https:' || u.protocol === 'http:' ? s : ''; } catch (e) { return ''; }
  }
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
  // The link to use: the group's own link wins, then the class link for the partner, then the official page.
  function resolve(partnerId, cls, camp) {
    var own = validLink(obj(camp).link);
    if (own) return { url: own, tracked: true, source: 'group' };
    var classLink = validLink(obj(obj(obj(cls).settings).donationLinks)[partnerId]);
    if (classLink) return { url: classLink, tracked: true, source: 'class' };
    return { url: OFFICIAL[partnerId] || '', tracked: false, source: 'official' };
  }
  function label(info) { return info.tracked ? 'Tracked link' : 'Not tracked yet'; }
  var NO_TRACK = 'No tracking link yet. Gifts go to the partner’s official page but can’t be counted for this class.';

  // What the partner reported: { amount, date } or null.
  function raisedOf(camp) {
    var r = obj(obj(camp).raised);
    var n = typeof r.amount === 'number' ? r.amount : parseFloat(r.amount);
    if (!isFinite(n) || n < 0) return null;
    return { amount: n, date: typeof r.date === 'string' ? r.date : '' };
  }
  function money(n) { return '$' + n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function niceDate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || '');
    return m && MONTHS[+m[2] - 1] ? MONTHS[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] : '';
  }
  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  // A dollar goal from the group's goal text (example: "$200"). Returns 0 when there is none.
  function goalAmount(text) {
    var m = /\$\s*([\d,]+(?:\.\d+)?)/.exec(String(text || ''));
    var n = m ? parseFloat(m[1].replace(/,/g, '')) : 0;
    return isFinite(n) && n > 0 ? n : 0;
  }
  // "Reported by Better Way Detroit on Dec 14, 2026"
  function reportedBy(partnerId, r) {
    return 'Reported by ' + (NAMES[partnerId] || 'the partner') + (niceDate(r.date) ? ' on ' + niceDate(r.date) : '');
  }

  // ---- Click-counting short links (https://impactuplift.org/g/{linkId}) ----
  // Each campaign has one short link. It counts a click, then sends the person to the donation page.
  // Channel versions add ?s=ig, tt, fb, em, flyer, qr or text. Anything else counts as "other".
  var SITE = 'https://impactuplift.org';
  var CHANNELS = [['ig', 'Instagram'], ['tt', 'TikTok'], ['fb', 'Facebook'], ['em', 'Email'], ['flyer', 'Flyer'], ['qr', 'QR code'], ['text', 'Text message'], ['other', 'Other']];
  var CLICK_NOTE = 'Clicks show how many people opened your link, not how many gave. Anyone can click more than once.';
  function validLinkId(id) { return typeof id === 'string' && /^[A-Za-z0-9]{6,12}$/.test(id); }
  function channelKey(s) { return CHANNELS.some(function (c) { return c[0] === s; }) ? s : 'other'; }
  // The short link for a campaign, or '' if it does not have one yet. src is the channel (optional).
  function shortLink(linkId, src) {
    if (!validLinkId(linkId)) return '';
    return SITE + '/g/' + linkId + (src && channelKey(src) === src && src !== 'other' ? '?s=' + src : '');
  }
  // What people should share: the short link when there is one, otherwise the donation page itself.
  function shareUrl(linkId, info, src) { return shortLink(linkId, src) || (info && info.url) || ''; }
  function clicksOf(rec) {
    var c = obj(obj(rec).clicks), out = { total: 0, by: {} };
    function n(v) { return typeof v === 'number' && isFinite(v) && v > 0 ? Math.floor(v) : 0; }
    out.total = n(c.total);
    CHANNELS.forEach(function (ch) { out.by[ch[0]] = n(c[ch[0]]); });
    return out;
  }
  // Words like "42 clicks: Instagram 20, Flyer 12, Email 10".
  function clickLine(c) {
    var parts = CHANNELS.filter(function (ch) { return c.by[ch[0]] > 0; }).sort(function (a, b) { return c.by[b[0]] - c.by[a[0]]; })
      .map(function (ch) { return ch[1] + ' ' + c.by[ch[0]]; });
    return c.total + (c.total === 1 ? ' click' : ' clicks') + (parts.length ? ': ' + parts.join(', ') : '');
  }
  // Fills a box with the total, a small bar for each channel and the note. rec is a link record or null.
  function paintClicks(box, rec, loaded) {
    box.textContent = '';
    function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; }
    if (!loaded) { box.appendChild(el('p', 'Loading clicks…', 'small')); return; }
    var c = clicksOf(rec);
    box.appendChild(el('div', c.total + (c.total === 1 ? ' click' : ' clicks'), 'points'));
    if (!c.total) box.appendChild(el('p', 'No clicks yet. Share your link to see them show up here.'));
    else {
      var max = Math.max.apply(null, CHANNELS.map(function (ch) { return c.by[ch[0]]; }));
      var ul = el('ul', '', ''); ul.style.cssText = 'list-style:none;padding:0;margin:8px 0';
      CHANNELS.forEach(function (ch) {
        var n = c.by[ch[0]]; if (!n) return;
        var li = el('li', '', ''); li.style.cssText = 'display:flex;align-items:center;gap:8px;margin:4px 0';
        var lab = el('span', ch[1], ''); lab.style.cssText = 'min-width:6.5em';
        var bar = el('span', '', 'progress'); bar.style.cssText = 'flex:1;display:block'; bar.setAttribute('role', 'img'); bar.setAttribute('aria-label', ch[1] + ': ' + n + ' clicks');
        var fill = el('span', '', ''); fill.style.width = Math.max(4, Math.round(n / max * 100)) + '%'; bar.appendChild(fill);
        li.appendChild(lab); li.appendChild(bar); li.appendChild(el('strong', String(n), ''));
        ul.appendChild(li);
      });
      box.appendChild(ul);
      box.appendChild(el('p', clickLine(c), 'small'));
    }
    box.appendChild(el('p', CLICK_NOTE, 'small'));
  }

  // Draws a QR code for text into a square of `size` pixels at (x, y). Returns false if it can't be made.
  function drawQR(ctx, text, x, y, size) {
    if (typeof qrcode !== 'function') return false;
    try {
      if (qrcode.stringToBytesFuncs && qrcode.stringToBytesFuncs['UTF-8']) qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];
      var q = qrcode(0, 'M'); q.addData(text); q.make();
      var n = q.getModuleCount(), cell = Math.max(1, Math.floor(size / (n + 8))), used = cell * (n + 8), off = Math.floor((size - used) / 2);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, size, size);
      ctx.fillStyle = '#000000';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
        if (q.isDark(r, c)) ctx.fillRect(x + off + (c + 4) * cell, y + off + (r + 4) * cell, cell, cell);
      }
      return true;
    } catch (e) { return false; }
  }
  // A canvas holding just the QR code (and the words under it), ready to download or print.
  function qrCanvas(text, caption) {
    var cv = document.createElement('canvas'), size = 480, extra = caption ? 56 : 0;
    cv.width = size; cv.height = size + extra;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size, size + extra);
    if (!drawQR(ctx, text, 0, 0, size)) return null;
    if (caption) { ctx.fillStyle = '#111827'; ctx.font = '600 26px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(caption, size / 2, size + 38, size - 20); }
    return cv;
  }
  function downloadCanvas(cv, name, done) {
    cv.toBlob(function (blob) {
      if (!blob) { done(false); return; }
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      done(true);
    }, 'image/png');
  }
  // Prints a picture without opening a new window.
  function printCanvas(cv) {
    var f = document.createElement('iframe');
    f.setAttribute('aria-hidden', 'true'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    var d = f.contentWindow.document;
    d.open(); d.write('<!doctype html><title>QR code</title><body style="margin:0;text-align:center"><img style="width:70vmin;margin-top:10vmin" alt="QR code for the donation link"></body>'); d.close();
    d.querySelector('img').onload = function () { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(function () { document.body.removeChild(f); }, 2000); };
    d.querySelector('img').src = cv.toDataURL('image/png');
  }

  window.Donate = { OFFICIAL: OFFICIAL, NAMES: NAMES, NO_TRACK: NO_TRACK, validLink: validLink, resolve: resolve, label: label, raisedOf: raisedOf, money: money,
    niceDate: niceDate, today: today, goalAmount: goalAmount, reportedBy: reportedBy, drawQR: drawQR, SITE: SITE, CHANNELS: CHANNELS, CLICK_NOTE: CLICK_NOTE, validLinkId: validLinkId, channelKey: channelKey, shortLink: shortLink, shareUrl: shareUrl, clicksOf: clicksOf, clickLine: clickLine, paintClicks: paintClicks, qrCanvas: qrCanvas, downloadCanvas: downloadCanvas, printCanvas: printCanvas };
})();
