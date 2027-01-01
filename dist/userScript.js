/*
 * myELTA 3.0.7 (TizenBrew site module for Samsung Tizen TVs)
 * Unofficial personal viewer. Not made by or affiliated with ELTA.
 *
 * Injected into https://eltaott.tv/ on every page load. It hides ELTA's own
 * website and draws its own TV screens on top:
 *   - Guide: tonight's featured match, then a timeline of channels (now / next).
 *   - Replays: full matches per league, highlights, 2-day catch-up and My team,
 *     over the focused match's two crests, huge and faded (giant crests background).
 *     Sections are read from ELTA each time, so new leagues and cups show up.
 *   - Player: ELTA's video full screen with this module's own overlays.
 *   - Settings: your ELTA account (signed in or not, sign in / out) and the app language,
 *     繁體中文 or English (match names stay as ELTA writes them). Red in the player: audio.
 *   - Account (in Settings): shows that you're signed in (and as whom, when ELTA's page says),
 *     or the module's own sign-in form, which fills in ELTA's sign-in form.
 * Everything works with the slim SolarCell remote (arrows, OK, Back, play/pause, CH); the
 * colour keys are optional shortcuts. ELTA's real page (for the rare fix only it can do)
 * is in Settings, on the error screen and on the sign-in form; Blue also opens it.
 *
 * Written in ES5 so it runs on older Tizen web engines.
 */
(function () {
  'use strict';
  if (window.__eltaTv) { return; }
  try { if (window.self !== window.top) { return; } } catch (e) { return; } // top page only
  window.__eltaTv = { version: '3.0.7' };

  var K = {
    LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, ENTER: 13,
    BACK: 10009, ESC: 27,
    PLAYPAUSE: 10252, PLAY: 415, PAUSE: 19, STOP: 413, FF: 417, RW: 412,
    CH_UP: 427, CH_DOWN: 428,
    RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406,
    IME_DONE: 65376, IME_CANCEL: 65385   // the TV keyboard's Done / Cancel
  };
  var HOME_PATH = '/channel/';
  var PLAY_PATH = /\/channel\/play\/\d+\/\d+/;
  var VOD_PATH = /\/(sports|drama|world)\/play\/\d+\/\d+\/\d+|\/activity_area_[^\/]+\/vod\/[^\/]+\/\d+\/\d+/;
  var LOGIN_PATH = /\/member\/(login|signin)/;
  // ELTA's device pages: the one it shows at the device limit, and the member-centre list.
  var DEVICE_PATH = /\/member\/(switch_device|devices_manage|device)/;
  var SPORTS = /體育|MAX|sport/i;
  var CATCHUP_CH = /體育\s*\d+\s*台|體育\s*MAX\s*\d+\s*台/;
  var FOOTBALL = /英超|西甲|德甲|義甲|意甲|法甲|歐冠|歐霸|歐會|蘇超|足總盃|聯賽盃|歐國聯|世界盃|歐青|超級盃|社區盾|荷甲|葡超|UEFA|FIFA/;
  var FALLBACK_CHANNELS = [
    { path: '/channel/play/101/1', name: '體育1台' },
    { path: '/channel/play/105/5', name: '體育2台' },
    { path: '/channel/play/110/6', name: '體育3台' },
    { path: '/channel/play/115/92', name: '體育4台' },
    { path: '/channel/play/102/3', name: '影劇台' },
    { path: '/channel/play/103/2', name: '綜合台' },
    { path: '/channel/play/104/4', name: '寵物運動台' }
  ];
  var START_TIMEOUT_MS = window.__etvTestStartTimeout || 25000; // how long to wait for the video
  var FRESH_MS = 5 * 60 * 1000;                                  // lists are re-read after this
  var GUIDE_ROWS = 5;
  var VOLT = '#C6FF00';

  var state = {
    mode: null,          // 'home' | 'replays' | 'player' | 'vod' | 'signin' | 'account' | 'team' | 'page'
    app: null,           // our root element
    focused: null,       // focused element in form screens, or in page mode
    panel: null,         // overlay list in the player or replays
    playing: false,
    watchSaved: [],
    needsOk: false,
    infoTimer: null,
    toastTimer: null,
    digits: '',
    minDigits: '',       // minute typed in a replay
    seek: null,          // seek preview in a replay
    digitTimer: null,
    startTimer: null,
    poll: null,
    guide: null,         // { rows:[...], featured:{...} }
    g: { zone: 'grid', tab: 0, row: 0, col: 0, top: 0 },
    r: { zone: 'rows', tab: 1, row: 0, cols: {}, league: 0 },
    rep: null,           // replays data
    signedIn: null,      // true / false / null (not known yet)
    account: '',         // the signed-in account, when ELTA's page shows it
    accountAsked: false
  };

  /* ---------- helpers ---------- */

  function toArray(list) { return Array.prototype.slice.call(list || []); }
  function path() { return window.location.pathname; }
  function isPlayPage() { return PLAY_PATH.test(path()); }
  function isVodPage() { return VOD_PATH.test(path()); }
  function isLoginPage() { return LOGIN_PATH.test(path()); }
  function isDevicePage() { return DEVICE_PATH.test(path()); }
  function playPathOf(href) { var m = PLAY_PATH.exec(href || ''); return m ? m[0] : null; }
  function go(url) {
    if (typeof window.__etvTestNavigate === 'function') { window.__etvTestNavigate(url); return; } // tests only
    window.location.href = url;
  }
  function trim(s) { return (s || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, ''); }

  function store(key, value) {
    try {
      if (value === undefined) { return JSON.parse(window.localStorage.getItem('etv.' + key)); }
      window.localStorage.setItem('etv.' + key, JSON.stringify(value));
    } catch (e) { return null; }
    return value;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) { n.className = cls; }
    if (text !== undefined && text !== null) { n.textContent = text; }
    return n;
  }

  function rectOf(n) {
    var r = n.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom,
      width: r.width, height: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
  }

  function isVisible(n) {
    if (!n || !n.getBoundingClientRect || n.disabled) { return false; }
    var r = n.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) { return false; }
    var cs = window.getComputedStyle(n);
    return !(cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0 || n.type === 'hidden');
  }

  function isTextInput(n) {
    if (!n || !n.tagName) { return false; }
    var t = n.tagName.toLowerCase();
    if (t === 'textarea') { return true; }
    if (t !== 'input') { return false; }
    return ['text', 'email', 'password', 'search', 'tel', 'number', 'url'].indexOf((n.type || 'text').toLowerCase()) !== -1;
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function now() { return typeof window.__etvTestNow === 'number' ? window.__etvTestNow : Date.now(); }
  function clock(t) { var d = new Date(t || now()); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dateLine() {
    var d = new Date(now());
    if (lang() === 'zh') {
      return (d.getMonth() + 1) + '月' + d.getDate() + '日 週' + '日一二三四五六'.charAt(d.getDay());
    }
    var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
    var mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
    return wd + ' ' + d.getDate() + ' ' + mo;
  }

  // App language, set in Settings and kept on the TV: 'zh' (繁體中文, the default) or 'en'.
  // Only myELTA's own words change; match titles and team names stay as ELTA writes them.
  function lang() { return store('lang') === 'en' ? 'en' : 'zh'; }
  function T(zh, en) { return lang() === 'en' ? en : zh; }

  // "21:30" today, near now: a time more than 12 hours ahead is taken as yesterday's.
  function timeToday(hhmm) {
    var m = /(\d{1,2}):(\d{2})/.exec(hhmm || '');
    if (!m) { return null; }
    var d = new Date(now());
    d.setHours(parseInt(m[1], 10), parseInt(m[2], 10), 0, 0);
    var t = d.getTime();
    if (t - now() > 12 * 3600 * 1000) { t -= 24 * 3600 * 1000; }
    if (now() - t > 12 * 3600 * 1000) { t += 24 * 3600 * 1000; }
    return t;
  }

  // GET a page of ELTA's own site and parse it. Calls back (doc or null).
  function fetchDoc(url, done) {
    var xhr;
    try { xhr = new XMLHttpRequest(); xhr.open('GET', url, true); } catch (e) { done(null); return; }
    xhr.timeout = 15000;
    xhr.onload = function () {
      var doc = null;
      // Some TV web engines report status 0 for a good same-site answer; the text decides then.
      if ((xhr.status >= 200 && xhr.status < 300) || (xhr.status === 0 && xhr.responseText)) {
        try { doc = new DOMParser().parseFromString(xhr.responseText, 'text/html'); } catch (e) { doc = null; }
      }
      if (doc) { noteSignIn(doc); }
      done(doc);
    };
    xhr.onerror = xhr.ontimeout = function () { done(null); };
    xhr.send();
  }

  // Cache that's re-read after a few minutes, so lists always reflect ELTA now.
  function cached(key, maxAge) {
    var c = store(key);
    return c && c.at && (now() - c.at) < maxAge ? c.data : null;
  }
  function keep(key, data) { store(key, { at: now(), data: data }); return data; }

  // ELTA's header shows 登入 / 註冊 when signed out and a sign-out link when signed in.
  // Returns true, false, or null when the page doesn't say.
  function signedIn(doc) {
    if (!doc || !doc.querySelector) { return null; }
    if (doc.querySelector('a[href*="logout"], a[href*="signout"]')) { return true; }
    var links = toArray(doc.querySelectorAll('a, button'));
    for (var j = 0; j < links.length; j++) {
      if (state.app && state.app.contains(links[j])) { continue; }
      if (/^(登出|會員登出|Logout|Log out|Sign out)$/i.test(trim(links[j].textContent))) { return true; }
    }
    var as = toArray(doc.querySelectorAll('a[href*="/member/login"]'));
    for (var i = 0; i < as.length; i++) { if (trim(as[i].textContent) === '登入') { return false; } }
    return null;
  }

  // Which account is signed in, if ELTA's page says so: an email in the page header, a
  // member-name element, or a greeting like 您好, Name. Returns '' when the page doesn't say.
  var EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
  function accountName(doc) {
    if (!doc || !doc.querySelectorAll) { return ''; }
    var notOurs = function (n) { return !state.app || !state.app.contains(n); };
    var heads = toArray(doc.querySelectorAll('header, nav, .header, #header, [class*="member"], [class*="user"]')).filter(notOurs);
    for (var i = 0; i < heads.length; i++) {
      var m = EMAIL.exec(heads[i].textContent || '');
      if (m) { return m[0]; }
    }
    var named = toArray(doc.querySelectorAll('[class*="username"], [class*="user-name"], [class*="user_name"], [class*="nickname"], ' +
      '[class*="member-name"], [class*="member_name"], [class*="memberName"], [class*="userName"], [id*="username"], [id*="nickname"]')).filter(notOurs);
    for (var k = 0; k < named.length; k++) {
      var t = trim(named[k].textContent);
      if (t && t.length <= 40 && !/^(登入|登出|註冊)$/.test(t)) { return t; }
    }
    for (var h = 0; h < heads.length; h++) {
      var g = /(?:您好|你好|歡迎|Hi|Hello)[\s,，:：!！]+([^\s,，!！|]{1,30})/i.exec(trim(heads[h].textContent));
      if (g && !/^(登入|登出|註冊|會員)$/.test(g[1])) { return g[1]; }
    }
    return '';
  }
  function noteSignIn(doc) {
    var s = signedIn(doc);
    if (s !== null) { state.signedIn = s; }
  }

  /* ---------- styles ---------- */

  function addStyles() {
    if (document.getElementById('etv-style')) { return; }
    // Fonts (3.0.5, William's pick): Saira Condensed medium for Latin letters and numbers, Noto Sans TC
    // regular and medium for Chinese. Nothing heavier than medium. The browser downloads only the
    // pieces of Noto Sans TC that the screen uses (each piece covers a set of characters).
    var FONTS = 'https://cdn.jsdelivr.net/npm/@fontsource/';
    [FONTS + 'saira-condensed@6.0.1/500.css', FONTS + 'noto-sans-tc@6.0.1/400.css', FONTS + 'noto-sans-tc@6.0.1/500.css'].forEach(function (href) {
      if (document.querySelector('link[href="' + href + '"]')) { return; }
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      (document.head || document.documentElement).appendChild(l);
    });
    var FAMILY = '"Saira Condensed","Noto Sans TC","SamsungOne","Samsung One",sans-serif';
    var css = [
      // Hide ELTA's page. Only our screens and the playing video are visible.
      'html.etv-on,html.etv-on body{background:#000 !important;overflow:hidden !important;}',
      'html.etv-on body *{visibility:hidden !important;}',
      'html.etv-on #etv-app,html.etv-on #etv-app *{visibility:visible !important;}',
      'html.etv-on video.etv-full{visibility:visible !important;}',
      'video.etv-full{position:fixed !important;left:0 !important;top:0 !important;width:100vw !important;',
      'height:100vh !important;max-width:none !important;max-height:none !important;margin:0 !important;',
      'z-index:2147483640 !important;background:#000 !important;object-fit:contain !important;}',

      '#etv-app{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:2147483645;overflow:hidden;',
      'font-family:' + FAMILY + ';font-weight:400;color:#fff;font-synthesis:none;}',
      '#etv-app *{box-sizing:border-box;}',
      '#etv-app b,#etv-app strong,#etv-app h1,#etv-app h2,#etv-app h3,#etv-app th{font-weight:500;}',
      '#etv-app.etv-solid{background:#000;}',
      '#etv-app.etv-clear{background:transparent;pointer-events:none;}',
      '.etv-n{font-family:' + FAMILY + ';font-weight:500;letter-spacing:0;}',
      '.etv-grey{color:#8a8a8a;}',
      '.etv-crest{display:inline-block;height:1.05em;width:auto;max-width:1.5em;vertical-align:-0.18em;margin:0 .3em;object-fit:contain;}',

      // Top bar
      '.etv-top{position:absolute;left:120px;right:120px;top:52px;height:70px;display:flex;align-items:center;z-index:5;}',
      '.etv-brand{font-family:' + FAMILY + ';font-size:40px;font-weight:500;letter-spacing:1px;margin-right:110px;}',
      '.etv-brand{height:54px;line-height:0;} .etv-brand svg{height:54px;width:148px;display:block;}',
      '.etv-tab{font-size:28px;font-weight:500;color:#8a8a8a;margin-right:56px;padding:8px 0;border-bottom:5px solid transparent;}',
      '.etv-tab.etv-cur{color:#fff;font-weight:700;border-bottom-color:' + VOLT + ';}',
      '.etv-tab.etv-focus{color:#000;background:' + VOLT + ';border-radius:12px;padding:8px 18px;margin-left:-18px;margin-right:38px;border-bottom-color:transparent;}',
      '.etv-signhint{margin-left:auto;font-size:22px;font-weight:700;color:' + VOLT + ';border:2px solid ' + VOLT + ';border-radius:18px;padding:4px 16px;}',
      '.etv-signhint+.etv-date{margin-left:24px;}',
      '.etv-why{font-size:20px;color:#5c5c5c;margin-top:16px;}',
      '.etv-date{margin-left:auto;font-size:26px;color:#8a8a8a;margin-right:20px;}',
      '.etv-clock{font-size:48px;}',

      // Featured match (scoreboard panel)
      '.etv-feature{position:absolute;left:120px;right:120px;top:160px;height:290px;border-radius:28px;',
      'background:#141414;border:1.5px solid #343434;overflow:hidden;}',
      '.etv-feature .etv-kick-sep{position:absolute;right:640px;top:40px;bottom:40px;width:2px;background:#343434;}',
      '.etv-label{font-size:24px;font-weight:700;letter-spacing:3px;color:' + VOLT + ';}',
      '.etv-feature .etv-label{position:absolute;left:48px;top:44px;}',
      '.etv-feature .etv-title{position:absolute;left:48px;top:86px;right:700px;font-size:76px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.etv-feature .etv-meta{position:absolute;left:48px;top:184px;font-size:28px;color:#bebebe;}',
      '.etv-feature .etv-prog{position:absolute;left:48px;top:236px;width:440px;height:6px;border-radius:3px;background:rgba(255,255,255,.18);}',
      '.etv-feature .etv-prog i{display:block;height:6px;border-radius:3px;background:' + VOLT + ';}',
      '.etv-feature .etv-livel{position:absolute;left:510px;top:224px;}',
      '.etv-feature .etv-kicklbl{position:absolute;right:520px;top:52px;font-size:22px;font-weight:700;letter-spacing:3px;color:#8a8a8a;}',
      '.etv-feature .etv-chl{position:absolute;right:48px;top:52px;font-size:22px;font-weight:700;letter-spacing:3px;color:#8a8a8a;}',
      '.etv-feature .etv-kick{position:absolute;right:120px;top:52px;font-size:190px;line-height:1;}',
      '.etv-feature.etv-focus{background:' + VOLT + ';border-color:' + VOLT + ';color:#000;}',
      '.etv-feature.etv-focus .etv-label,.etv-feature.etv-focus .etv-meta,.etv-feature.etv-focus .etv-kicklbl,.etv-feature.etv-focus .etv-chl{color:#2e3a00;}',
      '.etv-feature.etv-focus .etv-prog{background:rgba(0,0,0,.18);} .etv-feature.etv-focus .etv-prog i{background:#000;}',
      '.etv-feature.etv-focus .etv-kick-sep{background:rgba(0,0,0,.2);}',
      '.etv-live{font-size:20px;font-weight:700;letter-spacing:2px;color:' + VOLT + ';white-space:nowrap;}',
      '.etv-live:before{content:"";display:inline-block;width:14px;height:14px;border-radius:7px;background:currentColor;margin-right:8px;vertical-align:0;}',
      '.etv-focus .etv-live{color:#000;}',

      // Guide timeline
      '.etv-guide{position:absolute;left:120px;right:120px;top:500px;height:500px;}',
      '.etv-ruler{position:absolute;left:260px;right:0;top:0;height:40px;}',
      '.etv-ruler span{position:absolute;top:0;font-size:26px;color:#8a8a8a;padding-left:8px;border-left:1.5px solid rgba(255,255,255,.08);height:500px;}',
      '.etv-nowpill{position:absolute;top:-6px;width:84px;margin-left:-42px;height:40px;border-radius:20px;background:' + VOLT + ';color:#000;font-size:28px;text-align:center;line-height:40px;z-index:3;}',
      '.etv-nowline{position:absolute;top:34px;width:3px;margin-left:-1.5px;bottom:0;background:' + VOLT + ';z-index:1;}',
      '.etv-rows{position:absolute;left:0;right:0;top:48px;bottom:0;}',
      '.etv-grow{position:relative;height:88px;}',
      '.etv-chnum{position:absolute;left:0;top:10px;font-size:60px;line-height:60px;color:#fff;}',
      '.etv-grow.etv-quiet .etv-chnum{color:#8a8a8a;}',
      '.etv-grow.etv-onrow .etv-chnum{color:' + VOLT + ';}',
      '.etv-chname{position:absolute;left:76px;top:26px;width:180px;font-size:24px;font-weight:700;color:#bebebe;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.etv-blk{position:absolute;top:0;height:76px;border-radius:14px;background:#141414;padding:10px 24px;overflow:hidden;z-index:2;}',
      '.etv-blk.etv-now{background:#1a1a1a;}',
      '.etv-blk.etv-now.etv-islive:before{content:"";position:absolute;left:0;top:14px;bottom:14px;width:5px;border-radius:2px;background:' + VOLT + ';}',
      '.etv-blk b{display:block;font-size:28px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:110px;}',
      '.etv-blk small{display:block;font-size:21px;color:#8a8a8a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.etv-blk .etv-live{position:absolute;right:20px;top:14px;}',
      '.etv-blk.etv-next b{font-size:24px;font-weight:600;color:#8a8a8a;padding-right:0;margin-top:10px;}',
      '.etv-blk.etv-focus{background:' + VOLT + ';color:#000;box-shadow:0 0 40px rgba(198,255,0,.35);}',
      '.etv-blk.etv-focus small,.etv-blk.etv-focus.etv-next b{color:#2e3a00;}',
      '.etv-blk.etv-focus:before{display:none;}',

      // Footer hints
      '.etv-foot{position:absolute;left:0;right:0;bottom:0;padding:44px 120px 30px;font-size:24px;color:#8a8a8a;z-index:6;',
      'background:linear-gradient(rgba(0,0,0,0),#000 45%);}',
      '.etv-foot span{margin-right:40px;}',
      '.etv-foot kbd{display:inline-block;font:700 20px sans-serif;color:#fff;background:#222;border-radius:20px;padding:6px 16px;margin-right:12px;}',

      // Replays (Floodlight)
      '.etv-hero{position:absolute;left:0;top:0;width:100%;height:640px;',
      'background:radial-gradient(ellipse 60% 70% at 62% 0%,rgba(235,240,236,.28),rgba(0,0,0,0) 70%),',
      'repeating-linear-gradient(100deg,#0c0f0d 0,#0c0f0d 60px,#111612 60px,#111612 120px);}',
      '.etv-hero:after{content:"";position:absolute;left:0;right:0;top:0;bottom:0;',
      'background:linear-gradient(90deg,#000 0%,rgba(0,0,0,.85) 35%,rgba(0,0,0,0) 70%),linear-gradient(180deg,rgba(0,0,0,0) 40%,#000 100%);}',
      '.etv-hero{opacity:.45;}',
      // Giant crests behind the Replays rows (images ELTA's own pages show)
      '.etv-crestbg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;z-index:1;pointer-events:none;',
      'background:radial-gradient(ellipse 40% 35% at 50% 40%,rgba(198,255,0,.07),rgba(0,0,0,0) 100%);}',
      '.etv-bigcrest{position:absolute;top:150px;width:900px;height:900px;object-fit:contain;opacity:.2;filter:blur(3px);}',
      '.etv-bigl{left:-260px;}',
      '.etv-bigr{right:-260px;}',
      '.etv-herotext{position:absolute;left:120px;top:190px;right:120px;z-index:2;}',
      '.etv-herotext .etv-title{font-size:90px;font-weight:900;line-height:1.15;margin:14px 0 10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:1300px;}',
      '.etv-herotext .etv-meta{font-size:30px;color:#bebebe;}',
      '.etv-chips{margin-top:22px;}',
      '.etv-chip{display:inline-block;font-size:20px;font-weight:600;color:#bebebe;border:2px solid rgba(255,255,255,.25);border-radius:19px;padding:4px 16px;margin-right:10px;}',
      '.etv-btns{margin-top:30px;}',
      '.etv-btn2{display:inline-block;height:64px;line-height:64px;border-radius:32px;padding:0 34px;font-size:28px;font-weight:600;margin-right:20px;background:rgba(80,80,80,.55);color:#fff;}',
      '.etv-btn2.etv-primary{background:#fff;color:#000;}',
      '.etv-btn2.etv-focus{background:' + VOLT + ';color:#000;box-shadow:0 0 40px rgba(198,255,0,.4);}',
      '.etv-stack{position:absolute;left:0;right:0;top:590px;transition:transform .2s;z-index:3;}',
      '.etv-rrow{height:330px;padding-left:120px;}',
      '.etv-rhead{height:52px;font-size:30px;font-weight:700;white-space:nowrap;}',
      '.etv-rhead .etv-lg{font-size:26px;font-weight:500;color:#8a8a8a;margin-left:26px;}',
      '.etv-rhead .etv-lg.etv-cur{color:' + VOLT + ';font-weight:700;}',
      '.etv-rhead .etv-lg.etv-focus{color:#000;background:' + VOLT + ';border-radius:10px;padding:2px 12px;}',
      '.etv-rhead .etv-hint{font-size:22px;font-weight:500;color:#8a8a8a;margin-left:26px;}',
      '.etv-track{white-space:nowrap;transition:transform .2s;}',
      '.etv-card{position:relative;display:inline-block;vertical-align:top;width:380px;height:214px;margin-right:34px;border-radius:20px;',
      'background:radial-gradient(ellipse 80% 60% at 70% 0%,rgba(235,240,236,.20),rgba(0,0,0,0) 70%),',
      'repeating-linear-gradient(100deg,#0d110e 0,#0d110e 30px,#121813 30px,#121813 60px);overflow:hidden;white-space:normal;}',
      '.etv-card:after{content:"";position:absolute;left:0;right:0;bottom:0;height:70%;background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.88));}',
      '.etv-card .etv-top1{position:absolute;left:24px;top:14px;font-size:56px;line-height:60px;z-index:1;}',
      '.etv-card .etv-badge2{position:absolute;right:24px;top:24px;font-size:20px;font-weight:700;letter-spacing:1.5px;color:' + VOLT + ';z-index:1;}',
      '.etv-card .etv-big{position:absolute;left:24px;right:24px;bottom:50px;font-size:30px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;z-index:1;}',
      // Match cards: home team over away team, each line starting with its crest
      '.etv-card .etv-big.etv-two{bottom:48px;white-space:normal;overflow:visible;font-size:28px;}',
      '.etv-team{display:flex;align-items:center;height:36px;}',
      '.etv-team .etv-crest{width:30px;height:30px;max-width:none;margin:0 12px 0 0;vertical-align:middle;flex:none;}',
      '.etv-team .etv-nocrest{display:inline-block;width:30px;height:30px;margin-right:12px;flex:none;}',
      '.etv-team .etv-tname{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      // Long team names in the big titles: home over away, each line starting with its crest
      '.etv-title.etv-two .etv-team,.etv-two > .etv-title .etv-team{height:1.15em;}',
      '.etv-title .etv-team .etv-crest{width:1em;height:1em;margin:0 .3em 0 0;}',
      '.etv-title .etv-team .etv-nocrest{width:1em;height:1em;margin-right:.3em;}',
      '.etv-herotext .etv-title.etv-two{font-size:60px;line-height:1.15;white-space:normal;}',
      '.etv-feature.etv-two .etv-title{top:76px;font-size:54px;line-height:1.15;white-space:normal;}',
      '.etv-feature.etv-two .etv-meta{top:214px;}',
      '.etv-feature.etv-two .etv-prog{top:258px;}',
      '.etv-feature.etv-two .etv-livel{top:246px;}',
      '.etv-card .etv-sub{position:absolute;left:24px;right:24px;bottom:16px;font-size:22px;color:#bebebe;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;z-index:1;}',
      '.etv-card.etv-plain{background:#141414;border:1.5px solid #343434;}',
      '.etv-card.etv-plain:after{display:none;}',
      '.etv-card.etv-focus{background:' + VOLT + ';color:#000;box-shadow:0 0 44px rgba(198,255,0,.4);border-color:' + VOLT + ';}',
      '.etv-card.etv-focus:after{display:none;}',
      '.etv-card.etv-focus .etv-sub,.etv-card.etv-focus .etv-badge2{color:#2e3a00;}',
      '.etv-msgrow{font-size:26px;color:#8a8a8a;padding-top:60px;}',

      // Player overlays
      '.etv-strip{position:absolute;left:60px;top:56px;height:76px;padding:0 28px 0 24px;border-radius:18px;background:rgba(0,0,0,.82);',
      'display:flex;align-items:center;transition:opacity .4s;}',
      '.etv-strip .etv-n{font-size:52px;color:' + VOLT + ';margin-right:22px;}',
      '.etv-strip b{display:block;font-size:28px;font-weight:800;max-width:900px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.etv-strip small{display:block;font-size:18px;}',
      '.etv-hide{opacity:0 !important;}',
      '.etv-center{position:absolute;left:0;right:0;top:40%;text-align:center;}',
      '.etv-center .etv-big{font-size:52px;font-weight:800;}',
      '.etv-center .etv-small2{font-size:28px;color:#bebebe;margin-top:14px;}',
      '.etv-dock{position:absolute;left:60px;right:60px;bottom:60px;height:430px;border-radius:36px;',
      'background:rgba(8,8,8,.9);border:2px solid rgba(255,255,255,.12);pointer-events:auto;}',
      '.etv-dock .etv-dockhead{position:absolute;left:50px;right:50px;top:30px;}',
      '.etv-dock .etv-dockhead .etv-label{margin-right:40px;}',
      '.etv-dock .etv-dockhead .etv-off{color:#8a8a8a;}',
      '.etv-dock .etv-dockhead .etv-clock{position:absolute;right:0;top:-10px;}',
      '.etv-dock .etv-guide{left:50px;right:50px;top:126px;height:290px;}',
      '.etv-list{position:absolute;right:60px;top:60px;bottom:60px;width:760px;border-radius:32px;background:rgba(8,8,8,.94);',
      'border:2px solid rgba(255,255,255,.12);padding:36px 0;pointer-events:auto;overflow:hidden;}',
      '.etv-list h2{font-size:24px;font-weight:700;letter-spacing:3px;color:' + VOLT + ';margin:0 40px 18px;}',
      '.etv-list h2 small{color:#8a8a8a;font-size:22px;letter-spacing:0;margin-left:16px;}',
      '.etv-list .etv-item{position:relative;font-size:30px;font-weight:700;padding:16px 40px 16px 150px;margin:0 16px;border-radius:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.etv-list .etv-item i{position:absolute;left:40px;top:10px;font-style:normal;font-size:40px;color:#8a8a8a;}',
      '.etv-list .etv-item.etv-focus{background:' + VOLT + ';color:#000;}',
      '.etv-list .etv-item.etv-focus i{color:#000;}',
      '.etv-settings h2{font-size:24px;letter-spacing:3px;color:' + VOLT + ';margin:34px 0 12px;font-weight:500;}',
      '.etv-devices .etv-btn.etv-devbtn{justify-content:flex-start;padding:0 30px;font-size:28px;color:#e6e6e6;border:2px solid #343434;height:72px;}',
      '.etv-devices .etv-btn.etv-devbtn.etv-focus{color:#000;border-color:' + VOLT + ';}',
      '.etv-devself{font-size:26px;color:#8a8a8a;height:64px;line-height:64px;padding:0 30px;}',
      '.etv-langs{display:flex;}',
      '.etv-langs .etv-btn{flex:1;}',
      '.etv-langs .etv-btn + .etv-btn{margin-left:18px;}',
      '.etv-langs .etv-btn.etv-ghost{height:84px;border:2px solid #343434;font-size:30px;color:#e6e6e6;}',
      '.etv-settings p.etv-note{font-size:22px;color:#8a8a8a;margin-top:14px;}',
      '.etv-sound .etv-item small{display:block;font-size:20px;color:#8a8a8a;margin-top:2px;}',
      '.etv-sound .etv-item.etv-focus small{color:#2e3a00;}',
      '.etv-sound .etv-item.etv-on:not(.etv-focus) i{color:' + VOLT + ';}',
      '.etv-list .etv-empty{font-size:26px;color:#8a8a8a;margin:20px 40px;white-space:normal;}',
      // Seek bar in replays (along the bottom, like a streaming app)
      '.etv-seek{position:absolute;left:0;right:0;bottom:0;padding:120px 90px 44px;',
      'background:linear-gradient(rgba(0,0,0,0),rgba(0,0,0,.6) 40%,rgba(0,0,0,.92));}',
      '.etv-seekhead{display:flex;align-items:baseline;margin-bottom:58px;}',
      '.etv-seektitle{font-size:34px;font-weight:800;}',
      '.etv-seeklbl{font-size:26px;font-weight:700;color:' + VOLT + ';margin-left:28px;}',
      '.etv-seekrow{display:flex;align-items:center;}',
      '.etv-seekline{position:relative;flex:1;height:8px;border-radius:4px;background:rgba(255,255,255,.28);}',
      '.etv-played{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:#e6e6e6;}',
      '.etv-ahead{position:absolute;top:0;bottom:0;background:' + VOLT + ';opacity:.55;}',
      '.etv-seekmark{position:absolute;top:50%;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:15px;background:' + VOLT + ';',
      'box-shadow:0 0 24px rgba(198,255,0,.7);}',
      '.etv-seekt{position:absolute;bottom:42px;left:50%;transform:translateX(-50%);font-size:44px;color:#fff;white-space:nowrap;}',
      '.etv-seekd{font-size:32px;color:#bebebe;margin-left:34px;}',
      '.etv-seekhint{font-size:22px;color:#8a8a8a;}',
      '.etv-seekfoot{display:flex;align-items:center;justify-content:space-between;margin-top:22px;}',
      '.etv-sbtn{display:inline-block;font-size:26px;font-weight:500;height:52px;line-height:52px;padding:0 28px;border-radius:26px;background:rgba(255,255,255,.14);color:#fff;margin-left:14px;}',
      '.etv-sbtn.etv-dis{color:#6a6a6a;background:rgba(255,255,255,.06);}',
      '.etv-sbtn.etv-focus{background:' + VOLT + ';color:#000;box-shadow:0 0 30px rgba(198,255,0,.35);}',
      '.etv-dock .etv-dockbtns{margin-right:40px;}',
      '.etv-digits{position:absolute;top:50px;right:80px;font-size:96px;color:#000;background:' + VOLT + ';padding:0 30px;border-radius:16px;}',

      // Forms (sign in, team)
      // Fixed from the top: the TV keyboard shrinks the window, so centring would push the panel over the tabs.
      '.etv-form{position:absolute;left:50%;top:170px;width:820px;margin-left:-410px;',
      'background:#141414;border-radius:28px;padding:48px 56px;border:1.5px solid #343434;}',
      '.etv-form h1{font-size:44px;margin:0 0 8px;}',
      '.etv-form p{font-size:24px;color:#bebebe;margin:0 0 30px;}',
      '.etv-form input{display:block;width:100%;height:84px;font-size:34px;border-radius:14px;border:3px solid #343434;',
      'background:#000;color:#fff;padding:0 24px;margin-bottom:22px;outline:none;}',
      '.etv-form input.etv-focus{border-color:' + VOLT + ';}',
      '.etv-form .etv-btn{height:84px;border-radius:42px;background:#fff;color:#000;font-size:32px;font-weight:700;',
      'display:flex;align-items:center;justify-content:center;margin-bottom:18px;}',
      '.etv-form .etv-btn.etv-ghost{background:transparent;color:#bebebe;font-size:26px;font-weight:600;height:64px;}',
      '.etv-form .etv-btn.etv-focus{background:' + VOLT + ';color:#000;}',
      '.etv-acct{font-size:34px;font-weight:800;color:' + VOLT + ';margin:6px 0 10px;}',
      '.etv-acct.etv-acct-out,.etv-acct.etv-acct-unsure{color:#e6e6e6;}',
      '.etv-form p.etv-acctname{font-size:30px;color:#fff;margin:0 0 34px;word-break:break-all;}',
      '.etv-form .etv-msg{font-size:26px;color:' + VOLT + ';min-height:34px;}',
      '.etv-tiles{text-align:center;margin-top:50px;}',
      '.etv-tile{display:inline-block;width:322px;height:110px;margin:0 11px;border-radius:20px;background:#141414;border:1.5px solid #343434;',
      'padding:20px 24px;text-align:left;vertical-align:top;}',
      '.etv-tile .etv-name{font-size:32px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.etv-tile .etv-sub{font-size:20px;color:#8a8a8a;}',
      '.etv-tile.etv-focus{background:' + VOLT + ';color:#000;border-color:' + VOLT + ';}',
      '.etv-tile.etv-focus .etv-sub{color:#2e3a00;}',

      '#etv-toast{position:fixed;left:50%;top:60px;transform:translateX(-50%);z-index:2147483647;',
      'background:rgba(0,0,0,.9);color:#fff;font:600 30px/1.4 sans-serif;padding:14px 32px;border:2px solid ' + VOLT + ';',
      'border-radius:14px;pointer-events:none;transition:opacity .3s;visibility:visible !important;}',
      // Page mode (Blue): ELTA's own page with a focus box
      '.etv-pagefocus{outline:5px solid ' + VOLT + ' !important;outline-offset:3px !important;}',
      '#etv-badge{position:fixed;right:30px;top:30px;z-index:2147483647;background:' + VOLT + ';color:#000;',
      'font:700 24px sans-serif;padding:8px 18px;border-radius:10px;}'
    ].join('')
      // No bold anywhere in the app: every heavier weight becomes medium.
      .replace(/font-weight:(600|700|800|900)/g, 'font-weight:500')
      .replace(/font:(600|700|800|900) (\d+px(?:\/[\d.]+)?) sans-serif/g, 'font:500 $2 ' + FAMILY);
    var s = document.createElement('style');
    s.id = 'etv-style';
    s.appendChild(document.createTextNode(css));
    (document.head || document.documentElement).appendChild(s);
  }

  function toast(text, ms) {
    var t = document.getElementById('etv-toast');
    if (!t) { t = el('div'); t.id = 'etv-toast'; document.body.appendChild(t); }
    t.textContent = text;
    t.style.opacity = '1';
    if (state.toastTimer) { clearTimeout(state.toastTimer); }
    state.toastTimer = setTimeout(function () { t.style.opacity = '0'; }, ms || 3000);
  }

  /* ---------- channels ---------- */

  function cleanName(s) {
    s = trim(s);
    var m = /(體育\s*MAX\s*\d+\s*台|體育\s*\d+\s*台|[^\s]{1,8}台)/.exec(s);
    return m ? m[1].replace(/\s+/g, '') : s.slice(0, 16);
  }

  function linkName(a) {
    var name = '';
    var img = a.querySelector('img[alt]');
    if (img) { name = img.getAttribute('alt'); }
    if (!trim(name)) {
      // A channel link's own text, without the programme text that some lists put inside it.
      var first = a.querySelector('span, b, strong, p');
      name = first ? first.textContent : a.textContent;
    }
    return cleanName(name || a.getAttribute('title') || '');
  }

  function channelsFromDoc(doc) {
    var seen = {}, out = [];
    var links = toArray(doc.querySelectorAll('a[href*="/channel/play/"]'));
    for (var i = 0; i < links.length; i++) {
      var p = playPathOf(links[i].getAttribute('href'));
      if (!p || seen[p]) { continue; }
      var name = linkName(links[i]);
      if (!name) { continue; }
      seen[p] = true;
      out.push({ path: p, name: name });
    }
    return out;
  }

  function ordered(list) {
    var sports = [], other = [], i;
    for (i = 0; i < list.length; i++) { (SPORTS.test(list[i].name) ? sports : other).push(list[i]); }
    var all = sports.concat(other), out = [];
    for (i = 0; i < all.length; i++) {
      out.push({ path: all[i].path, name: all[i].name, num: i + 1, sport: i < sports.length });
    }
    return out;
  }

  function channels() {
    var c = store('channels');
    if (c && c.list && c.list.length) { return ordered(c.list); }
    var here = channelsFromDoc(document);
    return ordered(here.length >= 3 ? here : FALLBACK_CHANNELS);
  }

  function refreshChannels(done) {
    var here = channelsFromDoc(document);
    if (here.length >= 3) { store('channels', { at: now(), list: here }); }
    var c = store('channels');
    if (c && c.list && c.list.length && (now() - c.at) < 24 * 3600 * 1000) { if (done) { done(); } return; }
    fetchDoc(HOME_PATH, function (doc) {
      var list = doc ? channelsFromDoc(doc) : [];
      if (list.length) { store('channels', { at: now(), list: list }); }
      if (done) { done(); }
    });
  }

  function findChannel(p) {
    var list = channels();
    for (var i = 0; i < list.length; i++) { if (list[i].path === p) { return list[i]; } }
    return null;
  }

  function currentChannel() { return findChannel(playPathOf(path())); }

  /* ---------- what's on (guide data) ---------- */

  function ownTime(n) { var m = /(\d{1,2}:\d{2})/.exec(n.textContent || ''); return m ? m[1] : null; }

  // ELTA's channel pages carry a strip: each card holds the channel link, then
  // "now" and "next", each with a start time and a title.
  function guideFromDoc(doc) {
    var out = {};
    var links = toArray(doc.querySelectorAll('a[href*="/channel/play/"]'));
    for (var i = 0; i < links.length; i++) {
      var a = links[i], p = playPathOf(a.getAttribute('href'));
      if (!p || out[p]) { continue; }
      var entry = null;
      // Strip card: <card><p><a/></p><div>time<p>title</p></div><div>time<p>title</p></div></card>
      var holder = a.parentElement;
      if (holder && holder.tagName === 'P' && holder.parentElement) {
        var kids = toArray(holder.parentElement.children).filter(function (k) { return k !== holder; });
        var slots = [];
        for (var j = 0; j < kids.length; j++) {
          var t = ownTime(kids[j]);
          var tp = kids[j].querySelector('p');
          if (t && tp && trim(tp.textContent)) { slots.push({ time: t, title: trim(tp.textContent) }); }
        }
        if (slots.length) { entry = { now: slots[0], next: slots[1] || null }; }
      }
      // Channel list card: <card><a><img alt/></a></card><div><p>現正播映</p><p>title</p></div>
      if (!entry) {
        var box = a;
        for (var up = 0; up < 4 && box; up++) {
          box = box.parentElement;
          if (box && /現正播映/.test(box.textContent)) {
            var ps = toArray(box.querySelectorAll('p')).filter(function (x) { return !/現正播映/.test(x.textContent) && trim(x.textContent); });
            if (ps.length) { entry = { now: { time: null, title: trim(ps[ps.length - 1].textContent) }, next: null }; }
            break;
          }
        }
      }
      if (entry) { entry.name = linkName(a); out[p] = entry; }
    }
    return out;
  }

  function countKeys(o) { var n = 0; for (var k in o) { if (o.hasOwnProperty(k)) { n++; } } return n; }
  function withTimes(o) { for (var k in o) { if (o.hasOwnProperty(k) && o[k].now && o[k].now.time) { return true; } } return false; }

  // Reads what's on from ELTA: this page if it has the strip, else a channel page, else the front page.
  function loadGuide(done) {
    var c = cached('guide', FRESH_MS);
    if (c) { done(c); return; }
    var here = guideFromDoc(document);
    if (withTimes(here)) { done(keep('guide', here)); return; }
    var first = channels()[0];
    fetchDoc(first ? first.path : '/channel/play/101/1', function (doc) {
      var g = doc ? guideFromDoc(doc) : {};
      if (withTimes(g)) { done(keep('guide', g)); return; }
      fetchDoc('/', function (doc2) {
        var g2 = doc2 ? guideFromDoc(doc2) : {};
        var best = countKeys(g2) > countKeys(g) ? g2 : (countKeys(g) ? g : here);
        done(countKeys(best) ? keep('guide', best) : {});
      });
    });
  }

  // "12/30 英超 艾佛頓 VS 曼城 第18輪(球員特寫視角)" -> parts. Anything unknown stays in .title.
  function parseMatch(title) {
    var t = trim(title).replace(/\s*(LIVE|D-LIVE|首播|今日最新)\s*$/i, '');
    var r = { title: trim(title), date: '', league: '', home: '', away: '', round: '', version: '' };
    var m = /^(\d{1,2}\/\d{1,2})\s+/.exec(t);
    if (m) { r.date = m[1]; t = t.slice(m[0].length); }
    m = /\(([^()]*)\)\s*$/.exec(t);
    if (m) { r.version = m[1]; t = trim(t.slice(0, m.index)); }
    var vs = /\s+VS\s+/i.exec(t);
    if (!vs) { return r; }
    var left = trim(t.slice(0, vs.index)), right = trim(t.slice(vs.index + vs[0].length));
    var sp = left.split(' ');
    if (sp.length > 1) { r.league = sp.shift(); }
    r.home = sp.join(' ');
    m = /\s+(第\S+|\S*決賽|\S*強|\S*賽|\d+\/\d+\s*\S*)$/.exec(right);
    if (m) { r.round = trim(m[1]); right = trim(right.slice(0, m.index)); }
    r.away = right;
    return r;
  }

  function matchLine(p) { return p.home ? p.home + ' vs ' + p.away : p.title; }

  // Rows for the guide, in channel order, with start/end times worked out.
  function guideRows(g) {
    var list = channels(), rows = [];
    for (var i = 0; i < list.length; i++) {
      var ch = list[i], e = g[ch.path];
      var row = { ch: ch, now: null, next: null };
      if (e && e.now) {
        var s = timeToday(e.now.time);
        var nx = e.next ? timeToday(e.next.time) : null;
        if (s && nx && nx <= s) { nx += 24 * 3600 * 1000; }
        row.now = { title: e.now.title, start: s, end: nx };
        if (e.next) { row.next = { title: e.next.title, start: nx }; }
      }
      rows.push(row);
    }
    return rows;
  }

  // Tonight's big match: a football match live now, else the next one to start.
  function featured(rows) {
    var i, best = null;
    for (i = 0; i < rows.length; i++) {
      var n = rows[i].now;
      if (n && FOOTBALL.test(n.title) && /\sVS\s/i.test(n.title)) { best = { row: rows[i], prog: n, live: true }; break; }
    }
    if (!best) {
      for (i = 0; i < rows.length; i++) {
        var x = rows[i].next;
        if (x && x.start && FOOTBALL.test(x.title) && /\sVS\s/i.test(x.title) && (!best || x.start < best.prog.start)) {
          best = { row: rows[i], prog: x, live: false };
        }
      }
    }
    if (!best) {
      for (i = 0; i < rows.length; i++) { if (rows[i].now) { best = { row: rows[i], prog: rows[i].now, live: true }; break; } }
    }
    return best;
  }

  /* ---------- replays data (read from ELTA each time) ---------- */

  var VIDEO_LINK = /\/(\d+)\/(\d+)\/?(?:[?#].*)?$/;

  // A link's words: its text, else its picture's alt text, else its title.
  function linkText(a) {
    var img = a.querySelector('img[alt]');
    return trim(a.textContent) || (img && trim(img.getAttribute('alt'))) || trim(a.getAttribute('title'));
  }

  function linkBy(doc, textRe, hrefRe) {
    var as = toArray(doc.querySelectorAll('a[href]'));
    for (var i = 0; i < as.length; i++) {
      var h = as[i].getAttribute('href') || '';
      if (h.indexOf('javascript') === 0 || h === '#') { continue; }
      if ((textRe && textRe.test(linkText(as[i]))) || (hrefRe && hrefRe.test(samePath(h)))) { return samePath(h); }
    }
    return null;
  }

  function samePath(href) {
    if (!href) { return null; }
    var m = /^https?:\/\/[^\/]+(\/.*)$/.exec(href);
    return m ? m[1] : href;
  }

  // ELTA's football video index, e.g. /activity_area_football2026/vod/football2026
  var VOD_INDEX = /^\/activity_area_[^\/]+\/vod\/[^\/?#]+\/?$/;
  // Last season's known address, used only if the menus can't be read.
  var FALLBACK_VOD_INDEX = '/activity_area_football2026/vod/football2026';

  // Finds the index: front page -> 足球VIP -> 賽事影音. The season slug changes, so it's
  // found by the menus, not a fixed address. Calls back (url or null, step that failed).
  function findVodIndex(done) {
    var c = cached('vodIndex', 24 * 3600 * 1000);
    if (c) { done(c, null); return; }
    var here = linkBy(document, /^賽事影音$/, VOD_INDEX);
    if (here) { done(keep('vodIndex', here), null); return; }
    fetchDoc('/', function (doc) {
      if (!doc) { done(null, 'home'); return; }
      var direct = linkBy(doc, /^賽事影音$/, VOD_INDEX);
      if (direct) { done(keep('vodIndex', direct), null); return; }
      var vip = linkBy(doc, /足球\s*VIP/i, null) || linkBy(document, /足球\s*VIP/i, null);
      if (!vip) { done(null, 'vip'); return; }
      fetchDoc(vip, function (doc2) {
        if (!doc2) { done(null, 'vip-page'); return; }
        var vod = linkBy(doc2, /賽事影音/, VOD_INDEX);
        done(vod ? keep('vodIndex', vod) : null, vod ? null : 'menu');
      });
    });
  }

  function videosFrom(root, onlySports) {
    var seen = {}, out = [];
    var as = toArray(root.querySelectorAll('a[href]'));
    for (var i = 0; i < as.length; i++) {
      var href = samePath(as[i].getAttribute('href')) || '';
      if (!/\/vod\/|\/sports\/play\//.test(href)) { continue; }
      if (onlySports && href.indexOf('/sports/play/') === -1) { continue; }
      var m = VIDEO_LINK.exec(href);
      if (!m || seen[m[2]]) { continue; }
      var title = linkText(as[i]);
      if (!title) { continue; }
      seen[m[2]] = true;
      out.push({ series: m[1], id: m[2], title: title, url: '/sports/play/1/' + m[1] + '/' + m[2] });
    }
    return out;
  }

  function sectionKind(title) {
    if (/精華/.test(title)) { return 'highlights'; }
    if (/名人堂|足球誌|戰國誌|戰報|戰情室|前瞻|專訪/.test(title)) { return 'shows'; }
    return 'full';
  }

  var SHORT = [[/英格蘭超級|英超/, '英超'], [/歐洲冠軍|歐冠/, '歐冠'], [/德國甲級|德甲/, '德甲'], [/義大利甲級|義甲|意甲/, '義甲'],
    [/法國甲級|法甲/, '法甲'], [/西班牙甲級|西甲/, '西甲'], [/蘇格蘭超級|蘇超/, '蘇超'], [/歐霸/, '歐霸'], [/歐會/, '歐會'],
    [/歐洲國家|歐國聯/, '歐國聯'], [/歐洲青年|歐青/, '歐青'], [/聯賽盃/, '聯賽盃'], [/社區盾/, '社區盾'], [/超級盃/, '超級盃'],
    [/足總盃/, '足總盃'], [/世界盃/, '世界盃']];

  function shortName(title) {
    for (var i = 0; i < SHORT.length; i++) {
      if (SHORT[i][0].test(title)) {
        var s = SHORT[i][1];
        var who = /(德國|法國|歐洲|英格蘭|蘇格蘭)超級盃/.exec(title);
        return who && s === '超級盃' ? who[0] : s;
      }
    }
    return trim(title.replace(/^\d{4}(-\d{2})?\s*/, '')).slice(0, 8);
  }

  function sameSeries(id) { return function (v) { return v.series === id; }; }

  // The heading of the block a video link sits in: the first child of an ancestor that
  // doesn't hold the link itself (ELTA: <div>title <a>更多</a></div><div>videos</div>).
  function headingNear(a) {
    var node = a;
    for (var up = 0; up < 6 && node; up++) {
      node = node.parentElement;
      var first = node && node.firstElementChild;
      if (first && !first.contains(a)) {
        var t = trim(first.textContent.replace('更多', ''));
        if (t && t.length <= 40) { return t; }
      }
    }
    return '';
  }

  // One section per series on the index, in page order. Sections with a 更多 link
  // can be read in full later; the rest (cups, one-offs) are complete as listed.
  function sectionsFromDoc(doc) {
    var more = {}, out = [], bySeries = {};
    toArray(doc.querySelectorAll('a[href]')).forEach(function (a) {
      if (trim(a.textContent) !== '更多') { return; }
      var url = samePath(a.getAttribute('href')), sid = /(\d+)\/?$/.exec(url || '');
      if (sid && !more[sid[1]]) { more[sid[1]] = { url: url, title: trim(a.parentElement.textContent.replace('更多', '')) }; }
    });
    var links = toArray(doc.querySelectorAll('a[href]'));
    for (var i = 0; i < links.length; i++) {
      var v = videosFrom({ querySelectorAll: function () { return [links[i]]; } })[0];
      if (!v) { continue; }
      var sec = bySeries[v.series];
      if (!sec) {
        var m = more[v.series], title = (m && m.title) || headingNear(links[i]);
        if (!title) { continue; }
        sec = bySeries[v.series] = { title: title, short: shortName(title), kind: sectionKind(title), series: v.series,
          more: m ? m.url : null, videos: [] };
        out.push(sec);
      }
      if (!sec.videos.some(function (x) { return x.id === v.id; })) { sec.videos.push(v); }
    }
    return out;
  }

  // Versions of one match (原音, 數據視角, 球員特寫視角, 無廣告版 ...) become one entry.
  function groupMatches(videos) {
    var map = {}, out = [];
    for (var i = 0; i < videos.length; i++) {
      var v = videos[i], p = parseMatch(v.title);
      var key = p.home ? p.date + '|' + p.home + '|' + p.away : v.id;
      var label = p.version ? p.version.replace(/版|板$/, '') : '主播';
      if (!map[key]) { map[key] = { p: p, versions: [] }; out.push(map[key]); }
      map[key].versions.push({ label: label, url: v.url, title: v.title });
    }
    return out;
  }

  // Calls back (data or null, step that failed). Tries the index the menus point to, then
  // the last one that worked, then last season's known address.
  function loadReplays(done) {
    var c = cached('rep', FRESH_MS);
    if (c) { done(c, null); return; }
    findVodIndex(function (url, why) {
      var tries = [], seen = {};
      [url, store('vodIndexLast'), FALLBACK_VOD_INDEX].forEach(function (u) { if (u && !seen[u]) { seen[u] = true; tries.push(u); } });
      var next = function (k) {
        if (k >= tries.length) { done(null, why || 'list'); return; }
        fetchDoc(tries[k], function (doc) {
          var secs = doc ? sectionsFromDoc(doc) : [];
          if (!secs.length) { next(k + 1); return; }
          store('vodIndexLast', tries[k]);
          done(keep('rep', { sections: secs }), null);
        });
      };
      next(0);
    });
  }

  // Everything in one section (the "更多" page), read fresh.
  function loadSection(sec, done) {
    var c = cached('sec.' + sec.series, FRESH_MS);
    if (c) { done(c); return; }
    if (!sec.more) { done(sec.videos); return; }
    fetchDoc(sec.more, function (doc) {
      var vids = doc ? videosFrom(doc).filter(sameSeries(sec.series)) : [];
      done(vids.length ? keep('sec.' + sec.series, vids) : sec.videos);
    });
  }

  function loadTeam(team, done) {
    var c = cached('team.' + team, FRESH_MS);
    if (c) { done(c); return; }
    fetchDoc('/search/result?search_text2=' + encodeURIComponent(team), function (doc) {
      var vids = doc ? videosFrom(doc, true) : [];
      done(keep('team.' + team, vids));
    });
  }

  /* ---------- team crests (taken from ELTA's own football pages) ---------- */

  // ELTA's standings (戰績表) and schedule pages show each team's crest beside its name.
  // myELTA reads those pages once a day, keeps "team name -> picture address" on the TV,
  // and shows the same pictures. A team ELTA shows no crest for stays text only.

  function absUrl(src) {
    var a = document.createElement('a');
    a.href = src;
    return a.href;
  }

  function teamKey(name) { return trim(name).replace(/\s+/g, ''); }

  function looksLikeTeam(t) {
    return t.length >= 2 && t.length <= 14 && /[\u4e00-\u9fff]/.test(t) && !/VS|\d{2}:\d{2}|│|更多|精華/.test(t) &&
      !/^\d+$/.test(t);
  }

  function ownText(n) {
    var t = '';
    for (var c = n.firstChild; c; c = c.nextSibling) { if (c.nodeType === 3) { t += c.nodeValue; } }
    return trim(t);
  }

  function harvestCrests(doc, map) {
    var n = 0;
    toArray(doc.querySelectorAll('img')).forEach(function (img) {
      var src = img.getAttribute('data-src') || img.getAttribute('data-original') || img.getAttribute('data-lazy') || img.getAttribute('src');
      if (!src || /^data:/.test(src)) { return; }
      var p = img.parentElement, name = '';
      if (p) { name = ownText(p); }
      if (!looksLikeTeam(name) && img.nextElementSibling) { name = trim(img.nextElementSibling.textContent); }
      if (!looksLikeTeam(name) && p && !trim(p.textContent) && p.nextElementSibling) { name = trim(p.nextElementSibling.textContent); }
      if (!looksLikeTeam(name)) { return; }
      var k = teamKey(name);
      if (!map[k]) { n++; }
      map[k] = absUrl(src);
    });
    return n;
  }

  function crestMap() { return store('crestMap') || {}; }

  // Once a day: the 足球VIP page, its 戰績表 (standings) and 轉播表 (schedule) pages.
  function loadCrests(done) {
    if (cached('crestsAt', 24 * 3600 * 1000)) { if (done) { done(false); } return; }
    var map = crestMap(), found = 0;
    found += harvestCrests(document, map);
    var finish = function () {
      store('crestMap', map);
      keep('crestsAt', true);
      if (done) { done(found > 0); }
    };
    fetchDoc('/', function (doc) {
      var vip = doc ? linkBy(doc, /足球\s*VIP/i, null) : null;
      if (!vip) { vip = linkBy(document, /足球\s*VIP/i, null); }
      if (!vip) { finish(); return; }
      fetchDoc(vip, function (d1) {
        if (!d1) { finish(); return; }
        found += harvestCrests(d1, map);
        var pages = [linkBy(d1, /戰績表/, /\/battle_table\//), linkBy(d1, /轉播表/, /\/schedule\//)].filter(function (u) { return u; });
        var next = function (k) {
          if (k >= pages.length) { finish(); return; }
          fetchDoc(pages[k], function (d2) { if (d2) { found += harvestCrests(d2, map); } next(k + 1); });
        };
        next(0);
      });
    });
  }

  function crest(name) {
    var src = crestMap()[teamKey(name || '')];
    if (!src) { return null; }
    var img = el('img', 'etv-crest');
    img.alt = '';
    img.onerror = function () { if (img.parentNode) { img.parentNode.removeChild(img); } };
    img.src = src;
    return img;
  }

  // Two lines for a card: "[crest] home" over "[crest] away", so long names never push a crest
  // out of the card. Plain text when not a match.
  // Big match titles: one line when both names fit, else home over away (crest first), like the cards.
  // Width is guessed from the names (CJK = 1em, Latin = ~0.55em, crests and "vs" = 5.5em),
  // then checked against the real layout where the TV has one.
  function nameEm(s) {
    var w = 0;
    for (var i = 0; i < s.length; i++) { w += s.charCodeAt(i) >= 0x2E80 ? 1 : 0.55; }
    return w;
  }
  function fitTitle(holder, p, maxEm, twoOn) {
    var two = !!p.home && nameEm(p.home) + nameEm(p.away) + 5.5 > maxEm;
    holder.appendChild(two ? teamsNode(p) : matchNode(p));
    if (two) { (twoOn || holder).className += ' etv-two'; }
    return function check() {
      if (two || !p.home || !holder.clientWidth || holder.scrollWidth <= holder.clientWidth + 2) { return; }
      holder.innerHTML = '';
      holder.appendChild(teamsNode(p));
      (twoOn || holder).className += ' etv-two';
      two = true;
    };
  }

  function teamsNode(p) {
    if (!p.home) { var t = el('span'); t.textContent = p.title; return t; }
    var box = el('div', 'etv-teams');
    [p.home, p.away].forEach(function (name) {
      var row = el('div', 'etv-team');
      row.appendChild(crest(name) || el('span', 'etv-nocrest'));
      row.appendChild(el('span', 'etv-tname', name));
      box.appendChild(row);
    });
    return box;
  }

  // "[crest] 曼聯 vs 桑德蘭 [crest]" as page elements; plain text when not a match.
  function matchNode(p) {
    var span = el('span');
    if (!p.home) { span.textContent = p.title; return span; }
    var a = crest(p.home), b = crest(p.away);
    if (a) { span.appendChild(a); }
    span.appendChild(document.createTextNode(p.home + ' vs ' + p.away));
    if (b) { span.appendChild(b); }
    return span;
  }

  /* ---------- our UI root ---------- */

  function makeApp(look) {
    var old = document.getElementById('etv-app');
    if (old) { old.parentNode.removeChild(old); }
    var app = el('div', look === 'clear' ? 'etv-clear' : 'etv-solid');
    app.id = 'etv-app';
    document.body.appendChild(app);
    document.documentElement.classList.add('etv-on');
    state.app = app;
    state.focused = null;
    state.panel = null;
    return app;
  }

  var TABS = [[['直播', 'LIVE'], 'home'], [['重播', 'Replays'], 'replays'], [['設定', 'Settings'], 'account']];

  // Header logo: same drawing as the app icon (my + goal with ELTA), as outlines so no font is needed.
  var BRAND_SVG = '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-label="myELTA" viewBox="0.0 -40.5 1526.1 557.1"><title>myELTA</title><path fill="#fff" d="M158.9 362.0Q158.9 341.7 157.9 333.9Q157.0 326.0 154.2 323.9Q151.5 321.8 144.1 321.8Q136.4 321.8 133.2 325.0Q130.0 328.3 129.2 336.8Q128.4 345.3 128.4 366.8V450.6H87.0V362.0Q87.0 341.7 86.0 333.9Q85.1 326.0 82.3 323.9Q79.6 321.8 71.9 321.8Q64.2 321.8 61.2 325.0Q58.1 328.3 57.1 337.1Q56.2 345.9 56.2 366.8V450.6H14.8V286.9H53.9L55.2 306.4H57.5Q62.3 294.6 70.9 289.4Q79.6 284.3 93.1 284.3Q107.5 284.3 115.2 289.6Q122.9 294.9 125.8 306.4H128.4Q132.9 294.6 141.9 289.4Q150.9 284.3 164.4 284.3Q179.1 284.3 186.8 290.2Q194.5 296.2 197.4 308.2Q200.3 320.2 200.3 341.1V450.6H158.9Z M237.9 512.5V480.4Q249.7 480.7 273.5 480.7Q288.3 480.7 294.2 478.3Q300.1 475.9 301.6 468.7Q303.0 461.5 303.0 442.9V429.1H300.8Q293.1 450.2 265.8 450.2Q249.7 450.2 241.9 443.7Q234.0 437.1 231.4 424.1Q228.9 411.1 228.9 387.0V286.9H270.3V372.9Q270.3 393.4 271.2 401.1Q272.2 408.8 275.3 410.9Q278.3 413.0 286.3 413.0Q294.7 413.0 297.9 409.8Q301.1 406.6 302.1 398.1Q303.0 389.6 303.0 368.1V286.9H344.4V431.3Q344.4 464.4 340.9 481.2Q337.4 498.1 324.4 506.9Q311.4 515.7 283.1 515.7Q271.6 515.7 258.7 514.8Q245.9 513.8 237.9 512.5Z"/><path fill="#C6FF00" d="M421.1 -40.5H1526.1V40.5H421.1ZM421.1 40.5H502.1V512.0H421.1ZM1445.1 40.5H1526.1V512.0H1445.1Z"/><path fill="#C6FF00" d="M695.5 235.7Q712.9 235.7 730.5 235.9Q748.2 236.0 765.3 236.7Q782.3 237.3 797.2 238.8L795.0 273.2H712.9Q705.1 273.2 701.2 277.3Q697.4 281.3 697.4 289.1V398.2Q697.4 405.9 701.2 410.0Q705.1 414.0 712.9 414.0H795.0L797.2 448.4Q782.3 449.6 765.3 450.4Q748.2 451.2 730.5 451.3Q712.9 451.5 695.5 451.5Q675.1 451.5 662.5 439.6Q649.9 427.6 649.9 408.4V278.8Q649.9 259.3 662.5 247.5Q675.1 235.7 695.5 235.7ZM655.5 322.5H783.6V356.0H655.5Z M877.5 236.7V396.6Q877.5 404.4 881.8 408.4Q886.2 412.4 894.2 412.4H968.9L971.1 448.1Q949.1 450.6 925.1 451.0Q901.0 451.5 877.2 451.5Q853.9 451.5 842.0 438.9Q830.1 426.4 830.1 406.9V236.7Z M1092.3 236.7V450.6H1044.9V236.7ZM1156.8 236.7V273.9H980.7V236.7Z M1285.8 236.7Q1291.6 236.7 1296.1 240.1Q1300.6 243.5 1302.2 249.1L1364.2 450.6H1315.8L1272.1 293.4Q1270.9 288.1 1269.6 282.7Q1268.4 277.3 1267.5 272.3H1259.1Q1258.2 277.3 1257.1 282.7Q1256.0 288.1 1254.4 293.4L1210.7 450.6H1162.1L1224.4 249.1Q1225.9 243.5 1230.4 240.1Q1234.9 236.7 1240.8 236.7ZM1318.6 358.5V394.1H1207.6V358.5Z"/></svg>';

  function topBar(app, current, focusTab) {
    var bar = el('div', 'etv-top');
    var brand = el('div', 'etv-brand');
    brand.innerHTML = BRAND_SVG;
    bar.appendChild(brand);
    for (var i = 0; i < TABS.length; i++) {
      var t = el('div', 'etv-tab' + (TABS[i][1] === current ? ' etv-cur' : '') + (focusTab === i ? ' etv-focus' : ''), T(TABS[i][0][0], TABS[i][0][1]));
      t.setAttribute('data-tab', TABS[i][1]);
      bar.appendChild(t);
    }
    if (state.signedIn === false) { bar.appendChild(el('div', 'etv-signhint', T('未登入', 'Not signed in'))); }
    bar.appendChild(el('div', 'etv-date', dateLine()));
    var c = el('div', 'etv-clock etv-n', clock());
    c.id = 'etv-clock';
    bar.appendChild(c);
    app.appendChild(bar);
  }

  function footer(app, items) {
    var f = el('div', 'etv-foot');
    for (var i = 0; i < items.length; i++) {
      var s = el('span');
      s.appendChild(el('kbd', '', items[i][0]));
      s.appendChild(document.createTextNode(items[i][1]));
      f.appendChild(s);
    }
    app.appendChild(f);
  }

  function liveMark(text) { return el('span', 'etv-live', text || T('直播', 'LIVE')); }

  /* ---------- guide (timeline) ---------- */

  function windowStart() {
    var half = 30 * 60 * 1000;
    return Math.floor(now() / half) * half - half;
  }
  var SPAN = 3.5 * 3600 * 1000;

  function pct(t, w0) { return Math.max(0, Math.min(100, (t - w0) / SPAN * 100)); }

  function block(cls, from, to, w0) {
    var b = el('div', 'etv-blk ' + cls);
    var l = pct(from, w0), r = pct(to, w0);
    b.style.left = 'calc(' + l + '% + 4px)';
    b.style.width = 'calc(' + Math.max(0, r - l) + '% - 8px)';
    return b;
  }

  // Draws the timeline: ruler, now line and one row per channel.
  // opt: { first, count, focusRow, focusCol, current }
  function drawGuide(parent, rows, opt) {
    var w0 = windowStart(), w1 = w0 + SPAN, nowT = now();
    var box = el('div', 'etv-guide');
    var ruler = el('div', 'etv-ruler');
    var nx = pct(nowT, w0);
    for (var t = w0; t < w1; t += 30 * 60 * 1000) {
      var x = pct(t, w0);
      var s = el('span', 'etv-n', Math.abs(x - nx) * SPAN / 100 < 20 * 60 * 1000 ? '' : clock(t));
      s.style.left = x + '%';
      ruler.appendChild(s);
    }
    var pill = el('div', 'etv-nowpill etv-n', clock(nowT));
    pill.style.left = nx + '%';
    ruler.appendChild(pill);
    var line = el('div', 'etv-nowline');
    line.style.left = nx + '%';
    ruler.appendChild(line);
    box.appendChild(ruler);

    var list = el('div', 'etv-rows');
    var end = Math.min(rows.length, opt.first + opt.count);
    for (var i = opt.first; i < end; i++) {
      var row = rows[i], focusHere = i === opt.focusRow;
      var g = el('div', 'etv-grow' + (row.now ? '' : ' etv-quiet') + (focusHere || row.ch.path === opt.current ? ' etv-onrow' : ''));
      g.setAttribute('data-path', row.ch.path);
      g.appendChild(el('div', 'etv-chnum etv-n', pad(row.ch.num)));
      g.appendChild(el('div', 'etv-chname', row.ch.name));
      var lane = el('div');
      lane.style.cssText = 'position:absolute;left:260px;right:0;top:0;height:76px;';
      var n = row.now;
      var nStart = n && n.start ? n.start : w0;
      var nEnd = n && n.end ? n.end : Math.max(nowT + 60 * 60 * 1000, nStart + 60 * 60 * 1000);
      if (nStart > w0) { lane.appendChild(block('', w0, nStart, w0)); }
      var nb = block('etv-now' + (n ? ' etv-islive' : '') + (focusHere && opt.focusCol === 0 ? ' etv-focus' : ''), nStart, Math.min(nEnd, w1), w0);
      if (n) {
        var pm = parseMatch(n.title);
        var nbT = el('b');
        nbT.appendChild(matchNode(pm.home ? pm : { title: n.title }));
        nb.appendChild(nbT);
        nb.appendChild(el('small', '', (pm.league ? pm.league + ' · ' : '') + (n.start ? clock(n.start) + (n.end ? '–' + clock(n.end) : '') : T('現正播映', 'On now'))));
        nb.appendChild(liveMark());
      } else {
        nb.appendChild(el('b', '', row.ch.name));
        nb.appendChild(el('small', '', T('節目資訊讀取中', 'Loading what\'s on')));
      }
      lane.appendChild(nb);
      if (nEnd < w1) {
        var xb = block('etv-next' + (focusHere && opt.focusCol === 1 ? ' etv-focus' : ''), nEnd, w1, w0);
        xb.appendChild(el('b', '', row.next ? row.next.title : ''));
        lane.appendChild(xb);
      }
      g.appendChild(lane);
      list.appendChild(g);
    }
    box.appendChild(list);
    parent.appendChild(box);
    return box;
  }

  /* ---------- home: featured match + guide ---------- */

  function drawFeature(app, f, focus) {
    var box = el('div', 'etv-feature' + (focus ? ' etv-focus' : ''));
    box.appendChild(el('div', 'etv-kick-sep'));
    if (!f) {
      box.appendChild(el('div', 'etv-label', T('今晚', 'TONIGHT')));
      box.appendChild(el('div', 'etv-title', T('節目資訊讀取中', 'Loading what\'s on')));
      box.appendChild(el('div', 'etv-meta', T('請稍候', 'One moment')));
      app.appendChild(box);
      return;
    }
    var p = parseMatch(f.prog.title);
    box.appendChild(el('div', 'etv-label', f.live ? T('現正直播', 'ON NOW') : T('今晚焦點', 'TONIGHT\'S BIG MATCH')));
    var ft = el('div', 'etv-title');
    var ftFit = fitTitle(ft, p.home ? p : { title: f.prog.title }, 12, box);
    box.appendChild(ft);
    box.appendChild(el('div', 'etv-meta', [p.league, p.round, f.row.ch.name].filter(function (x) { return x; }).join('  ·  ')));
    if (f.live && f.prog.start && f.prog.end) {
      var bar = el('div', 'etv-prog');
      var fill = el('i');
      fill.style.width = Math.max(2, Math.min(100, (now() - f.prog.start) / (f.prog.end - f.prog.start) * 100)) + '%';
      bar.appendChild(fill);
      box.appendChild(bar);
      var left = Math.max(0, Math.round((f.prog.end - now()) / 60000));
      var lv = liveMark(T('直播  ·  還有 ' + left + ' 分鐘', 'LIVE  ·  ' + left + ' MIN LEFT'));
      lv.className += ' etv-livel';
      box.appendChild(lv);
    }
    box.appendChild(el('div', 'etv-kicklbl', f.live ? T('已開始', 'STARTED') : T('開賽', 'KICK-OFF')));
    box.appendChild(el('div', 'etv-chl', T('頻道 ', 'CH ') + pad(f.row.ch.num)));
    box.appendChild(el('div', 'etv-kick etv-n', f.prog.start ? clock(f.prog.start) : '--:--'));
    app.appendChild(box);
    ftFit();
  }

  function homeRows() { return guideRows(state.guide || {}); }

  function showHome(keepFocus) {
    state.mode = 'home';
    stopPlayback();
    var rows = homeRows();
    var f = featured(rows);
    var g = state.g;
    if (!keepFocus) { g.zone = 'grid'; g.row = 0; g.col = 0; g.top = 0; g.tab = 0; }
    if (g.row >= rows.length) { g.row = Math.max(0, rows.length - 1); }
    if (g.row < g.top) { g.top = g.row; }
    if (g.row >= g.top + GUIDE_ROWS) { g.top = g.row - GUIDE_ROWS + 1; }
    if (g.col === 1 && rows[g.row] && rows[g.row].now && !rows[g.row].now.end) { g.col = 0; }
    var app = makeApp('solid');
    topBar(app, 'home', g.zone === 'tabs' ? g.tab : -1);
    drawFeature(app, f, g.zone === 'feature');
    drawGuide(app, rows, { first: g.top, count: GUIDE_ROWS, focusRow: g.zone === 'grid' ? g.row : -1, focusCol: g.col });
    footer(app, [['OK', T('播放', 'Watch')], ['◀ ▶', T('現在 / 下一個', 'Now / next')], ['▲ ▼', T('頻道', 'Channel')], [T('▲ 到頂', '▲ to top'), T('重播', 'Replays')]]);
    state.homeFeatured = f;
    state.homeRows = rows;
  }

  function homeKey(code) {
    var g = state.g, rows = state.homeRows || [];
    if (g.zone === 'tabs') {
      if (code === K.LEFT) { g.tab = Math.max(0, g.tab - 1); }
      else if (code === K.RIGHT) { g.tab = Math.min(TABS.length - 1, g.tab + 1); }
      else if (code === K.DOWN) { g.zone = state.homeFeatured ? 'feature' : 'grid'; }
      else if (code === K.ENTER) {
        var to = TABS[g.tab][1];
        if (to === 'replays') { showReplays(); return; }
        if (to === 'account') { openAccount(); return; }
        g.zone = 'grid';
      }
      showHome(true);
      return;
    }
    if (g.zone === 'feature') {
      if (code === K.UP) { g.zone = 'tabs'; g.tab = 1; }
      else if (code === K.DOWN) { g.zone = 'grid'; }
      else if (code === K.ENTER) {
        var f = state.homeFeatured;
        if (f && f.live) { playChannel(f.row.ch); return; }
        if (f) { toast(T(clock(f.prog.start) + ' 開始  ·  ' + f.row.ch.name, 'Starts at ' + clock(f.prog.start) + ' on ' + f.row.ch.name), 3500); }
        return;
      }
      showHome(true);
      return;
    }
    // grid
    if (code === K.UP) {
      if (g.row > 0) { g.row--; } else { g.zone = state.homeFeatured ? 'feature' : 'tabs'; g.tab = 1; }
    } else if (code === K.DOWN) {
      if (g.row < rows.length - 1) { g.row++; }
    } else if (code === K.LEFT) {
      g.col = 0;
    } else if (code === K.RIGHT) {
      if (rows[g.row] && rows[g.row].now && rows[g.row].now.end) { g.col = 1; }
    } else if (code === K.ENTER) {
      var row = rows[g.row];
      if (!row) { return; }
      if (g.col === 1 && row.next) {
        toast(row.ch.name + '  ' + clock(row.next.start) + '  ' + row.next.title, 3500);
        return;
      }
      playChannel(row.ch);
      return;
    } else if (code === K.RED) {
      g.zone = 'grid'; g.row = 0; g.col = 0;
    } else { return; }
    showHome(true);
  }

  /* ---------- replays screen (Floodlight) ---------- */

  var R_HERO = 0, R_LEAGUES = 1, R_FULL = 2, R_HL = 3, R_CATCH = 4, R_TEAM = 5;
  var CARD_W = 414;

  function repData() {
    var d = state.rep || { sections: null, full: {}, team: null, failed: false };
    state.rep = d;
    return d;
  }

  function leagues() {
    var d = repData();
    return (d.sections || []).filter(function (s) { return s.kind === 'full'; });
  }

  function highlightVideos() {
    var d = repData(), out = [];
    (d.sections || []).forEach(function (s) {
      if (s.kind !== 'full') { s.videos.forEach(function (v) { out.push({ v: v, sec: s }); }); }
    });
    out.sort(function (a, b) { return parseInt(b.v.id, 10) - parseInt(a.v.id, 10); });
    return out.slice(0, 24);
  }

  function fullGroups() {
    var d = repData(), lg = leagues()[state.r.league];
    if (!lg) { return null; }
    return d.full[lg.series] || groupMatches(lg.videos);
  }

  function catchupChannels() { return channels().filter(function (c) { return CATCHUP_CH.test(c.name); }); }

  function rowItems(row) {
    var d = repData();
    if (row === R_HERO) { var h = heroMatch(); return h ? (h.versions.length > 1 ? ['play', 'versions'] : ['play']) : []; }
    if (row === R_LEAGUES) { return leagues(); }
    if (row === R_FULL) { return fullGroups() || []; }
    if (row === R_HL) { return highlightVideos(); }
    if (row === R_CATCH) { return catchupChannels(); }
    if (row === R_TEAM) { return [{ set: true }].concat(d.team ? groupMatches(d.team) : []); }
    return [];
  }

  function heroMatch() {
    var groups = fullGroups();
    if (!groups || !groups.length) { return null; }
    var c = state.r.cols[R_FULL] || 0;
    return groups[Math.min(c, groups.length - 1)];
  }

  function card(cls, top, big, sub, badge, focus) {
    var c = el('div', 'etv-card ' + (cls || '') + (focus ? ' etv-focus' : ''));
    if (top) { c.appendChild(el('div', 'etv-top1 etv-n', top)); }
    if (badge) { c.appendChild(el('div', 'etv-badge2', badge)); }
    var bg = el('div', 'etv-big');
    if (typeof big === 'string') { bg.textContent = big; } else { bg.appendChild(big); }
    if (big && big.className === 'etv-teams') { bg.className += ' etv-two'; }
    c.appendChild(bg);
    if (sub) { c.appendChild(el('div', 'etv-sub', sub)); }
    return c;
  }

  function trackOf(row, focusCol) {
    var t = el('div', 'etv-track');
    var shift = Math.max(0, focusCol - 3) * CARD_W;
    if (shift) { t.style.transform = 'translateX(-' + shift + 'px)'; }
    return t;
  }

  // The match the background shows: the focused highlight or My team match, else the hero.
  function bgMatch() {
    var r = state.r;
    if (r.zone === 'rows' && r.row === R_HL) {
      var hx = highlightVideos()[r.cols[R_HL] || 0];
      if (hx) { var hp = parseMatch(hx.v.title); if (hp.home) { return hp; } }
    }
    if (r.zone === 'rows' && r.row === R_TEAM) {
      var tg = rowItems(R_TEAM)[r.cols[R_TEAM] || 0];
      if (tg && tg.p && tg.p.home) { return tg.p; }
    }
    var h = heroMatch();
    return h && h.p.home ? h.p : null;
  }

  // Giant crests: the two teams' crests, huge and faded at each side, with a soft volt glow.
  function crestBackdrop(app) {
    var bg = el('div', 'etv-crestbg');
    var m = bgMatch();
    if (m) {
      var a = crest(m.home), b = crest(m.away);
      if (a) { a.className = 'etv-bigcrest etv-bigl'; bg.appendChild(a); }
      if (b) { b.className = 'etv-bigcrest etv-bigr'; bg.appendChild(b); }
    }
    app.appendChild(bg);
  }

  function showReplays(keepFocus) {
    state.mode = 'replays';
    stopPlayback();
    var r = state.r, d = repData();
    if (!keepFocus) { r.row = R_FULL; r.cols = {}; r.zone = 'rows'; r.tab = 1; }
    var app = makeApp('solid');
    app.appendChild(el('div', 'etv-hero'));
    crestBackdrop(app);
    topBar(app, 'replays', r.zone === 'tabs' ? r.tab : -1);
    var focusRow = r.zone === 'rows' ? r.row : -1;
    var col = function (row) { return r.cols[row] || 0; };

    // Hero: the newest (or focused) full match
    var hero = heroMatch();
    var ht = el('div', 'etv-herotext');
    if (r.row > R_FULL && r.zone === 'rows') { ht.style.opacity = '0'; }
    if (hero) {
      var p = hero.p;
      var lg = leagues()[r.league];
      ht.appendChild(el('div', 'etv-label', [T('全場', 'FULL MATCH'), lg ? lg.short : p.league, p.round].filter(function (x) { return x; }).join('  ·  ')));
      var htT = el('div', 'etv-title');
      var htFit = fitTitle(htT, p, 14);
      ht.appendChild(htT);
      ht.appendChild(el('div', 'etv-meta', [p.date, verCount(hero.versions.length)].filter(function (x) { return x; }).join('  ·  ')));
      var chips = el('div', 'etv-chips');
      hero.versions.forEach(function (v) { chips.appendChild(el('span', 'etv-chip', v.label)); });
      ht.appendChild(chips);
      var btns = el('div', 'etv-btns');
      btns.appendChild(el('span', 'etv-btn2 etv-primary' + (focusRow === R_HERO && col(R_HERO) === 0 ? ' etv-focus' : ''), '▶  ' + T('播放', 'Play')));
      if (hero.versions.length > 1) {
        btns.appendChild(el('span', 'etv-btn2' + (focusRow === R_HERO && col(R_HERO) === 1 ? ' etv-focus' : ''), T('版本', 'Versions')));
      }
      ht.appendChild(btns);
    } else {
      ht.appendChild(el('div', 'etv-label', T('重播', 'REPLAYS')));
      if (!d.failed) {
        ht.appendChild(el('div', 'etv-title', T('讀取重播清單…', 'Loading replays…')));
        ht.appendChild(el('div', 'etv-meta', T('正在讀取 ELTA 的重播清單', 'Loading ELTA\'s replay lists')));
      } else if (state.signedIn === false) {
        ht.appendChild(el('div', 'etv-title', T('請先登入', 'Please sign in')));
        ht.appendChild(el('div', 'etv-meta', T('你還沒登入 ELTA。按 ▲ 到「設定」登入，再回來按 OK。', 'You\'re not signed in. Go up to Settings, Sign in, then come back and press OK.')));
      } else {
        ht.appendChild(el('div', 'etv-title', T('重播清單讀不到', 'Couldn\'t load replays')));
        ht.appendChild(el('div', 'etv-meta', T('讀不到 ELTA 的重播清單，按 OK 再試一次。', 'Couldn\'t load ELTA\'s replay lists. Press OK to try again.')));
      }
      if (d.failed) { ht.appendChild(el('div', 'etv-why', 'myELTA ' + window.__eltaTv.version + ' · ' + (d.why || '?'))); }
    }
    app.appendChild(ht);
    if (hero) { htFit(); }

    var stack = el('div', 'etv-stack');
    var lift = r.zone === 'rows' && r.row > R_FULL ? (r.row - R_FULL) * 330 : 0;
    if (lift) { stack.style.transform = 'translateY(-' + lift + 'px)'; }

    // Full matches: league tabs + cards
    var full = el('div', 'etv-rrow');
    var head = el('div', 'etv-rhead', T('全場重播', 'Full matches'));
    leagues().forEach(function (s, i) {
      head.appendChild(el('span', 'etv-lg' + (i === r.league ? ' etv-cur' : '') + (focusRow === R_LEAGUES && col(R_LEAGUES) === i ? ' etv-focus' : ''), s.short));
    });
    full.appendChild(head);
    var groups = fullGroups();
    if (groups && groups.length) {
      var t1 = trackOf(R_FULL, col(R_FULL));
      groups.forEach(function (gm, i) {
        var pp = gm.p;
        t1.appendChild(card('', pp.date, teamsNode(pp), [pp.league, pp.round, gm.versions.length > 1 ? verCount(gm.versions.length) : gm.versions[0].label]
          .filter(function (x) { return x; }).join(' · '), '', focusRow === R_FULL && col(R_FULL) === i));
      });
      full.appendChild(t1);
    } else {
      full.appendChild(el('div', 'etv-msgrow', !d.failed ? T('讀取中…', 'Loading…') : (state.signedIn === false ? T('請先登入', 'Sign in first') : T('讀不到', 'Couldn\'t load'))));
    }
    stack.appendChild(full);

    // Highlights (and shows)
    var hl = el('div', 'etv-rrow');
    hl.appendChild(el('div', 'etv-rhead', T('精華', 'Highlights')));
    var hv = highlightVideos();
    var t2 = trackOf(R_HL, col(R_HL));
    hv.forEach(function (x, i) {
      var pm = parseMatch(x.v.title);
      var top = /第(\d+)輪/.exec(x.v.title);
      t2.appendChild(card('', top ? 'R' + top[1] : (pm.date || ''), trim(x.v.title.replace(/^\d{1,2}\/\d{1,2}\s*/, '')), x.sec.short, '', focusRow === R_HL && col(R_HL) === i));
    });
    hl.appendChild(hv.length ? t2 : el('div', 'etv-msgrow', d.sections ? T('沒有精華', 'No highlights listed') : (d.failed ? '—' : T('讀取中…', 'Loading…'))));
    stack.appendChild(hl);

    // Catch-up on the sports channels
    var cu = el('div', 'etv-rrow');
    var ch = el('div', 'etv-rhead', T('回看', 'Catch-up'));
    ch.appendChild(el('span', 'etv-hint', T('體育台最近兩天', 'Last 2 days on the sports channels')));
    cu.appendChild(ch);
    var t3 = trackOf(R_CATCH, col(R_CATCH));
    catchupChannels().forEach(function (c, i) {
      t3.appendChild(card('etv-plain', pad(c.num), c.name, T('選節目回看', 'Pick a programme'), '', focusRow === R_CATCH && col(R_CATCH) === i));
    });
    cu.appendChild(t3);
    stack.appendChild(cu);

    // My team
    var team = store('team');
    var mt = el('div', 'etv-rrow');
    var mh = el('div', 'etv-rhead', T('我的球隊', 'My team'));
    if (team) { mh.appendChild(el('span', 'etv-hint', team)); }
    mt.appendChild(mh);
    var t4 = trackOf(R_TEAM, col(R_TEAM));
    t4.appendChild(card('etv-plain', '★', team || T('設定球隊', 'Set my team'), team ? T('換球隊', 'Change team') : T('按 OK 輸入隊名', 'Press OK to type it'), '', focusRow === R_TEAM && col(R_TEAM) === 0));
    (d.team ? groupMatches(d.team) : []).forEach(function (gm, i) {
      var pp = gm.p;
      t4.appendChild(card('', pp.date, teamsNode(pp), [pp.league, pp.round].filter(function (x) { return x; }).join(' · '), '', focusRow === R_TEAM && col(R_TEAM) === i + 1));
    });
    mt.appendChild(t4);
    stack.appendChild(mt);
    app.appendChild(stack);

    footer(app, [['OK', T('播放', 'Play')], ['◀ ▶', T('瀏覽', 'Browse')], ['▲ ▼', T('分類', 'Rows')], ['Back', T('直播', 'LIVE')]]);
    if (state.panel && state.panel.kind === 'versions') { drawVersions(); }
    if (!keepFocus) { loadAllReplays(); }
  }

  function repaintReplays() { if (state.mode === 'replays') { showReplays(true); } }

  function loadAllReplays() {
    var d = repData();
    d.failed = false;
    loadReplays(function (data, why) {
      if (!data) { d.failed = true; d.why = why; repaintReplays(); return; }
      d.sections = data.sections;
      if (state.r.league >= leagues().length) { state.r.league = 0; }
      repaintReplays();
      loadLeague();
    });
    var team = store('team');
    if (team) { loadTeam(team, function (vids) { d.team = vids; repaintReplays(); }); }
  }

  function loadLeague() {
    var d = repData(), lg = leagues()[state.r.league];
    if (!lg || d.full[lg.series]) { return; }
    loadSection(lg, function (vids) { d.full[lg.series] = groupMatches(vids); repaintReplays(); });
  }

  function verCount(n) { return T(n + ' 個版本', n + (n > 1 ? ' versions' : ' version')); }

  function playVideo(v, match) {
    store('vod', { title: v.title, url: v.url, versions: match ? match.versions : null });
    go(v.url);
  }

  function drawVersions() {
    var p = state.panel;
    var old = state.app.querySelector('.etv-list');
    if (old) { old.parentNode.removeChild(old); }
    var box = el('div', 'etv-list');
    var h = el('h2', '', T('版本', 'VERSIONS'));
    h.appendChild(el('small', '', matchLine(p.match.p)));
    box.appendChild(h);
    p.match.versions.forEach(function (v, i) {
      var it = el('div', 'etv-item' + (i === p.index ? ' etv-focus' : ''), v.label);
      it.insertBefore(el('i', 'etv-n', String(i + 1)), it.firstChild);
      box.appendChild(it);
    });
    state.app.appendChild(box);
  }

  function openVersions(match) {
    state.panel = { kind: 'versions', match: match, index: 0 };
    drawVersions();
  }

  function versionsKey(code) {
    var p = state.panel, n = p.match.versions.length;
    if (code === K.UP) { p.index = (p.index - 1 + n) % n; drawVersions(); }
    else if (code === K.DOWN) { p.index = (p.index + 1) % n; drawVersions(); }
    else if (code === K.ENTER) { var v = p.match.versions[p.index]; state.panel = null; playVideo(v, p.match); }
    else if (code === K.BACK || code === K.ESC || code === K.LEFT) { state.panel = null; showReplays(true); }
    return true;
  }

  function replaysKey(code) {
    var r = state.r;
    if (state.panel && state.panel.kind === 'versions') { return versionsKey(code); }
    if (code === K.BACK || code === K.ESC) { showHome(); return true; }
    if (r.zone === 'tabs') {
      if (code === K.LEFT) { r.tab = Math.max(0, r.tab - 1); }
      else if (code === K.RIGHT) { r.tab = Math.min(TABS.length - 1, r.tab + 1); }
      else if (code === K.DOWN) { r.zone = 'rows'; r.row = rowItems(R_HERO).length ? R_HERO : R_LEAGUES; }
      else if (code === K.ENTER) {
        var to = TABS[r.tab][1];
        if (to === 'home') { showHome(); return true; }
        if (to === 'account') { openAccount(); return true; }
        r.zone = 'rows';
      }
      showReplays(true);
      return true;
    }
    var items = rowItems(r.row), c = r.cols[r.row] || 0;
    if (code === K.UP || code === K.DOWN) {
      var step = code === K.UP ? -1 : 1, to2 = r.row + step;
      while (to2 >= R_HERO && to2 <= R_TEAM && !rowItems(to2).length) { to2 += step; }
      if (to2 < R_HERO) { r.zone = 'tabs'; r.tab = 1; }
      else if (to2 <= R_TEAM) { r.row = to2; }
      showReplays(true);
      return true;
    }
    if (code === K.LEFT || code === K.RIGHT) {
      if (!items.length) { return true; }
      c = Math.max(0, Math.min(items.length - 1, c + (code === K.LEFT ? -1 : 1)));
      r.cols[r.row] = c;
      if (r.row === R_LEAGUES) { r.league = c; r.cols[R_FULL] = 0; loadLeague(); }
      showReplays(true);
      return true;
    }
    if (code === K.ENTER) {
      var d = repData();
      if (d.failed && !d.sections) { state.rep = null; showReplays(); return true; }
      var it = items[c];
      if (r.row === R_HERO) {
        var hero = heroMatch();
        if (!hero) { return true; }
        if (c === 1) { openVersions(hero); } else { playVideo(hero.versions[0], hero); }
      } else if (r.row === R_LEAGUES) {
        r.row = R_FULL; showReplays(true);
      } else if (r.row === R_FULL || (r.row === R_TEAM && it && !it.set)) {
        if (!it) { return true; }
        if (it.versions.length > 1) { openVersions(it); } else { playVideo(it.versions[0], it); }
      } else if (r.row === R_HL) {
        if (it) { playVideo(it.v); }
      } else if (r.row === R_CATCH) {
        if (it) { store('last', { path: it.path, name: it.name }); go(it.path + '#etv-catchup'); }
      } else if (r.row === R_TEAM) {
        showTeamForm();
      }
      return true;
    }
    if (code === K.RED) { r.zone = 'rows'; r.row = R_FULL; showReplays(true); return true; }
    return false;
  }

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
