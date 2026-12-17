// The Impact Uplift app: home page, class picker, and the six campaign steps.
// Everything is saved to Cloud Firestore through /js/store.js. Nobody signs in, and no names or emails are saved.
import * as store from '/js/store.js';
import { KIT, kitFor, connectPrompts, activity } from '/js/subjects.js';

var D = window.Donate;   // donation link helpers (/js/donate.js)

(function () {
  var KEY = 'fundraiserHub.v1';
  var VISION_KEY = 'fundraiserHub.visionBoards.v1';
  var MIGRATED_KEY = 'fundraiserHub.migrated.v1';
  var LAST = 5;                  // the last step number (steps are 0 to 5)
  var STEPS = ['Learn the partner', 'Connect to our class', 'Plan the campaign', 'Make the materials', 'Share and track', 'Reflect'];
  var HEADINGS = ['Step 1: Learn the partner and the problem', 'Step 2: Connect it to our class', 'Step 3: Plan the campaign',
    'Step 4: Make the materials', 'Step 5: Share and track', 'Step 6: Reflect'];
  var MESSAGES = [
    'You are about to do something great for Detroit!',
    'Your class learning is your superpower here.',
    'A clear plan makes a strong campaign.',
    'Make something you are proud to share.',
    'Share it, then see what happened.',
    'Look at what you learned. Thank you for helping.'
  ];

  var PARTNERS = [
    { id: 'bwd', name: 'Better Way Detroit', url: 'https://www.betterwaydetroit.org/donate', text: 'Helps Detroiters with job training, work readiness and support to find steady work.', needs: 'Needs: job-readiness supplies, interview clothing, community support.' },
    { id: 'drmm', name: 'Detroit Rescue Mission Ministries', url: 'https://giving.drmm.org/-/XKQZFXJS', text: 'Provides meals, shelter, recovery programs and support for people facing homelessness and addiction.', needs: 'Needs: food, hygiene kits, clothing, blankets, program support.' }
  ];
  var CHANNELS = [['posters', 'Posters or flyers'], ['videos', 'Short videos'], ['social', 'Social posts'], ['speech', 'A speech or presentation'],
    ['letters', 'Letters or emails to family and community'], ['donate', 'A donation page (the partner\'s own page)']];
  var EXAMPLES = ['english', 'math', 'science', 'history', 'art', 'business'];

  var view = 'home';              // home | email | classes | list | run | loading
  var hash = '';
  var email = store.getTeacherEmail();
  var fid = '', isNew = false;     // the campaign that is open
  var listData = null, listErr = null, stopList = null;
  var classList = null, classErr = null, stopClasses = null;
  var classCache = {}, classAsked = {};
  var curClass = null;             // the class chosen in the class picker
  var loadingMsg = '';
  var state = fresh();
  var legacy = checkLegacy();      // progress saved in this browser before the database existed

  // ---- A campaign's state ----
  function freshCamp() { return { learn: {}, connect: {}, plan: {}, make: {}, share: {}, reflect: {}, act: {}, ready: false }; }
  function fresh() {
    return { step: 0, partner: '', classId: '', approval: 'none', approved: false, feedback: {}, camp: freshCamp(), report: {}, link: '', raised: null, linkId: '' };
  }
  function obj(x) { return x && typeof x === 'object' && !Array.isArray(x) ? Object.assign({}, x) : {}; }
  // Turns a saved fundraiser (new campaign, old fundraiser, or old browser progress) into the app's state.
  function fromData(d) {
    var f = fresh();
    if (!d || typeof d !== 'object') return f;
    f.partner = typeof d.partner === 'string' ? d.partner : '';
    f.classId = typeof d.classId === 'string' ? d.classId : '';
    f.approval = ['none', 'pending', 'approved', 'declined'].indexOf(d.approval) >= 0 ? d.approval : (d.approved ? 'approved' : 'none');
    f.approved = f.approval === 'approved';
    f.feedback = obj(d.feedback);
    f.report = obj(d.report); delete f.report.submitted;
    var step = Math.max(0, parseInt(d.step, 10) || 0);
    var c = d.campaign;
    // The group's own donation link and the total the partner reported are set by the teacher. Students only read them.
    if (c && typeof c === 'object') {
      f.link = typeof c.link === 'string' ? c.link : '';
      f.raised = D.raisedOf(c);
      f.linkId = D.validLinkId(c.linkId) ? c.linkId : '';
    }
    if (c && typeof c === 'object' && c.v === 1) {
      f.step = Math.min(LAST, step);
      ['learn', 'connect', 'plan', 'make', 'share', 'reflect', 'act'].forEach(function (k) { f.camp[k] = obj(c[k]); });
      Object.keys(f.camp.act).forEach(function (k) { f.camp.act[k] = obj(f.camp.act[k]); });
      f.camp.ready = !!c.ready && f.approved;
    } else {
      // An older fundraiser: keep what still fits and land on the closest new step.
      var pl = obj(d.plan), rep = obj(d.report);
      f.camp.plan = { name: pl.name || '', goal: pl.goal || '', jobs: pl.roles || '', message: pl.promo || '' };
      f.camp.reflect = { learned: rep.learned || '', worked: rep.well || '' };
      if (rep.submitted || d.submitted) f.camp.reflect.done = true;
      f.step = [0, 1, 2, f.approved ? 3 : 2, 5][Math.min(4, step)];
    }
    return f;
  }
  function currentKit() { var c = getCls(state.classId); return kitFor(c ? c.subject : ''); }
  function partnerOf(id) { return find(PARTNERS, id); }
  // Which donation link this campaign uses: the group's own link, then the class link, then the partner's official page.
  function linkInfo() { return D.resolve(state.partner, getCls(state.classId), { link: state.link }); }
  // The short link people should share (it counts clicks), or the donation page itself if there is no short link yet.
  function shortOf(src) { return D.shareUrl(state.linkId, linkInfo(), src); }
  function linkBox(info, title, short) {
    var els = [h('h3', { text: title || 'Donation link' })];
    if (short && short !== info.url) {
      els.push(h('p', {}, [h('span', { class: 'pill approved', text: 'Click-counting link' })]));
      els.push(h('p', { class: 'link' }, [h('a', { href: short, target: '_blank', rel: 'noopener', text: short })]));
      els.push(h('p', { class: 'small' }, [h('span', { class: 'pill ' + (info.tracked ? 'approved' : 'pending'), text: D.label(info) }), ' It sends people to: ' + info.url]));
    } else {
      els.push(h('p', {}, [h('span', { class: 'pill ' + (info.tracked ? 'approved' : 'pending'), text: D.label(info) })]));
      els.push(h('p', { class: 'link' }, [h('a', { href: info.url, target: '_blank', rel: 'noopener', text: info.url })]));
    }
    if (!info.tracked) els.push(h('p', { class: 'small', text: D.NO_TRACK }));
    return els;
  }
  // ---- Click counts (live). One watcher per link; every box on the page for it is repainted in place. ----
  var linkRecs = {}, linkStops = {}, clickBoxes = [];
  function watchClicks(id) {
    if (!D.validLinkId(id) || linkStops[id]) return;
    linkStops[id] = store.watchLink(id, function (rec, err) {
      if (err) { delete linkRecs[id]; return; }
      linkRecs[id] = rec || {};
      paintBoxes(id);
    });
  }
  function paintBoxes(id) {
    clickBoxes = clickBoxes.filter(function (b) { return b.el.isConnected; });
    clickBoxes.forEach(function (b) { if (b.id === id) D.paintClicks(b.el, linkRecs[id], true); });
  }
  function clicksBox(id) {
    var el = h('div', { class: 'clicks', 'aria-live': 'polite' });
    if (!D.validLinkId(id)) { el.appendChild(h('p', { text: 'Your click-counting link is being made. Clicks will show up here.' })); return el; }
    clickBoxes.push({ id: id, el: el });
    D.paintClicks(el, linkRecs[id], !!linkRecs[id]);
    watchClicks(id);
    return el;
  }
  function clicksCard(id, heading) {
    return h('div', { class: 'card' }, [h('h3', { text: heading || 'Clicks on your link' }), clicksBox(id)]);
  }
  // Every campaign gets one link record. New and first-opened campaigns make theirs here.
  var linkBusy = {};
  function ensureLink() {
    if (view !== 'run' || !fid || !hash || state.linkId || linkBusy[fid]) return;
    var myFid = fid, shared = !!state.classId && state.classId === fid;
    linkBusy[myFid] = true;
    store.createLink(hash, myFid, shared).then(function (id) {
      if (fid === myFid && view === 'run') {
        state.linkId = id;
        if (isNew) save();
        else store.saveFundraiser(hash, myFid, { campaign: { linkId: id } });
        render();
      } else if (!isNew) {
        store.saveFundraiser(hash, myFid, { campaign: { linkId: id } });
      }
    }).catch(function () {}).then(function () { delete linkBusy[myFid]; });
  }
  // The total the partner reported through our link, as a bar toward the goal when the goal has a dollar amount.
  function raisedCard(raised, partnerId, goalText, heading) {
    var kids = [h('h3', { text: heading || 'Raised through our link' })];
    if (!raised) {
      kids.push(h('p', { text: 'Nothing reported yet. The partner tells your teacher what came in through your link, and your teacher adds it here.' }));
    } else {
      var goal = D.goalAmount(goalText), pct = goal ? Math.min(100, Math.round(raised.amount / goal * 100)) : 0;
      kids.push(h('div', { class: 'points', text: D.money(raised.amount) + (goal ? ' of ' + D.money(goal) : '') }));
      if (goal) kids.push(h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': 'Raised toward our goal' }, [h('span', { style: 'width:' + pct + '%' })]));
      else kids.push(h('p', { class: 'small', text: 'Put a dollar goal like "$200" in Step 3 to see a progress bar.' }));
      kids.push(h('p', { class: 'small', text: D.reportedBy(partnerId, raised) }));
    }
    return h('div', { class: 'card' + (raised ? ' sel' : '') }, kids);
  }
  // QR code for the donation link, with download and print buttons.
  function qrBlock(info) {
    var cv = D.qrCanvas(shortOf('qr') || info.url, 'Scan to give');
    var wrap = h('div', {}, [h('h3', { text: 'QR code for your donation link' })]);
    if (!cv) { wrap.appendChild(h('p', { class: 'small', text: 'We could not make a QR code for this link. You can still share the link above.' })); return wrap; }
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'QR code that opens your donation link'); cv.style.cssText = 'max-width:240px;height:auto;border:2px solid #d1d5db;border-radius:8px';
    var msg = h('p', { class: 'msg', 'aria-live': 'polite' });
    wrap.appendChild(cv);
    wrap.appendChild(h('div', { class: 'row' }, [
      h('button', { type: 'button', text: 'Download QR code (PNG)', onclick: function () { D.downloadCanvas(cv, 'donation-qr-code.png', function (ok) { msg.textContent = ok ? 'QR code downloaded.' : 'Could not make the picture. Try a screenshot instead.'; }); } }),
      h('button', { type: 'button', text: 'Print QR code', onclick: function () { D.printCanvas(cv); } })]));
    wrap.appendChild(msg);
    return wrap;
  }
  function titleOf() {
    var t = (state.camp.plan.name || '').trim();
    if (!t) {
      var p = partnerOf(state.partner), c = getCls(state.classId);
      t = p ? p.name + ' campaign' + (c && c.subject ? ' for ' + c.subject : '') : (c ? c.name + ' campaign' : 'New campaign');
    }
    return t.slice(0, 120);
  }
  // What goes in the database. No names and no emails; the vision board is saved by its own page.
  function toDoc(extra) {
    var c = state.camp;
    var doc = { title: titleOf(), partner: state.partner, idea: 'campaign', step: state.step,
      campaign: { v: 1, learn: c.learn, connect: c.connect, plan: c.plan, make: c.make, share: c.share, reflect: c.reflect, act: c.act, ready: !!c.ready },
      report: Object.assign({}, state.report, { submitted: !!c.reflect.done }) };
    if (state.linkId) doc.campaign.linkId = state.linkId;
    // The class is set once, when the campaign is created. After that only the teacher can move it.
    if (isNew && state.classId) doc.classId = state.classId;
    return Object.assign(doc, extra || {});
  }
  // Approval and the teacher's notes belong to the teacher, so ordinary saves leave them alone.
  // A student only asks for approval (extra = { approval: 'pending' }).
  function save(extra) {
    if (!fid) return;
    store.saveFundraiser(hash, fid, toDoc(extra), { create: isNew });
    isNew = false;
  }

  // ---- Old progress from this browser ----
  function checkLegacy() {
    try {
      if (localStorage.getItem(MIGRATED_KEY)) return null;
      var s = JSON.parse(localStorage.getItem(KEY));
      if (!s || typeof s !== 'object') return null;
      var f = fromData(s);
      var has = f.partner || Object.keys(f.camp.plan).some(function (k) { return f.camp.plan[k]; }) || f.approval !== 'none' || f.camp.reflect.done;
      return has ? { state: f, partner: s.partner, idea: s.idea } : null;
    } catch (e) { return null; }
  }
  function legacyVision(l) {
    try {
      var boards = JSON.parse(localStorage.getItem(VISION_KEY)) || {};
      var b = boards[l.partner + '|' + l.idea];
      if (!b || typeof b !== 'object') return null;
      return { title: String(b.title || '').slice(0, 80), theme: b.theme || 'ocean',
        pics: (b.pics || []).map(function (p) { return Array.isArray(p) ? { e: p[0], l: p[1] } : p; }),
        quotes: (b.quotes || []).map(function (q) { return { text: String(q.text || '') }; }),
        ideas: (b.ideas || []).map(String),
        milestones: (b.milestones || []).map(function (m) { return { text: String(m.text || ''), done: !!m.done }; }) };
    } catch (e) { return null; }
  }
  function migrate() {
    state = legacy.state; fid = store.newId(); isNew = true;
    state.approval = 'none'; state.approved = false;   // approval now comes only from the teacher
    if (curClass) state.classId = curClass.id;
    var doc = toDoc(); isNew = false;
    var v = state.partner && legacy.idea ? legacyVision(legacy) : null;
    if (v) doc.vision = v;
    store.saveFundraiser(hash, fid, doc, { create: true });
    try { localStorage.setItem(MIGRATED_KEY, '1'); localStorage.removeItem(KEY); localStorage.removeItem(VISION_KEY); } catch (e) {}
    legacy = null;
    if (stopList) stopList();
    view = 'run'; render();
  }
  function declineMigrate() {
    try { localStorage.setItem(MIGRATED_KEY, '1'); } catch (e) {}
    legacy = null; render();
  }

  var app = document.getElementById('app');
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') el.textContent = attrs[k];
      else if (k.indexOf('on') === 0) el.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] === true) el.setAttribute(k, '');
      else if (attrs[k] !== false && attrs[k] != null) el.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return el;
  }
  function find(list, id) { return list.filter(function (x) { return x.id === id; })[0]; }
  function filled(o, keys) { return keys.every(function (k) { return String(o[k] == null ? '' : o[k]).trim(); }); }
  function anyFilled(o) { return Object.keys(o).some(function (k) { return String(o[k] == null ? '' : o[k]).trim(); }); }

  // ---- Classes ----
  function getCls(id) {
    if (!id) return null;
    if (classCache[id]) return classCache[id];
    var c = classList ? find(classList, id) : null;
    if (c) return c;
    if (hash && !classAsked[id]) {
      classAsked[id] = true;
      store.loadClass(hash, id).then(function (cc) { if (cc) { classCache[id] = cc; if (view === 'run' || view === 'home') render(); } }, function () {});
    }
    return null;
  }
  function modeText(c) { return c.mode === 'class' ? 'Whole class: one shared campaign' : 'Small groups: each group has its own campaign'; }
  function classBanner() {
    var c = getCls(state.classId);
    if (c) {
      var kit = kitFor(c.subject);
      return h('div', { class: 'card sel classbox', role: 'region', 'aria-label': 'Your class' }, [
        h('strong', { text: kit.icon + ' ' + (c.name || 'Your class') }),
        h('div', { class: 'small', text: 'Subject: ' + (c.subject || 'not set') + (c.dueDate ? ' · Due: ' + c.dueDate : '') }),
        c.unit ? h('div', { text: 'Unit: ' + c.unit }) : null,
        c.focus ? h('div', { text: 'Focus: ' + c.focus }) : null
      ]);
    }
    if (state.classId) return h('div', { class: 'card classbox', text: 'Loading your class…', 'aria-live': 'polite' });
    return h('div', { class: 'card classbox' }, [h('strong', { text: 'Not in a class yet' }),
      h('p', { class: 'small', text: 'The prompts use general wording. Your teacher can move this campaign into a class on the For Teachers page.' })]);
  }

  // ---- Points ----
  function connectDone() { return anyFilled(state.camp.connect); }
  function planDone() { var p = state.camp.plan; return filled(p, ['audience', 'message', 'goal', 'jobs']) && !!(p.channels || '').trim(); }
  function reqKeys() { return currentKit().make.fields.map(function (f) { return f[0]; }); }
  function makeDone() { return filled(state.camp.make, reqKeys().concat(['made'])); }
  function readyDone() { return state.approved && !!state.camp.ready; }
  function shareDone() { return readyDone() && !!(state.camp.share.where || '').trim(); }
  function reflectDone() { return !!state.camp.reflect.done; }
  function points() {
    var items = [
      ['Learned about a partner and chose one', 10, !!state.partner],
      ['Connected the problem to our class', 10, connectDone()],
      ['Completed the campaign plan', 20, planDone()],
      ['Received teacher approval', 20, state.approved],
      ['Made the materials and marked them ready', 20, readyDone()],
      ['Shared and tracked the campaign', 20, shareDone()],
      ['Finished the reflection', 20, reflectDone()]
    ];
    var total = items.reduce(function (n, i) { return n + (i[2] ? i[1] : 0); }, 0);
    return { items: items, total: total };
  }
  function badges() {
    var p = points().items;
    return [
      ['Community Starter', 'Choose a partner and connect it to your class.', p[0][2] && p[1][2]],
      ['Campaign Planner', 'Finish your campaign plan.', p[2][2]],
      ['Team Player', 'Get approval and mark your materials ready.', p[3][2] && p[4][2]],
      ['Community Champion', 'Share your campaign and finish your reflection.', p[5][2] && p[6][2]]
    ];
  }
  function stepsDone() { return [!!state.partner, connectDone(), planDone(), readyDone(), shareDone(), reflectDone()]; }

  function go(n) { state.step = Math.max(0, Math.min(LAST, n)); save(); render(); document.getElementById('app').focus(); }

  function stepper() {
    var ol = h('ol', { class: 'steps', 'aria-label': 'Six steps' });
    var dn = stepsDone();
    STEPS.forEach(function (s, i) {
      ol.appendChild(h('li', {}, [h('button', {
        type: 'button', class: dn[i] ? 'done' : '', 'aria-current': i === state.step ? 'step' : false,
        text: (i + 1) + '. ' + s + (dn[i] ? ' ✓' : ''), onclick: function () { go(i); }
      })]));
    });
    var pct = Math.round((state.step + 1) / 6 * 100);
    return h('div', {}, [ol, h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct, 'aria-label': 'Progress' }, [h('span', { style: 'width:' + pct + '%' })]),
      h('p', { class: 'msg', text: MESSAGES[state.step] })]);
  }
  function nav() {
    var back = h('button', { type: 'button', text: '← Back', disabled: state.step === 0, onclick: function () { go(state.step - 1); } });
    var next = h('button', { type: 'button', class: 'primary', text: 'Next →', disabled: state.step === LAST, onclick: function () { go(state.step + 1); } });
    return h('div', { class: 'row' }, [back, next]);
  }

  // A labeled box that saves into state.camp[group][key] as you type.
  function field(box, group, key, label, type, after) {
    var id = group + '-' + key;
    var inp = type === 'number' ? h('input', { id: id, type: 'number', inputmode: 'decimal', min: '0', step: 'any' })
      : type === 'text' ? h('input', { id: id, type: 'text', maxlength: '200' }) : h('textarea', { id: id, rows: 3, maxlength: '500' });
    inp.value = state.camp[group][key] != null ? state.camp[group][key] : '';
    inp.addEventListener('input', function () { state.camp[group][key] = inp.value.slice(0, 500); save(); if (after) after(); });
    box.appendChild(h('label', { for: id, text: label })); box.appendChild(inp);
  }
  // A Learning Center activity placed inside a step. Answers save in campaign.act.
  function actBlock(box, a) {
    if (!a) return;
    var store2 = state.camp.act[a.id] = state.camp.act[a.id] || {};
    box.appendChild(h('div', { class: 'card' }, [h('h3', { text: 'Practice: ' + a.title }), h('p', { class: 'lesson', text: a.lesson })]));
    var inner = box.lastChild;
    a.fields.forEach(function (f) {
      var id = 'act-' + a.id + '-' + f[0];
      var inp = f[2] === 'number' ? h('input', { id: id, type: 'number', inputmode: 'decimal', min: '0', step: 'any' }) : h('textarea', { id: id, rows: 2, maxlength: '500' });
      inp.value = store2[f[0]] || '';
      inp.addEventListener('input', function () { store2[f[0]] = inp.value.slice(0, 500); save(); });
      inner.appendChild(h('label', { for: id, text: f[1] })); inner.appendChild(inp);
    });
  }

  // ---- The six steps ----
  function stepPartner() {
    var box = h('div', {}, [h('h2', { text: HEADINGS[0] }),
      h('p', { class: 'small', text: 'Read about both partners. Each group picks its own.' })]);
    var c = getCls(state.classId), hint = c && c.partner ? PARTNERS.filter(function (p) { return p.id === c.partner || p.name === c.partner; })[0] : null;
    if (hint) box.appendChild(h('p', { class: 'notice', text: 'Your teacher suggests ' + hint.name + ', but your group makes the choice.' }));
    PARTNERS.forEach(function (p) {
      var sel = state.partner === p.id;
      box.appendChild(h('div', { class: 'card' + (sel ? ' sel' : '') }, [
        h('h3', { text: p.name }), h('p', { text: p.text }), h('p', { class: 'small', text: p.needs }),
        h('p', {}, [h('a', { href: '/partners.html#' + (p.id === 'bwd' ? 'better-way-detroit' : 'drmm'), text: 'Learn about ' + p.name + ' (history, mission, how to help)' })]),
        sel ? h('div', { class: 'small' }, [h('strong', { text: 'Where gifts go (' + D.label(linkInfo()).toLowerCase() + '): ' }), h('a', { href: linkInfo().url, target: '_blank', rel: 'noopener', text: linkInfo().url })]) : null,
        sel && !linkInfo().tracked ? h('p', { class: 'small', text: D.NO_TRACK }) : null,
        h('button', { type: 'button', class: sel ? 'green' : 'primary', 'aria-pressed': sel, text: sel ? 'Selected ✓' : 'Choose ' + p.name,
          onclick: function () { state.partner = p.id; save(); render(); } })
      ]));
    });
    var more = h('div', { class: 'card' });
    field(more, 'learn', 'fact', 'Optional: write one fact you learned about the partner or the problem, in your own words. No names.', 'area');
    box.appendChild(more);
    return box;
  }
  function stepConnect() {
    var kit = currentKit(), c = getCls(state.classId);
    var box = h('div', {}, [h('h2', { text: HEADINGS[1] }),
      h('p', { class: 'small', text: 'Use what you are learning' + (c && c.unit ? ' in "' + c.unit + '"' : '') + ' to explain the problem or help the partner. Do not type names.' })]);
    var q = h('div', { class: 'card' });
    connectPrompts(kit).forEach(function (p) { field(q, 'connect', p[0], p[1], 'area'); });
    box.appendChild(q);
    if (kit.acts) actBlock(box, activity(kit.acts[0]));
    return box;
  }
  var STATUS_TEXT = { none: 'Not requested yet', pending: 'Approval Pending', approved: 'Approved', declined: 'Declined' };
  function requestApproval() {
    // Only the request is saved from here. The teacher approves or sends back on the Teacher page.
    state.approval = 'pending'; state.approved = false; state.camp.ready = false;
    save({ approval: 'pending' }); render();
  }
  function planText() {
    var p = state.camp.plan, pn = (partnerOf(state.partner) || {}).name || '';
    var ch = (p.channels || '').split(',').filter(Boolean).map(function (id) { return (CHANNELS.filter(function (c) { return c[0] === id; })[0] || [])[1]; }).filter(Boolean).join(', ');
    return ['Campaign: ' + titleOf(), 'Partner: ' + pn, 'Audience: ' + p.audience, 'Main message: ' + p.message, 'Where we will share it: ' + ch,
      'Goal: ' + p.goal, 'Jobs: ' + p.jobs].join('\n');
  }
  function stepPlan() {
    var box = h('div', {}, [h('h2', { text: HEADINGS[2] }),
      h('p', { class: 'small', text: 'Your answers save online as you type. Do not type names. Write jobs and how many people, like "Promotion: 2 people".' })]);
    var status = h('p', { class: 'msg', 'aria-live': 'polite' });
    function upd() { status.textContent = planDone() ? 'Plan complete! You earned the Campaign Planner points.' : 'Fill in every box and pick at least one place to share.'; }
    var form = h('div', {});
    field(form, 'plan', 'name', 'Campaign name (optional)', 'text');
    field(form, 'plan', 'audience', 'Audience: who do you want to reach?', 'area', upd);
    field(form, 'plan', 'message', 'Main message: what should they think, feel or do?', 'area', upd);
    form.appendChild(h('p', { class: 'label', style: 'font-weight:600;margin:12px 0 0', id: 'chan-l', text: 'Where will you share it? (pick all that fit)' }));
    var chosen = (state.camp.plan.channels || '').split(',').filter(Boolean);
    CHANNELS.forEach(function (c) {
      var cb = h('input', { type: 'checkbox', id: 'ch-' + c[0] });
      cb.checked = chosen.indexOf(c[0]) >= 0;
      cb.addEventListener('change', function () {
        var cur = (state.camp.plan.channels || '').split(',').filter(Boolean).filter(function (x) { return x !== c[0]; });
        if (cb.checked) cur.push(c[0]);
        state.camp.plan.channels = cur.join(','); save(); upd();
      });
      form.appendChild(h('label', { class: 'check', for: 'ch-' + c[0] }, [cb, h('span', { text: c[1] })]));
    });
    field(form, 'plan', 'goal', 'Goal: what do you want to reach? (example: 100 people see it, or $200, practice numbers only)', 'area', upd);
    field(form, 'plan', 'jobs', 'Jobs and how many people on each (example: Promotion: 2 people, Design: 3 people)', 'area', upd);
    box.appendChild(form);
    upd(); box.appendChild(status);

    var ap = state.approval;
    box.appendChild(h('div', { class: 'card', 'aria-live': 'polite' }, [
      h('h3', {}, ['Teacher approval: ', h('span', { class: 'pill ' + (ap === 'approved' ? 'approved' : ap === 'declined' ? 'declined' : 'pending'), text: STATUS_TEXT[ap] })]),
      h('p', { text: ap === 'approved' ? 'Your teacher approved the plan. You can mark your materials ready in Step 4.'
        : ap === 'declined' ? 'Your teacher sent this plan back. Read the note below, update your plan, then submit it again.'
        : ap === 'pending' ? 'Waiting for your teacher to decide. Materials cannot be marked ready until then.'
        : 'Your teacher must approve the plan before you share anything. The app never approves it for you.' })
    ]));
    if (ap !== 'approved') {
      var msg = h('p', { class: 'msg', 'aria-live': 'polite' });
      box.appendChild(h('div', { class: 'row' }, [h('button', { type: 'button', class: 'primary', text: ap === 'pending' ? 'Submit the plan again' : 'Submit the plan for approval',
        onclick: function () {
          if (!state.partner || !planDone()) { msg.textContent = 'Finish Step 1 (partner) and every box in this step first, so your teacher sees the whole plan.'; return; }
          requestApproval();
        } })]));
      box.appendChild(msg);
    }
    var fb = state.feedback && state.feedback.note ? String(state.feedback.note) : '';
    if (fb) box.appendChild(h('div', { class: 'card warn' }, [h('h3', { text: 'Note from your teacher' }), h('p', { text: fb })]));
    if (ap === 'pending' || ap === 'declined') {
      box.appendChild(h('div', { class: 'card' }, [h('h3', { text: 'What your teacher sees' }),
        h('pre', { style: 'white-space:pre-wrap;font-family:inherit;margin:0', text: planText() })]));
    }
    return box;
  }
  function promoHref() {
    var p = state.camp.plan, q = new URLSearchParams();
    q.set('title', titleOf());
    if (state.partner) q.set('partner', state.partner);
    if ((p.goal || '').trim()) q.set('goal', p.goal.trim().slice(0, 60));
    if ((p.audience || '').trim()) q.set('audience', p.audience.trim().slice(0, 100));
    if ((p.message || '').trim()) q.set('message', p.message.trim().slice(0, 160));
    var info = linkInfo();
    if (info.url) { q.set('dl', info.url); q.set('tr', info.tracked ? '1' : '0'); }
    if (state.linkId) q.set('ln', state.linkId);
    return '/promo.html?' + q.toString();
  }
  function boardButton(label, cls) {
    return h('button', { type: 'button', class: cls || '', text: label, onclick: function () {
      // Let the newest changes reach the database first, so the board page finds this campaign.
      store.whenSaved(1500).then(function () { location.href = '/vision.html?f=' + encodeURIComponent(fid); });
    } });
  }
  function stepMake() {
    var kit = currentKit();
    var box = h('div', {}, [h('h2', { text: HEADINGS[3] })]);
    if (state.partner) box.appendChild(h('div', { class: 'card' }, linkBox(linkInfo(), 'The link your materials will use', shortOf())));
    box.appendChild(h('div', { class: 'card' }, [h('h3', { text: 'Promotion Center' }),
      h('p', { class: 'small', text: 'Ready-to-use post, script, flyer and email drafts for your campaign. Your campaign name, partner, audience, main message and goal are filled in for you. Add your campaign dates. Copy what you need and change it to fit your class work.' }),
      h('a', { class: 'btn primary', href: promoHref(), text: 'Open the Promotion Center' })]));
    box.appendChild(h('div', { class: 'card' }, [h('h3', { text: 'Campaign design board' }),
      h('p', { class: 'small', text: 'Plan how your materials will look and sound: colors, a slogan, pictures, quotes and what you want people to learn.' }),
      boardButton('Open the campaign design board', 'primary')]));
    var req = h('div', { class: 'card sel' }, [h('h3', { text: 'Class requirement: ' + kit.make.title }), h('p', { class: 'small', text: kit.make.intro })]);
    kit.make.fields.forEach(function (f) { field(req, 'make', f[0], f[1], f[2] === 'number' ? 'number' : 'area'); });
    box.appendChild(req);
    if (kit.acts) actBlock(box, activity(kit.acts[1]));
    var made = h('div', { class: 'card' });
    field(made, 'make', 'made', 'What did you make? (example: "2 posters and a 30-second video script"). No names.', 'area');
    box.appendChild(made);

    var ap = state.approval, ready = state.camp.ready && state.approved;
    var msg = h('p', { class: 'msg', 'aria-live': 'polite' });
    var rd = h('div', { class: 'card' + (ready ? ' sel' : '') }, [h('h3', { text: 'Ready to share?' }),
      h('p', { text: state.approved ? (makeDone() ? 'Everything is filled in. Mark your materials ready when your group is happy with them.' : 'Fill in the class requirement and "What did you make?" first.')
        : 'Locked: your teacher has to approve the plan first (' + STATUS_TEXT[ap].toLowerCase() + '). Go to Step 3 to ask.' })]);
    rd.appendChild(h('button', { type: 'button', class: ready ? 'green' : 'primary', disabled: !state.approved, text: ready ? 'Ready to share ✓ (tap to undo)' : 'Mark materials ready to share',
      onclick: function () {
        if (!state.approved) return;
        if (!ready && !makeDone()) { msg.textContent = 'Finish every box in the class requirement and "What did you make?" first.'; return; }
        state.camp.ready = !ready; save(); render();
      } }));
    rd.appendChild(msg);
    box.appendChild(rd);
    return box;
  }
  function stepShare() {
    var box = h('div', {}, [h('h2', { text: HEADINGS[4] })]);
    if (!readyDone()) {
      box.appendChild(h('div', { class: 'card warn' }, [h('p', { text: 'This step opens after your teacher approves the plan and you mark your materials ready in Step 4.' }),
        h('button', { type: 'button', text: 'Go to Step 4', onclick: function () { go(3); } })]));
      return box;
    }
    box.appendChild(h('p', { class: 'small', text: 'Everything here is reported by your group. Nobody checks it, so write what really happened. Do not type names.' }));
    var f = h('div', { class: 'card' });
    field(f, 'share', 'where', 'Where did you share it? (example: hallway posters, class announcements)', 'area');
    field(f, 'share', 'reach', 'About how many people saw it?', 'number');
    box.appendChild(f);
    var p = partnerOf(state.partner);
    if (!p) {
      box.appendChild(h('div', { class: 'card' }, [h('p', { text: 'Choose a partner in Step 1 to see its donation link.' })]));
      return box;
    }
    var info = linkInfo();
    var dc = h('div', { class: 'card', id: 'link-section', tabindex: '-1' }, linkBox(info, 'Share this link', shortOf()));
    dc.insertBefore(h('p', { class: 'small', text: 'This site never takes money. Anyone who wants to give does it on ' + p.name + '\'s own page. Your short link counts how many people open it, then sends them to the donation page. Add the channel to the end to see where it worked: ?s=ig (Instagram), tt (TikTok), fb (Facebook), em (email), flyer, qr or text.' }), dc.children[1]);
    dc.appendChild(h('p', {}, [h('a', { class: 'btn', href: info.url, target: '_blank', rel: 'noopener', text: p.name + ' donation page (opens in a new tab)' })]));
    dc.appendChild(qrBlock(info));
    box.appendChild(dc);
    box.appendChild(clicksCard(state.linkId, 'Clicks on your link'));
    box.appendChild(raisedCard(state.raised, p.id, state.camp.plan.goal));
    box.appendChild(h('p', { class: 'small', text: 'You cannot type donation totals. The partner reports them and your teacher adds them, so everyone sees the same numbers. We never show who gave.' }));
    return box;
  }
  function stepReflect() {
    var kit = currentKit(), c = getCls(state.classId);
    var box = h('div', {}, [h('h2', { text: HEADINGS[5] })]);
    var p = points();
    box.appendChild(h('div', { class: 'card' }, [h('div', { class: 'small', text: 'Your points' }), h('div', { class: 'points', text: p.total + ' / 120' }),
      h('p', { class: 'small', text: 'Points and badges reward finishing steps. They are not based on how much money was raised.' })]));
    var ul = h('ul', {});
    p.items.forEach(function (i) { ul.appendChild(h('li', { text: (i[2] ? '✓ ' : '○ ') + i[0] + ' (+' + i[1] + ')' })); });
    box.appendChild(ul);
    var bd = h('div', { class: 'badges' });
    badges().forEach(function (b) {
      bd.appendChild(h('div', { class: 'badge' + (b[2] ? ' on' : '') }, [h('strong', { text: (b[2] ? '🏅 ' : '🔒 ') + b[0] }), h('div', { class: 'small', text: b[2] ? 'Earned!' : b[1] })]));
    });
    box.appendChild(bd);
    var f = h('div', { class: 'card' }, [h('h3', { text: 'Reflection' })]);
    var subj = c && c.subject ? c.subject : kit.name;
    field(f, 'reflect', 'learned', 'What did you learn in ' + subj + ' by doing this campaign?', 'area');
    field(f, 'reflect', 'worked', 'What worked?', 'area');
    if (state.linkId) {
      f.appendChild(h('p', { class: 'small', text: 'Your link clicks so far:' }));
      f.appendChild(clicksBox(state.linkId));
      field(f, 'reflect', 'channel', 'Which channel brought the most clicks? Why do you think it worked?', 'area');
    }
    field(f, 'reflect', 'change', 'What would you change next time?', 'area');
    box.appendChild(f);
    var r = state.camp.reflect, ok = filled(r, ['learned', 'worked', 'change']);
    var msg = h('p', { class: 'msg', 'aria-live': 'polite' });
    box.appendChild(h('div', { class: 'row' }, [h('button', { type: 'button', class: 'green', text: r.done ? 'Update reflection' : 'Finish reflection',
      onclick: function () {
        if (!ok && !filled(state.camp.reflect, ['learned', 'worked', 'change'])) { msg.textContent = 'Answer all three questions first.'; return; }
        state.camp.reflect.done = true; save(); render();
      } })]));
    box.appendChild(msg);
    if (r.done) {
      var s = state.camp.share, pl = state.camp.plan;
      box.appendChild(h('div', { class: 'card sel' }, [
        h('h3', { text: 'Impact summary' }),
        h('p', { text: titleOf() + ' supported ' + ((partnerOf(state.partner) || {}).name || 'our partner') + '.' }),
        pl.jobs ? h('p', { text: 'Jobs: ' + pl.jobs }) : null,
        h('p', { text: 'Shared: ' + (s.where || 'nothing entered') + '. About ' + (s.reach || '0') + ' people saw it.' }),
        state.raised ? h('p', { text: 'Raised through our link: ' + D.money(state.raised.amount) + '. ' + D.reportedBy(state.partner, state.raised) + '.' }) : null,
        h('p', { text: 'What we learned: ' + (r.learned || '—') }),
        h('p', { class: 'small', text: 'Where we shared it and how many people saw it were reported by the students. They have not been independently verified.' })
      ]));
    }
    return box;
  }

  // ---- Save status ----
  var saveState = 'idle';
  var statusEl = document.getElementById('savestatus');
  var STATUS_TEXT2 = {
    idle: 'All changes are saved online.',
    saving: 'Saving…',
    offline: 'Your changes are not saved yet. We could not reach the database. They will save when the connection is back, so keep this page open.',
    error: 'Something stopped your changes from saving. Please tell your teacher.'
  };
  function showStatus() {
    statusEl.textContent = STATUS_TEXT2[saveState];
    statusEl.className = 'notice' + (saveState === 'offline' || saveState === 'error' ? ' warn' : '');
    statusEl.hidden = !(view === 'run' || saveState === 'offline' || saveState === 'error');
  }
  store.onStatus(function (s) { saveState = s; showStatus(); });

  // ---- Getting to a campaign: teacher, class, then campaign ----
  function stopAll() { if (stopList) { stopList(); stopList = null; } }
  async function enter() {
    hash = await store.getTeacherHash();
    if (!hash) { view = 'email'; render(); return; }
    showClasses();
  }
  function showClasses() {
    stopAll(); curClass = null; fid = '';
    if (stopClasses) stopClasses();
    classList = null; classErr = null; view = 'classes';
    stopClasses = store.watchClasses(hash, function (list, err) {
      classErr = err; classList = list ? list.filter(function (c) { return c.archived !== true; }) : null;
      if (list) list.forEach(function (c) { classCache[c.id] = c; });
      if (view === 'classes') render();
    });
    render();
  }
  function chooseClass(c) {
    curClass = c; classCache[c.id] = c;
    if (c.mode === 'class') openShared(c); else showList();
  }
  // "Whole class" mode: one shared campaign that uses the class's own id, created the first time anyone opens it.
  async function openShared(c) {
    stopAll(); view = 'loading'; loadingMsg = 'Opening your class campaign…'; render();
    try {
      var f = await store.loadFundraiser(hash, c.id);
      fid = c.id;
      if (f) { isNew = false; state = fromData(f); }
      else { isNew = true; state = fresh(); }
      state.classId = c.id; view = 'run'; render();
    } catch (e) {
      view = 'classes'; classErr = e; render();
    }
  }
  function showList() {
    stopAll();
    listData = null; listErr = null; view = 'list'; fid = '';
    stopList = store.watchFundraisers(hash, function (list, err) {
      listErr = err;
      listData = list ? list.filter(function (f) { return f.archived !== true; }) : null;
      if (view === 'list') render();
    });
    render();
  }
  // A class link looks like /?t=TEACHERCODE&c=CLASSID. The code is the SHA-256 of the teacher's email, never the email.
  async function fromLink() {
    if (!(await store.applyTeacherLink(location.search))) return false;
    try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    email = store.getTeacherEmail(); hash = await store.getTeacherHash();
    var c = store.getClassId();
    if (!c) { showClasses(); return true; }
    view = 'loading'; loadingMsg = 'Opening your class…'; render();
    try {
      var cls = await store.loadClass(hash, c);
      if (cls && cls.archived !== true) { chooseClass(cls); return true; }
    } catch (e) {}
    showClasses();
    return true;
  }
  function ms(f) { var t = f.updatedAt; return t && t.toMillis ? t.toMillis() : Date.now(); }

  // ---- Home ----
  var JOURNEY = [['🤝', 'Learn the Partner'], ['📚', 'Connect to Our Class'], ['📝', 'Plan the Campaign'], ['🎨', 'Make the Materials'], ['📣', 'Share and Track'], ['🪞', 'Reflect']];
  var homeList = null, homeStop = null, showAllIdeas = false;
  var SKYLINE = '<svg viewBox="0 0 400 260" role="img" aria-label="Illustration: students planning a campaign in front of the Detroit skyline" xmlns="http://www.w3.org/2000/svg">' +
    '<rect width="400" height="260" fill="#99f6e4"/><circle cx="330" cy="50" r="28" fill="#fef3c7"/>' +
    '<g fill="#475569"><rect x="20" y="110" width="40" height="110"/><rect x="65" y="70" width="34" height="150"/><rect x="104" y="100" width="46" height="120"/><rect x="155" y="40" width="30" height="180"/><rect x="190" y="85" width="44" height="135"/><rect x="240" y="60" width="36" height="160"/><rect x="282" y="105" width="48" height="115"/><rect x="335" y="90" width="45" height="130"/></g>' +
    '<g fill="#e2e8f0"><rect x="30" y="125" width="8" height="8"/><rect x="75" y="90" width="8" height="8"/><rect x="165" y="60" width="8" height="8"/><rect x="250" y="80" width="8" height="8"/><rect x="200" y="105" width="8" height="8"/><rect x="345" y="110" width="8" height="8"/></g>' +
    '<rect y="215" width="400" height="45" fill="#115e59"/>' +
    '<rect x="120" y="170" width="160" height="12" rx="4" fill="#fff"/><rect x="135" y="182" width="8" height="38" fill="#fff"/><rect x="257" y="182" width="8" height="38" fill="#fff"/>' +
    '<g><circle cx="150" cy="140" r="14" fill="#fcd9b6"/><rect x="136" y="154" width="28" height="30" rx="10" fill="#0f766e"/>' +
    '<circle cx="200" cy="136" r="14" fill="#c68642"/><rect x="186" y="150" width="28" height="30" rx="10" fill="#2dd4bf"/>' +
    '<circle cx="250" cy="140" r="14" fill="#8d5524"/><rect x="236" y="154" width="28" height="30" rx="10" fill="#334155"/></g>' +
    '<rect x="172" y="158" width="56" height="12" rx="2" fill="#fff" stroke="#115e59"/></svg>';
  // The student's most recently saved campaign (only if a teacher is remembered in this browser).
  function latest() {
    if (!homeList || !homeList.length) return null;
    return homeList.slice().sort(function (a, b) { return ms(b) - ms(a); })[0];
  }
  function creditFor(f) {
    var old = state; state = fromData(f);
    var r = { p: points(), b: badges(), done: stepsDone().filter(Boolean).length, s: state };
    state = old; return r;
  }
  function updateNavPts() {
    var el = document.getElementById('nav-pts'), f = latest();
    if (!f) { el.hidden = true; return; }
    el.hidden = false; el.textContent = '⭐ ' + creditFor(f).p.total + ' points';
  }
  function startHomeWatch() {
    if (homeStop) return;
    store.getTeacherHash().then(function (hh) {
      if (homeStop || !hh) return;
      hash = hh;
      homeStop = store.watchFundraisers(hh, function (list) {
        homeList = list ? list.filter(function (f) { return f.archived !== true; }) : null;
        updateNavPts();
        if (view === 'home') { var y = window.scrollY; render(); window.scrollTo(0, y); }
      });
    });
  }
  function resetHomeWatch() { if (homeStop) { homeStop(); homeStop = null; } homeList = null; updateNavPts(); }
  function partnerArt(p) {
    var c = p.id === 'bwd' ? '#0f766e' : '#134e4a';
    return '<svg viewBox="0 0 300 90" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><rect width="300" height="90" fill="' + c + '"/><circle cx="250" cy="25" r="16" fill="#facc15"/><g fill="#99f6e4"><rect x="20" y="40" width="30" height="50"/><rect x="55" y="25" width="26" height="65"/><rect x="86" y="45" width="34" height="45"/><rect x="125" y="30" width="24" height="60"/></g><text x="170" y="75" fill="#fff" font-size="13" font-family="system-ui" font-weight="700">' + (p.id === 'bwd' ? 'Work & hope' : 'Meals & shelter') + '</text></svg>';
  }
  function exampleCard(key) {
    var k = KIT[key];
    return h('div', { class: 'card idea' }, [h('div', { class: 'ic', 'aria-hidden': 'true', text: k.icon }), h('h3', { text: k.name + ' campaign' }), h('p', { text: k.example }),
      h('div', { class: 'meta' }, [h('span', { text: 'Class requirement: ' + k.make.title })])]);
  }
  function renderHome() {
    startHomeWatch();
    var art = h('div', {}); art.innerHTML = SKYLINE;
    var hero = h('section', { class: 'hero', 'aria-labelledby': 'hero-h' }, [
      h('div', {}, [
        h('span', { class: 'tag', text: 'Detroit students making a difference' }),
        h('h1', { id: 'hero-h', text: 'Big ideas. Real impact.' }),
        h('p', { text: 'Turn what you are learning in class into support for Detroit communities.' }),
        h('p', { text: 'Run a persuasion campaign for Better Way Detroit or Detroit Rescue Mission Ministries as a project in your class. We will guide you through six steps.' }),
        h('button', { type: 'button', class: 'big', text: 'RUN FUNDRAISER', onclick: enter })
      ]),
      h('div', {}, [art, h('p', { class: 'cap', text: 'Illustration of fictional students planning a campaign. They are not real people.' })])
    ]);
    var partners = h('div', { class: 'cards' }, PARTNERS.map(function (p) {
      var pic = h('div', {}); pic.innerHTML = partnerArt(p);
      return h('div', { class: 'card pcard' }, [pic, h('h3', { text: p.name }), h('p', { text: p.text }),
        h('p', {}, [h('a', { class: 'btn', href: '/partners.html#' + (p.id === 'bwd' ? 'better-way-detroit' : 'drmm'), 'aria-label': 'Learn more about ' + p.name, text: 'Learn More' })])]);
    }));
    var journey = h('ol', { class: 'journey2', 'aria-label': 'Six-step campaign journey' }, JOURNEY.map(function (t, i) {
      return h('li', {}, [h('span', { class: 'ic', 'aria-hidden': 'true', text: t[0] }), h('span', { class: 'num', text: String(i + 1) }), h('div', { text: t[1] })]);
    }));
    var shown = showAllIdeas ? EXAMPLES : EXAMPLES.slice(0, 3);
    var ideas = h('div', { class: 'cards three' }, shown.map(exampleCard));
    var viewAll = h('p', {}, [h('button', { type: 'button', 'aria-expanded': showAllIdeas, text: showAllIdeas ? 'Show fewer examples' : 'View All Examples',
      onclick: function () { showAllIdeas = !showAllIdeas; render(); var t = document.getElementById('ideas'); if (t) t.scrollIntoView(); } })]);

    // Dashboard: only real saved information
    var f = latest(), dash, cr = f ? creditFor(f) : null;
    if (f) {
      var s = cr.s, pn = partnerOf(s.partner), c = getCls(s.classId);
      var rows = [['Campaign', f.title || 'Untitled'], ['Class', c ? c.name : (s.classId ? 'Loading…' : 'Not chosen yet')], ['Partner', pn ? pn.name : 'Not chosen yet'],
        ['Goal', s.camp.plan.goal || 'Not set yet'], ['People reached', s.camp.share.reach ? 'About ' + s.camp.share.reach : 'Not reported yet'],
        ['Steps finished', cr.done + ' of 6']];
      var dl = h('dl', {}); rows.forEach(function (r) { dl.appendChild(h('dt', { text: r[0] })); dl.appendChild(h('dd', { text: r[1] })); });
      dash = h('div', { class: 'card dash' }, [dl, raisedCard(s.raised, s.partner, s.camp.plan.goal),
        s.linkId ? clicksCard(s.linkId, 'Clicks on our link') : null,
        h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 6, 'aria-valuenow': cr.done, 'aria-label': 'Steps finished' }, [h('span', { style: 'width:' + Math.round(cr.done / 6 * 100) + '%' })]),
        h('div', { class: 'row' }, [h('button', { type: 'button', class: 'primary', text: 'View Details', onclick: function () { openCampaign(f); } })])]);
    } else {
      dash = h('div', { class: 'card dash' }, [
        h('p', { text: hash || email ? (homeList ? 'You have no campaigns yet. Start one and your progress will show up here.' : 'Loading your campaign…')
          : 'No campaign to show yet. Join your class and start a campaign, and your real progress will show up here.' }),
        h('div', { class: 'row' }, [h('button', { type: 'button', class: 'primary', text: 'View Details', onclick: enter })])]);
    }

    // Points and badges: only what is truly earned
    var bgrid = h('div', { class: 'bgrid' });
    var names = badges().map(function (b) { return [b[0], b[1]]; });
    var ICONS = ['🌱', '📋', '🤝', '🏆'];
    names.forEach(function (b, i) {
      var on = cr && cr.b[i][2];
      bgrid.appendChild(h('div', { class: 'bdg' + (on ? ' on' : '') }, [h('div', { class: 'medal', 'aria-hidden': 'true', text: on ? ICONS[i] : '🔒' }),
        h('strong', { text: b[0] }), h('div', { class: 'small', text: on ? 'Earned!' : b[1] })]));
    });
    var pts = h('div', { class: 'card' }, [h('div', { class: 'small', text: 'Your points' }),
      h('div', { class: 'points', text: (cr ? cr.p.total : 0) + ' / 120' }),
      h('p', { class: 'small', text: cr ? 'Points come from the steps you have finished. They are not based on money raised.' : 'You have not earned any points yet. Finish steps in a campaign to earn them.' })]);

    // Class leaderboard: campaign teams (not individual students) ranked by points
    var board = h('div', { class: 'card' });
    var ranked = (homeList || []).map(function (x) { return { f: x, p: creditFor(x).p.total }; })
      .sort(function (a, b) { return b.p - a.p; }).slice(0, 10);
    if (!ranked.length) board.appendChild(h('p', { text: hash ? 'No campaigns to rank yet. Start one and it will show up here.' : 'Join your class to see the leaderboard.' }));
    else {
      var ol = h('ol', {});
      ranked.forEach(function (r, i) {
        var mine = f && r.f.id === f.id;
        ol.appendChild(h('li', {}, [h('strong', { text: '#' + (i + 1) + ' ' }), (r.f.title || 'Untitled') + ' · ' + r.p + ' points' + (mine ? ' (your latest)' : '')]));
      });
      board.appendChild(ol);
    }
    board.appendChild(h('p', { class: 'small', text: 'Ranks campaign teams for this teacher by points for steps finished, not money raised. It updates by itself when points change. It never shows who is on a team.' }));

    var mission = h('section', { class: 'mission', 'aria-labelledby': 'mission-h' }, [
      h('div', { class: 'txt' }, [h('h2', { id: 'mission-h', text: 'Together, we can build a stronger Detroit.' }),
        h('a', { class: 'btn yellow', href: '/partners.html', text: 'Learn More About Our Mission' })])]);
    var sk = h('div', {}); sk.innerHTML = '<svg viewBox="0 0 400 70" preserveAspectRatio="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><g fill="#134e4a"><rect x="0" y="40" width="30" height="30"/><rect x="34" y="20" width="26" height="50"/><rect x="64" y="35" width="36" height="35"/><rect x="104" y="8" width="24" height="62"/><rect x="132" y="30" width="40" height="40"/><rect x="176" y="15" width="30" height="55"/><rect x="210" y="38" width="36" height="32"/><rect x="250" y="2" width="26" height="68"/><rect x="280" y="28" width="38" height="42"/><rect x="322" y="18" width="30" height="52"/><rect x="356" y="36" width="44" height="34"/></g></svg>';
    mission.appendChild(sk);

    var hp = h('figure', { 'data-photo': 'home' });
    if (window.ImpactPhotos) window.ImpactPhotos.fill(h('div', {}, [hp]));
    return h('div', {}, [hero, hp,
      h('h2', { class: 'section-title', id: 'partners', text: 'Explore Our Partners' }), partners,
      h('h2', { class: 'section-title', text: 'Your campaign journey' }), journey,
      h('h2', { class: 'section-title', id: 'ideas', tabindex: '-1', text: 'Example Campaigns by Subject' }), ideas, viewAll,
      h('p', { class: 'small', text: 'These are only examples. Your teacher sets your class, and your group decides what to make.' }),
      h('h2', { class: 'section-title', id: 'dashboard', tabindex: '-1', text: 'My Campaign Dashboard' }), dash,
      h('h2', { class: 'section-title', text: 'Your Points & Badges' }), pts, bgrid,
      h('h2', { class: 'section-title', text: 'Class Leaderboard' }), board,
      mission
    ]);
  }

  // ---- Teacher email ----
  function renderEmail() {
    var inp = h('input', { id: 'teacher-email', type: 'email', autocomplete: 'off', placeholder: 'Your teacher\'s email', required: true });
    var msg = h('p', { class: 'msg', 'aria-live': 'polite' });
    var form = h('form', { novalidate: true, onsubmit: async function (ev) {
      ev.preventDefault();
      var v = store.normalizeEmail(inp.value);
      if (!store.validEmail(v)) { msg.textContent = 'Please type a full email address, like name@school.org.'; return; }
      msg.textContent = '';
      email = v; store.setTeacherEmail(v);
      hash = await store.hashEmail(v);
      resetHomeWatch();
      showClasses();
    } }, [
      h('label', { for: 'teacher-email', text: 'Your teacher\'s email address' }),
      inp,
      h('p', { class: 'small', text: 'You only type your teacher\'s email. We never ask for yours, and we never save a name or email in the database. Your teacher can also give you a class link, which skips this step.' }),
      h('div', { class: 'row' }, [
        h('button', { type: 'button', text: 'Cancel', onclick: function () { if (hash) showClasses(); else { view = 'home'; render(); } } }),
        h('button', { type: 'submit', class: 'primary', text: 'Continue' })
      ]),
      msg
    ]);
    return h('div', {}, [
      h('h2', { text: 'Who is your teacher?' }),
      h('div', { class: 'notice warn', role: 'note' }, [h('strong', { text: 'Heads up: ' }), 'anyone who knows this teacher email can see and edit these campaigns, so do not put anything private in them.']),
      form
    ]);
  }
  function differentTeacher() {
    return h('button', { type: 'button', text: 'Use a different teacher', onclick: function () {
      stopAll(); if (stopClasses) { stopClasses(); stopClasses = null; }
      store.clearTeacherEmail(); resetHomeWatch(); email = ''; hash = ''; fid = ''; curClass = null; view = 'email'; render();
    } });
  }

  // ---- Class picker ----
  function renderClasses() {
    var box = h('div', {}, [
      h('h2', { text: 'Pick your class' }),
      h('p', { class: 'small', text: 'Anyone who knows your teacher\'s email or class link can see and edit these campaigns. Do not put anything private in them.' }),
      differentTeacher()
    ]);
    if (classErr) {
      box.appendChild(h('div', { class: 'card warn' }, [
        h('p', { text: 'We cannot reach the database right now, so we cannot show the classes. Please try again.' }),
        h('button', { type: 'button', text: 'Try again', onclick: showClasses })]));
    } else if (!classList) {
      box.appendChild(h('p', { text: 'Loading…', 'aria-live': 'polite' }));
    } else if (!classList.length) {
      box.appendChild(h('div', { class: 'card' }, [
        h('p', { text: 'No classes found for this teacher yet. Check the email, or ask your teacher for the class link. You can also start a campaign without a class. The prompts will use general wording.' }),
        h('button', { type: 'button', class: 'primary', text: 'Continue without a class', onclick: showList })]));
    } else {
      classList.forEach(function (c) {
        var kit = kitFor(c.subject);
        box.appendChild(h('div', { class: 'card' }, [
          h('h3', { text: kit.icon + ' ' + (c.name || 'Class') }),
          h('p', { class: 'small', text: (c.subject || 'Subject not set') + (c.unit ? ' · ' + c.unit : '') + ' · ' + modeText(c) }),
          c.focus ? h('p', { text: c.focus }) : null,
          h('button', { type: 'button', class: 'primary', text: 'Choose this class', 'aria-label': 'Choose ' + (c.name || 'this class'), onclick: function () { chooseClass(c); } })
        ]));
      });
    }
    return box;
  }

  function archive(f) {
    if (!confirm('Remove "' + (f.title || 'this campaign') + '" from the list? Nothing is deleted, it is just hidden.')) return;
    store.saveFundraiser(hash, f.id, { archived: true });
    listData = listData.filter(function (x) { return x.id !== f.id; });
    render();
  }
  function openCampaign(f) {
    stopAll();
    fid = f.id; isNew = false; state = fromData(f); view = 'run'; render();
  }
  function campaignCard(f) {
    var p = partnerOf(f.partner), s = fromData(f);
    return h('div', { class: 'card' }, [
      h('h3', { text: f.title || 'Untitled campaign' }),
      h('p', { class: 'small', text: (p ? p.name : 'No partner yet') + ' · Step ' + (s.step + 1) + ' of 6' }),
      h('div', { class: 'row' }, [
        h('button', { type: 'button', class: 'primary', text: 'Continue', 'aria-label': 'Continue ' + (f.title || 'this campaign'), onclick: function () { openCampaign(f); } }),
        h('button', { type: 'button', text: 'Remove from list', 'aria-label': 'Remove ' + (f.title || 'this campaign') + ' from the list', onclick: function () { archive(f); } })
      ])
    ]);
  }
  function renderList() {
    var box = h('div', {}, [
      h('h2', { text: curClass ? 'Campaigns in ' + (curClass.name || 'your class') : 'Your campaigns' }),
      h('p', { class: 'small', text: 'Anyone who knows this teacher\'s email or class link can see and edit these campaigns.' }),
      h('div', { class: 'row' }, [h('button', { type: 'button', text: 'Choose a different class', onclick: showClasses }), differentTeacher()])
    ]);
    if (curClass) box.appendChild(classBannerFor(curClass));
    if (legacy) {
      box.appendChild(h('div', { class: 'card sel' }, [
        h('h3', { text: 'Progress found in this browser' }),
        h('p', { text: 'This browser has fundraiser progress saved from before. Do you want to move it into a campaign?' }),
        h('div', { class: 'row' }, [
          h('button', { type: 'button', class: 'primary', text: 'Yes, move it', onclick: migrate }),
          h('button', { type: 'button', text: 'No thanks', onclick: declineMigrate })
        ])
      ]));
    }
    if (listErr) {
      box.appendChild(h('div', { class: 'card warn' }, [
        h('p', { text: 'We cannot reach the database right now, so we cannot show the saved campaigns. You can still start a new one. It will save when the connection is back.' }),
        h('button', { type: 'button', text: 'Try again', onclick: showList })
      ]));
    } else if (!listData) {
      box.appendChild(h('p', { text: 'Loading…', 'aria-live': 'polite' }));
    } else {
      var sorted = listData.slice().sort(function (a, b) { return ms(b) - ms(a); });
      var mine = curClass ? sorted.filter(function (f) { return f.classId === curClass.id; }) : sorted;
      var older = curClass ? sorted.filter(function (f) { return !f.classId; }) : [];
      if (!mine.length) box.appendChild(h('p', { text: 'No campaigns yet' + (curClass ? ' in this class' : '') + '. Start the first one!' }));
      mine.forEach(function (f) { box.appendChild(campaignCard(f)); });
      if (older.length) {
        box.appendChild(h('h3', { text: 'Earlier fundraisers (no class chosen yet)' }));
        older.forEach(function (f) { box.appendChild(campaignCard(f)); });
      }
    }
    box.appendChild(h('button', { type: 'button', class: 'big', text: 'START A NEW CAMPAIGN', onclick: function () {
      stopAll();
      fid = store.newId(); isNew = true; state = fresh(); state.classId = curClass ? curClass.id : ''; view = 'run'; render();
    } }));
    return box;
  }
  function classBannerFor(c) {
    var save0 = state.classId; state.classId = c.id; classCache[c.id] = c;
    var el = classBanner(); state.classId = save0; return el;
  }
  // While a campaign is open, listen for the teacher's decision so the page updates and never overwrites it.
  var docStop = null, docFor = '';
  function watchDoc() {
    if (docFor === fid) return;
    if (docStop) docStop();
    docFor = fid;
    docStop = store.watchFundraiser(hash, fid, function (d) {
      if (!d || view !== 'run') return;
      var n = fromData(d);
      var changed = n.approval !== state.approval || JSON.stringify(n.feedback) !== JSON.stringify(state.feedback) ||
        n.link !== state.link || JSON.stringify(n.raised) !== JSON.stringify(state.raised);
      if (n.classId) state.classId = n.classId;
      if (changed) {
        state.approval = n.approval; state.approved = n.approved; state.feedback = n.feedback; state.link = n.link; state.raised = n.raised;
        if (!state.approved) state.camp.ready = false;
        var a = document.activeElement;
        if (!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && app.contains(a))) render();
      }
    });
  }
  // The Tools menu: one button in the top row that opens links to the extra tools.
  function toolsMenu() {
    var open = false;
    var btn = h('button', { type: 'button', text: 'Tools ▾', 'aria-expanded': 'false', 'aria-controls': 'tools-menu', 'aria-haspopup': 'true' });
    var list = h('div', { id: 'tools-menu', class: 'tools-list', hidden: 'hidden' });
    var wrap = h('div', { class: 'tools-wrap' }, [btn, list]);
    function setOpen(v, refocus) {
      open = v;
      btn.setAttribute('aria-expanded', v ? 'true' : 'false');
      if (v) list.removeAttribute('hidden'); else list.setAttribute('hidden', 'hidden');
      if (v) { document.addEventListener('click', outside, true); document.addEventListener('keydown', esc, true); }
      else { document.removeEventListener('click', outside, true); document.removeEventListener('keydown', esc, true); if (refocus) btn.focus(); }
    }
    function outside(e) { if (!wrap.contains(e.target)) setOpen(false); }
    function esc(e) { if (e.key === 'Escape') setOpen(false, true); }
    function item(label, fn) { return h('button', { type: 'button', class: 'tools-item', text: label, onclick: function () { setOpen(false); fn(); } }); }
    list.appendChild(item('Campaign design board', function () {
      store.whenSaved(1500).then(function () { location.href = '/vision.html?f=' + encodeURIComponent(fid); });
    }));
    list.appendChild(item('Promotion Center', function () { location.href = promoHref(); }));
    list.appendChild(item('Our link and QR code', function () {
      go(4);
      var t = document.getElementById('link-section');
      if (t) { t.scrollIntoView(); t.focus(); }
    }));
    list.appendChild(item('Learning Center (extra practice)', function () {
      store.whenSaved(1500).then(function () { location.href = '/learning.html?f=' + encodeURIComponent(fid); });
    }));
    btn.addEventListener('click', function () { setOpen(!open); });
    return wrap;
  }
  function renderRun() {
    watchDoc();
    var shared = curClass && curClass.mode === 'class';
    var box = h('div', {}, [
      h('div', { class: 'row' }, [h('button', { type: 'button', text: shared ? '← Classes' : '← My campaigns', onclick: function () { if (shared) showClasses(); else showList(); } })]),
      classBanner(),
      stepper()
    ]);
    if (shared) box.insertBefore(h('p', { class: 'notice', text: 'This is the one campaign for the whole class. Everyone who opens this class link works on the same campaign.' }), box.children[2]);
    box.children[0].appendChild(toolsMenu());
    box.appendChild(([stepPartner, stepConnect, stepPlan, stepMake, stepShare, stepReflect])[state.step]());
    box.appendChild(nav());
    return box;
  }
  function renderLoading() {
    return h('div', { class: 'card', role: 'status', 'aria-live': 'polite' }, [h('p', { text: loadingMsg || 'Loading…' })]);
  }

  function render() {
    app.innerHTML = '';
    app.setAttribute('tabindex', '-1');
    if (view !== 'run' && docStop) { docStop(); docStop = null; docFor = ''; }
    showStatus();
    app.appendChild({ home: renderHome, email: renderEmail, classes: renderClasses, list: renderList, run: renderRun, loading: renderLoading }[view]());
    ensureLink();
  }
  function goHome(e, hashId) {
    if (e) e.preventDefault();
    stopAll(); view = 'home'; render();
    if (hashId) { var t = document.getElementById(hashId); if (t) { t.scrollIntoView(); t.focus(); } }
    else window.scrollTo(0, 0);
  }
  ['nav-home', 'nav-home2'].forEach(function (id) { document.getElementById(id).addEventListener('click', function (e) { goHome(e); }); });
  document.getElementById('nav-ideas').addEventListener('click', function (e) { goHome(e, 'ideas'); });
  document.getElementById('nav-dash').addEventListener('click', function (e) { goHome(e, 'dashboard'); });

  fromLink().then(function (opened) {
    if (opened) return;
    render();
    if (location.hash === '#dashboard') { var t1 = document.getElementById('dashboard'); if (t1) t1.scrollIntoView(); }
    if (location.hash === '#ideas') { var t0 = document.getElementById('ideas'); if (t0) t0.scrollIntoView(); }
  });
})();
