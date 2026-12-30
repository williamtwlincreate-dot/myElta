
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

  var TABS = [['直播 LIVE', 'home'], ['重播 Replays', 'replays'], ['帳號 Account', 'account']];

  function topBar(app, current, focusTab) {
    var bar = el('div', 'etv-top');
    var brand = el('div', 'etv-brand');
    brand.appendChild(document.createTextNode('my'));
    brand.appendChild(el('b', '', 'ELTA'));
    bar.appendChild(brand);
    for (var i = 0; i < TABS.length; i++) {
      var t = el('div', 'etv-tab' + (TABS[i][1] === current ? ' etv-cur' : '') + (focusTab === i ? ' etv-focus' : ''), TABS[i][0]);
      t.setAttribute('data-tab', TABS[i][1]);
      bar.appendChild(t);
    }
    if (state.signedIn === false) { bar.appendChild(el('div', 'etv-signhint', '未登入 Not signed in')); }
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

  function liveMark(text) { return el('span', 'etv-live', text || 'LIVE'); }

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
        nb.appendChild(el('small', '', (pm.league ? pm.league + ' · ' : '') + (n.start ? clock(n.start) + (n.end ? '–' + clock(n.end) : '') : '現正播映')));
        nb.appendChild(liveMark());
      } else {
        nb.appendChild(el('b', '', row.ch.name));
        nb.appendChild(el('small', '', '節目資訊讀取中 Loading what\'s on'));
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
      box.appendChild(el('div', 'etv-label', 'TONIGHT'));
      box.appendChild(el('div', 'etv-title', '節目資訊讀取中'));
      box.appendChild(el('div', 'etv-meta', 'Loading what\'s on'));
      app.appendChild(box);
      return;
    }
    var p = parseMatch(f.prog.title);
    box.appendChild(el('div', 'etv-label', f.live ? 'ON NOW' : 'TONIGHT\'S BIG MATCH'));
    var ft = el('div', 'etv-title');
    ft.appendChild(matchNode(p.home ? p : { title: f.prog.title }));
    box.appendChild(ft);
    box.appendChild(el('div', 'etv-meta', [p.league, p.round, f.row.ch.name].filter(function (x) { return x; }).join('  ·  ')));
    if (f.live && f.prog.start && f.prog.end) {
      var bar = el('div', 'etv-prog');
      var fill = el('i');
      fill.style.width = Math.max(2, Math.min(100, (now() - f.prog.start) / (f.prog.end - f.prog.start) * 100)) + '%';
      bar.appendChild(fill);
      box.appendChild(bar);
      var left = Math.max(0, Math.round((f.prog.end - now()) / 60000));
      var lv = liveMark('LIVE  ·  ' + left + ' MIN LEFT');
      lv.className += ' etv-livel';
      box.appendChild(lv);
    }
    box.appendChild(el('div', 'etv-kicklbl', f.live ? 'STARTED' : 'KICK-OFF'));
    box.appendChild(el('div', 'etv-chl', 'CH ' + pad(f.row.ch.num)));
    box.appendChild(el('div', 'etv-kick etv-n', f.prog.start ? clock(f.prog.start) : '--:--'));
    app.appendChild(box);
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
    footer(app, [['OK', '播放 Watch'], ['◀ ▶', '現在 / 下一個 Now / next'], ['▲ ▼', '頻道 Channel'], ['▲ 到頂', '重播 Replays']]);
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
        if (f) { toast(clock(f.prog.start) + ' 開始  Starts at ' + clock(f.prog.start) + ' on ' + f.row.ch.name, 3500); }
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
