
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
      if (n >= 1 && n <= list.length) { playChannel(list[n - 1]); } else { toast(T('沒有第 ' + n + ' 台', 'No channel ' + n)); }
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
    return trim((document.title || '').split('|')[0]) || T('重播', 'Replay');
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
      label = pm.date || T('重播', 'REPLAY');
      sub = (pm.league ? pm.league + ' · ' : '') + (pm.version || T('重播', 'Replay'));
      title = pm.home ? matchLine(pm) : title;
    } else {
      var ch = currentChannel() || { name: T('頻道', 'Channel'), num: '' };
      var before = store('watching');
      if (before && before.path && before.path !== playPathOf(path())) { store('prev', before); }
      store('watching', { path: playPathOf(path()), name: ch.name });
      store('last', { path: playPathOf(path()), name: ch.name });
      label = ch.num ? pad(ch.num) : T('直播', 'LIVE');
      title = ch.name;
      var row = null, rows = guideRows(state.guide || {});
      for (var i = 0; i < rows.length; i++) { if (rows[i].ch.path === ch.path) { row = rows[i]; } }
      if (row && row.now) { var p2 = parseMatch(row.now.title); title = p2.home ? matchLine(p2) : row.now.title; }
      sub = T('直播', 'LIVE') + '  ·  ' + ch.name;
    }
    var center = el('div', 'etv-center');
    center.id = 'etv-status';
    center.appendChild(el('div', 'etv-big', T('正在開啟 ', 'Starting ') + title + ' …'));
    center.appendChild(el('div', 'etv-small2', T('請稍候', 'One moment')));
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
    if (state.mode === 'vod') { resumeIfSwitched(v); }
    showInfo();
    soundHintSoon();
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
          if (s) { s.firstChild.textContent = T('按 OK 開始播放', 'Press OK to start'); s.lastChild.textContent = T('電視在等你按 OK', 'The TV is waiting for OK'); }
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
    box.appendChild(el('div', 'etv-big', T('影片沒有開始', 'The video didn\'t start')));
    box.appendChild(el('div', 'etv-small2', T('可能要先登入，或 ELTA 有訊息要給你看。', 'You may need to sign in, or ELTA is showing a message.')));
    var row = el('div', 'etv-tiles');
    row.appendChild(tile(T('再試一次', 'Try again'), '', function () { window.location.reload(); }));
    row.appendChild(tile(T('登入', 'Sign in'), '', function () { go('/member/login'); }));
    row.appendChild(tile(T('ELTA 原網頁', 'ELTA\'s page'), T('看 ELTA 的訊息', 'See ELTA\'s message'), showPage));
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

  /* ---------- seeking in replays ---------- */

  // h:mm:ss or m:ss
  function hms(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
    return (h ? h + ':' + pad(m) : String(m)) + ':' + pad(s);
  }

  function canSeek(v) { return v && isFinite(v.duration) && v.duration > 0; }

  // Seek bar: each press moves a preview; held or quick presses move further each time
  // (10 s, then 30 s, then 1 min, then 3 min). The video jumps once you stop pressing.
  function seekNudge(dir) {
    var v = mainVideo();
    if (!v) { return; }
    if (!canSeek(v)) { seekNow(dir * 10); return; }
    var t = Date.now(), s = state.seek;
    if (!s || t - s.last > 800) { s = state.seek = { target: v.currentTime || 0, n: 0, dir: dir }; }
    if (s.dir !== dir) { s.n = 0; s.dir = dir; }
    s.n++;
    var step = s.n <= 3 ? 10 : s.n <= 6 ? 30 : s.n <= 10 ? 60 : 180;
    s.target = Math.max(0, Math.min(v.duration - 1, s.target + dir * step));
    s.last = t;
    s.label = (dir > 0 ? '▶▶ +' : '◀◀ -') + (step >= 60 ? step / 60 + T(' 分', ' min') : step + T(' 秒', ' s'));
    if (state.seekHide) { clearTimeout(state.seekHide); }
    drawSeek();
    commitSeekSoon(window.__etvTestShort ? 15 : 900);
  }

  function seekTo(sec, label) {
    var v = mainVideo();
    if (!canSeek(v)) { return; }
    state.seek = { target: Math.max(0, Math.min(v.duration - 1, sec)), n: 0, dir: 0, last: Date.now(), label: label };
    drawSeek();
    commitSeekSoon(window.__etvTestShort ? 15 : 400);
  }

  function seekNow(sec) {
    var v = mainVideo();
    if (!v) { return; }
    try { v.currentTime = Math.max(0, (v.currentTime || 0) + sec); } catch (e) { /* ignore */ }
    toast((sec > 0 ? '+' : '') + sec + 's', 900);
    showInfo();
  }

  function commitSeekSoon(ms) {
    if (state.seekTimer) { clearTimeout(state.seekTimer); }
    state.seekTimer = setTimeout(commitSeek, ms);
  }

  function commitSeek() {
    var s = state.seek, v = mainVideo();
    if (state.seekTimer) { clearTimeout(state.seekTimer); state.seekTimer = null; }
    if (!s || !v) { return; }
    try { v.currentTime = s.target; } catch (e) { /* ignore */ }
    if (v.paused) { tryPlay(v); }
    state.seek = null;
    drawSeek();
    fadeSeekLater(3000);
  }

  function hideSeek() {
    var bar = state.app && state.app.querySelector('.etv-seek');
    if (bar) { bar.parentNode.removeChild(bar); }
  }

  function seekShown() { return !!(state.app && state.app.querySelector('.etv-seek')); }

  // Up or Back while the bar is up: put it away. A move you haven't confirmed is dropped.
  function closeSeek() {
    if (state.seekTimer) { clearTimeout(state.seekTimer); state.seekTimer = null; }
    if (state.seekHide) { clearTimeout(state.seekHide); state.seekHide = null; }
    state.seek = null;
    state.minDigits = '';
    hideSeek();
  }

  // Number keys in a replay: type the minute to jump to (e.g. 6 7 = 67:00).
  function seekDigit(d) {
    var v = mainVideo();
    if (!canSeek(v)) { return; }
    state.minDigits = (state.minDigits + d).slice(-3);
    var min = parseInt(state.minDigits, 10);
    state.seek = { target: Math.min(v.duration - 1, min * 60), n: 0, dir: 0, last: Date.now(), label: T('跳到 ', 'Go to ') + min + ':00' };
    drawSeek();
    if (state.seekTimer) { clearTimeout(state.seekTimer); }
    state.seekTimer = setTimeout(function () { state.minDigits = ''; commitSeek(); }, window.__etvTestShort ? 15 : 1500);
  }

  // Netflix-style bar along the bottom: the match title, the line with what you've watched,
  // a volt thumb you move with Left / Right (its time shown above it), and the total time.
  function drawSeek() {
    var v = mainVideo();
    if (!state.app || !canSeek(v)) { return; }
    var s = state.seek, cur = v.currentTime || 0, target = s ? s.target : cur;
    hideSeek();
    var bar = el('div', 'etv-seek');
    var head = el('div', 'etv-seekhead');
    var tb = document.querySelector('#etv-info b');
    head.appendChild(el('span', 'etv-seektitle', tb ? tb.textContent : ''));
    if (s && s.label) { head.appendChild(el('span', 'etv-seeklbl', s.label)); }
    if (v.paused && !s) { head.appendChild(el('span', 'etv-seeklbl', '❚❚ ' + T('暫停', 'Paused'))); }
    bar.appendChild(head);
    var row = el('div', 'etv-seekrow');
    var line = el('div', 'etv-seekline');
    var played = el('i', 'etv-played');
    played.style.width = (cur / v.duration * 100) + '%';
    line.appendChild(played);
    if (s) {
      var ahead = el('i', 'etv-ahead');
      var a = Math.min(cur, target), b = Math.max(cur, target);
      ahead.style.left = (a / v.duration * 100) + '%';
      ahead.style.width = ((b - a) / v.duration * 100) + '%';
      line.appendChild(ahead);
    }
    var thumb = el('b', 'etv-seekmark');
    thumb.style.left = (target / v.duration * 100) + '%';
    thumb.appendChild(el('span', 'etv-n etv-seekt', hms(target)));
    line.appendChild(thumb);
    row.appendChild(line);
    row.appendChild(el('span', 'etv-n etv-seekd', hms(v.duration)));
    bar.appendChild(row);
    var foot = el('div', 'etv-seekfoot');
    foot.appendChild(el('div', 'etv-seekhint', T('◀ ▶ 快轉（按住更快）  ·  OK 確定 / 暫停  ·  ▲ / Back 收起  ·  ▼ 聲音', '◀ ▶ Skip (hold for faster)  ·  OK Confirm / Pause  ·  ▲ / Back Hide  ·  ▼ Audio')));
    foot.appendChild(soundButton(state.seekBtn));
    bar.appendChild(foot);
    state.app.appendChild(bar);
  }

  // Hide the bar a few seconds after the last move, but keep it while paused.
  function fadeSeekLater(ms) {
    if (state.seekHide) { clearTimeout(state.seekHide); }
    state.seekHide = setTimeout(function () {
      var v = mainVideo();
      if (v && v.paused && !window.__etvTestShort) { return; }
      hideSeek();
    }, window.__etvTestShort ? 30 : ms);
  }

  function vodKey(code) {
    // On the bar's sound button: OK opens the menu, Up goes back to the line, Back hides the bar.
    if (state.seekBtn && seekShown()) {
      if (code === K.ENTER) { state.seekBtn = false; openSound(); return true; }
      if (code === K.UP) { state.seekBtn = false; drawSeek(); fadeSeekLater(4000); return true; }
      if (code === K.BACK || code === K.ESC) { closeSeek(); return true; }
      if (code === K.DOWN || code === K.LEFT || code === K.RIGHT) { return true; }
    }
    state.seekBtn = false;
    if (code === K.LEFT || code === K.RW) { seekNudge(-1); return true; }
    if (code === K.RIGHT || code === K.FF) { seekNudge(1); return true; }
    // Up: hide the bar when it's up, show it when it isn't.
    if (code === K.UP) {
      if (seekShown()) { closeSeek(); } else { drawSeek(); fadeSeekLater(4000); }
      return true;
    }
    // Down: with the bar up, to its sound button; with the bar gone, nothing (his choice).
    if (code === K.DOWN) {
      if (seekShown()) {
        state.seekBtn = true; state.seek = null;
        if (state.seekHide) { clearTimeout(state.seekHide); }
        drawSeek();
      }
      return true;
    }
    // Back with the bar up only hides it; with the bar gone, Back returns to Replays.
    if ((code === K.BACK || code === K.ESC) && seekShown()) { closeSeek(); return true; }
    if (code >= 48 && code <= 57) { seekDigit(String(code - 48)); return true; }
    if (code === K.ENTER) {
      if (state.seek) { commitSeek(); return true; }
      togglePlay();
      drawSeek();
      fadeSeekLater(4000);
      return true;
    }
    return false;
  }


  /* ---------- player: sound (Red) ---------- */
  // One menu for every sound choice: the stream's own audio tracks (Chinese / English
  // commentary, when the stream carries more than one) and, on a replay, ELTA's other
  // sound versions of the same match (原音, 雙語 ...). Hidden when there's only one choice.

  var SOUND_VER = /主播|原音|雙語|英語|英文|English|國語|中文|現場音|粵語/i;
  var LANGS = [
    [/^(zh|zho|chi|cmn|chinese|mandarin)|中文|國語|華語/i, '中文', 'Chinese'],
    [/^(yue|cantonese)|粵/i, '粵語', 'Cantonese'],
    [/^(en|eng|english)|英/i, '英文', 'English'],
    [/^(ja|jpn|japanese)|日/i, '日文', 'Japanese'],
    [/^(ko|kor|korean)|韓/i, '韓文', 'Korean'],
    [/原音|natural|ambient|stadium|nat\b/i, '原音（現場聲）', 'Stadium sound']
  ];

  function trackName(t, i) {
    var label = trim(String((t && (t.label || t.name)) || ''));
    var code = trim(String((t && (t.language || t.lang)) || ''));
    for (var k = 0; k < LANGS.length; k++) {
      if (LANGS[k][0].test(label) || LANGS[k][0].test(code)) { return T(LANGS[k][1], LANGS[k][2]); }
    }
    if (label && !/^(und|track ?\d*|audio ?\d*|default)$/i.test(label)) { return label; }
    return T('聲道 ', 'Track ') + (i + 1);
  }

  // The stream's audio tracks: JW Player, Video.js, or the video element itself.
  function streamTracks() {
    try {
      var j = window.jwplayer && window.jwplayer();
      if (j && j.getAudioTracks) {
        var a = j.getAudioTracks() || [], cur = j.getCurrentAudioTrack ? j.getCurrentAudioTrack() : 0;
        if (a.length) {
          return a.map(function (t, i) {
            return { name: trackName(t, i), on: i === cur, act: function () { j.setCurrentAudioTrack(i); } };
          });
        }
      }
    } catch (e) { /* not JW Player */ }
    try {
      var ps = window.videojs && window.videojs.getPlayers ? window.videojs.getPlayers() : null;
      for (var id in ps || {}) {
        var at = ps[id] && ps[id].audioTracks && ps[id].audioTracks();
        if (at && at.length) {
          var out = [];
          for (var n = 0; n < at.length; n++) {
            (function (i) {
              out.push({ name: trackName(at[i], i), on: !!at[i].enabled, act: function () {
                for (var m = 0; m < at.length; m++) { at[m].enabled = m === i; }
              } });
            })(n);
          }
          return out;
        }
      }
    } catch (e) { /* not Video.js */ }
    var v = mainVideo(), nat = v && v.audioTracks;
    if (nat && nat.length) {
      var list = [];
      for (var q = 0; q < nat.length; q++) {
        (function (i) {
          list.push({ name: trackName(nat[i], i), on: !!nat[i].enabled, act: function () {
            for (var m = 0; m < nat.length; m++) { nat[m].enabled = m === i; }
          } });
        })(q);
      }
      return list;
    }
    return [];
  }

  // ELTA's other sound versions of this replay (saved when it was opened from Replays).
  function soundVersions() {
    if (state.mode !== 'vod') { return []; }
    var vod = store('vod');
    if (!vod || !vod.versions) { return []; }
    var vs = vod.versions.filter(function (x) { return SOUND_VER.test(x.label); });
    if (vs.length < 2) { return []; }
    return vs.map(function (x) {
      return { name: x.label, sub: T('ELTA 的另一個版本', 'Another ELTA version'), on: x.url === vod.url, act: function () {
        var vid = mainVideo();
        store('resume', { url: x.url, t: vid && isFinite(vid.currentTime) ? Math.floor(vid.currentTime) : 0 });
        store('vod', { title: x.title, url: x.url, versions: vod.versions });
        go(x.url);
      } };
    });
  }

  function soundChoices() {
    var t = streamTracks();
    var out = t.length > 1 ? t : [];
    return out.concat(soundVersions());
  }

  function hasSound() { return soundChoices().length > 1; }

  // The 聲音 / Audio button on the replay bar. Greyed when there's only one sound.
  function soundButton(focused) {
    var on = hasSound();
    return el('span', 'etv-sbtn etv-soundbtn' + (on ? '' : ' etv-dis') + (focused ? ' etv-focus' : ''),
      T('聲音', 'Audio') + (on ? '' : T('（只有一種）', ' (only one)')));
  }

  function openSound() {
    var items = soundChoices();
    if (items.length < 2) { toast(T('這裡只有一種聲音', 'Only one sound here'), 2500); return; }
    var at = 0;
    for (var i = 0; i < items.length; i++) { if (items[i].on) { at = i; break; } }
    closeSeek();
    state.panel = { kind: 'sound', items: items, index: at };
    drawSound();
  }

  function drawSound() {
    var p = state.panel;
    var old = state.app.querySelector('.etv-list');
    if (old) { old.parentNode.removeChild(old); }
    var box = el('div', 'etv-list etv-sound');
    var h = el('h2', '', T('聲音', 'AUDIO'));
    h.appendChild(el('small', '', T('OK 選擇  ·  Back 關閉', 'OK picks  ·  Back closes')));
    box.appendChild(h);
    p.items.forEach(function (it, i) {
      var row = el('div', 'etv-item' + (i === p.index ? ' etv-focus' : '') + (it.on ? ' etv-on' : ''), it.name);
      row.insertBefore(el('i', 'etv-n', it.on ? '✓' : String(i + 1)), row.firstChild);
      if (it.sub) { row.appendChild(el('small', '', it.sub)); }
      box.appendChild(row);
    });
    state.app.appendChild(box);
  }

  function soundKey(code) {
    var p = state.panel, n = p.items.length;
    if (code === K.UP) { p.index = (p.index - 1 + n) % n; drawSound(); }
    else if (code === K.DOWN) { p.index = (p.index + 1) % n; drawSound(); }
    else if (code === K.ENTER) {
      var it = p.items[p.index];
      closePanel();
      if (!it.on) { it.act(); toast(T('聲音：', 'Audio: ') + it.name, 2500); }
    }
    else if (code >= 49 && code <= 57 && code - 49 < n) { p.index = code - 49; drawSound(); }
    else if (code === K.BACK || code === K.ESC || code === K.RED || code === K.LEFT) { closePanel(); }
    return true;
  }

  // A replay switched to another sound version carries on from the same minute.
  function resumeIfSwitched(v) {
    var r = store('resume');
    if (!r || !r.url || !v) { return; }
    if (path().indexOf(r.url.replace(/\/sports\/play\/1/, '')) === -1 && r.url !== path()) { return; }
    store('resume', null);
    if (r.t > 5) { try { v.currentTime = r.t; } catch (e) { /* ignore */ } }
  }

  // Say once per video when there is a choice of sound.
  function soundHintSoon() {
    setTimeout(function () {
      if ((state.mode === 'vod' || state.mode === 'player') && state.playing && hasSound()) {
        toast(state.mode === 'vod'
          ? T('有其他聲音：按 ▲ 叫出進度列，再按 ▼ 到「聲音」', 'More sound options: ▲ for the bar, then ▼ to Audio')
          : T('有其他聲音：按 OK 叫出頻道表，再按 ▲ 到「聲音」', 'More sound options: OK for the guide, then ▲ to Audio'), 4500);
      }
    }, window.__etvTestShort ? 20 : 2000);
  }

  /* ---------- player: OK opens the guide at the bottom ---------- */

  function openDock() {
    var rows = guideRows(state.guide || {}), cur = currentChannel();
    var at = 0;
    for (var i = 0; i < rows.length; i++) { if (cur && rows[i].ch.path === cur.path) { at = i; } }
    state.panel = { kind: 'dock', rows: rows, index: at, current: cur ? cur.path : null, zone: 'rows', btn: 0 };
    drawDock();
    if (!state.guide) { loadGuide(function (g) { state.guide = g; if (state.panel && state.panel.kind === 'dock') { state.panel.rows = guideRows(g); drawDock(); } }); }
  }

  function drawDock() {
    var p = state.panel;
    var old = state.app.querySelector('.etv-dock');
    if (old) { old.parentNode.removeChild(old); }
    var dock = el('div', 'etv-dock');
    var head = el('div', 'etv-dockhead');
    head.appendChild(el('span', 'etv-label', T('頻道', 'CHANNELS')));
    var btns = el('span', 'etv-dockbtns');
    dockButtons().forEach(function (b, i) {
      btns.appendChild(el('span', 'etv-sbtn' + (b.off ? ' etv-dis' : '') + (p.zone === 'btns' && p.btn === i ? ' etv-focus' : ''), b.name));
    });
    head.appendChild(btns);
    head.appendChild(el('span', 'etv-label etv-off', p.zone === 'btns'
      ? T('◀ ▶ 選擇  ·  OK 確定  ·  ▼ 回頻道', '◀ ▶ Choose  ·  OK Select  ·  ▼ Channels')
      : T('▲ 選項  ·  ◀ ▶ 換台  ·  OK 觀看', '▲ Options  ·  ◀ ▶ Channel  ·  OK Watch')));
    var c = el('div', 'etv-clock etv-n', clock());
    head.appendChild(c);
    dock.appendChild(head);
    var first = Math.max(0, Math.min(p.index - 1, p.rows.length - 3));
    drawGuide(dock, p.rows, { first: first, count: 3, focusRow: p.zone === 'btns' ? -1 : p.index, focusCol: 0, current: p.current });
    state.app.appendChild(dock);
  }

  function closePanel() {
    if (!state.panel || !state.app) { state.panel = null; return; }
    var n = state.app.querySelector(state.panel.kind === 'dock' ? '.etv-dock' : '.etv-list');
    if (n) { n.parentNode.removeChild(n); }
    state.panel = null;
  }

  // The dock's buttons: sound, catch-up, previous channel (no colour keys needed).
  function dockButtons() {
    var cur = currentChannel(), prev = store('prev');
    return [
      { name: T('聲音', 'Audio'), off: !hasSound(), act: function () { openSound(); } },
      { name: T('回看', 'Catch-up'), off: !(cur && CATCHUP_CH.test(cur.name)), act: function () { openCatchup(); } },
      { name: T('上一台', 'Previous'), off: !(prev && prev.path && prev.path !== playPathOf(path())), act: prevChannel }
    ];
  }

  function prevChannel() {
    var last = store('prev');
    if (last && last.path && last.path !== playPathOf(path())) {
      playChannel(findChannel(last.path) || { path: last.path, name: last.name, num: '' });
      return true;
    }
    toast(T('還沒有上一台', 'No previous channel yet'));
    return false;
  }

  function dockKey(code) {
    var p = state.panel, n = p.rows.length;
    if (p.zone === 'btns') {
      var bs = dockButtons();
      if (code === K.LEFT) { p.btn = Math.max(0, p.btn - 1); drawDock(); }
      else if (code === K.RIGHT) { p.btn = Math.min(bs.length - 1, p.btn + 1); drawDock(); }
      else if (code === K.DOWN) { p.zone = 'rows'; drawDock(); }
      else if (code === K.ENTER) {
        var b = bs[p.btn];
        if (b.off && p.btn === 0) { toast(T('這台只有一種聲音', 'Only one sound on this channel')); return true; }
        closePanel(); b.act();
      }
      else if (code === K.BACK || code === K.ESC || code === K.UP) { closePanel(); }
      return true;
    }
    if (!n) { closePanel(); return true; }
    if (code === K.UP && p.index === 0) { p.zone = 'btns'; p.btn = 0; drawDock(); return true; }
    if (code === K.UP) { p.index = (p.index - 1 + n) % n; drawDock(); }
    else if (code === K.DOWN) { p.index = (p.index + 1) % n; drawDock(); }
    else if (code === K.ENTER) { var ch = p.rows[p.index].ch; closePanel(); playChannel(ch); }
    else if (code === K.YELLOW) { closePanel(); openCatchup(); }
    else if (code === K.LEFT || code === K.RIGHT) { closePanel(); zap(code === K.LEFT ? -1 : 1); }
    else if (code === K.RED && hasSound()) { closePanel(); openSound(); }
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
    if (!cur || !CATCHUP_CH.test(cur.name)) { toast(T('這台沒有回看', 'No catch-up on this channel')); return; }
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
    var h = el('h2', '', T('回看', 'CATCH-UP'));
    h.appendChild(el('small', '', (day ? day.label : '') + T('  ◀ ▶ 換日', '  ◀ ▶ Day')));
    box.appendChild(h);
    if (!p.rows.length) { box.appendChild(el('div', 'etv-empty', T('找不到這台的節目表。', 'Couldn\'t find this channel\'s schedule.'))); }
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
      toast((r.live ? T('直播  ', 'Live  ') : T('回看  ', 'Catch-up  ')) + r.time + '  ' + r.title, 3500);
      showInfo();
    } else if (code === K.BACK || code === K.ESC || code === K.YELLOW) { closePanel(); }
    return true;
  }
