/* Photo slots for every page. Each slot is <figure data-photo="key"></figure>.
   A slot shows its photo only after the photo is listed below with approved:true
   AND the file is in /images/. Until then it shows a clear "photo coming soon" frame,
   so no unapproved or made-up picture is ever shown. */
(function () {
  var PHOTOS = {
    // key: { approved: false, file: 'name.jpg', alt: 'what the photo shows', caption: 'short caption', want: 'what photo goes here' }
    'home':     { approved: false, file: '', alt: '', caption: '', want: 'Volunteers sorting donated supplies together' },
    'partners': { approved: false, file: '', alt: '', caption: '', want: 'Volunteers helping at a partner program' },
    'learning': { approved: false, file: '', alt: '', caption: '', want: 'Students and volunteers preparing donation bags' },
    'promo':    { approved: false, file: '', alt: '', caption: '', want: 'Volunteers organizing supplies for a drive' },
    'vision':   { approved: false, file: '', alt: '', caption: '', want: 'A group planning a community project' },
    'teacher':  { approved: false, file: '', alt: '', caption: '', want: 'A class and volunteers at a service event' }
  };
  var css = document.createElement('style');
  css.textContent =
    'figure.photo{margin:12px 0;border:2px solid #0f766e;border-bottom:6px solid #facc15;border-radius:12px;overflow:hidden;background:#fff}' +
    'figure.photo img{display:block;width:100%;height:auto;max-height:340px;object-fit:cover}' +
    'figure.photo .ph{padding:28px 16px;text-align:center;background:#ccfbf1;color:#134e4a;font-weight:700}' +
    'figure.photo figcaption{padding:8px 12px;font-size:.9rem;color:#334155;background:#eef7f6}';
  document.head.appendChild(css);

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function html(key) {
    var p = PHOTOS[key]; if (!p) return '';
    if (p.approved && p.file) {
      return '<img src="/images/' + esc(p.file) + '" alt="' + esc(p.alt) + '" loading="lazy">' +
        '<figcaption>' + esc(p.caption) + '</figcaption>';
    }
    return '<div class="ph" role="img" aria-label="Photo coming soon: ' + esc(p.want) + '">📷 Photo coming soon</div>' +
      '<figcaption>Planned: ' + esc(p.want) + '. Shown only after a partner approves it.</figcaption>';
  }
  function fill(root) {
    var els = (root || document).querySelectorAll('figure[data-photo]');
    for (var i = 0; i < els.length; i++) {
      if (!els[i].getAttribute('data-done')) { els[i].className = 'photo'; els[i].innerHTML = html(els[i].getAttribute('data-photo')); els[i].setAttribute('data-done', '1'); }
    }
  }
  window.ImpactPhotos = { html: html, fill: fill };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { fill(); }); else fill();
})();
