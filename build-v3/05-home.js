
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
