// Saves fundraisers to Cloud Firestore. Nobody signs in: the teacher's email is the key.
// The email is trimmed, lowercased and turned into a SHA-256 code. Only that code is used
// in the database path (teachers/{code}/fundraisers/{id}). The email itself is never saved
// in the database; this browser only remembers it in local storage so students don't retype it.
//
// If the database can't be reached, changes wait in a queue (and in Firestore's own offline
// storage) and are saved when the connection comes back.

var SDK = 'https://www.gstatic.com/firebasejs/11.0.2/';
var EMAIL_KEY = 'fundraiserHub.teacherEmail.v1';
var HASH_KEY = 'fundraiserHub.teacherHash.v1';
var CONFIG_KEY = 'fundraiserHub.firebaseConfig.v1';

// ---- Teacher email (kept in this browser only) ----
export function getTeacherEmail() {
  try { return localStorage.getItem(EMAIL_KEY) || ''; } catch (e) { return ''; }
}
export function setTeacherEmail(email) {
  try { localStorage.setItem(EMAIL_KEY, email); } catch (e) {}
}
export function clearTeacherEmail() {
  try { localStorage.removeItem(EMAIL_KEY); localStorage.removeItem(HASH_KEY); } catch (e) {}
}
// A class link carries only the teacher's code (the SHA-256 hex), never the email.
export function getTeacherHash() {
  try { var h = localStorage.getItem(HASH_KEY) || ''; return /^[0-9a-f]{64}$/.test(h) ? h : ''; } catch (e) { return ''; }
}
export function setTeacherHash(h) {
  try { localStorage.setItem(HASH_KEY, h); } catch (e) {}
}
export function normalizeEmail(email) { return String(email || '').trim().toLowerCase(); }
export function validEmail(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email); }

// 64-character lowercase hex SHA-256 of the normalized email.
export async function hashEmail(email) {
  var bytes = new TextEncoder().encode(normalizeEmail(email));
  var buf = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(buf)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}

// The teacher's code for this browser: from a class link, or from the remembered email. '' if neither.
export async function currentHash() {
  var h = getTeacherHash();
  if (h) return h;
  var e = getTeacherEmail();
  if (!e) return '';
  h = await hashEmail(e); setTeacherHash(h);
  return h;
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
export async function loadFundraiser(hash, id) {
  var c = await getDb();
  var snap = await c.fs.getDoc(c.fs.doc(c.db, 'teachers', hash, 'fundraisers', id));
  return snap.exists() ? Object.assign({ id: snap.id }, snap.data()) : null;
}

// Classes sit beside the fundraisers at teachers/{hash}/classes/{classId}. Students only read them.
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

// ---- Writing (queued, so a lost connection never loses changes) ----
var queue = new Map();      // "hash/id" -> { fields, create }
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

export function saveFundraiser(hash, id, fields, opts) {
  var k = hash + '/' + id;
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
      await c.fs.setDoc(c.fs.doc(c.db, 'teachers', parts[0], 'fundraisers', parts[1]), data, { merge: true });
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
