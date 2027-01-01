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
      const row = this.closest('.etv-tiles, .etv-langs') || this;
      const rows = Array.from(w.document.querySelectorAll('#etv-app .etv-tiles, #etv-app .etv-langs, #etv-app .etv-form input, #etv-app .etv-form > .etv-btn'));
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
const vip = `<nav><a href="/activity_area_football2026/schedule">賽程表</a><a href="/activity_area_football2026/vod/football2026">賽事影音</a>
  <a href="/activity_area_football2026/battle_table/football2026">戰績表</a></nav>
  <a href="javascript:void(0)"><div><span>03:20</span><span>英超 第18輪</span><div><div>北港<img src="/img/crest-n.png"></div><div>VS</div><div><img src="/img/crest-s.png">南城</div></div></div></a>`;
const standings = `<div><div><div><img src="/img/crest-e.png"></div><div>東港</div><div>13</div><div>42</div></div>
  <div><div><img data-src="/img/crest-w.png" src="data:image/gif;base64,R0lGOD"></div><div>西城</div><div>11</div><div>37</div></div></div>`;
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
  '/activity_area_football2026/vod/football2026/2243': eplMore,
  '/activity_area_football2026/battle_table/football2026': standings, '/channel/': channelPage, '/channel/play/101/1': channelPage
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
    ok(/myELTA/.test(txt($(w, '.etv-brand'))) && txt($(w, '.etv-tab.etv-cur')) === '直播', 'top bar: myELTA, 直播 tab current');
    ok(txt($(w, '.etv-feature .etv-title')) === '北港 vs 南城' && /現正直播/.test(txt($(w, '.etv-feature .etv-label'))), 'featured panel: the live football match ' + txt($(w, '.etv-feature .etv-title')));
    ok(txt($(w, '.etv-feature .etv-kick')) === '19:30' && /英超/.test(txt($(w, '.etv-feature .etv-meta'))), 'featured kick-off 19:30, league shown');
    ok(/還有 \d+ 分鐘/.test(txt($(w, '.etv-feature .etv-livel'))), 'live progress shows minutes left: ' + txt($(w, '.etv-feature .etv-livel')));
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
    key(w, K.U); ok(txt($(w, '.etv-tab.etv-focus')) === '重播', 'Up again reaches the tabs, on Replays');
    key(w, 51); ok(w.navs.pop() === '/channel/play/110/6', 'number key 3 jumps to 體育3台');
    key(w, K.BACK); ok(/Exit/.test(toastText(w)), 'Back on the guide says to press Exit');
    key(w, K.BLUE); ok(!$(w, 'html').classList.contains('etv-on') && $(w, '#etv-badge'), 'Blue shows ELTA\'s page with a badge');
    key(w, K.BACK); ok($(w, 'html').classList.contains('etv-on') && $(w, '#etv-app .etv-guide'), 'Back from ELTA\'s page returns to the guide');
    ok($(w, '#v').muted, 'ELTA\'s video kept silent behind the guide');
  }

  // ---------- Team crests from ELTA's own schedule and standings pages ----------
  {
    const w = page('https://eltaott.tv/channel/', channelPage); await ready(w); await sleep(120);
    const imgs = $$(w, '.etv-feature .etv-title img.etv-crest').map(i => i.getAttribute('src'));
    ok(imgs.length === 2 && /crest-n\.png$/.test(imgs[0]) && /crest-s\.png$/.test(imgs[1]), 'featured match shows both crests from ELTA\'s schedule: ' + imgs.join(' '));
    ok($$(w, '.etv-grow')[0].querySelectorAll('img.etv-crest').length === 2, 'guide row shows the crests too');
    const map = JSON.parse(w.localStorage.getItem('etv.crestMap'));
    ok(/crest-e\.png$/.test(map['東港']) && /crest-w\.png$/.test(map['西城']), 'standings crests read too, lazy pictures included');
    ok(!$(w, '.etv-grow:nth-child(3) img.etv-crest'), 'a programme without known teams stays text only');
    key(w, K.U); key(w, K.U); key(w, K.OK); await sleep(80);
    ok($$(w, '.etv-rrow')[0].querySelectorAll('.etv-card img.etv-crest').length >= 4, 'replay cards show crests');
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
    ok(txt($(w, '.etv-tab.etv-cur')) === '重播', 'Replays screen open');
    ok(w.fetched.indexOf('/') !== -1 && w.fetched.indexOf('/activity_area_football2026') !== -1 && w.fetched.indexOf('/activity_area_football2026/vod/football2026') !== -1,
      'found the video index through 足球VIP and 賽事影音: ' + w.fetched.join(' '));
    const leagues = $$(w, '.etv-lg').map(txt);
    ok(leagues.join(',') === '英超,歐冠,社區盾', 'league tabs come from ELTA\'s sections: ' + leagues.join(','));
    const cards = $$(w, '.etv-rrow')[0].querySelectorAll('.etv-card');
    ok(cards.length === 3, 'full list read from the 更多 page, versions grouped: ' + cards.length + ' matches');
    ok(/2 個版本/.test(txt(cards[0])) && /北港.*南城/.test(txt(cards[0])), 'the match with two versions shows as one card');
    ok(cards[0].classList.contains('etv-focus'), 'focus on the newest full match');
    ok(txt($(w, '.etv-herotext .etv-title')) === '北港 vs 南城' && $$(w, '.etv-chip').length === 2, 'hero shows the focused match and its version chips');
    ok(/北港 VS 南城 精華/.test(txt($$(w, '.etv-rrow')[1])), 'highlights row filled from the 精華 section');
    ok(/體育1台/.test(txt($$(w, '.etv-rrow')[2])) && !/影劇台/.test(txt($$(w, '.etv-rrow')[2])), 'catch-up row lists only sports channels');
    key(w, K.OK); ok(txt($(w, '.etv-list h2')).indexOf('版本') === 0 && $$(w, '.etv-list .etv-item').length === 2, 'OK on a match with versions opens the versions list');
    key(w, K.D); key(w, K.OK);
    ok(w.navs.pop() === '/sports/play/1/2243/9002', 'picking the second version plays it');
    ok(JSON.parse(w.localStorage.getItem('etv.vod')).title.indexOf('北港') !== -1, 'replay title kept for the player');
    key(w, K.R); key(w, K.OK); ok(w.navs.pop() === '/sports/play/1/2243/9001', 'Right + OK plays a single-version match straight away');
    key(w, K.U); ok(txt($(w, '.etv-lg.etv-focus')) === '英超', 'Up reaches the league tabs');
    key(w, K.R); await sleep(40); ok(txt($(w, '.etv-lg.etv-cur')) === '歐冠' && /高原.*海灣/.test(txt($$(w, '.etv-rrow')[0])), 'Right switches to 歐冠 matches');
    key(w, K.D); key(w, K.D); key(w, K.D); key(w, K.OK);
    ok(w.navs.pop() === '/channel/play/101/1#etv-catchup', 'catch-up card opens the channel with its schedule');
    key(w, K.D); key(w, K.OK); ok($(w, '.etv-form input') && /我的球隊/.test(txt($(w, '.etv-form h1'))), 'My team card opens the team form');
    $(w, '.etv-form input').value = '北港'; key(w, K.D); key(w, K.OK); await sleep(40);
    ok(w.localStorage.getItem('etv.team') === '"北港"' && w.fetched.some(u => u === '/search/result?search_text2=' + encodeURIComponent('北港')), 'team saved and searched on ELTA');
    ok($$(w, '.etv-rrow')[3].querySelectorAll('.etv-card').length === 3, 'My team row lists the team\'s replays');
    key(w, K.BACK); ok($(w, '.etv-guide'), 'Back from Replays returns to the guide');
  }

  // ---------- Replays still move when ELTA's hidden search box holds focus ----------
  {
    const w = page('https://eltaott.tv/channel/#replays', '<header><input type="text" id="q"></header>' + channelPage); await ready(w);
    w.document.getElementById('q').focus(); await sleep(80);
    const start = txt($(w, '.etv-card.etv-focus'));
    key(w, K.R); const moved = txt($(w, '.etv-card.etv-focus'));
    key(w, K.D); const down = $$(w, '.etv-rrow')[1].querySelector('.etv-card.etv-focus');
    ok(start && moved && start !== moved && down, 'Left/Right and Up/Down work even when ELTA\'s hidden field had focus');
    ok(w.document.activeElement !== w.document.getElementById('q'), 'the hidden ELTA field is let go');
  }

  // ---------- Replays when ELTA can't be read ----------
  {
    const w = page('https://eltaott.tv/channel/#replays', channelPage, { site: {} }); await ready(w); await sleep(60);
    ok(/讀不到/.test(txt($(w, '.etv-herotext'))) && /再試一次/.test(txt($(w, '.etv-herotext'))), 'unreadable lists: says so, offers OK to retry');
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
    ok(/請先登入/.test(txt($(w, '.etv-herotext'))) && /設定/.test(txt($(w, '.etv-herotext'))), 'signed out: Replays asks to sign in instead of "couldn\'t load"');
    ok(/3\.0\.7 · vip/.test(txt($(w, '.etv-why'))), 'shows which step failed: ' + txt($(w, '.etv-why')));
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
    key(w, K.YELLOW); ok(/回看/.test(txt($(w, '.etv-list h2'))) && $$(w, '.etv-list .etv-item').length === 3, 'Yellow opens catch-up from ELTA\'s schedule');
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
    ok($(w, '.etv-list') && /回看/.test(txt($(w, '.etv-list h2'))), 'arriving from Replays opens the catch-up list');
  }

  // ---------- Replay player: seek bar, minute jumps ----------
  {
    const w = page('https://eltaott.tv/sports/play/1/2243/9002', '<video id="v"></video>',
      { storage: { 'etv.vod': JSON.stringify({ title: '12/28 英超 北港 VS 南城 第18輪(原音)', url: '/sports/play/1/2243/9002' }), 'etv.channels': chStore } });
    await ready(w); const v = $(w, '#v');
    Object.defineProperty(v, 'duration', { value: 7200, configurable: true });
    await sleep(600); v.dispatchEvent(new w.Event('playing'));
    ok(v.classList.contains('etv-full') && /北港 vs 南城/.test(txt($(w, '#etv-info'))) && /原音/.test(txt($(w, '#etv-info'))), 'replay plays full screen with its title and version');
    v.currentTime = 1000;
    key(w, K.L); ok($(w, '.etv-seek') && txt($(w, '.etv-seekt')) === '16:30' && v.currentTime === 1000, 'Left shows the seek bar with a preview 10 s back, video not moved yet');
    await sleep(40); ok(v.currentTime === 990, 'the video jumps once you stop pressing');
    for (let i = 0; i < 8; i++) key(w, K.R);
    ok(txt($(w, '.etv-seekt')) === '20:30' && /1 分/.test(txt($(w, '.etv-seeklbl'))), 'pressing on moves further each time (10 s, 30 s, then 1 min): ' + txt($(w, '.etv-seekt')));
    await sleep(40); ok(v.currentTime === 1230, 'then jumps there');
    key(w, 54); key(w, 55); ok(/67:00/.test(txt($(w, '.etv-seeklbl'))), 'number keys 6 7 preview minute 67');
    await sleep(40); ok(v.currentTime === 4020 && w.navs.length === 0, 'and jump to 67:00 instead of changing channel');
    await sleep(60); ok(!$(w, '.etv-seek'), 'the bar fades after a while');
    key(w, K.D); await sleep(40); ok(!$(w, '.etv-seek') && v.currentTime === 4020 && w.navs.length === 0, 'Down does nothing (bar hidden)');
    key(w, K.U); ok($(w, '.etv-seek') && v.currentTime === 4020, 'Up with the bar gone shows the bar, video not moved');
    key(w, K.D); ok($(w, '.etv-seek .etv-soundbtn.etv-focus') && v.currentTime === 4020, 'Down with the bar up moves to the bar\'s sound button (video not moved)');
    ok($(w, '.etv-soundbtn.etv-dis') && /只有一種/.test(txt($(w, '.etv-soundbtn'))), 'one sound only: the button is greyed');
    key(w, K.OK); ok(/只有一種/.test(toastText(w)) && !$(w, '.etv-sound'), 'OK on the greyed button just says there is one sound');
    key(w, K.U); key(w, K.U); key(w, K.U); key(w, K.D); key(w, K.U);
    ok($(w, '.etv-seek') && !$(w, '.etv-soundbtn.etv-focus'), 'Up from the button goes back to the line');
    key(w, K.U); ok(!$(w, '.etv-seek') && v.currentTime === 4020, 'Up with the bar up hides it');
    ok(!/紅|黃|綠|藍|數字鍵/.test(txt($(w, '.etv-seekhint'))), 'bar hint names no colour or number keys: ' + txt($(w, '.etv-seekhint')));
    key(w, K.R); key(w, K.R); key(w, K.OK); ok(v.currentTime === 4040 && v._playing === true, 'OK during a move jumps there at once (no pause)');
    key(w, K.R); key(w, K.R); ok($(w, '.etv-seek'), 'Right brings the bar back');
    key(w, K.BACK); ok(!$(w, '.etv-seek') && w.navs.length === 0, 'Back with the bar up hides it and stays in the replay');
    await sleep(40); ok(v.currentTime === 4040, 'a move not yet confirmed is dropped when the bar is hidden');
    key(w, K.R); key(w, K.U); await sleep(40); ok(!$(w, '.etv-seek') && v.currentTime === 4040, 'Up drops an unconfirmed move too');
    key(w, K.OK); ok(v._playing === false && $(w, '.etv-seek'), 'OK pauses and shows where you are');
    key(w, K.OK); ok(v._playing === true, 'OK again plays');
    ok(/▲ \/ Back 收起/.test(txt($(w, '.etv-seekhint'))), 'bar hint says Up / Back hides it');
    key(w, K.BACK); ok(!$(w, '.etv-seek') && w.navs.length === 0, 'first Back hides the bar');
    key(w, K.BACK); ok(w.navs.pop() === '/channel/#replays', 'Back with the bar gone returns to Replays');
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
    ok($(w, '.etv-signhint') && /未登入/.test(txt($(w, '.etv-signhint'))), 'signed-out state shown in the top bar');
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

  // ---------- Replays background: giant crests (3.0.4) ----------
  {
    const crestMap = JSON.stringify({ '北港': 'https://eltaott.tv/img/crest-n.png', '南城': 'https://eltaott.tv/img/crest-s.png', '東港': 'https://eltaott.tv/img/crest-e.png', '西城': 'https://eltaott.tv/img/crest-w.png' });
    const w = page('https://eltaott.tv/channel/#replays', channelPage, { storage: { 'etv.channels': chStore, 'etv.crestMap': crestMap, 'etv.crestsAt': JSON.stringify({ at: NOW, data: true }) } });
    await ready(w); await sleep(120);
    const big = () => $$(w, '.etv-crestbg .etv-bigcrest').map(i => i.getAttribute('src'));
    ok(big().join(',') === 'https://eltaott.tv/img/crest-n.png,https://eltaott.tv/img/crest-s.png', 'giant crests: home crest left, away crest right, of the focused match');
    ok($(w, '.etv-crestbg .etv-bigl') && $(w, '.etv-crestbg .etv-bigr'), 'one crest on each side');
    key(w, K.R);
    ok(big().join(',') === 'https://eltaott.tv/img/crest-e.png,https://eltaott.tv/img/crest-w.png', 'moving to another match changes the crests: ' + big().join(','));
    key(w, K.R);
    ok(big().join(',') === 'https://eltaott.tv/img/crest-n.png,https://eltaott.tv/img/crest-e.png', 'and again for the next match');
  }

  // ---------- Fonts (3.0.5): Saira Condensed + Noto Sans TC, nothing heavier than medium ----------
  {
    const w = page('https://eltaott.tv/channel/', channelPage, { storage: { 'etv.channels': chStore } }); await ready(w);
    const css = $(w, '#etv-style').textContent;
    const links = $$(w, 'link[rel=stylesheet]').map(l => l.getAttribute('href'));
    ok(links.some(h => /saira-condensed@6\.0\.1\/500\.css$/.test(h)) && links.some(h => /noto-sans-tc@6\.0\.1\/400\.css$/.test(h)) && links.some(h => /noto-sans-tc@6\.0\.1\/500\.css$/.test(h)), 'loads Saira Condensed 500 and Noto Sans TC 400/500 from jsDelivr');
    ok(!/font-weight:(600|700|800|900)/.test(css) && !/font:(600|700|800|900) /.test(css), 'no weight heavier than medium (500) left in the styles');
    ok(/#etv-app\{[^}]*font-family:"Saira Condensed","Noto Sans TC"/.test(css), 'whole app uses Saira Condensed, with Noto Sans TC for Chinese');
    ok(!/EtvNum|Barlow/.test(css), 'old bold font is gone');
  }

  // ---------- Match cards: home over away, crest first (3.0.5) ----------
  {
    const crestMap = JSON.stringify({ '北港': 'https://eltaott.tv/img/crest-n.png', '南城': 'https://eltaott.tv/img/crest-s.png' });
    const w = page('https://eltaott.tv/channel/#replays', channelPage, { storage: { 'etv.channels': chStore, 'etv.crestMap': crestMap, 'etv.crestsAt': JSON.stringify({ at: NOW, data: true }) } });
    await ready(w); await sleep(120);
    const c0 = $$(w, '.etv-rrow')[0].querySelector('.etv-card');
    const rows = Array.from(c0.querySelectorAll('.etv-team'));
    ok(rows.length === 2 && txt(rows[0].querySelector('.etv-tname')) === '北港' && txt(rows[1].querySelector('.etv-tname')) === '南城', 'card shows home on the first line, away on the second');
    ok(rows[0].firstChild.tagName === 'IMG' && rows[1].firstChild.tagName === 'IMG', 'each line starts with its crest');
    ok(!/ vs /.test(txt(c0.querySelector('.etv-big'))), 'no "vs" line on the card');
    const c1 = $$(w, '.etv-rrow')[0].querySelectorAll('.etv-card')[1];
    ok(c1.querySelectorAll('.etv-team .etv-nocrest').length === 2, 'teams without a crest keep the same indent');
  }

  // ---------- Account tab (3.0.3) ----------
  const inHead = '<header><a href="/">ELTA</a><a href="/member/info">會員中心</a><span class="member">me@example.com</span><a href="/member/logout">登出</a></header>';
  const toAccountTab = w => { key(w, K.U); key(w, K.U); key(w, K.R); };
  {
    const w = page('https://eltaott.tv/channel/', inHead + channelPage, { storage: { 'etv.channels': chStore } }); await ready(w);
    ok($$(w, '.etv-tab').map(txt).join(',') === '直播,重播,設定', 'tabs: 直播, 重播, 設定 (Settings in place of Account)');
    ok(!$(w, '.etv-signhint'), 'signed in: no "Not signed in" hint');
    toAccountTab(w);
    ok(/設定/.test(txt($(w, '.etv-tab.etv-focus'))), 'Up, Up, Right focuses the Settings tab');
    key(w, K.OK);
    ok(w.navs.length === 0 && w.__eltaTv.state.mode === 'account', 'signed in: OK on Account opens it here, no sign-in page');
    ok(/設定/.test(txt($(w, '.etv-form h1'))) && /帳號/.test(txt($(w, '.etv-form h2'))) && /已登入/.test(txt($(w, '.etv-acct'))), 'Settings: Account section says 已登入');
    ok(txt($(w, '.etv-acctname')) === 'me@example.com', 'Account shows which account: ' + txt($(w, '.etv-acctname')));
    ok(!$(w, '#etv-app input'), 'no email / password fields when signed in');
    ok($(w, '[data-lang="zh"].etv-focus'), 'focus starts on the current language, not on Sign out');
    key(w, K.U); ok(/登出/.test(txt($(w, '#etv-app .etv-btn.etv-focus'))), 'Up reaches Sign out (ELTA shows a sign-out link)');
    key(w, K.OK); ok(w.navs.length === 0 && /再按一次/.test(txt($(w, '#etv-app .etv-btn.etv-focus'))), 'first OK on Sign out asks to press again');
    key(w, K.OK); ok(w.navs.pop() === '/member/logout', 'second OK signs out with ELTA\'s own link');
    ok($$(w, '[data-lang]').map(txt).join(',') === '✓ 繁體中文,English', 'Language: 繁體中文 (default, ticked) or English');
    key(w, K.D); key(w, K.R);
    ok(w.document.activeElement === $(w, '[data-lang="en"]') || $(w, '[data-lang="en"].etv-focus'), 'Down, Right reaches English');
    key(w, K.OK);
    ok(JSON.parse(w.localStorage.getItem('etv.lang')) === 'en' && txt($(w, '.etv-form h1')) === 'Settings' && $$(w, '.etv-tab').map(txt).join(',') === 'LIVE,Replays,Settings',
      'picking English redraws in English and keeps it on the TV: ' + $$(w, '.etv-tab').map(txt).join(','));
    ok($(w, '[data-lang="en"].etv-focus') && /✓ English/.test(txt($(w, '[data-lang="en"]'))), 'focus stays on English, now ticked');
    key(w, K.BACK);
    ok(txt($(w, '.etv-feature .etv-label')) === 'ON NOW' && /Watch/.test(txt($(w, '.etv-foot'))) && !/[一-龥]/.test(txt($(w, '.etv-foot'))), 'LIVE page in English: ON NOW, footer English only');
    ok(/北港 vs 南城/.test(txt($(w, '.etv-feature .etv-title'))), 'match names stay as ELTA writes them');
    toAccountTab(w); key(w, K.OK); key(w, K.L); key(w, K.OK);
    ok(JSON.parse(w.localStorage.getItem('etv.lang')) === 'zh' && txt($(w, '.etv-form h1')) === '設定', 'and back to 繁體中文');
    key(w, K.BACK);
    ok(w.__eltaTv.state.mode === 'home' && w.navs.length === 0, 'Back from Account returns to LIVE');
  }
  {
    const w = page('https://eltaott.tv/member/login', inHead + '<div><input type="text" name="account"><input type="password" name="pwd"><button>登入</button></div>'); await ready(w);
    ok(w.__eltaTv.state.mode === 'account' && !$(w, '#etv-app input') && /已登入/.test(txt($(w, '.etv-acct'))), 'already signed in on ELTA\'s sign-in page: shows the account, not the form');
    key(w, K.BACK); ok(w.navs.pop() === '/channel/', 'Back goes to LIVE');
  }
  {
    const site = Object.assign({}, SITE, { '/': '<header><a href="/member/logout">登出</a><span>您好，小林</span></header>' });
    const w = page('https://eltaott.tv/channel/', channelPage, { site, storage: { 'etv.channels': chStore } }); await ready(w);
    toAccountTab(w); key(w, K.OK);
    ok(/檢查中|已登入/.test(txt($(w, '.etv-acct'))), 'not known yet: Account checks ELTA first');
    await sleep(60);
    ok(/已登入/.test(txt($(w, '.etv-acct'))) && txt($(w, '.etv-acctname')) === '小林' && w.navs.length === 0, 'then shows signed in, with the name from ELTA\'s greeting: ' + txt($(w, '.etv-acctname')));
  }
  {
    const site = Object.assign({}, SITE, { '/': '<header><a href="/">ELTA</a><a href="/sports/">Highlights</a></header>' });
    const w = page('https://eltaott.tv/channel/', channelPage, { site, storage: { 'etv.channels': chStore } }); await ready(w);
    toAccountTab(w); key(w, K.OK); await sleep(60);
    ok(/看不出/.test(txt($(w, '.etv-acct'))) && /登入/.test(txt($(w, '#etv-app .etv-btn.etv-focus'))), 'can\'t tell: says so and offers Sign in');
    key(w, K.OK); ok(w.navs.pop() === '/member/login', 'Sign in there opens the sign-in form');
  }
  {
    const outHead = '<header><a href="/member/login">登入</a></header>';
    const w = page('https://eltaott.tv/channel/', outHead + channelPage, { storage: { 'etv.channels': chStore } }); await ready(w);
    toAccountTab(w); key(w, K.OK);
    ok(w.__eltaTv.state.mode === 'account' && /未登入/.test(txt($(w, '.etv-acct'))) && /登入/.test(txt($(w, '#etv-app .etv-btn.etv-focus'))), 'signed out: Settings says 未登入 and offers Sign in');
    key(w, K.OK); ok(w.navs.pop() === '/member/login', 'Sign in opens the sign-in form');
    const v = page('https://eltaott.tv/member/login', outHead + '<div><input type="text" name="account" data-r="0,100,200,40"><input type="password" name="pwd" data-r="0,150,200,40"><button id="go" data-r="0,200,200,40">登入</button></div>');
    await ready(v);
    ok(v.__eltaTv.state.mode === 'signin' && $$(v, '#etv-app input').length === 2 && /未登入/.test(txt($(v, '.etv-acct'))), 'signed out: Account shows 未登入 and the email / password form');
    ok(txt($(v, '.etv-tab.etv-cur')) === '設定', 'Settings tab marked current on the form');
    const d = v.document;
    d.getElementById('go').addEventListener('click', () => { d.querySelector('header').innerHTML = '<span class="member">me@example.com</span><a href="/member/logout">登出</a>'; });
    const ours = $$(v, '#etv-app input'); ours[0].value = 'me@example.com'; ours[1].value = 'test-only';
    key(v, K.D); key(v, K.D); key(v, K.OK); await sleep(80);
    ok(v.__eltaTv.state.mode === 'account' && txt($(v, '.etv-acctname')) === 'me@example.com', 'after signing in on the same page: switches to the signed-in Account');
  }

  {
    console.log('# header logo matches the app icon (3.0.5)');
    const w = page('https://eltaott.tv/channel/', channelPage, { storage: { 'etv.channels': chStore } }); await ready(w);
    const svg = $(w, '.etv-brand svg');
    ok(!!svg && svg.querySelectorAll('path').length === 3, 'header logo is a drawing: my, goal, ELTA');
    const fills = svg ? Array.from(svg.querySelectorAll('path')).map(p => p.getAttribute('fill')) : [];
    ok(fills[0] === '#fff' && fills[1] === '#C6FF00' && fills[2] === '#C6FF00', 'my in white, goal and ELTA in volt: ' + fills.join(','));
    ok(!$(w, '.etv-brand b'), 'old text wordmark gone');
  }

  {
    console.log('# long team names in the big titles (3.0.5)');
    const LONG = '布萊頓與霍夫阿爾比恩 VS 沃爾夫漢普頓流浪者';
    const swap = t => t.split('北港 VS 南城').join(LONG);
    const site = {}; for (const k in SITE) site[k] = typeof SITE[k] === 'string' ? swap(SITE[k]) : SITE[k];
    const w = page('https://eltaott.tv/channel/', swap(channelPage), { site }); await ready(w);
    const ft = $(w, '.etv-feature .etv-title');
    ok($(w, '.etv-feature.etv-two') && $$(w, '.etv-feature .etv-title .etv-team').length === 2, 'ON NOW: long names stack home over away');
    const fl = $$(w, '.etv-feature .etv-title .etv-tname').map(txt);
    ok(fl[0] === '布萊頓與霍夫阿爾比恩' && fl[1] === '沃爾夫漢普頓流浪者', 'ON NOW: both full names kept: ' + fl.join(' / '));
    key(w, K.U); key(w, K.U); key(w, K.U); key(w, K.OK); await sleep(80);
    ok($(w, '.etv-herotext .etv-title.etv-two') && $$(w, '.etv-herotext .etv-title .etv-team').length === 2, 'Replays hero: long names stack home over away');
    const v = page('https://eltaott.tv/channel/', channelPage); await ready(v);
    ok(!$(v, '.etv-feature.etv-two') && txt($(v, '.etv-feature .etv-title')) === '北港 vs 南城', 'short names stay on one line');
  }

  {
    console.log('# audio button (3.0.5)');
    const vers = [{ label: '主播', url: '/sports/play/1/2243/9002', title: '12/28 英超 北港 VS 南城 第18輪' },
      { label: '原音', url: '/sports/play/1/2243/9003', title: '12/28 英超 北港 VS 南城 第18輪(原音)' },
      { label: '球員特寫視角', url: '/sports/play/1/2243/9004', title: '12/28 英超 北港 VS 南城 第18輪(球員特寫視角)' }];
    const w = page('https://eltaott.tv/sports/play/1/2243/9002', '<video id="v"></video>',
      { storage: { 'etv.vod': JSON.stringify({ title: vers[0].title, url: vers[0].url, versions: vers }), 'etv.channels': chStore } });
    let jwTrack = 0;
    w.jwplayer = () => ({ getAudioTracks: () => [{ name: 'chi', language: 'zh' }, { name: 'English', language: 'en' }],
      getCurrentAudioTrack: () => jwTrack, setCurrentAudioTrack: i => { jwTrack = i; } });
    await ready(w); const v = $(w, '#v');
    Object.defineProperty(v, 'duration', { value: 7200, configurable: true });
    await sleep(600); v.dispatchEvent(new w.Event('playing')); await sleep(40);
    ok(/▼ 到「聲音」/.test(toastText(w) || ''), 'says once how to reach Audio with the arrows: ' + toastText(w));
    key(w, K.RED);
    const items = $$(w, '.etv-sound .etv-item').map(txt);
    ok(items.length === 4 && /中文|Chinese/.test(items[0]) && /英文|English/.test(items[1]) && /主播/.test(items[2]) && /原音/.test(items[3]),
      'Red lists the commentary tracks and the sound versions (not camera views): ' + items.join(' | '));
    ok($$(w, '.etv-sound .etv-item')[0].classList.contains('etv-focus'), 'focus starts on the sound playing now');
    key(w, K.D); key(w, K.OK);
    ok(jwTrack === 1 && !$(w, '.etv-sound') && /English|英文/.test(toastText(w)), 'OK on English switches the stream\'s commentary');
    v.currentTime = 1500;
    key(w, K.RED); key(w, K.D); key(w, K.D); key(w, K.OK);
    ok(w.navs.pop() === '/sports/play/1/2243/9003' && JSON.parse(w.localStorage.getItem('etv.resume')).t === 1500, 'picking 原音 opens that version at the same minute');
    key(w, K.RED); key(w, K.BACK); ok(!$(w, '.etv-sound'), 'Back closes the sound menu');
    key(w, K.L); ok(/▼ 聲音/.test(txt($(w, '.etv-seekhint'))) && !/紅|黃|綠|藍|數字鍵/.test(txt($(w, '.etv-seekhint'))), 'bar hint: ▼ for Audio, no colour or number keys');
    await sleep(40); key(w, K.U); if (!$(w, '.etv-seek')) key(w, K.U);
    key(w, K.D); ok($(w, '.etv-soundbtn.etv-focus') && !$(w, '.etv-soundbtn.etv-dis'), 'Down reaches the Audio button on the bar');
    key(w, K.OK); ok($$(w, '.etv-sound .etv-item').length === 4, 'OK on it opens the same sound menu (no Red key needed)');
    key(w, K.BACK);
  }
  {
    const w = page('https://eltaott.tv/sports/play/1/2243/9002', '<video id="v"></video>',
      { storage: { 'etv.vod': JSON.stringify({ title: '12/28 英超 北港 VS 南城 第18輪', url: '/sports/play/1/2243/9002' }), 'etv.channels': chStore } });
    await ready(w); const v = $(w, '#v'); await sleep(600); v.dispatchEvent(new w.Event('playing')); await sleep(40);
    key(w, K.RED); ok(!$(w, '.etv-sound') && /只有一種|Only one/.test(toastText(w)), 'only one sound: no menu, says so');
    const lv = page('https://eltaott.tv/channel/play/101/1', '<video id="v"></video>', { storage: { 'etv.channels': chStore } });
    await ready(lv); const v2 = $(lv, '#v'); await sleep(600); v2.dispatchEvent(new lv.Event('playing')); await sleep(40);
    key(lv, K.RED); ok($(lv, '.etv-dock') && !$(lv, '.etv-sound'), 'live with one sound: Red still opens the channel guide');
  }

  {
    console.log('# no colour keys needed: live dock buttons (3.0.5)');
    const lv = page('https://eltaott.tv/channel/play/105/5', '<video id="v"></video>',
      { storage: { 'etv.channels': chStore, 'etv.prev': JSON.stringify({ path: '/channel/play/101/1', name: '體育1台' }) } });
    await ready(lv); const v2 = $(lv, '#v'); await sleep(600); v2.dispatchEvent(new lv.Event('playing')); await sleep(40);
    key(lv, K.OK); ok($(lv, '.etv-dock') && $$(lv, '.etv-dock .etv-sbtn').map(txt).join(',') === '聲音,回看,上一台', 'dock has buttons: 聲音, 回看, 上一台');
    ok(!/紅|黃|綠|藍/.test(txt($(lv, '.etv-dockhead'))), 'dock hints name no colour keys: ' + txt($(lv, '.etv-dockhead')));
    key(lv, K.U); key(lv, K.U); ok($(lv, '.etv-dock .etv-sbtn.etv-focus'), 'Up from the top channel reaches the buttons');
    ok($(lv, '.etv-dock .etv-sbtn.etv-dis') && /聲音/.test(txt($(lv, '.etv-dock .etv-sbtn.etv-dis'))), 'one sound: 聲音 greyed');
    key(lv, K.R); key(lv, K.OK); ok($(lv, '.etv-list') && /回看/.test(txt($(lv, '.etv-list h2'))), 'Right, OK: catch-up without Yellow');
    key(lv, K.BACK); key(lv, K.OK); key(lv, K.U); key(lv, K.U); key(lv, K.R); key(lv, K.R); key(lv, K.OK);
    ok(lv.navs.pop() === '/channel/play/101/1', '上一台 goes to the previous channel without Green');
  }

  {
    console.log('# device limit: remove a device from the TV (3.0.7)');
    const rowsHtml = () => `<table id="devs">
      <tr><td>Linux Chrome</td><td>2026-11-21 10:02:11</td><td><button class="rm" data-i="0">移除</button></td></tr>
      <tr><td>Mac OS X Chrome</td><td>2026-12-26 21:40:05</td><td><button class="rm" data-i="1">移除</button></td></tr>
      <tr><td>iOS Safari</td><td>2026-12-28 08:17:23</td><td><button class="rm" data-i="2">移除</button></td></tr>
      <tr><td>Linux Chrome</td><td>2026-12-30 14:31:50</td><td><button class="rm" data-i="3">移除</button></td></tr></table>`;
    const w = page('https://eltaott.tv/member/switch_device_list', '<header><a href="/member/login">登入</a></header>' + rowsHtml(), { storage: { 'etv.channels': chStore } });
    const d = w.document;
    d.querySelectorAll('button.rm').forEach(b => b.addEventListener('click', () => { w.removed = b.closest('tr').children[0].textContent + ' ' + b.closest('tr').children[1].textContent; b.closest('tr').remove(); }));
    await ready(w);
    ok(w.__eltaTv.state.mode === 'devices', 'ELTA\'s device-limit page opens myELTA\'s device list');
    const btns = $$(w, '.etv-devbtn').map(txt);
    ok(btns.length === 4 && /iOS Safari/.test(btns[2]) && /2026-12-28 08:17:23/.test(btns[2]), 'lists the 4 devices with their sign-in times: ' + btns.join(' | '));
    ok(/裝置數已滿/.test(txt($(w, '.etv-form p'))), 'says the device limit is full and to pick one');
    key(w, K.D); key(w, K.D);
    ok(/iOS Safari/.test(txt($(w, '#etv-app .etv-btn.etv-focus'))), 'arrows move to iOS Safari');
    key(w, K.OK);
    ok(!w.removed && /再按一次 OK 移除/.test(txt($(w, '#etv-app .etv-btn.etv-focus'))), 'first OK only asks to press again');
    key(w, K.U); key(w, K.D);
    key(w, K.OK); await sleep(80);
    ok(w.removed === 'iOS Safari 2026-12-28 08:17:23', 'second OK presses ELTA\'s own remove button for that device: ' + w.removed);
    ok(/已移除/.test(toastText(w) || '') && $$(w, '.etv-devbtn').length === 3, 'then says it\'s removed and shows the 3 left');
    key(w, K.BACK); ok(w.navs.pop() === '/channel/', 'Back goes to LIVE');
  }
  {
    const html = `<ul><li>Samsung TV App 2026-12-31 22:10 <a href="javascript:void(0)" class="rm">登出</a></li>
      <li>iPhone Safari 2026-12-29 09:00 <a href="javascript:void(0)" class="rm">登出</a></li></ul>
      <div id="modal" style="display:none" role="dialog"><p>確定要將此裝置登出嗎？</p><button id="yes">確定</button><button>取消</button></div>`;
    const w = page('https://eltaott.tv/member/devices_manage', '<header><a href="/member/logout">登出</a></header>' + html, { storage: { 'etv.channels': chStore } });
    const d = w.document; let picked = null;
    d.querySelectorAll('a.rm').forEach(a => a.addEventListener('click', () => { picked = a.closest('li'); d.getElementById('modal').style.display = 'block'; }));
    d.getElementById('yes').addEventListener('click', () => { w.removed = picked.textContent.trim().split(' 20')[0]; picked.remove(); d.getElementById('modal').style.display = 'none'; });
    await ready(w);
    ok($$(w, '.etv-devbtn').length === 2 && /這些裝置/.test(txt($(w, '.etv-form p'))), 'member-centre list: both devices, manage wording');
    key(w, K.D); key(w, K.OK); key(w, K.OK); await sleep(80);
    ok(!w.removed && /ELTA 問你/.test(txt($(w, '.etv-form h1'))) && /確定要將此裝置登出/.test(txt($(w, '.etv-form p'))), 'ELTA\'s own confirm box is shown in myELTA with ELTA\'s words');
    key(w, K.OK); await sleep(80);
    ok(w.removed === 'iPhone Safari' && $$(w, '.etv-devbtn').length === 1, 'OK on 確定移除 confirms in ELTA, the device is gone: ' + w.removed);
  }
  {
    const w = page('https://eltaott.tv/member/switch_device_list', '<div>請稍後</div>', { storage: { 'etv.channels': chStore } });
    await ready(w); await sleep(300);
    ok(/看不懂/.test(txt($(w, '.etv-acct'))) && /ELTA 原網頁/.test(txt($(w, '#etv-app .etv-btn'))), 'unreadable device page: says so and offers ELTA\'s own page');
  }
  {
    const inH = '<header><a href="/">ELTA</a><span class="member">me@example.com</span><a href="/member/logout">登出</a></header>';
    const w = page('https://eltaott.tv/channel/', inH + channelPage, { storage: { 'etv.channels': chStore } }); await ready(w);
    key(w, K.U); key(w, K.U); key(w, K.R); key(w, K.OK);
    const b = $$(w, '#etv-app .etv-btn').filter(n => /登入的裝置/.test(txt(n)))[0];
    ok(!!b, 'Settings has 登入的裝置 (signed-in devices)');
    key(w, K.U); key(w, K.U); key(w, K.U);
    let guard = 0; while (!/登入的裝置/.test(txt($(w, '#etv-app .etv-btn.etv-focus'))) && guard++ < 6) key(w, K.D);
    key(w, K.OK); ok(w.navs.pop() === '/member/devices_manage', 'it opens the device list');
  }

  console.log(failures ? failures + ' FAILED' : 'ALL PASSED');
  process.exit(failures ? 1 : 0);
})();
