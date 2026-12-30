
  /* ---------- zapping ---------- */

  function playChannel(ch) {
    if (!ch) { return; }
    store('last', { path: ch.path, name: ch.name });
    toast((ch.num ? pad(ch.num) + '  ' : '') + ch.name, 2500);
    go(ch.path);
  }

  function zap(step) {
    var list = channels(), cur = currentChannel();
    if (!list.length) { return; }
    var i = cur ? cur.num - 1 : -1;
    playChannel(list[i === -1 ? 0 : (i + step + list.length) % list.length]);
  }

  function digit(d) {
    state.digits = (state.digits + d).slice(-2);
    showDigits(state.digits);
    if (state.digitTimer) { clearTimeout(state.digitTimer); }
    var list = channels();
    var finish = function () {
      var n = parseInt(state.digits, 10);
      state.digits = '';
      showDigits('');
      if (n >= 1 && n <= list.length) { playChannel(list[n - 1]); } else { toast('沒有第 ' + n + ' 台  No channel ' + n); }
    };
    // Two digits, or a digit that can't start a two-digit channel number, go straight away.
    if (state.digits.length === 2 || parseInt(state.digits, 10) * 10 > list.length) { finish(); }
    else { state.digitTimer = setTimeout(finish, 1500); }
  }

  function showDigits(text) {
    var d = document.getElementById('etv-digits');
    if (!text) { if (d) { d.parentNode.removeChild(d); } return; }
    if (!d) { d = el('div', 'etv-digits etv-n'); d.id = 'etv-digits'; (state.app || document.body).appendChild(d); }
    d.textContent = text;
  }

  /* ---------- player (live and replays) ---------- */

  function mainVideo() {
    var vids = toArray(document.querySelectorAll('video')), best = null, bestArea = -1;
    for (var i = 0; i < vids.length; i++) {
      var r = vids[i].getBoundingClientRect(), area = r.width * r.height;
      if (area > bestArea) { bestArea = area; best = vids[i]; }
    }
    return best;
  }

  function stopPlayback() {
    // ELTA's other pages can autoplay promos; keep them silent and paused behind our screens.
    toArray(document.querySelectorAll('video')).forEach(function (v) {
      if (!v.classList.contains('etv-full')) { try { v.muted = true; v.pause(); } catch (e) { /* ignore */ } }
    });
  }

  function vodTitle() {
    var v = store('vod');
    if (v && v.url && path().indexOf(v.url.replace(/\/sports\/play\/1/, '')) !== -1) { return v.title; }
    if (v && v.url === path()) { return v.title; }
    return trim((document.title || '').split('|')[0]) || '重播 Replay';
  }

  function showPlayer(isVod) {
    state.mode = isVod ? 'vod' : 'player';
    state.playing = false;
    var app = makeApp('clear');
    app.style.background = '#000';
    var label, title, sub;
    if (isVod) {
      title = vodTitle();
      var pm = parseMatch(title);
      label = pm.date || 'REPLAY';
      sub = (pm.league ? pm.league + ' · ' : '') + (pm.version || '重播 Replay');
      title = pm.home ? matchLine(pm) : title;
    } else {
      var ch = currentChannel() || { name: '頻道', num: '' };
      var before = store('watching');
      if (before && before.path && before.path !== playPathOf(path())) { store('prev', before); }
      store('watching', { path: playPathOf(path()), name: ch.name });
      store('last', { path: playPathOf(path()), name: ch.name });
      label = ch.num ? pad(ch.num) : 'LIVE';
      title = ch.name;
      var row = null, rows = guideRows(state.guide || {});
      for (var i = 0; i < rows.length; i++) { if (rows[i].ch.path === ch.path) { row = rows[i]; } }
      if (row && row.now) { var p2 = parseMatch(row.now.title); title = p2.home ? matchLine(p2) : row.now.title; }
      sub = 'LIVE  ·  ' + ch.name;
    }
    var center = el('div', 'etv-center');
    center.id = 'etv-status';
    center.appendChild(el('div', 'etv-big', '正在開啟 ' + title + ' …'));
    center.appendChild(el('div', 'etv-small2', 'Starting ' + title));
    app.appendChild(center);

    var strip = el('div', 'etv-strip etv-hide');
    strip.id = 'etv-info';
    strip.appendChild(el('div', 'etv-n', label));
    var txt = el('div');
    txt.appendChild(el('b', '', title));
    var s2 = el('small', isVod ? 'etv-grey' : 'etv-live', sub);
    txt.appendChild(s2);
    strip.appendChild(txt);
    app.appendChild(strip);

    var waited = 0;
    if (state.poll) { clearInterval(state.poll); }
    state.poll = setInterval(function () {
      waited += 500;
      var v = mainVideo();
      if (v && !v.__etvHooked) {
        v.__etvHooked = true;
        v.addEventListener('playing', onPlaying);
        if (v.paused) { tryPlay(v); }
      }
      if (v && !v.paused && v.readyState > 2) { onPlaying(); }
      if (state.playing || waited >= START_TIMEOUT_MS || (state.mode !== 'player' && state.mode !== 'vod')) { clearInterval(state.poll); }
    }, 500);
    if (state.startTimer) { clearTimeout(state.startTimer); }
    state.startTimer = setTimeout(function () {
      if (!state.playing && (state.mode === 'player' || state.mode === 'vod')) { showStartError(); }
    }, START_TIMEOUT_MS);
    if (!isVod && /etv-catchup/.test(window.location.hash || '')) { waitForSchedule(0); }
  }

  // The guide often arrives after the player opens: put what's on into the strip then.
  function updateLiveStrip() {
    var b = document.querySelector('#etv-info b'), ch = currentChannel();
    if (!b || !ch) { return; }
    var rows = guideRows(state.guide || {});
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].ch.path === ch.path && rows[i].now) {
        var p = parseMatch(rows[i].now.title);
        b.textContent = p.home ? matchLine(p) : rows[i].now.title;
      }
    }
  }

  function onPlaying() {
    if ((state.mode !== 'player' && state.mode !== 'vod') || state.playing) { return; }
    var v = mainVideo();
    if (!v) { return; }
    state.playing = true;
    state.needsOk = false;
    if (state.startTimer) { clearTimeout(state.startTimer); }
    elevate(v);
    state.app.style.background = 'transparent';
    var s = document.getElementById('etv-status');
    if (s) { s.parentNode.removeChild(s); }
    showInfo();
  }

  function elevate(v) {
    if (v.classList.contains('etv-full')) { return; }
    state.watchSaved = [];
    // A transformed or clipped wrapper would trap the full-screen video; clear those.
    var p = v.parentElement;
    while (p && p !== document.documentElement) {
      var cs = window.getComputedStyle(p);
      if (cs.transform !== 'none' || cs.filter !== 'none' || cs.overflow !== 'visible' || cs.zIndex !== 'auto') {
        state.watchSaved.push({ el: p, style: p.getAttribute('style') });
        p.style.setProperty('transform', 'none', 'important');
        p.style.setProperty('filter', 'none', 'important');
        p.style.setProperty('overflow', 'visible', 'important');
        p.style.setProperty('z-index', 'auto', 'important');
      }
      p = p.parentElement;
    }
    v.muted = false;
    v.classList.add('etv-full');
  }

  function lower() {
    var v = document.querySelector('video.etv-full');
    if (v) { v.classList.remove('etv-full'); }
    for (var i = 0; i < state.watchSaved.length; i++) {
      var s = state.watchSaved[i];
      if (s.style === null) { s.el.removeAttribute('style'); } else { s.el.setAttribute('style', s.style); }
    }
    state.watchSaved = [];
  }

  function tryPlay(v) {
    try {
      var p = v.play();
      if (p && p.catch) {
        p.catch(function () {
          state.needsOk = true;
          var s = document.getElementById('etv-status');
          if (s) { s.firstChild.textContent = '按 OK 開始播放'; s.lastChild.textContent = 'Press OK to start'; }
        });
      }
    } catch (e) { /* ignore */ }
  }

  function showInfo() {
    var info = document.getElementById('etv-info');
    if (!info) { return; }
    info.classList.remove('etv-hide');
    if (state.infoTimer) { clearTimeout(state.infoTimer); }
    state.infoTimer = setTimeout(function () { info.classList.add('etv-hide'); }, 5000);
  }

  function tile(name, sub, action) {
    var t = el('div', 'etv-tile');
    t.appendChild(el('div', 'etv-name', name));
    if (sub) { t.appendChild(el('div', 'etv-sub', sub)); }
    t.__etvAction = action;
    return t;
  }

  function showStartError() {
    var s = document.getElementById('etv-status');
    if (s) { s.parentNode.removeChild(s); }
    var info = document.getElementById('etv-info');
    if (info) { info.classList.add('etv-hide'); }
    state.app.className = 'etv-solid';
    state.app.style.background = '';
    var box = el('div', 'etv-center');
    box.style.top = '26%';
    box.appendChild(el('div', 'etv-big', '影片沒有開始'));
    box.appendChild(el('div', 'etv-small2', 'The video didn\'t start. You may need to sign in, or ELTA is showing a message.'));
    var row = el('div', 'etv-tiles');
    row.appendChild(tile('再試一次', 'Try again', function () { window.location.reload(); }));
    row.appendChild(tile('登入', 'Sign in', function () { go('/member/login'); }));
    row.appendChild(tile('ELTA 原網頁', 'See ELTA\'s message', showPage));
    box.appendChild(row);
    state.app.appendChild(box);
    focusApp(appTargets()[0]);
  }

  function togglePlay() {
    var v = mainVideo();
    if (!v) { return; }
    if (v.paused) { tryPlay(v); } else { v.pause(); }
    showInfo();
  }

  function seek(sec) {
    var v = mainVideo();
    if (!v) { return; }
    try { v.currentTime = Math.max(0, (v.currentTime || 0) + sec); } catch (e) { /* ignore */ }
    toast((sec > 0 ? '+' : '') + sec + 's', 900);
    showInfo();
  }

  /* ---------- player: OK opens the guide at the bottom ---------- */

  function openDock() {
    var rows = guideRows(state.guide || {}), cur = currentChannel();
    var at = 0;
    for (var i = 0; i < rows.length; i++) { if (cur && rows[i].ch.path === cur.path) { at = i; } }
    state.panel = { kind: 'dock', rows: rows, index: at, current: cur ? cur.path : null };
    drawDock();
    if (!state.guide) { loadGuide(function (g) { state.guide = g; if (state.panel && state.panel.kind === 'dock') { state.panel.rows = guideRows(g); drawDock(); } }); }
  }

  function drawDock() {
    var p = state.panel;
    var old = state.app.querySelector('.etv-dock');
    if (old) { old.parentNode.removeChild(old); }
    var dock = el('div', 'etv-dock');
    var head = el('div', 'etv-dockhead');
    head.appendChild(el('span', 'etv-label', 'CHANNELS'));
    head.appendChild(el('span', 'etv-label etv-off', '◀ ▶ 換台 CHANNEL   黃鍵 回看 YELLOW CATCH-UP'));
    var c = el('div', 'etv-clock etv-n', clock());
    head.appendChild(c);
    dock.appendChild(head);
    var first = Math.max(0, Math.min(p.index - 1, p.rows.length - 3));
    drawGuide(dock, p.rows, { first: first, count: 3, focusRow: p.index, focusCol: 0, current: p.current });
    state.app.appendChild(dock);
  }

  function closePanel() {
    if (!state.panel || !state.app) { state.panel = null; return; }
    var n = state.app.querySelector(state.panel.kind === 'dock' ? '.etv-dock' : '.etv-list');
    if (n) { n.parentNode.removeChild(n); }
    state.panel = null;
  }

  function dockKey(code) {
    var p = state.panel, n = p.rows.length;
    if (!n) { closePanel(); return true; }
    if (code === K.UP) { p.index = (p.index - 1 + n) % n; drawDock(); }
    else if (code === K.DOWN) { p.index = (p.index + 1) % n; drawDock(); }
    else if (code === K.ENTER) { var ch = p.rows[p.index].ch; closePanel(); playChannel(ch); }
    else if (code === K.YELLOW) { closePanel(); openCatchup(); }
    else if (code === K.LEFT || code === K.RIGHT) { closePanel(); zap(code === K.LEFT ? -1 : 1); }
    else if (code === K.BACK || code === K.ESC || code === K.RED) { closePanel(); }
    return true;
  }

  /* ---------- catch-up: ELTA's own schedule under the live player ---------- */

  function scheduleRows() {
    var out = [];
    var items = toArray(document.querySelectorAll('li'));
    for (var i = 0; i < items.length; i++) {
      if (state.app && state.app.contains(items[i])) { continue; }
      var text = trim(items[i].textContent);
      var m = /^(\d{1,2}:\d{2})/.exec(text);
      if (!m) { continue; }
      var act = null, all = toArray(items[i].querySelectorAll('*'));
      for (var j = 0; j < all.length; j++) {
        var at = trim(all[j].textContent);
        if (at === '回看' || at === 'LIVE') { act = all[j]; }
      }
      if (!act) { continue; }
      var actText = trim(act.textContent);
      var title = trim(text.slice(m[0].length).replace(new RegExp(actText + '\\s*$'), ''));
      out.push({ time: m[1], title: title, live: actText === 'LIVE', btn: act, li: items[i] });
    }
    return out;
  }

  // The schedule's date heading, e.g. "2026-12-30(三)", with its previous / next day buttons.
  function scheduleDay() {
    var hs = toArray(document.querySelectorAll('h1, h2, h3, h4, div, span, p')).filter(function (n) {
      var t = trim(n.textContent);
      return t.length < 24 && /^\d{4}-\d{2}-\d{2}/.test(t) && !(state.app && state.app.contains(n));
    });
    var h = hs[hs.length - 1];
    if (!h) { return null; }
    var scope = h.parentElement, bs = [];
    for (var up = 0; up < 3 && scope && bs.length < 2; up++) {
      bs = toArray(scope.querySelectorAll('button, [role="button"]'));
      if (bs.length < 2) { scope = scope.parentElement; }
    }
    return { label: trim(h.textContent), prev: bs[0] || null, next: bs.length > 1 ? bs[bs.length - 1] : null };
  }

  function waitForSchedule(tries) {
    if (state.mode !== 'player') { return; }
    if (scheduleRows().length) { openCatchup(); return; }
    if (tries < 20) { setTimeout(function () { waitForSchedule(tries + 1); }, 500); }
  }

  function openCatchup() {
    var cur = currentChannel();
    if (!cur || !CATCHUP_CH.test(cur.name)) { toast('這台沒有回看  No catch-up on this channel'); return; }
    var rows = scheduleRows();
    var at = 0;
    for (var i = 0; i < rows.length; i++) { if (rows[i].live) { at = i; } }
    state.panel = { kind: 'catchup', rows: rows, index: rows.length ? Math.max(0, at - 1) : 0 };
    drawCatchup();
  }

  function drawCatchup() {
    var p = state.panel;
    var old = state.app.querySelector('.etv-list');
    if (old) { old.parentNode.removeChild(old); }
    var box = el('div', 'etv-list');
    var day = scheduleDay();
    var h = el('h2', '', 'CATCH-UP');
    h.appendChild(el('small', '', (day ? day.label : '') + '  ◀ ▶ 換日 Day'));
    box.appendChild(h);
    if (!p.rows.length) { box.appendChild(el('div', 'etv-empty', '找不到節目表。Couldn\'t find this channel\'s schedule.')); }
    var first = Math.max(0, Math.min(p.index - 4, p.rows.length - 9));
    for (var i = first; i < Math.min(p.rows.length, first + 9); i++) {
      var r = p.rows[i];
      var it = el('div', 'etv-item' + (i === p.index ? ' etv-focus' : ''), r.title + (r.live ? '  · LIVE' : ''));
      it.insertBefore(el('i', 'etv-n', r.time), it.firstChild);
      box.appendChild(it);
    }
    state.app.appendChild(box);
  }

  function catchupKey(code) {
    var p = state.panel, n = p.rows.length;
    if (code === K.UP && n) { p.index = Math.max(0, p.index - 1); drawCatchup(); }
    else if (code === K.DOWN && n) { p.index = Math.min(n - 1, p.index + 1); drawCatchup(); }
    else if (code === K.LEFT || code === K.RIGHT) {
      var day = scheduleDay(), b = day && (code === K.LEFT ? day.prev : day.next);
      if (b) {
        b.click();
        setTimeout(function () {
          if (state.panel && state.panel.kind === 'catchup') { state.panel.rows = scheduleRows(); state.panel.index = 0; drawCatchup(); }
        }, window.__etvTestShort ? 10 : 1200);
      }
    } else if (code === K.ENTER && n) {
      var r = p.rows[p.index];
      closePanel();
      r.btn.click();
      toast((r.live ? '直播 Live  ' : '回看 Catch-up  ') + r.time + '  ' + r.title, 3500);
      showInfo();
    } else if (code === K.BACK || code === K.ESC || code === K.YELLOW) { closePanel(); }
    return true;
  }
