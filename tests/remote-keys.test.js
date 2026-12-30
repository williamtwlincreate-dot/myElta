// myELTA 3 remote-control tests. Stand-in pages copy the structure of ELTA's real pages
// (channel strip cards, 本日節目表 list, the football VOD index with 更多 sections, search results).
// Run: JSDOM=/path/to/node_modules/jsdom TZ=Asia/Taipei node tests/remote-keys.test.js dist/userScript.js
const { JSDOM, VirtualConsole } = require(process.env.JSDOM || 'jsdom');
const fs = require('fs');
const script = fs.readFileSync(process.argv[2], 'utf8');
let failures = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failures++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const NOW = new Date(2026, 11, 30, 20, 10).getTime(); // Wed 30 Dec 2026, 20:10 local

// Fake layout for form screens: each tiles row / input / button is one row; tiles sit side by side.
function layout(w) {
  w.Element.prototype.getBoundingClientRect = function () {
    const d = this.getAttribute && this.getAttribute('data-r');
    if (d) { const [l, t, wd, h] = d.split(',').map(Number); return { left: l, top: t, width: wd, height: h, right: l + wd, bottom: t + h }; }
    if (this.tagName === 'VIDEO') return { left: 0, top: 0, width: 960, height: 540, right: 960, bottom: 540 };
    if (this.closest && this.closest('#etv-app') && this.classList && (this.classList.contains('etv-tile') || this.classList.contains('etv-btn') || this.tagName === 'INPUT')) {
      const row = this.closest('.etv-tiles') || this;
      const rows = Array.from(w.document.querySelectorAll('#etv-app .etv-tiles, #etv-app .etv-form input, #etv-app .etv-form .etv-btn'));
      const ri = rows.indexOf(row), ci = row === this ? 0 : Array.from(row.children).indexOf(this);
      return { left: ci * 340, top: ri * 200, width: 320, height: 180, right: ci * 340 + 320, bottom: ri * 200 + 180 };
    }
    return { left: 0, top: 0, width: 0, height: 0, right: 0, bottom: 0 };
  };
}

// ---------- stand-in ELTA pages ----------
const CH = [['/channel/play/101/1', '體育1台'], ['/channel/play/105/5', '體育2台'], ['/channel/play/110/6', '體育3台'],
  ['/channel/play/115/92', '體育4台'], ['/channel/play/540/71', '體育MAX1台'], ['/channel/play/541/72', '體育MAX2台'],
  ['/channel/play/102/3', '影劇台'], ['/channel/play/103/2', '綜合台']];
const PROG = {
  '體育1台': [['19:30', '12/30 英超 北港 VS 南城 第18輪 LIVE'], ['21:30', '英超精華']],
  '體育2台': [['20:00', 'NBA 例行賽 湖人 VS 勇士'], ['22:00', 'NBA 精華']],
  '體育3台': [['18:00', '網球 年終賽'], ['21:00', '高爾夫']],
  '體育4台': [['20:05', '撞球'], ['23:00', '撞球']],
  '影劇台': [['19:00', '電影 夜行'], ['21:00', '電影 晨光']]
};
const strip = CH.map(([p, n]) => {
  const pr = PROG[n] || [];
  return `<div class="card"><p><a href="${p}"><img alt="${n}" src="x.png"></a></p>` +
    pr.map(([t, title]) => `<div><span>${t}</span><p>${title}</p></div>`).join('') + '</div>';
}).join('');
const channelPage = `<header><a href="/">ELTA</a><a href="/football2026">足球VIP</a></header>
  <video id="v" data-r="0,60,960,540"></video><div class="strip">${strip}</div>
  <section><div><h3>2026-12-30(三)</h3><button>‹</button><button>›</button></div>
  <ul><li><span>16:00</span><p>12/30 英超 東港 VS 西城 第18輪</p><a>回看</a></li>
      <li><span>18:00</span><p>英超前瞻</p><a>回看</a></li>
      <li><span>19:30</span><p>12/30 英超 北港 VS 南城 第18輪</p><a>LIVE</a></li></ul></section>`;
const front = `<nav><a href="/activity_area_football2026">足球VIP</a><a href="/sports/">體育</a></nav>`;
const vip = `<nav><a href="/activity_area_football2026/schedule">賽程表</a><a href="/activity_area_football2026/vod/football2026">賽事影音</a></nav>`;
const V = (s, id, t) => `<a href="/activity_area_football2026/vod/football2026/${s}/${id}"><img alt="${t}"><p>${t}</p></a>`;
const vodIndex = `<main>
  <section><div><h2>2025-26 英格蘭超級足球聯賽</h2><a href="/activity_area_football2026/vod/football2026/2243">更多</a></div>
    <ul>${V(2243, 9003, '12/28 英超 北港 VS 南城 第18輪(原音)')}${V(2243, 9002, '12/28 英超 北港 VS 南城 第18輪')}${V(2243, 9001, '12/27 英超 東港 VS 西城 第18輪')}</ul></section>
  <section><div><h2>2025-26 歐洲冠軍聯賽</h2><a href="/activity_area_football2026/vod/football2026/2304">更多</a></div>
    <ul>${V(2304, 8001, '12/11 歐冠 高原 VS 海灣 聯賽階段')}</ul></section>
  <section><div><h2>英超精華</h2><a href="/activity_area_football2026/vod/football2026/2320">更多</a></div>
    <ul>${V(2320, 7002, '12/28 北港 VS 南城 精華')}</ul></section>
  <div><div>2026 英格蘭社區盾</div><div>${V(2293, 70062, '2026 英格蘭社區盾 東港 VS 北港')}</div></div></main>`;
const eplMore = `<main>${V(2243, 9003, '12/28 英超 北港 VS 南城 第18輪(原音)')}${V(2243, 9002, '12/28 英超 北港 VS 南城 第18輪')}
  ${V(2243, 9001, '12/27 英超 東港 VS 西城 第18輪')}${V(2243, 8990, '12/21 英超 北港 VS 東港 第17輪(數據視角)')}
  ${V(2304, 8001, 'other series stays out')}</main>`;
const search = `<main><a href="/sports/play/1/2243/9002"><p>12/28 英超 北港 VS 南城 第18輪</p></a><a href="/sports/play/1/2243/8990"><p>12/21 英超 北港 VS 東港 第17輪(數據視角)</p></a></main>`;
const SITE = {
  '/': front, '/activity_area_football2026': vip, '/activity_area_football2026/vod/football2026': vodIndex,
  '/activity_area_football2026/vod/football2026/2243': eplMore, '/channel/': channelPage, '/channel/play/101/1': channelPage
};

function page(url, body, opts = {}) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/navigation|Could not parse CSS/i.test(e.message)) console.log('jsdomError', e.message); });
  const dom = new JSDOM('<!doctype html><html><head></head><body>' + body + '</body></html>',
    { url, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  layout(w);
  w.HTMLMediaElement.prototype.play = function () { this._playing = true; return Promise.resolve(); };
  w.HTMLMediaElement.prototype.pause = function () { this._playing = false; };
  Object.defineProperty(w.HTMLMediaElement.prototype, 'paused', { get() { return !this._playing; }, configurable: true });
  w.navs = []; w.__etvTestNavigate = u => w.navs.push(u);
  w.__etvTestNow = NOW; w.__etvTestShort = true;
  w.fetched = [];
  const site = opts.site || SITE;
  w.XMLHttpRequest = function () {
    let u = '';
    this.open = (m, url) => { u = url; };
    this.send = () => {
      w.fetched.push(u);
      setTimeout(() => {
        if (u.indexOf('/search/result') === 0 && site === SITE) { this.status = 200; this.responseText = search; return this.onload(); }
        if (site[u] !== undefined) { this.status = 200; this.responseText = '<html><body>' + site[u] + '</body></html>'; this.onload(); }
        else { this.status = 404; this.responseText = ''; this.onload(); }
      }, 0);
    };
  };
  if (opts.timeout) w.__etvTestStartTimeout = opts.timeout;
  if (opts.storage) for (const k in opts.storage) w.localStorage.setItem(k, opts.storage[k]);
  w.eval(script);
  return w;
}
const ready = w => new Promise(r => w.document.readyState === 'loading' ? w.document.addEventListener('DOMContentLoaded', () => setTimeout(r, 30)) : setTimeout(r, 30));
const key = (w, code) => w.dispatchEvent(new w.KeyboardEvent('keydown', { keyCode: code, bubbles: true }));
const K = { DONE: 65376, L: 37, U: 38, R: 39, D: 40, OK: 13, BACK: 10009, RED: 403, GREEN: 404, YELLOW: 405, BLUE: 406, PP: 10252, CHDN: 428 };
const $ = (w, s) => w.document.querySelector(s);
const $$ = (w, s) => Array.from(w.document.querySelectorAll(s));
const txt = n => n ? n.textContent.replace(/\s+/g, ' ').trim() : null;
const toastText = w => txt($(w, '#etv-toast'));
const chStore = JSON.stringify({ at: NOW, list: CH.map(([path, name]) => ({ path, name })) });

(async () => {
  // ---------- Guide home ----------
  {
    const w = page('https://eltaott.tv/channel/', channelPage); await ready(w);
    ok($(w, 'html').classList.contains('etv-on') && $(w, '#etv-app.etv-solid'), 'ELTA\'s page hidden, our guide drawn');
    ok(/myELTA/.test(txt($(w, '.etv-brand'))) && txt($(w, '.etv-tab.etv-cur')) === '直播 LIVE', 'top bar: myELTA, 直播 LIVE tab current');
    ok(txt($(w, '.etv-feature .etv-title')) === '北港 vs 南城' && /ON NOW/.test(txt($(w, '.etv-feature .etv-label'))), 'featured panel: the live football match ' + txt($(w, '.etv-feature .etv-title')));
    ok(txt($(w, '.etv-feature .etv-kick')) === '19:30' && /英超/.test(txt($(w, '.etv-feature .etv-meta'))), 'featured kick-off 19:30, league shown');
    ok(/MIN LEFT/.test(txt($(w, '.etv-feature .etv-livel'))), 'live progress shows minutes left: ' + txt($(w, '.etv-feature .etv-livel')));
    const rows = $$(w, '.etv-grow');
    ok(rows.length === 5, 'guide shows 5 channel rows');
    ok(txt($(w, '.etv-grow .etv-chname')) === '體育1台' && /北港 vs 南城/.test(txt(rows[0].querySelector('.etv-blk.etv-now'))), 'row 1 is 體育1台 with its live match');
    ok(rows[0].querySelector('.etv-blk.etv-now.etv-focus'), 'focus starts on 體育1台 "now" (solid volt block)');
    ok(/英超精華/.test(txt(rows[0].querySelector('.etv-blk.etv-next'))), 'next programme shown after it');
    ok(txt($(w, '.etv-nowpill')) === '20:10', 'now marker at 20:10');
    ok(!/score|比分/i.test(txt($(w, '#etv-app'))), 'no scores anywhere');
    key(w, K.D); ok($$(w, '.etv-grow')[1].querySelector('.etv-blk.etv-now.etv-focus'), 'Down moves to 體育2台');
    key(w, K.R); ok($$(w, '.etv-grow')[1].querySelector('.etv-blk.etv-next.etv-focus'), 'Right moves to the next programme');
    key(w, K.OK); ok(/22:00/.test(toastText(w)) && w.navs.length === 0, 'OK on a later programme says when it starts');
    key(w, K.L); key(w, K.OK); ok(w.navs.pop() === '/channel/play/105/5', 'OK on "now" plays 體育2台');
    ok(JSON.parse(w.localStorage.getItem('etv.last')).name === '體育2台', 'last channel remembered');
    for (let i = 0; i < 6; i++) key(w, K.D);
    ok($$(w, '.etv-grow').length === 5 && /體育MAX2台|影劇台|綜合台/.test(txt($(w, '.etv-grow.etv-onrow .etv-chname'))), 'guide scrolls past row 5: ' + txt($(w, '.etv-grow.etv-onrow .etv-chname')));
    key(w, K.RED); ok($$(w, '.etv-grow')[0].querySelector('.etv-focus') && txt($(w, '.etv-grow .etv-chname')) === '體育1台', 'Red jumps back to the top of the guide');
    key(w, K.U); ok($(w, '.etv-feature.etv-focus'), 'Up from the first row focuses the featured match');
    key(w, K.OK); ok(w.navs.pop() === '/channel/play/101/1', 'OK on the featured match plays its channel');
    key(w, K.U); ok(txt($(w, '.etv-tab.etv-focus')) === '重播 Replays', 'Up again reaches the tabs, on Replays');
    key(w, 51); ok(w.navs.pop() === '/channel/play/110/6', 'number key 3 jumps to 體育3台');
    key(w, K.BACK); ok(/Exit/.test(toastText(w)), 'Back on the guide says to press Exit');
    key(w, K.BLUE); ok(!$(w, 'html').classList.contains('etv-on') && $(w, '#etv-badge'), 'Blue shows ELTA\'s page with a badge');
    key(w, K.BACK); ok($(w, 'html').classList.contains('etv-on') && $(w, '#etv-app .etv-guide'), 'Back from ELTA\'s page returns to the guide');
    ok($(w, '#v').muted, 'ELTA\'s video kept silent behind the guide');
  }

  // ---------- Guide read from another page when this one has none ----------
  {
    const w = page('https://eltaott.tv/channel/', '<p>no strip here</p>', { storage: { 'etv.channels': chStore } }); await ready(w); await sleep(60);
    ok(w.fetched.indexOf('/channel/play/101/1') !== -1 && /北港 vs 南城/.test(txt($(w, '.etv-feature .etv-title'))), 'guide fetched from a channel page: ' + w.fetched.join(' '));
  }

  // ---------- Replays (Floodlight), read fresh from ELTA ----------
  {
    const w = page('https://eltaott.tv/channel/', channelPage); await ready(w);
    key(w, K.U); key(w, K.U); key(w, K.OK); await sleep(80);
    ok(txt($(w, '.etv-tab.etv-cur')) === '重播 Replays', 'Replays screen open');
    ok(w.fetched.indexOf('/') !== -1 && w.fetched.indexOf('/activity_area_football2026') !== -1 && w.fetched.indexOf('/activity_area_football2026/vod/football2026') !== -1,
      'found the video index through 足球VIP and 賽事影音: ' + w.fetched.join(' '));
    const leagues = $$(w, '.etv-lg').map(txt);
    ok(leagues.join(',') === '英超,歐冠,社區盾', 'league tabs come from ELTA\'s sections: ' + leagues.join(','));
    const cards = $$(w, '.etv-rrow')[0].querySelectorAll('.etv-card');
    ok(cards.length === 3, 'full list read from the 更多 page, versions grouped: ' + cards.length + ' matches');
    ok(/2 versions/.test(txt(cards[0])) && /北港 vs 南城/.test(txt(cards[0])), 'the match with two versions shows as one card');
    ok(cards[0].classList.contains('etv-focus'), 'focus on the newest full match');
    ok(txt($(w, '.etv-herotext .etv-title')) === '北港 vs 南城' && $$(w, '.etv-chip').length === 2, 'hero shows the focused match and its version chips');
    ok(/北港 VS 南城 精華/.test(txt($$(w, '.etv-rrow')[1])), 'highlights row filled from the 精華 section');
    ok(/體育1台/.test(txt($$(w, '.etv-rrow')[2])) && !/影劇台/.test(txt($$(w, '.etv-rrow')[2])), 'catch-up row lists only sports channels');
    key(w, K.OK); ok(txt($(w, '.etv-list h2')).indexOf('VERSIONS') === 0 && $$(w, '.etv-list .etv-item').length === 2, 'OK on a match with versions opens the versions list');
    key(w, K.D); key(w, K.OK);
    ok(w.navs.pop() === '/sports/play/1/2243/9002', 'picking the second version plays it');
    ok(JSON.parse(w.localStorage.getItem('etv.vod')).title.indexOf('北港') !== -1, 'replay title kept for the player');
    key(w, K.R); key(w, K.OK); ok(w.navs.pop() === '/sports/play/1/2243/9001', 'Right + OK plays a single-version match straight away');
    key(w, K.U); ok(txt($(w, '.etv-lg.etv-focus')) === '英超', 'Up reaches the league tabs');
    key(w, K.R); await sleep(40); ok(txt($(w, '.etv-lg.etv-cur')) === '歐冠' && /高原 vs 海灣/.test(txt($$(w, '.etv-rrow')[0])), 'Right switches to 歐冠 matches');
    key(w, K.D); key(w, K.D); key(w, K.D); key(w, K.OK);
    ok(w.navs.pop() === '/channel/play/101/1#etv-catchup', 'catch-up card opens the channel with its schedule');
    key(w, K.D); key(w, K.OK); ok($(w, '.etv-form input') && /My team/.test(txt($(w, '.etv-form h1'))), 'My team card opens the team form');
    $(w, '.etv-form input').value = '北港'; key(w, K.D); key(w, K.OK); await sleep(40);
    ok(w.localStorage.getItem('etv.team') === '"北港"' && w.fetched.some(u => u === '/search/result?search_text2=' + encodeURIComponent('北港')), 'team saved and searched on ELTA');
    ok($$(w, '.etv-rrow')[3].querySelectorAll('.etv-card').length === 3, 'My team row lists the team\'s replays');
    key(w, K.BACK); ok($(w, '.etv-guide'), 'Back from Replays returns to the guide');
  }

  // ---------- Replays when ELTA can't be read ----------
  {
    const w = page('https://eltaott.tv/channel/#replays', channelPage, { site: {} }); await ready(w); await sleep(60);
    ok(/讀不到/.test(txt($(w, '.etv-herotext'))) && /try again/i.test(txt($(w, '.etv-herotext'))), 'unreadable lists: says so, offers OK to retry');
    ok($$(w, '.etv-card').length > 0, 'catch-up and My team still shown');
  }

  // ---------- Replays when the menus can't be followed: last known index ----------
  {
    const site = Object.assign({}, SITE, { '/': '<nav><a href="/sports/">體育</a></nav>' });
    const w = page('https://eltaott.tv/channel/#replays', channelPage, { site }); await ready(w); await sleep(80);
    ok($$(w, '.etv-lg').length >= 2, 'without the 足球VIP link, the last known index still loads: ' + w.fetched.join(' '));
  }

  // ---------- Replays signed out and unreadable: says to sign in ----------
  {
    const site = { '/': '<header><a href="/member/login">登入</a></header>' };
    const w = page('https://eltaott.tv/channel/#replays', '<header><a href="/member/login">登入</a></header>' + channelPage, { site }); await ready(w); await sleep(80);
    ok(/請先登入/.test(txt($(w, '.etv-herotext'))) && /Sign in/.test(txt($(w, '.etv-herotext'))), 'signed out: Replays asks to sign in instead of "couldn\'t load"');
    ok(/3\.0\.1 · vip/.test(txt($(w, '.etv-why'))), 'shows which step failed: ' + txt($(w, '.etv-why')));
  }

  // ---------- Live player and the OK guide ----------
  {
    const w = page('https://eltaott.tv/channel/play/105/5', `<div id="wrap" style="transform:scale(1)"><video id="v"></video></div>${channelPage.replace('<video id="v" data-r="0,60,960,540"></video>', '')}`,
      { storage: { 'etv.channels': chStore } });
    await ready(w); const v = $(w, '#v');
    ok(/正在開啟/.test(txt($(w, '#etv-status'))), 'player shows our "starting" screen');
    await sleep(600); ok(v._playing === true, 'player starts ELTA\'s video');
    v.dispatchEvent(new w.Event('playing'));
    ok(v.classList.contains('etv-full') && !$(w, '#etv-status') && $(w, '#wrap').style.transform === 'none', 'video full screen, wrapper transform cleared');
    ok(/湖人 vs 勇士/.test(txt($(w, '#etv-info'))) && /^02/.test(txt($(w, '#etv-info'))), 'info strip: 02 and what\'s on: ' + txt($(w, '#etv-info')));
    key(w, K.OK); ok($(w, '.etv-dock') && $$(w, '.etv-dock .etv-grow').length === 3, 'OK opens the guide dock with 3 rows');
    ok(/體育2台/.test(txt($(w, '.etv-dock .etv-blk.etv-focus').closest('.etv-grow').querySelector('.etv-chname'))), 'dock starts on the channel playing');
    key(w, K.D); key(w, K.OK); ok(w.navs.pop() === '/channel/play/110/6' && !$(w, '.etv-dock'), 'Down + OK in the dock plays 體育3台');
    key(w, K.L); ok(w.navs.pop() === '/channel/play/101/1', 'Left changes to the channel before');
    key(w, K.R); ok(w.navs.pop() === '/channel/play/110/6', 'Right changes to the next channel');
    key(w, K.CHDN); ok(w.navs.pop() === '/channel/play/110/6', 'CH down zaps to the next channel');
    key(w, K.U); ok($(w, '.etv-dock'), 'Up opens the guide dock');
    key(w, K.D); ok(/體育3台/.test(txt($(w, '.etv-dock .etv-blk.etv-focus').closest('.etv-grow').querySelector('.etv-chname'))), 'Down moves through the dock');
    key(w, K.BACK); ok(!$(w, '.etv-dock') && w.navs.length === 0, 'Back closes the dock and keeps watching');
    key(w, K.DOWN || 40); ok($(w, '.etv-dock'), 'Down also opens the dock'); key(w, K.BACK);
    key(w, K.RED); ok($(w, '.etv-dock'), 'Red opens the dock too'); key(w, K.R); ok(w.navs.pop() === '/channel/play/110/6' && !$(w, '.etv-dock'), 'Right in the dock changes channel');
    key(w, K.PP); ok(v._playing === false, 'Play/Pause pauses'); key(w, K.PP);
    key(w, K.YELLOW); ok(/CATCH-UP/.test(txt($(w, '.etv-list h2'))) && $$(w, '.etv-list .etv-item').length === 3, 'Yellow opens catch-up from ELTA\'s schedule');
    ok(/2026-12-30/.test(txt($(w, '.etv-list h2'))), 'catch-up shows the schedule date');
    const btns = $$(w, 'section button'); let clicked = null; btns[0].addEventListener('click', () => { clicked = 'prev'; });
    key(w, K.L); await sleep(30); ok(clicked === 'prev', 'Left in catch-up asks ELTA for the day before');
    const reb = $$(w, 'section li a')[0]; let re = false; reb.addEventListener('click', () => { re = true; });
    key(w, K.OK); ok(re && !$(w, '.etv-list'), 'OK on a programme presses its 回看');
    key(w, K.BLUE); ok(!v.classList.contains('etv-full') && $(w, '#wrap').getAttribute('style') === 'transform:scale(1)', 'Blue gives ELTA\'s page back untouched');
    key(w, K.BACK); await sleep(20); v.dispatchEvent(new w.Event('playing'));
    ok(v.classList.contains('etv-full'), 'Back returns to our full-screen player');
    key(w, K.BACK); ok(w.navs.pop() === '/channel/', 'Back in the player goes to the guide');
    const w2 = page('https://eltaott.tv/channel/play/110/6', '<video></video>', { storage: { 'etv.watching': w.localStorage.getItem('etv.watching'), 'etv.channels': chStore } });
    await ready(w2); key(w2, K.GREEN); ok(w2.navs.pop() === '/channel/play/105/5', 'Green jumps back to the channel before');
  }

  // ---------- Catch-up opened from Replays ----------
  {
    const w = page('https://eltaott.tv/channel/play/101/1#etv-catchup', channelPage, { storage: { 'etv.channels': chStore } });
    await ready(w); await sleep(80);
    ok($(w, '.etv-list') && /CATCH-UP/.test(txt($(w, '.etv-list h2'))), 'arriving from Replays opens the catch-up list');
  }

  // ---------- Replay player ----------
  {
    const w = page('https://eltaott.tv/sports/play/1/2243/9002', '<video id="v"></video>',
      { storage: { 'etv.vod': JSON.stringify({ title: '12/28 英超 北港 VS 南城 第18輪(原音)', url: '/sports/play/1/2243/9002' }), 'etv.channels': chStore } });
    await ready(w); const v = $(w, '#v'); await sleep(600); v.dispatchEvent(new w.Event('playing'));
    ok(v.classList.contains('etv-full') && /北港 vs 南城/.test(txt($(w, '#etv-info'))) && /原音/.test(txt($(w, '#etv-info'))), 'replay plays full screen with its title and version');
    v.currentTime = 100; key(w, K.L); ok(v.currentTime === 90, 'Left goes back 10 s');
    key(w, K.R); ok(v.currentTime === 100, 'Right goes forward 10 s');
    key(w, K.OK); ok(v._playing === false, 'OK pauses a replay');
    key(w, K.BACK); ok(w.navs.pop() === '/channel/#replays', 'Back returns to Replays');
  }

  // ---------- Video that never starts ----------
  {
    const w = page('https://eltaott.tv/channel/play/101/1', '<div>請先登入</div>', { timeout: 300, storage: { 'etv.channels': chStore } });
    await ready(w); await sleep(500);
    const titles = $$(w, '.etv-tile .etv-name').map(txt);
    ok(titles.join(',') === '再試一次,登入,ELTA 原網頁', 'no video: help screen offers Try again, Sign in, ELTA page');
    key(w, K.R); key(w, K.OK); ok(w.navs.pop() === '/member/login', 'Sign in tile opens sign-in');
  }

  // ---------- Sign in (ELTA's real layout: header search box first, no <form>) ----------
  {
    const eltaLogin = `<header><input type="text" data-r="0,0,200,40"><button data-r="210,0,40,40"></button>
      <a href="/member/login">登入</a> | <a href="/member/signin">註冊</a></header>
      <div class="login"><ul><li><a href="/member/login">登入</a></li><li><a href="/member/signin">註冊</a></li></ul>
        <div><p>使用ELTA.TV會員登入</p><div>
          <input type="text" name="account" placeholder="帳號(email)" data-r="0,100,200,40"><p>例如：sample@elta.com.tw</p>
          <input type="password" name="pwd" placeholder="密碼" data-r="0,150,200,40">
          <label><input type="checkbox"> 記住帳號</label>
          <button id="go" data-r="0,200,200,40">登入</button>
          <div><a href="/member/forget_password">忘記密碼</a></div>
          <div>或<button>使用Google帳號登入</button></div></div></div></div>
      <div id="err" class="swal2-popup" style="display:none"></div>`;
    const w = page('https://eltaott.tv/member/login', eltaLogin);
    await ready(w); const d = w.document; let sent = null, searched = false;
    d.getElementById('go').addEventListener('click', () => {
      sent = { a: d.querySelector('[name=account]').value, p: d.querySelector('[name=pwd]').value };
      const e = d.getElementById('err'); e.textContent = '帳號或密碼錯誤'; e.style.display = 'block';
    });
    d.querySelector('header button').addEventListener('click', () => { searched = true; });
    ok($(w, '.etv-signhint') && /Not signed in/.test(txt($(w, '.etv-signhint'))), 'signed-out state shown in the top bar');
    const ours = $$(w, '#etv-app input');
    ok(ours.length === 2 && $(w, '#etv-app .etv-focus') === ours[0], 'our sign-in form, focus on Email');
    key(w, K.OK); ok(d.activeElement === ours[0], 'OK on Email opens typing');
    const before = w.navs.length;
    key(w, K.L); key(w, K.R); key(w, K.D); key(w, K.U); key(w, K.OK); key(w, 49);
    ok(d.activeElement === ours[0] && w.navs.length === before, 'while typing, arrows, OK and digits all go to the TV keyboard');
    const ev = new w.KeyboardEvent('keydown', { keyCode: 39, bubbles: true, cancelable: true }); w.dispatchEvent(ev);
    ok(!ev.defaultPrevented, 'keys are not blocked while the keyboard is up');
    ours[0].value = 'me@example.com'; key(w, K.DONE);
    ok(d.activeElement !== ours[0] && $(w, '#etv-app .etv-focus') === ours[1], 'keyboard Done moves on to Password');
    key(w, K.BACK); ok(w.navs.length === before && $(w, '#etv-app .etv-form'), 'a Back right after typing does not leave the sign-in screen');
    key(w, K.OK); ours[1].value = 'test-only'; key(w, K.BACK);
    ok(d.activeElement !== ours[1] && w.navs.length === before, 'Back while typing only closes the keyboard');
    key(w, K.D); key(w, K.OK);
    ok(sent && sent.a === 'me@example.com' && sent.p === 'test-only', 'fills ELTA\'s account and password fields and presses its 登入');
    ok(!searched && d.querySelector('header input').value === '', 'header search box and button left alone');
    ok(ours[1].value === '', 'password cleared from our screen');
    await sleep(80); ok(/帳號或密碼錯誤/.test(txt($(w, '.etv-form .etv-msg'))), 'ELTA\'s error message is shown on our screen');
  }

  // ---------- ELTA's own sign-in page (Blue): closing the keyboard doesn't leave it ----------
  {
    const w = page('https://eltaott.tv/member/login', '<div><input type="text" name="account" data-r="0,100,200,40"><input type="password" name="pwd" data-r="0,150,200,40"><button data-r="0,200,200,40">登入</button></div>');
    await ready(w); const d = w.document;
    key(w, K.BLUE); ok(!$(w, '#etv-app') && $(w, '#etv-badge'), 'Blue shows ELTA\'s own sign-in page');
    const pw = d.querySelector('[name=pwd]'); pw.focus();
    key(w, K.DONE); ok(d.activeElement !== pw && $(w, '#etv-badge'), 'keyboard Done closes the keyboard and stays on ELTA\'s page');
    key(w, K.BACK); ok($(w, '#etv-badge') && !$(w, '#etv-app'), 'a Back right after typing stays on ELTA\'s page');
    await sleep(1600); key(w, K.BACK); ok($(w, '#etv-app'), 'a later Back returns to myELTA');
  }

  console.log(failures ? failures + ' FAILED' : 'ALL PASSED');
  process.exit(failures ? 1 : 0);
})();
