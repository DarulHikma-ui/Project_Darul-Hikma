/* প্রজেক্ট রিভাইভিং দারুল হিকমা — লগইন ও পড়ার অগ্রগতি
   Firebase Auth (Email/Password + Google) + Cloud Firestore.
   If firebase-config.js still has placeholder values, login is
   disabled gracefully and progress is kept in localStorage only. */
(function () {
  'use strict';

  /* Base path of the site root, derived from this script's URL,
     so links work from /, /books/<slug>/ and reader.html alike. */
  var scriptEl = document.currentScript;
  var BASE = '';
  if (scriptEl && scriptEl.src) {
    BASE = scriptEl.src.replace(/assets\/js\/auth\.js.*$/, '');
  }

  var CONFIGURED = !!window.DH_FIREBASE_READY;
  var LOCAL_KEY = 'dh-progress';
  var user = null;
  var auth = null, db = null;
  var listeners = [];
  var resolveReady;
  var readyPromise = new Promise(function (res) { resolveReady = res; });
  var readyDone = false;
  function markReady() {
    if (!readyDone) { readyDone = true; resolveReady(user); }
  }
  /* Never block the reader for long if Firebase is slow. */
  setTimeout(markReady, 4000);

  function bn(n) {
    return String(n).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; });
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- localStorage progress ---------- */
  function localAll() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function localSave(slug, data) {
    try {
      var all = localAll(); all[slug] = data;
      localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
    } catch (e) {}
  }

  /* ---------- Firestore progress ---------- */
  function fsDoc(slug) {
    return db.collection('users').doc(user.uid).collection('progress').doc(slug);
  }
  function saveProgress(slug, data) {
    if (!slug || !data || !data.cfi) return;
    data.updatedAt = Date.now();
    localSave(slug, data);
    if (CONFIGURED && user && db) {
      fsDoc(slug).set({
        cfi: data.cfi,
        percent: data.percent || 0,
        title: data.title || '',
        updatedAt: data.updatedAt
      }, { merge: true }).catch(function () {});
    }
  }
  function getProgress(slug) {
    return readyPromise.then(function () {
      var local = localAll()[slug] || null;
      if (!(CONFIGURED && user && db)) return local;
      return fsDoc(slug).get().then(function (snap) {
        if (snap.exists) {
          var d = snap.data();
          if (!local || (d.updatedAt || 0) >= (local.updatedAt || 0)) return d;
        }
        return local;
      }).catch(function () { return local; });
    });
  }
  function getAllProgress() {
    return readyPromise.then(function () {
      var local = localAll();
      if (!(CONFIGURED && user && db)) return local;
      return db.collection('users').doc(user.uid).collection('progress').get()
        .then(function (qs) {
          var merged = {};
          Object.keys(local).forEach(function (k) { merged[k] = local[k]; });
          qs.forEach(function (doc) {
            var d = doc.data(), l = merged[doc.id];
            if (!l || (d.updatedAt || 0) >= (l.updatedAt || 0)) merged[doc.id] = d;
          });
          return merged;
        }).catch(function () { return local; });
    });
  }

  /* ---------- Header UI + modal ---------- */
  function injectUI() {
    var nav = document.querySelector('header .bar nav');
    if (nav && !document.getElementById('dhAuthArea')) {
      var span = document.createElement('span');
      span.id = 'dhAuthArea';
      span.className = 'dh-auth-area';
      var themeBtn = document.getElementById('themeBtn');
      if (themeBtn) nav.insertBefore(span, themeBtn); else nav.appendChild(span);
    }
    if (!document.getElementById('dhAuthModal')) {
      var modal = document.createElement('div');
      modal.id = 'dhAuthModal';
      modal.className = 'dh-modal';
      modal.hidden = true;
      modal.innerHTML =
        '<div class="dh-modal-box" role="dialog" aria-modal="true" aria-label="লগইন">' +
          '<button class="dh-modal-close" id="dhAuthClose" aria-label="বন্ধ করুন">×</button>' +
          '<h2 id="dhAuthTitle">লগইন করুন</h2>' +
          '<div id="dhAuthBody"></div>' +
        '</div>';
      document.body.appendChild(modal);
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeModal();
      });
      document.getElementById('dhAuthClose').addEventListener('click', closeModal);
    }
    renderHeader();
  }

  function renderHeader() {
    var area = document.getElementById('dhAuthArea');
    if (!area) return;
    if (user) {
      var name = user.displayName || user.email || 'পাঠক';
      area.innerHTML =
        (user.photoURL ? '<img class="dh-avatar" src="' + esc(user.photoURL) + '" alt="">' : '') +
        '<span class="dh-user-name">' + esc(name) + '</span>' +
        '<button class="toggle" id="dhSignOut">লগআউট</button>';
      document.getElementById('dhSignOut').addEventListener('click', function () {
        if (auth) auth.signOut();
      });
    } else {
      area.innerHTML = '<button class="toggle dh-login-btn" id="dhLoginBtn">লগইন করুন</button>';
      document.getElementById('dhLoginBtn').addEventListener('click', openModal);
    }
  }

  function closeModal() {
    var m = document.getElementById('dhAuthModal');
    if (m) m.hidden = true;
  }
  function openModal() {
    injectUI();
    var m = document.getElementById('dhAuthModal');
    var body = document.getElementById('dhAuthBody');
    document.getElementById('dhAuthTitle').textContent = 'লগইন করুন';
    if (!CONFIGURED) {
      body.innerHTML =
        '<p class="dh-note">লগইন সুবিধা এখনো সেটআপ করা হচ্ছে — শীঘ্রই ইমেইল বা Google দিয়ে লগইন করে ' +
        'আপনার পড়ার অগ্রগতি সব ডিভাইসে সংরক্ষণ করতে পারবেন।</p>' +
        '<p class="dh-note">আপাতত আপনার পড়ার অগ্রগতি এই ব্রাউজারেই সংরক্ষিত হচ্ছে।</p>';
      m.hidden = false;
      return;
    }
    body.innerHTML =
      '<button class="btn dh-google" id="dhGoogleBtn">Google দিয়ে লগইন</button>' +
      '<div class="dh-or"><span>অথবা</span></div>' +
      '<label class="dh-label">ইমেইল' +
        '<input type="email" id="dhEmail" autocomplete="email" placeholder="you@example.com"></label>' +
      '<label class="dh-label">পাসওয়ার্ড' +
        '<input type="password" id="dhPassword" autocomplete="current-password" placeholder="••••••••"></label>' +
      '<p class="dh-error" id="dhAuthError" hidden></p>' +
      '<button class="btn dh-submit" id="dhSubmitBtn">লগইন করুন</button>' +
      '<p class="dh-switch">অ্যাকাউন্ট নেই? <a href="#" id="dhSwitchMode">অ্যাকাউন্ট খুলুন</a></p>';
    m.hidden = false;

    var mode = 'login';
    var errEl = document.getElementById('dhAuthError');
    function showError(msg) { errEl.textContent = msg; errEl.hidden = false; }
    function errText(e) {
      var code = (e && e.code) || '';
      if (code === 'auth/invalid-email') return 'ইমেইল ঠিকানাটি সঠিক নয়।';
      if (code === 'auth/user-not-found' || code === 'auth/wrong-password' ||
          code === 'auth/invalid-credential') return 'ইমেইল বা পাসওয়ার্ড ভুল।';
      if (code === 'auth/email-already-in-use') return 'এই ইমেইলে ইতিমধ্যে অ্যাকাউন্ট আছে — লগইন করুন।';
      if (code === 'auth/weak-password') return 'পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।';
      if (code === 'auth/popup-closed-by-user') return 'Google লগইন বাতিল করা হয়েছে।';
      if (code === 'auth/network-request-failed') return 'ইন্টারনেট সংযোগে সমস্যা হচ্ছে।';
      return 'কিছু একটা ভুল হয়েছে, আবার চেষ্টা করুন।';
    }
    document.getElementById('dhGoogleBtn').addEventListener('click', function () {
      var provider = new firebase.auth.GoogleAuthProvider();
      auth.signInWithPopup(provider).then(closeModal)
        .catch(function (e) { showError(errText(e)); });
    });
    document.getElementById('dhSwitchMode').addEventListener('click', function (e) {
      e.preventDefault();
      mode = (mode === 'login') ? 'signup' : 'login';
      document.getElementById('dhAuthTitle').textContent =
        mode === 'signup' ? 'অ্যাকাউন্ট খুলুন' : 'লগইন করুন';
      document.getElementById('dhSubmitBtn').textContent =
        mode === 'signup' ? 'অ্যাকাউন্ট খুলুন' : 'লগইন করুন';
      e.target.textContent = mode === 'signup' ? 'লগইন করুন' : 'অ্যাকাউন্ট খুলুন';
      e.target.parentNode.firstChild.textContent =
        mode === 'signup' ? 'ইতিমধ্যে অ্যাকাউন্ট আছে? ' : 'অ্যাকাউন্ট নেই? ';
      errEl.hidden = true;
    });
    document.getElementById('dhSubmitBtn').addEventListener('click', function () {
      var email = document.getElementById('dhEmail').value.trim();
      var pass = document.getElementById('dhPassword').value;
      if (!email || !pass) { showError('ইমেইল ও পাসওয়ার্ড দিন।'); return; }
      var p = mode === 'signup'
        ? auth.createUserWithEmailAndPassword(email, pass)
        : auth.signInWithEmailAndPassword(email, pass);
      p.then(closeModal).catch(function (e) { showError(errText(e)); });
    });
  }

  function notify() {
    renderHeader();
    listeners.forEach(function (fn) { try { fn(user); } catch (e) {} });
    renderContinue();
    renderBookProgress();
  }

  /* ---------- Homepage: আমার পড়া ---------- */
  function renderContinue() {
    var section = document.getElementById('dhContinue');
    if (!section) return;
    getAllProgress().then(function (progress) {
      var slugs = Object.keys(progress || {}).filter(function (s) {
        return progress[s] && progress[s].cfi;
      }).sort(function (a, b) {
        return (progress[b].updatedAt || 0) - (progress[a].updatedAt || 0);
      });
      if (!slugs.length) { section.hidden = true; section.innerHTML = ''; return; }
      fetch(BASE + 'search.json').then(function (r) { return r.json(); })
        .then(function (books) {
          var byId = {};
          books.forEach(function (b) { byId[b.book_id] = b; });
          var cards = slugs.filter(function (s) { return byId[s]; }).map(function (s) {
            var b = byId[s], p = progress[s];
            var pct = Math.max(0, Math.min(100, Math.round(p.percent || 0)));
            return '<article class="card dh-continue-card">' +
              '<a href="' + BASE + 'reader.html?file=' + encodeURIComponent(s + '.epub') +
                '&title=' + encodeURIComponent(b.title) + '">' +
                '<img loading="lazy" src="' + BASE + esc(b.cover) + '" alt="' + esc(b.title) + '"></a>' +
              '<div class="body"><h3><a href="' + BASE + esc(b.url) + '">' + esc(b.title) + '</a></h3>' +
              '<div class="dh-progress"><div class="dh-progress-bar" style="width:' + pct + '%"></div></div>' +
              '<div class="meta">' + bn(pct) + '% পড়া হয়েছে</div>' +
              '<a class="btn dh-continue-btn" href="' + BASE + 'reader.html?file=' +
                encodeURIComponent(s + '.epub') + '&title=' + encodeURIComponent(b.title) +
                '">পড়া চালিয়ে যান</a></div></article>';
          }).join('');
          if (!cards) { section.hidden = true; return; }
          section.innerHTML = '<h2>আমার পড়া</h2><div class="grid">' + cards + '</div>' +
            (user ? '' : '<p class="dh-note">লগইন করলে আপনার পড়ার অগ্রগতি সব ডিভাইসে সংরক্ষিত থাকবে।</p>');
          section.hidden = false;
        }).catch(function () {});
    });
  }

  /* ---------- Book page progress ---------- */
  function renderBookProgress() {
    var el = document.getElementById('dhProgress');
    if (!el) return;
    var m = location.pathname.match(/\/books\/([^\/]+)\/?/);
    if (!m) return;
    var slug = decodeURIComponent(m[1]);
    getProgress(slug).then(function (p) {
      if (!p || !p.cfi) { el.innerHTML = ''; return; }
      var pct = Math.max(0, Math.min(100, Math.round(p.percent || 0)));
      var title = document.querySelector('.detail h1');
      var t = title ? title.textContent : (p.title || '');
      el.innerHTML =
        '<div class="dh-book-progress">' +
          '<div class="dh-progress"><div class="dh-progress-bar" style="width:' + pct + '%"></div></div>' +
          '<span>' + bn(pct) + '% পড়া হয়েছে</span>' +
          '<a class="btn" href="' + BASE + 'reader.html?file=' + encodeURIComponent(slug + '.epub') +
            '&title=' + encodeURIComponent(t) + '">পড়া চালিয়ে যান</a>' +
        '</div>';
    });
  }

  /* ---------- Firebase init ---------- */
  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  function initFirebase() {
    if (!CONFIGURED) { markReady(); return; }
    var v = '10.12.2';
    var cdn = 'https://www.gstatic.com/firebasejs/' + v + '/';
    loadScript(cdn + 'firebase-app-compat.js')
      .then(function () { return loadScript(cdn + 'firebase-auth-compat.js'); })
      .then(function () { return loadScript(cdn + 'firebase-firestore-compat.js'); })
      .then(function () {
        firebase.initializeApp(window.DH_FIREBASE_CONFIG);
        auth = firebase.auth();
        db = firebase.firestore();
        auth.onAuthStateChanged(function (u) {
          user = u || null;
          markReady();
          notify();
        });
      })
      .catch(function () { markReady(); });
  }

  window.DH_AUTH = {
    configured: CONFIGURED,
    base: BASE,
    ready: readyPromise,
    get user() { return user; },
    onChange: function (fn) { listeners.push(fn); },
    openLogin: openModal,
    saveProgress: saveProgress,
    getProgress: getProgress,
    getAllProgress: getAllProgress,
    bn: bn
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      injectUI(); renderContinue(); renderBookProgress();
    });
  } else {
    injectUI(); renderContinue(); renderBookProgress();
  }
  initFirebase();
})();
