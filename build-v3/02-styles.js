
  /* ---------- styles ---------- */

  function addStyles() {
    if (document.getElementById('etv-style')) { return; }
    var FONT = 'https://cdn.jsdelivr.net/npm/@fontsource/barlow-condensed@5/files/barlow-condensed-latin-800-normal.woff2';
    var css = [
      '@font-face{font-family:"EtvNum";font-weight:800;src:url(' + FONT + ') format("woff2");}',
      // Hide ELTA's page. Only our screens and the playing video are visible.
      'html.etv-on,html.etv-on body{background:#000 !important;overflow:hidden !important;}',
      'html.etv-on body *{visibility:hidden !important;}',
      'html.etv-on #etv-app,html.etv-on #etv-app *{visibility:visible !important;}',
      'html.etv-on video.etv-full{visibility:visible !important;}',
      'video.etv-full{position:fixed !important;left:0 !important;top:0 !important;width:100vw !important;',
      'height:100vh !important;max-width:none !important;max-height:none !important;margin:0 !important;',
      'z-index:2147483640 !important;background:#000 !important;object-fit:contain !important;}',

      '#etv-app{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:2147483645;overflow:hidden;',
      'font-family:"Noto Sans TC","SamsungOne","Samsung One",sans-serif;color:#fff;}',
      '#etv-app *{box-sizing:border-box;}',
      '#etv-app.etv-solid{background:#000;}',
      '#etv-app.etv-clear{background:transparent;pointer-events:none;}',
      '.etv-n{font-family:"EtvNum","Roboto Condensed","Arial Narrow",sans-serif;font-weight:800;letter-spacing:0;}',
      '.etv-grey{color:#8a8a8a;}',
      '.etv-crest{display:inline-block;height:1.05em;width:auto;max-width:1.5em;vertical-align:-0.18em;margin:0 .3em;object-fit:contain;}',

      // Top bar
      '.etv-top{position:absolute;left:120px;right:120px;top:52px;height:70px;display:flex;align-items:center;z-index:5;}',
      '.etv-brand{font-family:"EtvNum",sans-serif;font-size:40px;font-weight:800;letter-spacing:1px;margin-right:110px;}',
      '.etv-brand b{color:' + VOLT + ';}',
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
      '.etv-seekhint{font-size:22px;color:#8a8a8a;margin-top:26px;}',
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
    ].join('');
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
