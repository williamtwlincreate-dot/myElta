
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

  /* ---------- account: signed in, or sign in (our form fills ELTA's) ---------- */

  // The Account tab. Signed in: show it right here. Signed out: ELTA's sign-in page,
  // where our form takes over. Not known yet: ask ELTA's front page, then decide.
  function openAccount() {
    noteSignIn(document);
    if (state.signedIn === true) { showAccount(); return; }
    if (state.signedIn === false) { showAccount('out'); return; }
    showAccount('checking');
    fetchDoc('/', function (doc) {
      if (state.mode !== 'account') { return; }
      if (doc && !state.account) { state.account = accountName(doc); }
      if (doc && !state.logoutUrl) { state.logoutUrl = logoutLink(doc); }
      showAccount(state.signedIn === true ? null : (state.signedIn === false ? 'out' : 'unknown'));
    });
  }

  function leaveAccount() {
    if (path() === HOME_PATH) { showHome(); } else { go(HOME_PATH); }
  }

  // ELTA's own sign-out link, when its header shows one.
  function logoutLink(doc) {
    var as = (doc || document).querySelectorAll('a');
    for (var i = 0; i < as.length; i++) {
      var h = as[i].getAttribute('href') || '', t = trim(as[i].textContent);
      if (/logout|signout/i.test(h) || t === '登出' || /^log ?out$/i.test(t)) { return h && !/^javascript/i.test(h) ? h : null; }
    }
    return null;
  }

  // The myELTA app (1.0.2 and later) sets window.__myELTA_APP__ before this module runs;
  // without it the module was opened by TizenBrew itself.
  function versionLine() {
    var a = window.__myELTA_APP__;
    return (a && a.version ? 'App ' + a.version : 'TizenBrew') + ' · myELTA ' + window.__eltaTv.version;
  }

  // Settings: the ELTA account (signed in or not, sign in / out) and the app's language.
  function showAccount(how, focusLang) {
    state.mode = 'account';
    stopPlayback();
    var app = makeApp('solid');
    topBar(app, 'account', -1);
    var form = el('div', 'etv-form etv-settings');
    form.appendChild(el('h1', '', T('設定', 'Settings')));
    form.appendChild(el('h2', '', T('帳號', 'Account')));
    if (how === 'checking') {
      form.appendChild(el('div', 'etv-acct', T('檢查中…', 'Checking…')));
    } else if (how === 'out') {
      form.appendChild(el('div', 'etv-acct etv-acct-out', T('未登入', 'Not signed in')));
      form.appendChild(el('p', '', T('用你的 ELTA 帳號登入一次就好。', 'Sign in once with your ELTA account.')));
      form.appendChild(formButton(T('登入', 'Sign in'), function () { go('/member/login'); }));
    } else if (how === 'unknown') {
      form.appendChild(el('div', 'etv-acct etv-acct-unsure', T('看不出是否已登入', 'Couldn\'t tell if you\'re signed in')));
      form.appendChild(el('p', '', T('如果直播能看，就是已登入。', 'If live channels play, you\'re signed in.')));
      form.appendChild(formButton(T('登入', 'Sign in'), function () { go('/member/login'); }));
    } else {
      if (!state.account) { state.account = accountName(document); }
      form.appendChild(el('div', 'etv-acct', '✓ ' + T('已登入', 'Signed in')));
      form.appendChild(el('p', 'etv-acctname', state.account ? state.account : T('已用你的 ELTA 帳號登入。', 'Signed in with your ELTA account.')));
      form.appendChild(formButton(T('登入的裝置', 'Signed-in devices'), function () { go('/member/devices_manage'); }, true));
      var out = logoutLink(document) || state.logoutUrl;
      if (out) {
        var ob = formButton(T('登出', 'Sign out'), function () {
          if (!ob.__armed) { ob.__armed = true; ob.textContent = T('再按一次 OK 確定登出', 'Press OK again to sign out'); return; }
          go(out);
        }, true);
        form.appendChild(ob);
      }
    }
    form.appendChild(el('h2', '', T('語言', 'Language')));
    var langRow = el('div', 'etv-langs');
    [['zh', '繁體中文'], ['en', 'English']].forEach(function (o) {
      var b = formButton((lang() === o[0] ? '✓ ' : '') + o[1], function () {
        store('lang', o[0]);
        showAccount(how, o[0]);
      }, lang() !== o[0]);
      b.setAttribute('data-lang', o[0]);
      langRow.appendChild(b);
    });
    form.appendChild(langRow);
    form.appendChild(el('p', 'etv-note', T('只改 myELTA 自己的字；比賽和隊名照 ELTA 原樣。', 'Changes myELTA\'s own words; match and team names stay as ELTA writes them.')));
    form.appendChild(formButton(T('ELTA 原網頁（修問題用，Back 回來）', 'ELTA\'s own page (for fixes; Back returns)'), showPage, true));
    // 3.0.6: which app shell and which module are running, e.g. "App 1.0.2 · myELTA 3.0.6".
    form.appendChild(el('p', 'etv-note etv-ver', versionLine()));
    app.appendChild(form);
    footer(app, [['OK', T('選擇', 'Select')], ['Back', T('直播', 'LIVE')]]);
    // Focus: the language just picked; else Sign in when signed out; else the current language.
    var pick = app.querySelector('[data-lang="' + (focusLang || lang()) + '"]');
    var signedOut = how === 'out' || how === 'unknown' || how === 'checking';
    var first = (focusLang || !signedOut ? pick : appTargets()[0]) || appTargets()[0];
    if (first) { focusApp(first); }
    if (!how && !state.account && !state.accountAsked) {
      // ELTA's header may only say who you are on its front page.
      state.accountAsked = true;
      fetchDoc('/', function (doc) {
        var name = accountName(doc);
        if (name && state.mode === 'account') { state.account = name; showAccount(); }
      });
    }
  }

  function showSignin() {
    noteSignIn(document);
    if (state.signedIn === true) { showAccount(); return; }   // already signed in: don't ask again
    state.mode = 'signin';
    stopPlayback();
    var app = makeApp('solid');
    topBar(app, 'account', -1);
    var form = el('div', 'etv-form');
    form.appendChild(el('h1', '', T('登入 ELTA', 'Sign in to ELTA')));
    form.appendChild(el('div', 'etv-acct etv-acct-out', T('未登入', 'Not signed in')));
    form.appendChild(el('p', '', T('用你的 ELTA 帳號登入一次就好。', 'Sign in once with your ELTA account.')));
    var email = el('input');
    email.type = 'email';
    email.placeholder = 'Email';
    email.setAttribute('autocomplete', 'username');
    var pass = el('input');
    pass.type = 'password';
    pass.placeholder = T('密碼', 'Password');
    pass.setAttribute('autocomplete', 'current-password');
    form.appendChild(email);
    form.appendChild(pass);
    var msg = el('div', 'etv-msg', '');
    form.appendChild(formButton(T('登入', 'Sign in'), function () { submitSignin(email, pass, msg); }));
    form.appendChild(formButton(T('改用 ELTA 原登入頁', 'Use ELTA\'s sign-in page'), showPage, true));
    form.appendChild(msg);
    app.appendChild(form);
    footer(app, [['OK', T('輸入', 'Type')], ['Back', T('直播', 'LIVE')]]);
    focusApp(email);
    // ELTA may draw its header after we start; if it then says signed in, show that instead.
    var looks = 0;
    var relook = function () {
      if (state.mode !== 'signin' || document.activeElement === email || document.activeElement === pass || email.value) { return; }
      noteSignIn(document);
      if (state.signedIn === true) { showAccount(); return; }
      if (++looks < 3) { setTimeout(relook, window.__etvTestShort ? 20 : 1500); }
    };
    setTimeout(relook, window.__etvTestShort ? 20 : 1500);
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
    if (!email.value || !pass.value) { msg.textContent = T('請輸入 Email 和密碼', 'Enter your email and password'); return; }
    var f = eltaLoginFields();
    if (!f) { msg.textContent = T('找不到 ELTA 的登入欄位，請改用原登入頁', 'Couldn\'t find ELTA\'s sign-in fields: use ELTA\'s sign-in page'); return; }
    setNativeValue(f.user, email.value);
    setNativeValue(f.pw, pass.value);
    pass.value = '';          // don't keep the password on our screen
    msg.textContent = T('登入中…', 'Signing in…');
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
      noteSignIn(document);
      if (state.signedIn === true) { showAccount(); toast(T('已登入', 'Signed in')); return; }
      checks++;
      var said = eltaMessage();
      if (said) {
        msg.textContent = 'ELTA：' + said + T('  （也可以改用 ELTA 原登入頁）', '  (or use ELTA\'s sign-in page)');
      } else if (checks >= 5) {
        msg.textContent = T('還沒登入成功，請改用 ELTA 原登入頁', 'Not signed in yet: try ELTA\'s sign-in page');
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
    form.appendChild(el('h1', '', T('我的球隊', 'My team')));
    form.appendChild(el('p', '', T('輸入 ELTA 標題裡的隊名，例如「利物浦」。', 'Type the team name as ELTA writes it, for example 利物浦.')));
    var input = el('input');
    input.type = 'text';
    input.placeholder = T('隊名', 'Team');
    input.value = store('team') || '';
    form.appendChild(input);
    var msg = el('div', 'etv-msg', '');
    form.appendChild(formButton(T('儲存', 'Save'), function () {
      var t = trim(input.value);
      if (!t) { msg.textContent = T('請輸入隊名', 'Type a team name'); return; }
      store('team', t);
      if (state.rep) { state.rep.team = null; }
      state.r.row = R_TEAM; state.r.cols[R_TEAM] = 0;
      showReplays(true);
      loadTeam(t, function (vids) { repData().team = vids; repaintReplays(); });
    }));
    if (store('team')) {
      form.appendChild(formButton(T('移除球隊', 'Remove team'), function () {
        try { window.localStorage.removeItem('etv.team'); } catch (e) { /* ignore */ }
        if (state.rep) { state.rep.team = null; }
        showReplays(true);
      }, true));
    }
    form.appendChild(msg);
    app.appendChild(form);
    footer(app, [['OK', T('輸入', 'Type')], ['Back', T('重播', 'Replays')]]);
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
    var b = el('div', '', T('ELTA 原網頁 · Back 回到 myELTA', 'ELTA\'s page · Back returns to myELTA'));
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
      if (state.mode === 'team') { showReplays(true); } else if (state.mode === 'account') { leaveAccount(); } else if (state.mode === 'confirm') { showDevices(1); } else { go(HOME_PATH); }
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
      else if (vod) { vodKey(code); }   // confirms a seek, or pauses / plays and shows the bar
      else { openDock(); }
      return true;
    }
    if (code === K.PLAYPAUSE) { togglePlay(); return true; }
    if (code === K.PLAY) { var v1 = mainVideo(); if (v1) { tryPlay(v1); } showInfo(); return true; }
    if (code === K.PAUSE) { var v2 = mainVideo(); if (v2) { v2.pause(); } showInfo(); return true; }
    if (vod && code === K.RED) { openSound(); return true; }   // Red: sound (Chinese / English, 原音 ...)
    if (vod && vodKey(code)) { return true; }
    if (code === K.RW) { seekNow(-10); return true; }
    if (code === K.FF) { seekNow(30); return true; }
    if (vod) {
      if (code === K.BACK || code === K.ESC || code === K.STOP) { go(HOME_PATH + '#replays'); return true; }
      return true;
    }
    // Live: Left / Right change channel, Up / Down (or Red, or OK) open the guide dock.
    if (code === K.LEFT) { zap(-1); return true; }
    if (code === K.RIGHT) { zap(1); return true; }
    if (code === K.RED && hasSound()) { openSound(); return true; }   // Red is sound only when there's a choice
    if (code === K.UP || code === K.DOWN || code === K.RED) { openDock(); return true; }
    if (code === K.BACK || code === K.ESC || code === K.STOP) { go(HOME_PATH); return true; }
    return true;
  }

  function handle(code) {
    var active = document.activeElement;
    // ELTA's own hidden page can hold focus in one of its fields (its header search box).
    // Only our own fields count as typing; a hidden ELTA field is let go so keys reach us.
    if (isTextInput(active) && state.mode !== 'page' && !(state.app && state.app.contains(active))) {
      try { active.blur(); } catch (e) { /* ignore */ }
      active = document.activeElement;
    }
    var typing = isTextInput(active) && (state.mode === 'page' || !!(state.app && state.app.contains(active)));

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
      if (state.panel.kind === 'sound') { return soundKey(code); }
    }

    // Keys that work on every one of our screens
    if (code >= 48 && code <= 57 && state.mode === 'vod' && !appTargets().length) { seekDigit(String(code - 48)); return true; }
    if (code >= 48 && code <= 57) { digit(String(code - 48)); return true; }
    if (code === K.CH_UP) { zap(-1); return true; }
    if (code === K.CH_DOWN) { zap(1); return true; }
    if (code === K.GREEN) {
      var last = store(state.mode === 'player' ? 'prev' : 'last');
      if (last && last.path && last.path !== playPathOf(path())) {
        playChannel(findChannel(last.path) || { path: last.path, name: last.name, num: '' });
      } else if (state.mode === 'player') { showInfo(); }
      else { toast(T('還沒有看過的頻道', 'Nothing watched yet')); }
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
      if (code === K.BACK || code === K.ESC) { toast(T('按遙控器的 Exit 離開', 'Press Exit to leave')); return true; }
      homeKey(code);
      return true;
    }
    if (state.mode === 'replays') { replaysKey(code); return true; }
    return formKey(code, typing, active);  // sign in, My team, "video didn't start"
  }


  /* ---------- devices: ELTA's device limit (remove one to sign in) ---------- */

  // ELTA lets only a few devices stay signed in. At the limit it shows a page listing them
  // (/member/switch_device_list), and the member centre has the same list (/member/devices_manage).
  // myELTA reads that page, shows the devices as its own buttons, and on the user's pick
  // presses ELTA's own button for that device. Nothing is removed without two presses of OK.

  var DEV_NAME = /chrome|safari|firefox|edge|opera|samsung|tizen|android|ios|iphone|ipad|mac|windows|linux|tv|app|瀏覽器|電視|手機|平板|電腦/i;
  var DEV_DATE = /\d{4}[-\/.]\d{1,2}[-\/.]\d{1,2}(\s+\d{1,2}:\d{2}(:\d{2})?)?/;
  var DEV_BTN = /移除|刪除|登出|剔除|踢|解除|選擇|取代|下線|remove|log ?out|sign ?out|delete|kick/i;
  var DEV_SELF = /本裝置|本機|目前裝置|目前使用|使用中|this device|current/i;
  var DEV_CLICK = 'button, a, input[type="button"], input[type="submit"], [role="button"], [onclick]';

  // Shown on ELTA's page? (myELTA hides ELTA's page with visibility, so only display counts.)
  function visibleNode(n) {
    if (!n || (state.app && state.app.contains(n))) { return false; }
    for (var p = n; p && p !== document.body; p = p.parentElement) {
      if (window.getComputedStyle(p).display === 'none') { return false; }
    }
    return true;
  }

  // One entry per device row on ELTA's page: { label, date, self, btn }.
  function deviceRows(doc) {
    var cands = toArray((doc || document).querySelectorAll('tr, li, div, section, article')).filter(function (n) {
      if (state.app && state.app.contains(n)) { return false; }
      var t = n.textContent || '';
      return t.length < 400 && DEV_DATE.test(t) && DEV_NAME.test(t) && n.querySelector(DEV_CLICK);
    });
    // Keep the innermost rows only (a list box holds every row; we want each row on its own).
    var rows = cands.filter(function (n) {
      return !cands.some(function (m) { return m !== n && n.contains(m); });
    });
    return rows.map(function (n) {
      var btns = toArray(n.querySelectorAll(DEV_CLICK));
      var btn = btns.filter(function (b) { return DEV_BTN.test(b.textContent || b.value || ''); })[0] || btns[btns.length - 1];
      var t = trim((n.textContent || '').replace(/\s+/g, ' '));
      btns.forEach(function (b) { var bt = trim(b.textContent || ''); if (bt) { t = trim(t.replace(bt, '')); } });
      var dm = DEV_DATE.exec(t);
      var date = dm ? dm[0] : '';
      var label = trim(t.replace(date, '').replace(/[|｜:：]+/g, ' ').replace(/\s+/g, ' '));
      return { label: label.slice(0, 48), date: date, self: DEV_SELF.test(t) && !DEV_BTN.test(btn ? (btn.textContent || btn.value || '') : ''), btn: btn };
    }).filter(function (r) { return r.btn; });
  }

  function showDevices(tries) {
    state.mode = 'devices';
    stopPlayback();
    var atLimit = /switch_device/.test(path());
    var rows = deviceRows(document);
    if (!rows.length && (tries || 0) < 6) {   // ELTA may draw the list a moment after the page loads
      if (!tries) { drawDevices([], atLimit, 'reading'); }
      setTimeout(function () { if (state.mode === 'devices') { showDevices((tries || 0) + 1); } }, window.__etvTestShort ? 20 : 500);
      return;
    }
    drawDevices(rows, atLimit, rows.length ? null : 'none');
  }

  function drawDevices(rows, atLimit, how) {
    var app = makeApp('solid');
    topBar(app, 'account', -1);
    var form = el('div', 'etv-form etv-settings etv-devices');
    form.appendChild(el('h1', '', T('登入的裝置', 'Signed-in devices')));
    form.appendChild(el('p', '', atLimit
      ? T('ELTA 的裝置數已滿。選一台移除，這台電視就能登入。', 'ELTA\'s device limit is full. Pick one to remove so this TV can sign in.')
      : T('這些裝置用你的 ELTA 帳號登入中。移除後，那台要重新登入。', 'These devices are signed in with your ELTA account. A removed device has to sign in again.')));
    if (how === 'reading') {
      form.appendChild(el('div', 'etv-acct', T('讀取中…', 'Reading…')));
    } else if (how === 'none') {
      form.appendChild(el('div', 'etv-acct etv-acct-unsure', T('看不懂 ELTA 的裝置頁', 'Couldn\'t read ELTA\'s device page')));
      form.appendChild(formButton(T('改用 ELTA 原網頁（Back 回來）', 'Use ELTA\'s own page (Back returns)'), showPage));
    }
    rows.forEach(function (r) {
      var text = r.label + (r.date ? '  ·  ' + r.date : '');
      if (r.self) {
        form.appendChild(el('div', 'etv-devself', text + T('（這台）', ' (this one)')));
        return;
      }
      var b = formButton(text, function () {
        if (!b.__armed) {
          toArray(form.querySelectorAll('.etv-btn')).forEach(function (o) { if (o.__armed) { o.__armed = false; o.textContent = o.__text; } });
          b.__armed = true; b.textContent = T('再按一次 OK 移除 ', 'Press OK again to remove ') + r.label; return;
        }
        removeDevice(r, text);
      }, true);
      b.__text = text;
      b.className += ' etv-devbtn';
      form.appendChild(b);
    });
    var msg = el('div', 'etv-msg', '');
    msg.id = 'etv-devmsg';
    form.appendChild(msg);
    app.appendChild(form);
    footer(app, [['OK', T('選擇', 'Select')], ['Back', T('直播', 'LIVE')]]);
    var first = appTargets()[0];
    if (first) { focusApp(first); }
  }

  // Press ELTA's own button for that device. If ELTA then asks to confirm in its own box,
  // show its words and let OK press its confirm button (a browser confirm box shows by itself).
  function removeDevice(r, text) {
    var msg = document.getElementById('etv-devmsg');
    if (msg) { msg.textContent = T('移除中…', 'Removing…'); }
    var before = path();
    var CONFIRM = /^(確定|確認|是|OK|Yes|移除|刪除)$/i;
    var confirmLike = function () {
      return toArray(document.querySelectorAll(DEV_CLICK)).filter(function (n) {
        return visibleNode(n) && CONFIRM.test(trim(n.textContent || n.value || ''));
      });
    };
    var shownBefore = confirmLike();
    try { r.btn.click(); } catch (e) { /* ignore */ }
    setTimeout(function () {
      if (path() !== before || state.mode !== 'devices') { return; }   // ELTA moved on (it signs in)
      // ELTA's own confirm box: a confirm button that wasn't showing before the press.
      var ok = confirmLike().filter(function (n) { return n !== r.btn && shownBefore.indexOf(n) === -1; })[0];
      if (ok) { askEltaConfirm(ok, text); return; }
      var left = deviceRows(document).filter(function (x) { return x.label === r.label && x.date === r.date; });
      if (!left.length) { toast(T('已移除：', 'Removed: ') + text, 3500); }
      showDevices(1);
    }, window.__etvTestShort ? 30 : 900);
  }

  function askEltaConfirm(ok, text) {
    var box = ok.closest('[role="dialog"], .modal, .swal2-popup, .dialog, .popup') || ok.parentElement;
    var said = '';
    if (box) {   // ELTA's words, without its buttons
      var copy = box.cloneNode(true);
      toArray(copy.querySelectorAll(DEV_CLICK)).forEach(function (b) { b.parentNode.removeChild(b); });
      said = trim((copy.textContent || '').replace(/\s+/g, ' '));
    }
    var app = makeApp('solid');
    topBar(app, 'account', -1);
    var form = el('div', 'etv-form etv-settings');
    form.appendChild(el('h1', '', T('ELTA 問你', 'ELTA asks')));
    form.appendChild(el('p', '', said.slice(0, 160) || text));
    form.appendChild(formButton(T('確定移除', 'Yes, remove'), function () {
      try { ok.click(); } catch (e) { /* ignore */ }
      setTimeout(function () { if (state.mode === 'devices' || state.mode === 'confirm') { showDevices(1); } }, window.__etvTestShort ? 30 : 900);
    }));
    form.appendChild(formButton(T('取消', 'Cancel'), function () { showDevices(1); }, true));
    app.appendChild(form);
    footer(app, [['OK', T('選擇', 'Select')], ['Back', T('取消', 'Cancel')]]);
    state.mode = 'confirm';
    focusApp(appTargets()[0]);
  }

  /* ---------- start ---------- */

  function route() {
    closePanel();
    noteSignIn(document);
    if (isPlayPage()) { showPlayer(false); }
    else if (isVodPage()) { showPlayer(true); }
    else if (isLoginPage()) { showSignin(); }
    else if (isDevicePage()) { showDevices(); }
    else if (/replays/.test(window.location.hash || '')) { showReplays(); }
    else { showHome(); }
    refreshChannels(function () { if (state.mode === 'home') { showHome(true); } });
    loadCrests(function (changed) {
      if (!changed) { return; }
      if (state.mode === 'home') { showHome(true); }
      if (state.mode === 'replays') { showReplays(true); }
    });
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
