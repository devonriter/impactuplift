// Saves fundraisers to Cloud Firestore. Nobody signs in: the teacher's email is the key.
// The email is trimmed, lowercased and turned into a SHA-256 code. Only that code is used
// in the database path (teachers/{code}/fundraisers/{id}). The email itself is never saved
// in the database; this browser only remembers it in local storage so students don't retype it.
//
// If the database can't be reached, changes wait in a queue (and in Firestore's own offline
// storage) and are saved when the connection comes back.

var SDK = 'https://www.gstatic.com/firebasejs/11.0.2/';
var EMAIL_KEY = 'fundraiserHub.teacherEmail.v1';
var CONFIG_KEY = 'fundraiserHub.firebaseConfig.v1';
var HASH_KEY = 'fundraiserHub.teacherHash.v1';   // set when a student opens a class link (no email typed)
var CLASS_KEY = 'fundraiserHub.classId.v1';

// ---- Teacher email (kept in this browser only) ----
export function getTeacherEmail() {
  try { return localStorage.getItem(EMAIL_KEY) || ''; } catch (e) { return ''; }
}
export function setTeacherEmail(email) {
  try { localStorage.setItem(EMAIL_KEY, email); localStorage.removeItem(HASH_KEY); } catch (e) {}
}
export function clearTeacherEmail() {
  try { localStorage.removeItem(EMAIL_KEY); localStorage.removeItem(HASH_KEY); localStorage.removeItem(CLASS_KEY); } catch (e) {}
}
export function getClassId() {
  try { return localStorage.getItem(CLASS_KEY) || ''; } catch (e) { return ''; }
}
export function setClassId(id) {
  try { if (id) localStorage.setItem(CLASS_KEY, id); else localStorage.removeItem(CLASS_KEY); } catch (e) {}
}
// True when this browser knows a teacher, from a typed email or from a class link.
export function hasTeacher() {
  var h = ''; try { h = localStorage.getItem(HASH_KEY) || ''; } catch (e) {}
  return !!(getTeacherEmail() || h);
}
// The teacher's 64-character code: from the email if there is one, otherwise from a class link.
export async function getTeacherHash() {
  var em = getTeacherEmail();
  if (em) return hashEmail(em);
  try { return localStorage.getItem(HASH_KEY) || ''; } catch (e) { return ''; }
}
// Class links look like /?t=<64 hex>&c=<classId>. Opening one remembers the teacher and class in this browser.
// Returns true if the page address held a valid link.
export async function applyTeacherLink(search) {
  var q = new URLSearchParams(search || '');
  var t = (q.get('t') || '').toLowerCase(), c = q.get('c') || '';
  if (!/^[0-9a-f]{64}$/.test(t)) return false;
  try {
    var em = getTeacherEmail();
    if (!em || (await hashEmail(em)) !== t) { localStorage.removeItem(EMAIL_KEY); localStorage.setItem(HASH_KEY, t); }
    else localStorage.removeItem(HASH_KEY);
  } catch (e) { return false; }
  setClassId(/^[A-Za-z0-9_-]{6,40}$/.test(c) ? c : '');
  return true;
}
export function normalizeEmail(email) { return String(email || '').trim().toLowerCase(); }
export function validEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }

// 64-character lowercase hex SHA-256 of the normalized email.
export async function hashEmail(email) {
  var bytes = new TextEncoder().encode(normalizeEmail(email));
  var buf = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}

// A 20-letter-and-number id, like Firestore's own auto-ids.
export function newId() {
  var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  var bytes = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(bytes).map(function (b) { return chars[b % chars.length]; }).join('');
}

// ---- Connecting to Firestore (loaded only when needed) ----
var dbPromise = null;
function getDb() {
  if (!dbPromise) {
    dbPromise = (async function () {
      var cfg;
      try {
        var r = await fetch('/__/firebase/init.json', { cache: 'no-store' });
        if (!r.ok) throw new Error('No Firebase config');
        cfg = await r.json();
        try { localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg)); } catch (e) {}
      } catch (e) {
        try { cfg = JSON.parse(localStorage.getItem(CONFIG_KEY)); } catch (e2) {}
        if (!cfg) throw e;
      }
      var mods = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-firestore.js')]);
      var fs = mods[1];
      var app = mods[0].initializeApp(cfg);
      var db;
      try {
        db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
      } catch (e) {
        db = fs.getFirestore(app);
      }
      return { db: db, fs: fs };
    })().catch(function (e) { dbPromise = null; throw e; });
  }
  return dbPromise;
}

// ---- Reading ----
// Calls cb(list, null) now and whenever the list changes, or cb(null, error). Returns a stop function.
export function watchFundraisers(hash, cb) {
  var stopped = false, off = null;
  getDb().then(function (c) {
    if (stopped) return;
    off = c.fs.onSnapshot(c.fs.collection(c.db, 'teachers', hash, 'fundraisers'),
      function (snap) { if (!stopped) cb(snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); }), null); },
      function (err) { if (!stopped) cb(null, err); });
  }).catch(function (err) { if (!stopped) cb(null, err); });
  return function () { stopped = true; if (off) off(); };
}
// Same idea for one fundraiser (the student page uses it to hear the teacher's decision).
export function watchFundraiser(hash, id, cb) {
  var stopped = false, off = null;
  getDb().then(function (c) {
    if (stopped) return;
    off = c.fs.onSnapshot(c.fs.doc(c.db, 'teachers', hash, 'fundraisers', id),
      function (snap) { if (!stopped) cb(snap.exists() ? Object.assign({ id: snap.id }, snap.data()) : null, null); },
      function (err) { if (!stopped) cb(null, err); });
  }).catch(function (err) { if (!stopped) cb(null, err); });
  return function () { stopped = true; if (off) off(); };
}
export function watchClasses(hash, cb) {
  var stopped = false, off = null;
  getDb().then(function (c) {
    if (stopped) return;
    off = c.fs.onSnapshot(c.fs.collection(c.db, 'teachers', hash, 'classes'),
      function (snap) { if (!stopped) cb(snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); }), null); },
      function (err) { if (!stopped) cb(null, err); });
  }).catch(function (err) { if (!stopped) cb(null, err); });
  return function () { stopped = true; if (off) off(); };
}
export async function loadClass(hash, id) {
  var c = await getDb();
  var snap = await c.fs.getDoc(c.fs.doc(c.db, 'teachers', hash, 'classes', id));
  return snap.exists() ? Object.assign({ id: snap.id }, snap.data()) : null;
}
export async function loadFundraiser(hash, id) {
  var c = await getDb();
  var snap = await c.fs.getDoc(c.fs.doc(c.db, 'teachers', hash, 'fundraisers', id));
  return snap.exists() ? Object.assign({ id: snap.id }, snap.data()) : null;
}

// ---- Click-counting links (links/{linkId}) ----
var CLICK_KEYS = ['total', 'ig', 'tt', 'fb', 'em', 'flyer', 'qr', 'text', 'other'];
var ID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
function randomLinkId() {
  var bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes).map(function (b) { return ID_CHARS[b % ID_CHARS.length]; }).join('');
}
// A "whole class" campaign is shared by many students, so its link id comes from the campaign itself
// (the same every time). That way everyone ends up with the one link instead of making several.
async function fixedLinkId(hash, fid) {
  var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('link:' + hash + ':' + fid));
  return Array.from(new Uint8Array(buf).slice(0, 8)).map(function (b) { return ID_CHARS[b % ID_CHARS.length]; }).join('');
}
// Makes the link record for a campaign and returns its id. The record holds only the teacher code,
// the campaign id and click counts. Nothing about the people who click.
export async function createLink(hash, fid, shared) {
  var c = await getDb(), fs = c.fs;
  for (var tries = 0; tries < 4; tries++) {
    var id = shared ? await fixedLinkId(hash, fid) : randomLinkId();
    var zero = {}; CLICK_KEYS.forEach(function (k) { zero[k] = 0; });
    try {
      await fs.setDoc(fs.doc(c.db, 'links', id), { t: hash, f: fid, clicks: zero, createdAt: fs.serverTimestamp(), updatedAt: fs.serverTimestamp() });
      return id;
    } catch (err) {
      if (!(err && err.code === 'permission-denied')) throw err;
      // The id may already exist. For a shared campaign that is the link we want.
      if (shared) {
        var rec = await loadLink(id);
        if (rec && rec.t === hash && rec.f === fid) return id;
        throw err;
      }
    }
  }
  throw new Error('Could not make a link');
}
export async function loadLink(id) {
  var c = await getDb();
  var snap = await c.fs.getDoc(c.fs.doc(c.db, 'links', id));
  return snap.exists() ? snap.data() : null;
}
// Calls cb(record or null, null) now and whenever the clicks change. Returns a stop function.
export function watchLink(id, cb) {
  var stopped = false, off = null;
  getDb().then(function (c) {
    if (stopped) return;
    off = c.fs.onSnapshot(c.fs.doc(c.db, 'links', id),
      function (snap) { if (!stopped) cb(snap.exists() ? snap.data() : null, null); },
      function (err) { if (!stopped) cb(null, err); });
  }).catch(function (err) { if (!stopped) cb(null, err); });
  return function () { stopped = true; if (off) off(); };
}
// Adds one click to the total and to one channel. Nothing else is saved.
export async function addClick(id, channel) {
  var c = await getDb(), fs = c.fs;
  var key = CLICK_KEYS.indexOf(channel) > 0 ? channel : 'other';
  var data = { updatedAt: fs.serverTimestamp(), 'clicks.total': fs.increment(1) };
  data['clicks.' + key] = fs.increment(1);
  await fs.updateDoc(fs.doc(c.db, 'links', id), data);
}

// ---- Writing (queued, so a lost connection never loses changes) ----
var queue = new Map();      // "hash/collection/id" -> { fields, create }
var inflight = 0;
var failing = false;        // last attempt could not reach the database
var fatal = false;          // the database refused the data
var timer = null, retryTimer = null;
var listeners = [];

function status() {
  if (fatal) return 'error';
  if (queue.size || inflight) return (failing || navigator.onLine === false) ? 'offline' : 'saving';
  return 'idle';
}
function update() { var s = status(); listeners.forEach(function (fn) { fn(s); }); }
// fn gets 'idle' (all saved), 'saving', 'offline' (not saved yet, will save later) or 'error'.
export function onStatus(fn) { listeners.push(fn); fn(status()); }

// Waits (up to ms) until everything is saved. Used before leaving a page.
export function whenSaved(ms) {
  flush();
  return new Promise(function (resolve) {
    if (status() === 'idle') return resolve();
    var done = false;
    function finish() { if (!done) { done = true; resolve(); } }
    onStatus(function (s) { if (s === 'idle') finish(); });
    setTimeout(finish, ms);
  });
}

export function saveFundraiser(hash, id, fields, opts) { queueSave(hash, 'fundraisers', id, fields, opts); }
// Classes are saved the same way (nothing is ever deleted: set archived: true).
export function saveClass(hash, id, fields, opts) { queueSave(hash, 'classes', id, fields, opts); }
function queueSave(hash, col, id, fields, opts) {
  var k = hash + '/' + col + '/' + id;
  var e = queue.get(k) || { fields: {}, create: false };
  Object.assign(e.fields, fields);
  if (opts && opts.create) e.create = true;
  queue.set(k, e);
  clearTimeout(timer);
  timer = setTimeout(flush, 500);
  update();
}

function requeue(k, e) {
  var cur = queue.get(k);
  if (cur) { cur.fields = Object.assign({}, e.fields, cur.fields); cur.create = cur.create || e.create; }
  else queue.set(k, e);
}
function retrySoon() { clearTimeout(retryTimer); retryTimer = setTimeout(flush, 10000); }

export async function flush() {
  clearTimeout(timer); clearTimeout(retryTimer);
  if (!queue.size) return;
  var batch = Array.from(queue); queue.clear();
  inflight += batch.length; update();
  var c;
  try { c = await getDb(); }
  catch (err) {
    batch.forEach(function (b) { requeue(b[0], b[1]); });
    inflight -= batch.length; failing = true; retrySoon(); update();
    return;
  }
  await Promise.all(batch.map(async function (b) {
    var parts = b[0].split('/'), e = b[1];
    var data = Object.assign({}, e.fields, { updatedAt: c.fs.serverTimestamp() });
    if (e.create) data.createdAt = c.fs.serverTimestamp();
    try {
      await c.fs.setDoc(c.fs.doc(c.db, 'teachers', parts[0], parts[1], parts[2]), data, { merge: true });
      failing = false;
    } catch (err) {
      if (err && (err.code === 'permission-denied' || err.code === 'invalid-argument')) { fatal = true; console.error(err); }
      else { requeue(b[0], e); failing = true; retrySoon(); }
    } finally { inflight--; update(); }
  }));
}

window.addEventListener('online', function () { flush(); update(); });
window.addEventListener('offline', update);
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });
window.addEventListener('beforeunload', function (ev) {
  if (status() === 'offline') { ev.preventDefault(); ev.returnValue = ''; }
});
