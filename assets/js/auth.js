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


  /* ---------- আমার লাইব্রেরি (shelf), বুকমার্ক, নোট ---------- */
  function localObj(key) {
    try { return JSON.parse(localStorage.getItem(key) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function localSet(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); } catch (e) {}
  }
  function fsUserDoc(coll, slug) {
    return db.collection('users').doc(user.uid).collection(coll).doc(slug);
  }
  function toggleShelf(slug, title) {
    return getShelf().then(function (shelf) {
      var saved = !shelf[slug];
      if (saved) shelf[slug] = { title: title || '', addedAt: Date.now() };
      else delete shelf[slug];
      localSet('dh-shelf', shelf);
      if (CONFIGURED && user && db) {
        var ref = fsUserDoc('shelf', slug);
        if (saved) ref.set(shelf[slug]).catch(function () {});
        else ref.delete().catch(function () {});
      }
      renderShelfBtn(); renderLibrary();
      return saved;
    });
  }
  function getShelf() {
    return readyPromise.then(function () {
      var local = localObj('dh-shelf');
      if (!(CONFIGURED && user && db)) return local;
      return db.collection('users').doc(user.uid).collection('shelf').get()
        .then(function (qs) {
          var merged = {};
          Object.keys(local).forEach(function (k) { merged[k] = local[k]; });
          qs.forEach(function (doc) { merged[doc.id] = doc.data(); });
          return merged;
        }).catch(function () { return local; });
    });
  }
  function getList(coll, slug) { /* bookmarks / notes: {items:[...]} */
    return readyPromise.then(function () {
      var local = (localObj('dh-' + coll)[slug] || {}).items || [];
      if (!(CONFIGURED && user && db)) return local;
      return fsUserDoc(coll, slug).get().then(function (snap) {
        return snap.exists ? (snap.data().items || []) : local;
      }).catch(function () { return local; });
    });
  }
  function saveList(coll, slug, items) {
    var all = localObj('dh-' + coll);
    all[slug] = { items: items, updatedAt: Date.now() };
    localSet('dh-' + coll, all);
    if (CONFIGURED && user && db) {
      fsUserDoc(coll, slug).set({ items: items, updatedAt: Date.now() })
        .catch(function () {});
    }
  }
  function currentSlug() {
    var m = location.pathname.match(/\/books\/([^\/]+)\/?/);
    return m ? decodeURIComponent(m[1]) : null;
  }
  function renderShelfBtn() {
    var btn = document.getElementById('dhShelfBtn');
    var slug = currentSlug();
    if (!btn || !slug) return;
    getShelf().then(function (shelf) {
      var saved = !!shelf[slug];
      btn.textContent = saved ? 'লাইব্রেরিতে আছে ✓' : 'লাইব্রেরিতে রাখুন';
      btn.classList.toggle('active', saved);
    });
  }
  function initBookButtons() {
    var slug = currentSlug();
    if (!slug) return;
    var btn = document.getElementById('dhShelfBtn');
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = '1';
      btn.addEventListener('click', function () {
        var t = document.querySelector('.detail h1');
        toggleShelf(slug, t ? t.textContent : '');
      });
    }
    var share = document.getElementById('dhShareBtn');
    if (share && !share.dataset.bound) {
      share.dataset.bound = '1';
      share.addEventListener('click', function () {
        var t = document.querySelector('.detail h1');
        var data = { title: t ? t.textContent : document.title, url: location.href };
        if (navigator.share) navigator.share(data).catch(function () {});
        else if (navigator.clipboard) {
          navigator.clipboard.writeText(location.href).then(function () {
            share.textContent = 'লিংক কপি হয়েছে ✓';
            setTimeout(function () { share.textContent = 'শেয়ার'; }, 2000);
          });
        }
      });
    }
    renderShelfBtn();
  }
  function renderLibrary() {
    var el = document.getElementById('dhLibrary');
    if (!el) return;
    Promise.all([getShelf(), getAllProgress(),
      fetch(BASE + 'search.json').then(function (r) { return r.json(); }).catch(function () { return []; })
    ]).then(function (res) {
      var shelf = res[0], progress = res[1], books = res[2];
      var byId = {};
      books.forEach(function (b) { byId[b.book_id] = b; });
      function card(slug, extra) {
        var b = byId[slug]; if (!b) return '';
        return '<article class="card"><a href="' + BASE + esc(b.url) + '">' +
          '<img loading="lazy" src="' + BASE + esc(b.cover) + '" alt="' + esc(b.title) + '"></a>' +
          '<div class="body"><span class="tag">' + esc(b.category_bn) + '</span>' +
          '<h3><a href="' + BASE + esc(b.url) + '">' + esc(b.title) + '</a></h3>' +
          '<div class="author">' + esc(b.author) + '</div>' + (extra || '') +
          '<a class="btn dh-continue-btn" href="' + BASE + 'reader.html?file=' +
            encodeURIComponent(slug + '.epub') + '&title=' + encodeURIComponent(b.title) +
            '">অনলাইনে পড়ুন</a></div></article>';
      }
      var shelfSlugs = Object.keys(shelf).filter(function (s) { return byId[s]; });
      var progSlugs = Object.keys(progress).filter(function (s) {
        return byId[s] && progress[s] && progress[s].cfi;
      }).sort(function (a, b) {
        return (progress[b].updatedAt || 0) - (progress[a].updatedAt || 0);
      });
      var html = '<p class="eyebrow">আমার তাক</p><h2>সংরক্ষিত বই</h2>';
      html += shelfSlugs.length
        ? '<div class="grid">' + shelfSlugs.map(function (s) { return card(s); }).join('') + '</div>'
        : '<p class="dh-note">এখনো কোনো বই সংরক্ষণ করা হয়নি। বইয়ের পৃষ্ঠায় "লাইব্রেরিতে রাখুন" চাপলেই এখানে যোগ হবে।</p>';
      html += '<p class="eyebrow" style="margin-top:2.2rem">চালিয়ে যান</p><h2>পড়ার ইতিহাস</h2>';
      html += progSlugs.length
        ? '<div class="grid">' + progSlugs.map(function (s) {
            var pct = Math.max(0, Math.min(100, Math.round(progress[s].percent || 0)));
            return card(s, '<div class="dh-progress"><div class="dh-progress-bar" style="width:' +
              pct + '%"></div></div><div class="meta">' + bn(pct) + '% পড়া হয়েছে</div>');
          }).join('') + '</div>'
        : '<p class="dh-note">এখনো পড়া শুরু হয়নি।</p>';
      if (!user) html += '<p class="dh-note" style="margin-top:1.4rem">লগইন করলে আপনার তাক ও পড়ার অগ্রগতি সব ডিভাইসে সংরক্ষিত থাকবে।</p>';
      el.innerHTML = html;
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
    renderShelfBtn();
    renderLibrary();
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
    toggleShelf: toggleShelf,
    getShelf: getShelf,
    getBookmarks: function (slug) { return getList('bookmarks', slug); },
    saveBookmarks: function (slug, items) { saveList('bookmarks', slug, items); },
    getNotes: function (slug) { return getList('notes', slug); },
    saveNotes: function (slug, items) { saveList('notes', slug, items); },
    bn: bn
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      injectUI(); renderContinue(); renderBookProgress(); initBookButtons(); renderLibrary(); initBookButtons(); renderLibrary();
    });
  } else {
    injectUI(); renderContinue(); renderBookProgress(); initBookButtons(); renderLibrary();
  }
  initFirebase();
})();
