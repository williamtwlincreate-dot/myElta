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
