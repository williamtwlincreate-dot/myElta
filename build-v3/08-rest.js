
  /* ---------- focus movement on forms and tiles ---------- */

  function pickInDirection(fromRect, list, dir, exclude) {
    var best = null, bestScore = Infinity;
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (n === exclude) { continue; }
      var r = rectOf(n), primary, ortho, overlap;
      if (dir === 'right') {
        if (r.cx <= fromRect.cx + 1 || r.right <= fromRect.right - 1) { continue; }
        primary = Math.max(0, r.left - fromRect.right);
        overlap = Math.min(r.bottom, fromRect.bottom) - Math.max(r.top, fromRect.top);
        ortho = Math.abs(r.cy - fromRect.cy);
      } else if (dir === 'left') {
        if (r.cx >= fromRect.cx - 1 || r.left >= fromRect.left + 1) { continue; }
        primary = Math.max(0, fromRect.left - r.right);
        overlap = Math.min(r.bottom, fromRect.bottom) - Math.max(r.top, fromRect.top);
        ortho = Math.abs(r.cy - fromRect.cy);
      } else if (dir === 'down') {
        if (r.cy <= fromRect.cy + 1 || r.bottom <= fromRect.bottom - 1) { continue; }
        primary = Math.max(0, r.top - fromRect.bottom);
        overlap = Math.min(r.right, fromRect.right) - Math.max(r.left, fromRect.left);
        ortho = Math.abs(r.cx - fromRect.cx);
      } else {
        if (r.cy >= fromRect.cy - 1 || r.top >= fromRect.top + 1) { continue; }
        primary = Math.max(0, fromRect.top - r.bottom);
        overlap = Math.min(r.right, fromRect.right) - Math.max(r.left, fromRect.left);
        ortho = Math.abs(r.cx - fromRect.cx);
      }
      var score = primary + ortho * (overlap > 0 ? 0.3 : 2.5);
      if (score < bestScore) { bestScore = score; best = n; }
    }
    return best;
  }

  function appTargets() {
    if (!state.app) { return []; }
    return toArray(state.app.querySelectorAll('.etv-tile, .etv-form input, .etv-form .etv-btn'));
  }

  function focusApp(n) {
    if (state.focused) { state.focused.classList.remove('etv-focus'); }
    state.focused = n;
    if (n) { n.classList.add('etv-focus'); }
  }

  function moveApp(dir) {
    var list = appTargets();
    if (!list.length) { return; }
    if (!state.focused || !state.app.contains(state.focused)) { focusApp(list[0]); return; }
    var next = pickInDirection(rectOf(state.focused), list, dir, state.focused);
    if (next) { focusApp(next); }
  }

  function pressApp() {
    var n = state.focused;
    if (!n) { return; }
    if (isTextInput(n)) { n.focus(); return; }   // opens the TV keyboard
    if (n.__etvAction) { n.__etvAction(); }
  }

  function formButton(text, action, ghost) {
    var b = el('div', 'etv-btn' + (ghost ? ' etv-ghost' : ''), text);
    b.__etvAction = action;
    return b;
  }

  /* ---------- sign in (our form fills ELTA's) ---------- */

  function showSignin() {
    state.mode = 'signin';
    stopPlayback();
    var app = makeApp('solid');
    topBar(app, 'signin', -1);
    var form = el('div', 'etv-form');
    form.appendChild(el('h1', '', '登入 Sign in'));
    form.appendChild(el('p', '', '用你的 ELTA 帳號登入一次就好。Sign in once with your ELTA account.'));
    var email = el('input');
    email.type = 'email';
    email.placeholder = 'Email';
    email.setAttribute('autocomplete', 'username');
    var pass = el('input');
    pass.type = 'password';
    pass.placeholder = '密碼 Password';
    pass.setAttribute('autocomplete', 'current-password');
    form.appendChild(email);
    form.appendChild(pass);
    var msg = el('div', 'etv-msg', '');
    form.appendChild(formButton('登入 Sign in', function () { submitSignin(email, pass, msg); }));
    form.appendChild(formButton('改用 ELTA 原登入頁 Use ELTA\'s sign-in page', showPage, true));
    form.appendChild(msg);
    app.appendChild(form);
    footer(app, [['OK', '輸入 Type'], ['Back', '直播 LIVE']]);
    focusApp(email);
  }

  function setNativeValue(input, value) {
    // Frameworks like React and Vue only notice a value set through the native setter.
    var desc = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value');
    if (desc && desc.set) { desc.set.call(input, value); } else { input.value = value; }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  // ELTA's sign-in box isn't a <form>, and its header has a search box and a search
  // button first in the page. So look only inside the smallest block around the password
  // field, take the text field just before it, and the button that says 登入.
  function eltaLoginFields() {
    var notOurs = function (n) { return !state.app || !state.app.contains(n); };
    var pw = toArray(document.querySelectorAll('input[type="password"]')).filter(notOurs)[0];
    if (!pw) { return null; }
    var TEXTS = 'input[type="email"], input[type="text"], input[type="tel"], input:not([type])';
    var box = pw.parentElement, user = null, submit = null;
    for (var up = 0; up < 6 && box && !(user && submit); up++) {
      var fields = toArray(box.querySelectorAll(TEXTS)).filter(notOurs);
      user = null;
      for (var i = 0; i < fields.length; i++) {
        // the last text field that comes before the password field
        if (fields[i].compareDocumentPosition(pw) & 4) { user = fields[i]; }
      }
      var buttons = toArray(box.querySelectorAll('button, input[type="submit"], a, [role="button"]')).filter(notOurs);
      submit = null;
      for (var b = 0; b < buttons.length; b++) {
        var label = (buttons[b].textContent || buttons[b].value || '').replace(/\s+/g, '');
        if (/^(登入|登录|Login|Signin|會員登入)$/i.test(label) && (buttons[b].compareDocumentPosition(pw) & 2)) { submit = buttons[b]; break; }
      }
      if (!(user && submit)) { box = box.parentElement; }
    }
    return user ? { user: user, pw: pw, form: pw.form, submit: submit } : null;
  }

  // A message ELTA shows after sign-in (wrong password, device limit ...), hidden behind
  // our screen. Returns its text, or ''.
  function eltaMessage() {
    var sel = '[role="dialog"], [role="alertdialog"], .modal.show, .modal.in, .swal2-popup, .swal-modal, .sweet-alert, ' +
      '.el-message, .el-message-box, .layui-layer, .toast, .alert, .error, .err, .invalid-feedback, .help-block';
    var list = toArray(document.querySelectorAll(sel));
    for (var i = 0; i < list.length; i++) {
      if (state.app && state.app.contains(list[i])) { continue; }
      var cs = window.getComputedStyle(list[i]);
      if (cs.display === 'none') { continue; }
      var t = trim(list[i].textContent);
      if (t && t.length > 1) { return t.slice(0, 140); }
    }
    return '';
  }

  function submitSignin(email, pass, msg) {
    if (!email.value || !pass.value) { msg.textContent = '請輸入 Email 和密碼  Enter your email and password'; return; }
    var f = eltaLoginFields();
    if (!f) { msg.textContent = '找不到 ELTA 的登入欄位，請改用原登入頁  Use ELTA\'s sign-in page'; return; }
    setNativeValue(f.user, email.value);
    setNativeValue(f.pw, pass.value);
    pass.value = '';          // don't keep the password on our screen
    msg.textContent = '登入中…  Signing in…';
    if (f.submit) { f.submit.click(); }
    else if (f.form && f.form.requestSubmit) { f.form.requestSubmit(); }
    else if (f.form) { f.form.submit(); }
    else {
      var ev = { bubbles: true, keyCode: 13, which: 13, key: 'Enter' };
      f.pw.dispatchEvent(new KeyboardEvent('keydown', ev));
      f.pw.dispatchEvent(new KeyboardEvent('keyup', ev));
    }
    var checks = 0;
    var check = function () {
      if (state.mode !== 'signin' || !isLoginPage()) { return; }
      checks++;
      var said = eltaMessage();
      if (said) {
        msg.textContent = 'ELTA：' + said + '  (藍鍵看原網頁 Blue shows ELTA\'s page)';
      } else if (checks >= 5) {
        msg.textContent = '還沒登入成功，請改用 ELTA 原登入頁  Not signed in yet: try ELTA\'s sign-in page';
        return;
      }
      setTimeout(check, window.__etvTestShort ? 20 : 2000);
    };
    setTimeout(check, window.__etvTestShort ? 20 : 2000);
  }

  /* ---------- My team (a word searched on ELTA, kept on the TV) ---------- */

  function showTeamForm() {
    state.mode = 'team';
    var app = makeApp('solid');
    topBar(app, 'replays', -1);
    var form = el('div', 'etv-form');
    form.appendChild(el('h1', '', '我的球隊 My team'));
    form.appendChild(el('p', '', '輸入 ELTA 標題裡的隊名，例如「利物浦」。Type the team name as ELTA writes it.'));
    var input = el('input');
    input.type = 'text';
    input.placeholder = '隊名 Team';
    input.value = store('team') || '';
    form.appendChild(input);
    var msg = el('div', 'etv-msg', '');
    form.appendChild(formButton('儲存 Save', function () {
      var t = trim(input.value);
      if (!t) { msg.textContent = '請輸入隊名  Type a team name'; return; }
      store('team', t);
      if (state.rep) { state.rep.team = null; }
      state.r.row = R_TEAM; state.r.cols[R_TEAM] = 0;
      showReplays(true);
      loadTeam(t, function (vids) { repData().team = vids; repaintReplays(); });
    }));
    if (store('team')) {
      form.appendChild(formButton('移除球隊 Remove team', function () {
        try { window.localStorage.removeItem('etv.team'); } catch (e) { /* ignore */ }
        if (state.rep) { state.rep.team = null; }
        showReplays(true);
      }, true));
    }
    form.appendChild(msg);
    app.appendChild(form);
    footer(app, [['OK', '輸入 Type'], ['Back', '重播 Replays']]);
    focusApp(input);
  }

  /* ---------- ELTA's own page (Blue) ---------- */

  var CLICKABLE = 'a[href], button, input, select, textarea, [role="button"], [role="link"], [onclick], [tabindex]:not([tabindex="-1"])';

  function showPage() {
    state.mode = 'page';
    closePanel();
    lower();
    if (state.startTimer) { clearTimeout(state.startTimer); }
    var app = document.getElementById('etv-app');
    if (app) { app.parentNode.removeChild(app); }
    state.app = null;
    document.documentElement.classList.remove('etv-on');
    var b = el('div', '', 'ELTA 原網頁 · Back 回到 myELTA');
    b.id = 'etv-badge';
    document.body.appendChild(b);
    state.focused = null;
    movePage('down');
  }

  function leavePage() {
    var b = document.getElementById('etv-badge');
    if (b) { b.parentNode.removeChild(b); }
    if (state.focused) { state.focused.classList.remove('etv-pagefocus'); }
    state.focused = null;
    route();
  }

  function pageTargets() {
    return toArray(document.querySelectorAll(CLICKABLE)).filter(function (n) {
      return n.id !== 'etv-badge' && isVisible(n);
    });
  }

  function movePage(dir) {
    var list = pageTargets();
    if (!list.length) { return; }
    var cur = state.focused;
    var fresh = !cur || !document.documentElement.contains(cur);
    var next = fresh ? list[0] : pickInDirection(rectOf(cur), list, dir, cur);
    if (!next) {
      if (dir === 'down') { window.scrollBy(0, 300); }
      if (dir === 'up') { window.scrollBy(0, -300); }
      return;
    }
    if (cur) { cur.classList.remove('etv-pagefocus'); }
    state.focused = next;
    next.classList.add('etv-pagefocus');
    if (next.scrollIntoViewIfNeeded) { next.scrollIntoViewIfNeeded(true); } else if (next.scrollIntoView) { next.scrollIntoView(false); }
  }

  function pressPage() {
    var n = state.focused;
    if (!n) { return; }
    if (isTextInput(n) || n.tagName.toLowerCase() === 'select') { n.focus(); return; }
    n.click();
  }

  /* ---------- keys ---------- */

  function onKey(e) {
    if (handle(e.keyCode)) {
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) { e.stopImmediatePropagation(); }
    }
  }

  // Closing the TV keyboard (Done or Back) can blur the field first and then send Back.
  // A Back that comes right after typing only closes the keyboard; it never leaves the screen.
  function justTyped() { return Date.now() - (state.typedAt || 0) < 1500; }

  function pageKey(code, typing, active) {
    if (code === K.IME_DONE || code === K.IME_CANCEL) { if (typing) { active.blur(); } return true; }
    if (code === K.BACK || code === K.ESC || code === K.BLUE) {
      if (typing) { active.blur(); return true; }
      if (code !== K.BLUE && justTyped()) { return true; }
      leavePage();
      return true;
    }
    if (typing && (code === K.LEFT || code === K.RIGHT || code === K.ENTER)) { return false; }
    if (code === K.LEFT) { movePage('left'); return true; }
    if (code === K.RIGHT) { movePage('right'); return true; }
    if (code === K.UP) { if (typing) { active.blur(); } movePage('up'); return true; }
    if (code === K.DOWN) { if (typing) { active.blur(); } movePage('down'); return true; }
    if (code === K.ENTER) { pressPage(); return true; }
    return false;
  }

  function formKey(code, typing, active) {
    if (code === K.BACK || code === K.ESC) {
      if (typing) { active.blur(); return true; }
      if (justTyped()) { return true; }
      if (state.mode === 'team') { showReplays(true); } else { go(HOME_PATH); }
      return true;
    }
    if (typing && (code === K.LEFT || code === K.RIGHT) && active.value) { return false; }
    if (typing && (code === K.ENTER || code === K.IME_DONE)) { active.blur(); moveApp('down'); return true; }
    if (typing && code === K.IME_CANCEL) { active.blur(); return true; }
    if (code === K.LEFT) { moveApp('left'); return true; }
    if (code === K.RIGHT) { moveApp('right'); return true; }
    if (code === K.UP) { if (typing) { active.blur(); } moveApp('up'); return true; }
    if (code === K.DOWN) { if (typing) { active.blur(); } moveApp('down'); return true; }
    if (code === K.ENTER) { pressApp(); return true; }
    return true;
  }

  function playerKey(code) {
    var vod = state.mode === 'vod';
    if (code === K.ENTER) {
      if (!state.playing && state.needsOk) { var v0 = mainVideo(); if (v0) { tryPlay(v0); } }
      else if (vod) { togglePlay(); }
      else { openDock(); }
      return true;
    }
    if (code === K.PLAYPAUSE) { togglePlay(); return true; }
    if (code === K.PLAY) { var v1 = mainVideo(); if (v1) { tryPlay(v1); } showInfo(); return true; }
    if (code === K.PAUSE) { var v2 = mainVideo(); if (v2) { v2.pause(); } showInfo(); return true; }
    if (code === K.RW) { seek(-10); return true; }
    if (code === K.FF) { seek(30); return true; }
    if (vod) {
      if (code === K.LEFT) { seek(-10); return true; }
      if (code === K.RIGHT) { seek(10); return true; }
      if (code === K.UP || code === K.DOWN) { showInfo(); return true; }
      if (code === K.BACK || code === K.ESC || code === K.STOP) { go(HOME_PATH + '#replays'); return true; }
      return true;
    }
    // Live: Left / Right change channel, Up / Down (or Red, or OK) open the guide dock.
    if (code === K.LEFT) { zap(-1); return true; }
    if (code === K.RIGHT) { zap(1); return true; }
    if (code === K.UP || code === K.DOWN || code === K.RED) { openDock(); return true; }
    if (code === K.BACK || code === K.ESC || code === K.STOP) { go(HOME_PATH); return true; }
    return true;
  }

  function handle(code) {
    var active = document.activeElement;
    var typing = isTextInput(active);

    // While a text field is focused the TV keyboard is up: every key belongs to it
    // (arrows move on the keyboard, OK types a letter). Only its Done / Cancel keys and
    // Back are ours, and they just close the keyboard.
    if (typing) {
      if (code === K.IME_DONE || code === K.IME_CANCEL || code === K.BACK || code === K.ESC) {
        active.blur();
        state.typedAt = Date.now();
        if (code === K.IME_DONE && state.mode !== 'page' && appTargets().length) { moveApp('down'); }
        return true;
      }
      return false;
    }

    if (state.mode === 'page') { return pageKey(code, typing, active); }

    if (state.panel) {
      if (state.panel.kind === 'dock') { return dockKey(code); }
      if (state.panel.kind === 'catchup') { return catchupKey(code); }
      if (state.panel.kind === 'versions') { return versionsKey(code); }
    }

    // Keys that work on every one of our screens
    if (code >= 48 && code <= 57 && !typing) { digit(String(code - 48)); return true; }
    if (code === K.CH_UP) { zap(-1); return true; }
    if (code === K.CH_DOWN) { zap(1); return true; }
    if (code === K.GREEN) {
      var last = store(state.mode === 'player' ? 'prev' : 'last');
      if (last && last.path && last.path !== playPathOf(path())) {
        playChannel(findChannel(last.path) || { path: last.path, name: last.name, num: '' });
      } else if (state.mode === 'player') { showInfo(); }
      else { toast('還沒有看過的頻道  Nothing watched yet'); }
      return true;
    }
    if (code === K.YELLOW) {
      if (state.mode === 'player' && state.playing) { openCatchup(); }
      else if (state.mode === 'home') { showReplays(); }
      else { go(HOME_PATH); }
      return true;
    }
    if (code === K.BLUE) { showPage(); return true; }

    var onTiles = appTargets().length > 0;
    if ((state.mode === 'player' || state.mode === 'vod') && !onTiles) { return playerKey(code); }
    if (state.mode === 'home') {
      if (code === K.BACK || code === K.ESC) { toast('按遙控器的 Exit 離開  Press Exit to leave'); return true; }
      homeKey(code);
      return true;
    }
    if (state.mode === 'replays') { replaysKey(code); return true; }
    return formKey(code, typing, active);  // sign in, My team, "video didn't start"
  }

  /* ---------- start ---------- */

  function route() {
    closePanel();
    noteSignIn(document);
    if (isPlayPage()) { showPlayer(false); }
    else if (isVodPage()) { showPlayer(true); }
    else if (isLoginPage()) { showSignin(); }
    else if (/replays/.test(window.location.hash || '')) { showReplays(); }
    else { showHome(); }
    refreshChannels(function () { if (state.mode === 'home') { showHome(true); } });
    loadGuide(function (g) {
      state.guide = g;
      if (state.mode === 'home') { showHome(true); }
      if (state.mode === 'player') { updateLiveStrip(); }
    });
  }

  function start() {
    addStyles();
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('focusout', function (e) { if (isTextInput(e.target)) { state.typedAt = Date.now(); } }, true);
    route();
    setInterval(function () {
      var c = document.getElementById('etv-clock');
      if (c) { c.textContent = clock(); }
      if (state.mode !== 'player' && state.mode !== 'vod' && state.mode !== 'page') { stopPlayback(); }
      // Keep the guide current: re-read it when the cache runs out.
      if (state.mode === 'home' && !cached('guide', FRESH_MS)) {
        loadGuide(function (g) { state.guide = g; if (state.mode === 'home') { showHome(true); } });
      }
    }, 30000);
  }

  // Take the screen over as early as possible so ELTA's page never flashes up.
  if (document.documentElement) { document.documentElement.classList.add('etv-on'); addStyles(); }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', start); } else { start(); }

  window.__eltaTv.handle = handle;
  window.__eltaTv.state = state;
})();
