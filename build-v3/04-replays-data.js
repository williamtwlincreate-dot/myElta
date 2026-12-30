
  /* ---------- replays data (read from ELTA each time) ---------- */

  var VIDEO_LINK = /\/(\d+)\/(\d+)\/?(?:[?#].*)?$/;

  function linkByText(doc, re) {
    var as = toArray(doc.querySelectorAll('a[href]'));
    for (var i = 0; i < as.length; i++) {
      var h = as[i].getAttribute('href') || '';
      if (re.test(trim(as[i].textContent)) && h.indexOf('javascript') !== 0 && h !== '#') { return h; }
    }
    return null;
  }

  function samePath(href) {
    if (!href) { return null; }
    var m = /^https?:\/\/[^\/]+(\/.*)$/.exec(href);
    return m ? m[1] : href;
  }

  // The football video index: front page -> 足球VIP -> 賽事影音. The season slug changes,
  // so it's found by the menu's own words, not a fixed address.
  function findVodIndex(done) {
    var c = cached('vodIndex', 24 * 3600 * 1000);
    if (c) { done(c); return; }
    fetchDoc('/', function (doc) {
      var vip = doc ? samePath(linkByText(doc, /足球\s*VIP/i)) : null;
      if (!vip) { done(null); return; }
      fetchDoc(vip, function (doc2) {
        var vod = doc2 ? samePath(linkByText(doc2, /^賽事影音$/)) : null;
        done(vod ? keep('vodIndex', vod) : null);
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
      var img = as[i].querySelector('img[alt]');
      var title = trim(as[i].textContent) || (img && trim(img.getAttribute('alt'))) || trim(as[i].getAttribute('title'));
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
        return who && s === '超級盃' ? who[1].slice(0, 1) + s : s;
      }
    }
    return trim(title.replace(/^\d{4}(-\d{2})?\s*/, '')).slice(0, 8);
  }

  function sameSeries(id) { return function (v) { return v.series === id; }; }

  function sectionsFromDoc(doc) {
    var out = [], seen = {};
    var mores = toArray(doc.querySelectorAll('a[href]')).filter(function (a) { return trim(a.textContent) === '更多'; });
    for (var i = 0; i < mores.length; i++) {
      var head = mores[i].parentElement;
      var title = trim(head.textContent.replace('更多', ''));
      var url = samePath(mores[i].getAttribute('href'));
      var sid = /(\d+)\/?$/.exec(url || '');
      if (!title || !sid || seen[sid[1]]) { continue; }
      seen[sid[1]] = true;
      // The section's videos sit near its heading; climb until some show up, then keep only this series.
      var box = head, vids = [];
      for (var up = 0; up < 4 && box && !vids.length; up++) {
        box = box.parentElement;
        if (box) { vids = videosFrom(box).filter(sameSeries(sid[1])); }
      }
      out.push({ title: title, short: shortName(title), kind: sectionKind(title), series: sid[1], more: url, videos: vids });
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

  function loadReplays(done) {
    var c = cached('rep', FRESH_MS);
    if (c) { done(c); return; }
    findVodIndex(function (url) {
      if (!url) { done(null); return; }
      fetchDoc(url, function (doc) {
        var secs = doc ? sectionsFromDoc(doc) : [];
        done(secs.length ? keep('rep', { sections: secs }) : null);
      });
    });
  }

  // Everything in one section (the "更多" page), read fresh.
  function loadSection(sec, done) {
    var c = cached('sec.' + sec.series, FRESH_MS);
    if (c) { done(c); return; }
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
