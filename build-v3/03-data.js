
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
