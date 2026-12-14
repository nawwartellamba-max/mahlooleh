/* محلولة — تطبيق الموقع (أسئلة لكل درس) */
(function () {
  'use strict';

  var main = document.getElementById('main');
  var DATA = null;
  var warnBox = document.getElementById('dataWarn');
  var LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];

  /* ---------- أدوات ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  /* يسمح بملف JSON فيه تعليقات // وفاصلة زيادة في الآخر — أسهل في التعديل */
  function cleanJson(txt) {
    var out = '', i = 0, n = txt.length, inStr = false, q = '';
    while (i < n) {
      var ch = txt[i];
      if (inStr) {
        out += ch;
        if (ch === '\\') { out += txt[i + 1] || ''; i += 2; continue; }
        if (ch === q) inStr = false;
        i++; continue;
      }
      if (ch === '"' || ch === "'") { inStr = true; q = ch; out += ch; i++; continue; }
      if (ch === '/' && txt[i + 1] === '/') { while (i < n && txt[i] !== '\n') i++; continue; }
      if (ch === ',') {
        var j = i + 1;
        while (j < n && /\s/.test(txt[j])) j++;
        if (txt[j] === '}' || txt[j] === ']') { i++; continue; }
      }
      out += ch; i++;
    }
    return out;
  }
  function ytId(v) {
    if (!v) return '';
    v = String(v).trim();
    var m = v.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{6,})/);
    if (m) return m[1];
    return /^[A-Za-z0-9_-]{6,}$/.test(v) ? v : '';
  }
  function site(k, d) { return (DATA && DATA.site && DATA.site[k]) || d || ''; }
  function grades() { return (DATA && DATA.grades) || []; }
  function units() { return (DATA && DATA.units) || []; }
  function lessons() { return (DATA && DATA.lessons) || []; }
  function gradeById(id) { var g = grades(); for (var i = 0; i < g.length; i++) if (g[i].id === id) return g[i]; return null; }
  function unitById(id) { var g = units(); for (var i = 0; i < g.length; i++) if (g[i].id === id) return g[i]; return null; }
  function unitsOf(gid) { return units().filter(function (u) { return u.grade === gid; }); }
  function unitIdOf(l) { return (l && (l.unitId || l.grade)) || ''; }
  function gradeIdOf(l) { var u = unitById(unitIdOf(l)); return u ? (u.grade || '') : ''; }
  function lessonById(id) { var l = lessons(); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  function lessonsOf(uid) { return lessons().filter(function (l) { return unitIdOf(l) === uid; }); }
  function lessonsOfGrade(gid) { return lessons().filter(function (l) { return gradeIdOf(l) === gid; }); }
  function countQ(list) { return list.reduce(function (a, l) { return a + qs(l); }, 0); }
  function cards(list, hrefBase, soonText) {
    var h = '';
    list.forEach(function (x) {
      var items = lessonsOf(x.id);
      var inner = '<span class="gnum">' + esc(x.short || '') + '</span>';
      inner += '<h3>' + esc(x.title) + '</h3>';
      inner += '<span class="gsub">' + esc(x.sub || '') + '</span>';
      inner += '<span class="gcount">' + (items.length ? items.length + ' درس · ' + countQ(items) + ' سؤال' : soonText) + '</span>';
      h += items.length ? '<a class="gcard" href="' + hrefBase + esc(x.id) + '">' + inner + '</a>'
                        : '<div class="gcard soon">' + inner + '</div>';
    });
    return h;
  }
  function gradeCards() {
    var h = '';
    grades().forEach(function (gr) {
      var items = lessonsOfGrade(gr.id);
      var inner = '<span class="gnum">' + esc(gr.short || '') + '</span>';
      inner += '<h3>' + esc(gr.title) + '</h3>';
      inner += '<span class="gsub">' + esc(gr.sub || '') + '</span>';
      inner += '<span class="gcount">' + (items.length ? items.length + ' درس · ' + countQ(items) + ' سؤال' : 'الأسئلة قريب') + '</span>';
      h += items.length ? '<a class="gcard" href="#/lessons/' + esc(gr.id) + '">' + inner + '</a>'
                        : '<div class="gcard soon">' + inner + '</div>';
    });
    return h;
  }
  function qs(l) { return (l && l.questions) ? l.questions.length : 0; }
  function waLink() {
    var n = String(site('whatsapp', site('phone', ''))).replace(/[^0-9]/g, '');
    if (n.indexOf('0') === 0) n = '2' + n;
    return 'https://wa.me/' + n;
  }
  function telLink() { return 'tel:' + String(site('phone', '')).replace(/[^0-9+]/g, ''); }
  function arNum(n) { return String(n); }

  /* ---------- أفضل نتيجة محفوظة على الجهاز ---------- */
  function getScores() { try { return JSON.parse(localStorage.getItem('mah-scores') || '{}') || {}; } catch (e) { return {}; } }
  function bestOf(id) { var s = getScores()[id]; return s && s.total ? s : null; }
  function saveScore(id, correct, total) {
    var s = getScores(), old = s[id];
    if (!old || correct > old.correct || (correct === old.correct && total > old.total)) {
      s[id] = { correct: correct, total: total, at: Date.now() };
      try { localStorage.setItem('mah-scores', JSON.stringify(s)); } catch (e) {}
    }
  }

  /* ---------- تحميل البيانات ---------- */
  function loadData() {
    if (window.__MAH_DATA__) { DATA = window.__MAH_DATA__; return Promise.resolve(); }
    return fetch('lessons.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw { net: true }; return r.text(); })
      .then(function (t) {
        var d;
        try { d = JSON.parse(cleanJson(t)); } catch (e) { throw { parse: true }; }
        DATA = d;
        try { localStorage.setItem('mah-data', JSON.stringify(d)); } catch (e) {}
      })
      .catch(function (err) {
        var cached = null;
        try { cached = localStorage.getItem('mah-data'); } catch (e) {}
        var msg = err && err.parse
          ? 'في خطأ في ملف الدروس (lessons.json): فاصلة أو قوس أو علامة تنصيص ناقصة. الموقع شغال بآخر نسخة سليمة.'
          : 'مش قادر أوصل لملف الدروس (lessons.json). اتأكد إن الملف مرفوع في نفس مكان index.html.';
        if (cached) { DATA = JSON.parse(cached); }
        else {
          DATA = { site: {}, grades: [], lessons: [] };
          msg = err && err.parse ? 'في خطأ في ملف الدروس (lessons.json): فاصلة أو قوس أو علامة تنصيص ناقصة.' : msg;
        }
        showWarn(msg);
      });
  }
  function showWarn(msg) { warnBox.textContent = msg; warnBox.hidden = false; }

  /* ---------- الرسم العام ---------- */
  function applySite() {
    var name = site('name', 'محلولة');
    var teacher = site('teacher', 'أستاذ مصطفى محفوظ');
    document.title = name + ' | ' + teacher;
    document.getElementById('brandName').textContent = name;
    document.getElementById('brandSub').textContent = teacher;
    var slot = document.getElementById('logoSlot');
    var icon = document.getElementById('brandIcon');
    var logo = site('logo', '');
    if (icon) icon.hidden = !logo;
    if (logo) {
      slot.innerHTML = '<img id="brandLogo" src="' + esc(logo) + '" alt="' + esc(name) + '">';
      var img = document.getElementById('brandLogo');
      img.onload = function () {
        var wide = img.naturalWidth / (img.naturalHeight || 1) > 1.6;
        slot.classList.toggle('wide', wide);
        document.body.classList.toggle('has-wide-logo', wide);
      };
      img.onerror = function () { slot.innerHTML = '<span class="logo-fallback">مح</span>'; };
    } else {
      slot.innerHTML = '<span class="logo-fallback">مح</span>';
    }
  }

  var SOCIAL_DEFAULT = {
    youtube: 'https://youtube.com/@mrmahfouz1108',
    facebook: 'https://www.facebook.com/share/18bwfdu9Ra/',
    tiktok: 'https://www.tiktok.com/@mr.mahfouz_'
  };

  function shareSite() {
    var url = location.origin + location.pathname;
    var title = site('name', 'محلولة') + ' — ' + site('teacher', 'أستاذ مصطفى محفوظ');
    if (navigator.share) {
      navigator.share({ title: title, text: 'أسئلة على كل درس — محلولة', url: url }).catch(function () {});
      return;
    }
    function copied() { shareToast('اتنسخ اللينك ✓'); }
    function fallback() {
      try {
        var t = document.createElement('textarea');
        t.value = url; t.setAttribute('readonly', '');
        t.style.position = 'fixed'; t.style.opacity = '0';
        document.body.appendChild(t); t.select();
        document.execCommand('copy'); t.remove(); copied();
      } catch (e) {}
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(copied, fallback);
    else fallback();
  }

  function shareToast(msg) {
    var t = document.getElementById('shareToast');
    if (!t) { t = document.createElement('div'); t.id = 'shareToast'; t.className = 'share-toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(shareToast._t);
    shareToast._t = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-share]') : null;
    if (!b) return;
    e.preventDefault();
    shareSite();
  });

  function socialRow() {
    var items = [
      { k: 'youtube', label: 'يوتيوب', cls: 'yt',
        svg: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2C2 8.8 2 12 2 12s0 3.2.4 4.8a2.5 2.5 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8C22 15.2 22 12 22 12s0-3.2-.4-4.8zM10 15.2V8.8L15.5 12 10 15.2z"/></svg>' },
      { k: 'facebook', label: 'فيسبوك', cls: 'fb',
        svg: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-8h2.7l.4-3.1h-3.1V7.9c0-.9.3-1.5 1.6-1.5h1.6V3.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.2v2.2H7.6V13h2.7v8h3.2z"/></svg>' },
      { k: 'tiktok', label: 'تيك توك', cls: 'tt',
        svg: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.5 3c.4 2.2 1.8 3.6 4 3.9v2.9c-1.5.1-2.9-.4-4-1.2v5.9c0 3.4-2.6 5.9-5.9 5.9A5.6 5.6 0 0 1 5 14.8c0-3.2 2.6-5.7 5.9-5.5v3a2.6 2.6 0 0 0-2.8 2.5 2.7 2.7 0 0 0 5.4.2V3h3z"/></svg>' }
    ];
    var h = '';
    items.forEach(function (it) {
      var url = site(it.k, '') || SOCIAL_DEFAULT[it.k] || '';
      if (!url) return;
      h += '<a class="' + it.cls + '" href="' + esc(url) + '" target="_blank" rel="noopener">' + it.svg + '<span>' + esc(it.label) + '</span></a>';
    });
    var box = document.getElementById('ftrSocial');
    if (box) {
      box.innerHTML = '<button class="share" type="button" data-share>' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.4 10.8 15.6 6.4M8.4 13.2l7.2 4.4"/></svg>' +
        '<span>شارك الموقع</span></button>' + h;
      box.hidden = false;
    }
  }

  function viewHome() {
    var g = grades(), ls = lessons();
    var latest = ls.slice(-3).reverse();
    var totalQ = ls.reduce(function (a, l) { return a + qs(l); }, 0);
    var h = '';
    h += '<div class="wrap">';
    h += '<section class="hero">';
    h += '<span class="kicker">' + esc(site('subject', 'فيزياء وعلوم متكاملة — الثانوية العامة')) + '</span>';
    h += '<h1>' + esc(site('heroTitle', 'الفيزياء بقت محلولة')) + '</h1>';
    h += '<p class="lead">' + esc(site('tagline', 'اختبر نفسك في كل درس: أسئلة شاملة ومسائل، تعرف صح ولا غلط على طول، وفي الآخر نتيجتك.')) + '</p>';
    h += '<div class="hero-actions">';
    h += '<a class="btn gold" href="#/lessons">ابدأ الأسئلة</a>';
    h += '<a class="btn wa" href="' + waLink() + '" target="_blank" rel="noopener">كلّمنا على واتساب</a>';
    h += '<button class="btn ghost" id="installBtn" type="button" hidden>ثبّت التطبيق</button>';
    h += '<button class="btn ghost" type="button" data-share>شارك الموقع</button>';
    h += '</div>';
    h += '<div class="formulas"><span>دورة الماء</span><span>الغلاف الجوي</span><span>النظام البيئي المائي</span><span>التوازن البيئي</span></div>';
    h += '</section>';

    h += '<section class="sec"><div class="sec-head"><h2>اختار صفك</h2><span class="muted">' + totalQ + ' سؤال</span></div><div class="grades">';
    if (!g.length) h += '<div class="empty">الصفوف هتظهر هنا أول ما تتحط في ملف الدروس.</div>';
    h += gradeCards();
    h += '</div></section>';

    h += '<section class="sec"><div class="sec-head"><h2>إزاي بيشتغل؟</h2></div><div class="how">';
    h += '<div class="howcard"><b>١</b><span>اختار صفك، وبعدين الوحدة والدرس.</span></div>';
    h += '<div class="howcard"><b>٢</b><span>جاوب سؤال ورا سؤال، وتعرف صح ولا غلط على طول.</span></div>';
    h += '<div class="howcard"><b>٣</b><span>شوف نتيجتك ونجومك، وأعد اللي غلطت فيه بس.</span></div>';
    h += '</div></section>';

    if (latest.length) {
      h += '<section class="sec"><div class="sec-head"><h2>آخر الدروس</h2><a href="#/lessons">كل الدروس</a></div><div class="lessons">';
      latest.forEach(function (l) { h += lessonRow(l); });
      h += '</div></section>';
    }

    h += '<section class="sec"><div class="note-box">' + esc(site('homeNote', 'الأسئلة بتنزل درس ورا درس. كلّمنا على واتساب عشان تعرف أول ما ينزل درس جديد.')) + '</div></section>';
    h += '</div>';
    return h;
  }

  function lessonRow(l) {
    var meta = [];
    if (l.unit) meta.push(l.unit);
    var b = bestOf(l.id);
    var n = qs(l);
    var h = '<a class="lrow" href="#/lesson/' + esc(l.id) + '">';
    h += '<span class="lnum">' + esc(l.no || '') + '</span>';
    h += '<span class="lbody"><h3>' + esc(l.title) + '</h3><span class="lmeta">' + esc(meta.join(' · ')) + '</span></span>';
    if (b) h += '<span class="chip ok">أفضل: ' + b.correct + '/' + b.total + '</span>';
    else if (n) h += '<span class="chip">' + n + ' سؤال</span>';
    h += '</a>';
    return h;
  }

  function viewLessons(gid, uid) {
    var h = '<div class="wrap">';

    if (!gid) {
      h += '<div class="sec-head"><h2>الدروس</h2><span class="muted">' + lessons().length + ' درس</span></div>';
      h += '<div class="grades">' + gradeCards() + '</div>';
      h += '</div>';
      return h;
    }

    var gr = gradeById(gid);
    if (!gr) return viewNotFound();

    if (!uid) {
      var us = unitsOf(gid);
      h += '<a class="backlink" href="#/lessons">→ رجوع للصفوف</a>';
      h += '<div class="sec-head"><h2>' + esc(gr.title) + '</h2><span class="muted">' + esc(gr.sub || '') + '</span></div>';
      h += '<div class="grades">';
      h += us.length ? cards(us, '#/lessons/' + esc(gid) + '/', 'الأسئلة قريب') : '<div class="empty">الوحدات هتظهر هنا أول ما تتحط في ملف الدروس.</div>';
      h += '</div></div>';
      return h;
    }

    var u = unitById(uid);
    var list = lessonsOf(uid);
    h += '<a class="backlink" href="#/lessons/' + esc(gid) + '">→ رجوع للوحدات</a>';
    h += '<div class="sec-head"><h2>' + esc(u ? u.sub : 'الدروس') + '</h2><span class="muted">' + esc(u ? u.title + ' · ' : '') + list.length + ' درس</span></div>';
    h += '<div class="filters">';
    unitsOf(gid).forEach(function (x) {
      h += '<button type="button" class="' + (uid === x.id ? 'on' : '') + '" data-g="' + esc(x.id) + '">' + esc(x.title) + '</button>';
    });
    h += '</div>';
    h += '<div class="searchbox"><input id="q" type="search" placeholder="دوّر على درس…" aria-label="بحث في الدروس"></div>';
    h += '<div class="lessons" id="list">';
    if (!list.length) h += '<div class="empty">مفيش دروس هنا لسه. أول ما تتحط في ملف الدروس هتظهر.</div>';
    list.forEach(function (l) { h += lessonRow(l); });
    h += '</div></div>';

    setTimeout(function () {
      var q = document.getElementById('q');
      if (q) q.addEventListener('input', function () {
        var v = q.value.trim();
        var shown = 0;
        Array.prototype.forEach.call(document.querySelectorAll('#list .lrow'), function (el) {
          var l = lessonById(el.getAttribute('href').replace('#/lesson/', ''));
          var ok = !v || (l && (l.title.indexOf(v) > -1 || String(l.unit || '').indexOf(v) > -1));
          el.style.display = ok ? '' : 'none';
          if (ok) shown++;
        });
        var box = document.getElementById('list');
        var e = box.querySelector('.no-res');
        if (!shown) { if (!e) { e = document.createElement('div'); e.className = 'empty no-res'; e.textContent = 'مفيش نتيجة للبحث ده.'; box.appendChild(e); } }
        else if (e) e.remove();
      });
      Array.prototype.forEach.call(document.querySelectorAll('.filters button'), function (b) {
        b.addEventListener('click', function () { location.hash = '#/lessons/' + gid + '/' + b.getAttribute('data-g'); });
      });
    }, 0);
    return h;
  }

  function viewLesson(id) {
    var l = lessonById(id);
    if (!l) return viewNotFound();
    var gr = unitById(unitIdOf(l));
    var b = bestOf(l.id);
    var h = '<div class="wrap">';
    h += '<a class="backlink" href="#/lessons' + (gradeIdOf(l) ? '/' + esc(gradeIdOf(l)) + '/' + esc(unitIdOf(l)) : '') + '">→ رجوع للدروس</a>';
    h += '<div class="lesson-head"><h1>' + esc(l.title) + '</h1><div class="lmeta">';
    if (gr) h += '<span class="chip">' + esc(gr.title + ': ' + gr.sub) + '</span>';
    if (qs(l)) h += '<span class="chip">' + qs(l) + ' سؤال</span>';
    if (b) h += '<span class="chip ok">أفضل نتيجة: ' + b.correct + ' من ' + b.total + '</span>';
    h += '</div>';
    if (l.desc) h += '<p class="lesson-desc">' + esc(l.desc) + '</p>';
    h += '</div>';
    /* مكان الفيديو — بيتفعّل من lessons.json لما يبقى فيه فيديو */
    if (site('showVideo', '') === true && ytId(l.youtube)) {
      h += '<div class="player"><iframe src="https://www.youtube-nocookie.com/embed/' + esc(ytId(l.youtube)) + '?rel=0" title="' + esc(l.title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe></div>';
    }
    h += '<div id="quiz" class="quiz"></div>';
    h += '</div>';
    setTimeout(function () { mountQuiz(l); }, 0);
    return h;
  }

  function viewAbout() {
    var bio = site('bio', '');
    var photo = site('photo', '');
    var h = '<div class="wrap">';
    h += '<div class="sec-head"><h2>عن الأستاذ</h2></div>';
    h += '<div class="panel about-grid">';
    h += '<div class="photo-slot">' + (photo ? '<img src="' + esc(photo) + '" alt="' + esc(site('teacher', '')) + '">' : 'م') + '</div>';
    h += '<div class="prose"><h2>' + esc(site('teacher', 'أستاذ مصطفى محفوظ')) + '</h2>';
    bio.split('\n\n').forEach(function (p) { if (p.trim()) h += '<p>' + esc(p.trim()) + '</p>'; });
    if (site('youtube', '')) h += '<p><a class="btn ghost btn-sm" href="' + esc(site('youtube')) + '" target="_blank" rel="noopener">قناة اليوتيوب</a></p>';
    h += '</div></div></div>';
    return h;
  }

  function viewContact() {
    var h = '<div class="wrap">';
    h += '<div class="sec-head"><h2>تواصل</h2></div>';
    h += '<div class="panel"><p>لأي سؤال عن الأسئلة أو الحجز، كلّمنا على واتساب أو على التليفون.</p>';
    h += '<div class="hero-actions"><a class="btn wa" href="' + waLink() + '" target="_blank" rel="noopener">واتساب</a>';
    h += '<a class="btn ghost" href="' + telLink() + '">اتصال: ' + esc(site('phone', '')) + '</a></div>';
    h += '<div class="contact-list">';
    h += '<a class="contact-row" href="' + waLink() + '" target="_blank" rel="noopener"><span class="ci">✆</span><span><b>واتساب</b><span>' + esc(site('phone', '')) + '</span></span></a>';
    h += '<a class="contact-row" href="' + telLink() + '"><span class="ci">☎</span><span><b>تليفون</b><span>' + esc(site('phone', '')) + '</span></span></a>';
    if (site('youtube', '')) h += '<a class="contact-row" href="' + esc(site('youtube')) + '" target="_blank" rel="noopener"><span class="ci">▶</span><span><b>يوتيوب</b><span>قناة الأستاذ</span></span></a>';
    if (site('facebook', '')) h += '<a class="contact-row" href="' + esc(site('facebook')) + '" target="_blank" rel="noopener"><span class="ci">f</span><span><b>فيسبوك</b><span>صفحة الأستاذ</span></span></a>';
    if (site('telegram', '')) h += '<a class="contact-row" href="' + esc(site('telegram')) + '" target="_blank" rel="noopener"><span class="ci">✈</span><span><b>تليجرام</b><span>قناة التليجرام</span></span></a>';
    if (site('tiktok', '')) h += '<a class="contact-row" href="' + esc(site('tiktok')) + '" target="_blank" rel="noopener"><span class="ci">♪</span><span><b>تيك توك</b><span>حساب الأستاذ</span></span></a>';
    h += '</div></div></div>';
    return h;
  }

  function viewPrivacy() {
    return '<div class="wrap"><div class="sec-head"><h2>سياسة الخصوصية</h2></div><div class="panel prose">' +
      '<h2>إحنا بنجمع إيه؟</h2><p>الموقع مش بيسأل عن أي بيانات شخصية، ومفيش تسجيل دخول ولا حسابات. مش بنجمع اسمك ولا رقمك ولا إيميلك.</p>' +
      '<h2>نتايجك</h2><p>نتيجة كل درس بتتخزن على جهازك انت بس، عشان تعرف أفضل نتيجة ليك. مش بتتبعت لأي حد ولا بتظهر لغيرك.</p>' +
      '<h2>عداد الزيارات</h2><p>بنستخدم عداد بسيط بيعد عدد زيارات الموقع وعدد الاختبارات اللي بتتخلص، من غير ما يعرف مين انت ولا بيجمع أي بيانات شخصية.</p>' +
      '<h2>حاجات بتتخزن على جهازك</h2><p>الموقع بيحفظ نسخة من صفحاته وملف الأسئلة على جهازك عشان يفتح بسرعة ويشتغل من غير نت.</p>' +
      '<h2>التواصل</h2><p>لو كلّمتنا على واتساب أو بالتليفون، البيانات اللي بتبعتها بتوصل على واتساب أو التليفون مباشرة، ومش بتتخزن على الموقع.</p>' +
      '<h2>تغييرات</h2><p>لو السياسة دي اتغيرت، هنحدّث الصفحة دي.</p>' +
      '</div></div>';
  }

  function viewNotFound() {
    return '<div class="wrap"><div class="empty"><p><b>الصفحة مش موجودة.</b></p><p><a class="btn btn-sm" href="#/">الرئيسية</a></p></div></div>';
  }

  /* ---------- محرك الأسئلة ---------- */
  var Q = null;

  function validQuestions(l) {
    return (l.questions || []).map(function (q, i) { return { q: q, i: i }; }).filter(function (x) {
      var q = x.q;
      if (!q || !q.q || !q.choices || q.choices.length < 2) return false;
      return answerIndex(q) > -1;
    }).map(function (x) { return x.i; });
  }
  function answerIndex(q) {
    var a = q.answer;
    if (typeof a === 'number') return (a >= 0 && a < q.choices.length) ? a : -1;
    if (typeof a === 'string') {
      var t = a.trim();
      var k = q.choices.map(function (c) { return String(c).trim(); }).indexOf(t);
      return k;
    }
    return -1;
  }

  function mountQuiz(l) {
    var box = document.getElementById('quiz');
    if (!box) return;
    var idxs = validQuestions(l);
    if (!idxs.length) {
      box.innerHTML = '<div class="empty">أسئلة الدرس ده لسه ما اتحطتش. بتتضاف من ملف lessons.json.</div>';
      return;
    }
    Q = { lesson: l, order: idxs, pos: 0, picks: {}, phase: 'q', lastWrong: [] };
    box.addEventListener('click', onQuizClick);
    renderQuestion();
  }

  function startSet(order) {
    Q.order = order;
    Q.pos = 0;
    Q.picks = {};
    Q.phase = 'q';
    renderQuestion();
  }

  function cleanSvg(v) {
    return String(v).replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+\s*=/gi, ' data-x=');
  }

  function currentQ() { return Q.lesson.questions[Q.order[Q.pos]]; }

  function statLine() {
    var right = 0, wrong = 0;
    Object.keys(Q.picks).forEach(function (k) {
      var qi = +k;
      var q = Q.lesson.questions[qi];
      if (Q.picks[k] === answerIndex(q)) right++; else wrong++;
    });
    return { right: right, wrong: wrong };
  }

  function renderQuestion() {
    var box = document.getElementById('quiz');
    if (!box) return;
    var q = currentQ();
    var total = Q.order.length;
    var st = statLine();
    var h = '';
    h += '<div class="quiz-top"><span class="qcount">سؤال <b>' + (Q.pos + 1) + '</b> من <b>' + total + '</b></span>';
    h += '<span class="qstat">صح ' + st.right + ' · غلط ' + st.wrong + '</span></div>';
    h += '<div class="bar"><span style="width:' + Math.round((Q.pos / total) * 100) + '%"></span></div>';
    h += '<div class="qcard"><p class="qtext">' + esc(q.q) + '</p>';
    if (q.svg) h += '<div class="qfig">' + cleanSvg(q.svg) + '</div>';
    else if (q.img) h += '<div class="qfig"><img src="' + esc(q.img) + '" alt="شكل توضيحي للسؤال" loading="lazy"></div>';
    h += '<div class="choices">';
    q.choices.forEach(function (c, k) {
      h += '<button type="button" class="choice" data-c="' + k + '"><span class="cl">' + (LETTERS[k] || (k + 1)) + '</span><span class="ct">' + esc(c) + '</span></button>';
    });
    h += '</div><div class="qfb" id="qfb"></div></div>';
    h += '<div class="qnav"><button type="button" class="btn" id="nextBtn" disabled>اختار إجابة</button></div>';
    box.innerHTML = h;
    box.scrollIntoView({ block: 'nearest' });
  }

  function onQuizClick(e) {
    var t = e.target.closest ? e.target.closest('button') : null;
    if (!t) return;
    if (t.classList.contains('choice') && Q.phase === 'q') {
      pickChoice(+t.getAttribute('data-c'));
    } else if (t.id === 'nextBtn' && Q.phase === 'a') {
      nextQuestion();
    } else if (t.id === 'againAll') {
      startSet(validQuestions(Q.lesson));
    } else if (t.id === 'againWrong') {
      startSet(Q.lastWrong.slice());
    } else if (t.getAttribute('data-retry') === 'lesson') {
      startSet(validQuestions(Q.lesson));
    }
  }

  function pickChoice(k) {
    var q = currentQ();
    var ai = answerIndex(q);
    var qi = Q.order[Q.pos];
    if (Q.picks[qi] !== undefined) return;
    Q.picks[qi] = k;
    Q.phase = 'a';
    var box = document.getElementById('quiz');
    var btns = box.querySelectorAll('.choice');
    Array.prototype.forEach.call(btns, function (b) {
      var c = +b.getAttribute('data-c');
      b.disabled = true;
      if (c === ai) b.classList.add('correct');
      else if (c === k) b.classList.add('wrong');
      b.classList.add('locked');
    });
    var right = (k === ai);
    var fb = document.getElementById('qfb');
    fb.className = 'qfb ' + (right ? 'good' : 'bad');
    fb.innerHTML = '<b>' + (right ? 'إجابة صح ✓' : 'إجابة غلط ✗') + '</b>' +
      (right ? '' : '<span class="fbc">الإجابة الصح: ' + esc(LETTERS[ai] || (ai + 1)) + ') ' + esc(q.choices[ai]) + '</span>') +
      (q.why ? '<span class="fbw">' + esc(q.why) + '</span>' : '');
    var nb = document.getElementById('nextBtn');
    nb.disabled = false;
    nb.textContent = (Q.pos === Q.order.length - 1) ? 'شوف النتيجة' : 'السؤال اللي بعده';
    var st = statLine();
    box.querySelector('.qstat').textContent = 'صح ' + st.right + ' · غلط ' + st.wrong;
    box.querySelector('.bar span').style.width = Math.round(((Q.pos + 1) / Q.order.length) * 100) + '%';
  }

  function nextQuestion() {
    if (Q.pos < Q.order.length - 1) {
      Q.pos++;
      Q.phase = 'q';
      renderQuestion();
    } else {
      renderResult();
    }
  }

  function starsFor(pct) {
    if (pct >= 85) return 3;
    if (pct >= 60) return 2;
    if (pct >= 40) return 1;
    return 0;
  }
  function msgFor(pct) {
    if (pct === 100) return 'كامل! مفيش ولا غلطة.';
    if (pct >= 85) return 'ممتاز — انت جاهز.';
    if (pct >= 60) return 'كويس، بس فيه كام نقطة تراجعها.';
    if (pct >= 40) return 'محتاج تراجع الدرس تاني وتعيد.';
    return 'الدرس ده محتاج مراجعة من الأول.';
  }

  function renderResult() {
    var box = document.getElementById('quiz');
    var total = Q.order.length;
    var st = statLine();
    var correct = st.right;
    var pct = Math.round((correct / total) * 100);
    var stars = starsFor(pct);
    var wrongIdx = Q.order.filter(function (qi) { return Q.picks[qi] !== answerIndex(Q.lesson.questions[qi]); });
    Q.lastWrong = wrongIdx;
    saveScore(Q.lesson.id, correct, total);
    statHit('quizzes').then(function (v) { statStore('quizzes', v); });
    statHit('q-' + Q.lesson.id).then(function () {});

    var h = '<div class="result">';
    h += '<div class="stars" aria-label="' + stars + ' من 3 نجوم">';
    for (var s = 0; s < 3; s++) h += '<span class="' + (s < stars ? 'on' : 'off') + '">★</span>';
    h += '</div>';
    h += '<p class="rscore">' + correct + ' من ' + total + '</p>';
    h += '<p class="rpct">' + pct + '%</p>';
    h += '<div class="rstat"><span class="ok">صح ' + correct + '</span><span class="bad">غلط ' + (total - correct) + '</span></div>';
    h += '<p class="rmsg">' + msgFor(pct) + '</p>';
    h += '<div class="rbtns">';
    if (wrongIdx.length) h += '<button type="button" class="btn gold" id="againWrong">أعيد اللي غلطت فيه بس (' + wrongIdx.length + ')</button>';
    h += '<button type="button" class="btn ghost" id="againAll">أعيد الاختبار كله</button>';
    h += '<a class="btn ghost" href="#/lessons' + (gradeIdOf(Q.lesson) ? '/' + esc(gradeIdOf(Q.lesson)) + '/' + esc(unitIdOf(Q.lesson)) : '') + '">رجوع للدروس</a>';
    h += '</div></div>';

    if (wrongIdx.length) {
      h += '<div class="panel wrongs"><h2>اللي غلطت فيه</h2>';
      wrongIdx.forEach(function (qi, n) {
        var q = Q.lesson.questions[qi];
        var ai = answerIndex(q);
        var pick = Q.picks[qi];
        h += '<div class="wrongrow"><p class="wq"><b>' + (n + 1) + '.</b> ' + esc(q.q) + '</p>';
        if (pick !== undefined && pick !== null) h += '<p class="wa bad">إجابتك: ' + esc(q.choices[pick]) + '</p>';
        h += '<p class="wa good">الصح: ' + esc(q.choices[ai]) + '</p>';
        if (q.why) h += '<p class="ww">' + esc(q.why) + '</p>';
        h += '</div>';
      });
      h += '</div>';
    }
    box.innerHTML = h;
    box.scrollIntoView({ block: 'start' });
    window.scrollBy(0, -70);
  }

  /* ---------- الراوتر ---------- */
  function route() {
    var hash = location.hash.replace(/^#\/?/, '');
    var parts = hash.split('/').filter(function (x) { return x; });
    var page = parts[0] || 'home';
    var html, nav = page;
    Q = null;
    if (page === 'home') { html = viewHome(); nav = 'home'; }
    else if (page === 'lessons') { html = viewLessons(parts[1] || '', parts[2] || ''); nav = 'lessons'; }
    else if (page === 'lesson') { html = viewLesson(parts[1] || ''); nav = 'lessons'; }
    else if (page === 'about') { html = viewAbout(); }
    else if (page === 'contact') { html = viewContact(); }
    else if (page === 'privacy') { html = viewPrivacy(); nav = ''; }
    else { html = viewNotFound(); nav = ''; }

    main.innerHTML = html;
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      a.classList.toggle('cur', a.getAttribute('data-nav') === nav);
    });
    window.scrollTo(0, 0);
    bindInstall();
  }

  /* ---------- تثبيت التطبيق ---------- */
  var deferred = null;
  function bindInstall() {
    var b = document.getElementById('installBtn');
    if (!b) return;
    if (deferred) { b.hidden = false; b.onclick = function () { deferred.prompt(); deferred = null; b.hidden = true; }; }
  }
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e;
    var b = document.getElementById('installBtn');
    if (b) b.hidden = false;
  });
  window.addEventListener('appinstalled', function () { deferred = null; });

  /* ---------- العداد والإحصائيات (نفس فكرة نورّت اللمبة) ---------- */
  var STATS_NS = 'mahlooleh-v2';
  var STATS_URL = 'https://abacus.jasoncameron.dev';

  function statHit(key) {
    if (location.search.indexOf('notrack') > -1) return Promise.resolve(null);
    return fetch(STATS_URL + '/hit/' + STATS_NS + '/' + encodeURIComponent(key), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) { return typeof d.value === 'number' ? d.value : null; })
      .catch(function () { return null; });
  }
  function statGet(key) {
    return fetch(STATS_URL + '/get/' + STATS_NS + '/' + encodeURIComponent(key), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (d) { return typeof d.value === 'number' ? d.value : null; })
      .catch(function () { return null; });
  }
  function statStore(k, v) { try { if (v != null) localStorage.setItem('mah-' + k, String(v)); } catch (e) {} }
  function statLocal(k) { try { return +(localStorage.getItem('mah-' + k) || 0); } catch (e) { return 0; } }
  function isOwner() { try { return localStorage.getItem('mah-owner') === '1'; } catch (e) { return false; } }

  function initStats() {
    /* الزيارة بتتعد مرة واحدة في اليوم على كل جهاز — مش مع كل فتحة أو Refresh */
    try {
      var d = new Date();
      var day = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
      if (localStorage.getItem('mah-vday') !== day) {
        localStorage.setItem('mah-vday', day);
        statHit('visits').then(function (v) { statStore('visits', v); });
      }
    } catch (e) {}
    bindTaps();
    if (isOwner()) addStatsBtn();
    if (location.hash === '#stats') openStats();
  }

  function bindTaps() {
    var el = document.querySelector('.brand') || document.querySelector('.brand-name');
    if (!el || el.getAttribute('data-taps')) return;
    el.setAttribute('data-taps', '1');
    var n = 0, t = null;
    el.addEventListener('click', function (e) {
      n++;
      clearTimeout(t);
      t = setTimeout(function () { n = 0; }, 2500);
      if (n >= 5) {
        e.preventDefault(); e.stopPropagation();
        n = 0;
        try { localStorage.setItem('mah-owner', '1'); } catch (err) {}
        addStatsBtn();
        openStats();
      }
    });
  }

  function addStatsBtn() {
    if (document.getElementById('statsBtn')) return;
    var b = document.createElement('button');
    b.id = 'statsBtn'; b.type = 'button'; b.textContent = 'الإحصائيات';
    b.addEventListener('click', openStats);
    document.body.appendChild(b);
  }

  function openStats() {
    var p = document.getElementById('statsPanel');
    if (!p) {
      p = document.createElement('div');
      p.id = 'statsPanel';
      p.className = 'stats-panel';
      document.body.appendChild(p);
    }
    var tq = lessons().reduce(function (a, l) { return a + qs(l); }, 0);
    p.innerHTML = '<div class="stats-in"><div class="stats-head"><b>الإحصائيات</b>' +
      '<button type="button" id="statsClose" aria-label="إغلاق">×</button></div>' +
      '<div class="stats-row"><span>زيارات الموقع</span><b id="stVisits">…</b></div>' +
      '<div class="stats-row"><span>اختبارات اتخلصت</span><b id="stQuiz">…</b></div>' +
      '<div class="stats-row"><span>دروس / أسئلة</span><b>' + lessons().length + ' / ' + tq + '</b></div>' +
      '<p class="stats-note">العداد بيعد الزيارات والاختبارات من غير أي بيانات شخصية.</p></div>';
    p.hidden = false;
    document.getElementById('statsClose').addEventListener('click', function () { p.hidden = true; });
    document.getElementById('stVisits').textContent = statLocal('visits');
    document.getElementById('stQuiz').textContent = statLocal('quizzes');
    statGet('visits').then(function (v) { if (v != null) { statStore('visits', v); var e = document.getElementById('stVisits'); if (e) e.textContent = v; } });
    statGet('quizzes').then(function (v) { if (v != null) { statStore('quizzes', v); var e = document.getElementById('stQuiz'); if (e) e.textContent = v; } });
  }

  /* ---------- بدء ---------- */
  window.addEventListener('hashchange', route);
  loadData().then(function () { applySite(); socialRow(); route(); initStats(); });

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
