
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
