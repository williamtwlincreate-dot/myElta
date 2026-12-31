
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
