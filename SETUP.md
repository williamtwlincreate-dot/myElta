# myELTA 3.0.7 (Samsung TV, TizenBrew module)

> myELTA is an unofficial personal viewer. It is not made by or affiliated with
> ELTA (愛爾達), uses no ELTA logos, and needs your own ELTA subscription.

myELTA opens ELTA.TV (eltaott.tv) on the Samsung TV but **hides ELTA's website
completely**. You only see myELTA's own screens, built for the remote:

- **直播 LIVE (home):** tonight's big match in a scoreboard panel with its kick-off
  time in big numerals, then a timeline of channels (sports first) with what's
  on now and next, and a line for the current time. Focus is solid volt.
- **Replays:** full matches by league, highlights, 2-day catch-up on the sports
  channels, and My team. Leagues and matches are read from ELTA every time you
  open Replays (at most 5 minutes old), so new cups, rounds and matches appear
  by themselves. Versions of one match (原音, 數據視角, 球員特寫視角, 無廣告版 …)
  are grouped under one card.
- **Player:** the video full screen. Left / Right change channel; Up / Down
  (or OK, or Red) open a guide dock at the bottom; Yellow opens catch-up for
  the channel you're on.
- **設定 Settings:** your ELTA account (已登入 and the account's email or name when
  ELTA's page shows it, with 登出 Sign out; or 未登入 with 登入 Sign in, which opens a
  simple Email + Password screen that fills in ELTA's own sign-in form), and the app
  language: 繁體中文 (default) or English. The language changes myELTA's own words only;
  match titles and team names stay as ELTA writes them. It's kept on the TV.
- **Audio (Red in the player):** lists the sound choices when there's more than one: the
  stream's own commentary tracks (中文 / English) and, on a replay, ELTA's other sound
  versions of that match (主播, 原音, 雙語 …). Picking another version opens it at the
  same minute. With only one sound, Red says so (live: Red still opens the guide dock).

There are no live scores (your choice). The video itself is ELTA's own player,
because playback and copy protection have to stay ELTA's.

## Files

- `package.json`: the module description TizenBrew reads (version 3.0.5).
- `dist/userScript.js`: the whole app (plain ES5). It's built by joining the
  files in `build-v3/` in order: `cat build-v3/0*.js > dist/userScript.js`.
- `tests/remote-keys.test.js`: desktop tests of every screen and key against
  stand-in pages shaped like ELTA's (`npm install jsdom`, then
  `TZ=Asia/Taipei node tests/remote-keys.test.js dist/userScript.js`).
- `mockups-v6/`: the chosen design (6A guide, 6B-replays-v2 Floodlight, 6C player).
- `REPLAYS.md`: what ELTA offers for replays and how myELTA finds it.

## Install from your Mac

You already have the TizenBrew installer (`tizenbrew/TizenBrewInstaller-macos-x64`)
and the empty `myELTA/` folder in `1_myELTA`. The TV and Mac must be on the same
network.

### 1. Put myELTA on GitHub (public)

TizenBrew downloads modules through jsDelivr, which only serves public GitHub
repos, so the repo has to be public. Nothing personal is in it.

1. Copy `package.json` and `dist/` (and optionally the rest) into `myELTA/`.
2. Create a public GitHub repo, for example `myELTA`, and push the folder.
3. Tag it `3.0.0` and push the tag:
   ```
   git tag 3.0.0 && git push origin 3.0.0
   ```

Your module name is then `gh/<your-github-user>/myELTA@3.0.0`.

### 2. Turn on developer mode on the TV

1. On the TV, open Apps, then press 1 2 3 4 5 (on a Smart Remote, use the 123
   button for the number pad).
2. Turn Developer mode On and enter the Mac's IP as Host PC IP: `192.168.0.127`.
3. Restart the TV fully: hold the power button until the Samsung logo shows.

### 3. Install TizenBrew

1. Run `TizenBrewInstaller-macos-x64` on the Mac (if macOS blocks it, open it
   from Finder with Control-click > Open).
2. Press Install TizenBrew. It finds the TV and makes the signing certificate.
3. Your TV is a 2026 model (Tizen 7 or newer), so it asks you to sign in to a
   Samsung account for the certificate. That sign-in is yours to do.
4. TizenBrew appears in the TV's Apps.

### 4. Add myELTA

1. Open TizenBrew, open its Module Manager and add a module.
2. Type `gh/<your-github-user>/myELTA@3.0.0`.
3. Open myELTA from TizenBrew's list.
4. Sign in once: Up to the tabs, pick 設定 Settings, press 登入 Sign in, then OK on Email to type
   with the TV keyboard, then Password, then Sign in. The TV counts as one of
   ELTA's 4 devices. If it doesn't sign in, pick "Use ELTA's sign-in page" for
   that one time (Back returns to myELTA).

## Remote control

Everything works with the slim SolarCell remote: arrows, OK, Back, play/pause and CH up / down.
The colour keys and number keys (on its 123 on-screen pad) are optional shortcuts.

- **Audio:** in a replay, ▲ shows the bar, ▼ goes to its 聲音 Audio button, OK opens the menu. Live: OK opens
  the guide dock, ▲ from the top channel reaches its buttons: 聲音 Audio, 回看 Catch-up, 上一台 Previous.
- **ELTA's own page** (for the rare fix): Settings, the error screen and the sign-in form each have a button.

| Key | 直播 LIVE | Replays | Watching live | Watching a replay |
|---|---|---|---|---|
| Arrows | Up / Down: channel. Left / Right: now / next. Up past the top: the big match, then the tabs | Up / Down: rows. Left / Right: browse a row. On the league row, Left / Right switches league | Left / Right: change channel. Up / Down: open the guide dock and move through it (OK switches, Back closes) | Left / Right: move the bar's thumb (10 s steps, faster the longer you press); it jumps when you stop, or press OK. Up: hide the bar (or show it). Down: with the bar up, its Audio button; otherwise nothing |
| OK | Watch (on "next" it tells you the start time) | Play (a match with versions shows the Versions list) | Open the guide dock | Pause / play (or confirm the bar) |
| Rewind / FF | | | Back 10 s / forward 30 s | Same as Left / Right |
| Number keys | Go to that channel (1 = 體育1台, two digits for 10+) | Same | Same | Jump to that minute (6 7 = 67:00) |
| CH up / down | Previous / next channel | Same | Same | Same |
| Back | (Press Exit to leave) | 直播 LIVE | 直播 LIVE | Hides the seek bar if it's up, otherwise Replays |
| Play / Pause | | | Pause or resume | Pause or resume |
| Green (optional) | Last channel | Last channel | The channel before (also 上一台 in the dock) | Last channel |
| Yellow (optional) | Replays | 直播 LIVE | Catch-up for this channel (also 回看 in the dock; Left / Right changes day) | 直播 LIVE |
| Red (optional) | Top of the guide | Full matches row | Guide dock (handy if OK reads as a hold); Audio when the channel has more than one sound | Audio: commentary tracks and sound versions |
| Blue (optional) | ELTA's own page, only to fix a problem (also in Settings; Back returns) | Same | Same | Same |

Catch-up works on 體育1–4台 and 體育MAX1–10台 only (that's what your plan
covers). In Replays, the Catch-up row opens the channel straight into its
schedule.

My team: in Replays, go down to My team, press OK on the star card and type the
team as ELTA writes it (for example 利物浦). myELTA then searches ELTA for that
team's replays each time Replays opens.

Seeking in a replay: a bar along the bottom shows where you are, the total time and a
volt thumb. Left / Right move the thumb (each press goes further: 10 s, then 30 s, then
1 min, then 3 min). The video jumps when you stop pressing, or straight away with OK.
The bar fades a few seconds later, and stays up while paused. Up or Back hides it at once
(a move you haven't confirmed is dropped); Up shows it again.

Team crests: myELTA shows each team's crest beside its name when ELTA's own football
pages show one (its 戰績表 standings and 轉播表 schedule). It reads them once a day.
Teams ELTA shows no crest for stay text only.
In Replays the focused match's two crests also fill the background, huge and faded,
and change as you move.

Typing (sign-in, My team): press OK on a field to open the TV keyboard. While it's
open every key belongs to the keyboard. Press its Done (完成) to move to the next
field, or Back to just close it.

## Updating

To update to 3.0.7 (same steps for any version): replace `package.json`, `dist/userScript.js`, the
`build-v3/` files, `tests/` and this guide, commit, then
`git tag 3.0.7 && git push && git push origin 3.0.7`, and change the module in TizenBrew to
`gh/williamtwlincreate-dot/myElta@3.0.7`. Set it as auto-launch again afterwards
(gear > 自動啟動設定).

3.0.7 adds 登入的裝置 (signed-in devices): when ELTA's device limit is full after signing in, myELTA lists
the signed-in devices; pick one with the arrows and press OK twice to remove it with ELTA's own button (if ELTA
asks to confirm, myELTA shows its words first). The same list is in Settings. Nothing is removed without your two OKs.

3.0.6 shows both versions in Settings (the app shell and this module).

3.0.5 changes the font (Saira Condensed medium with Noto Sans TC for Chinese, nothing bold),
draws the header logo from the app icon, stacks home over away on match cards (and in the big
titles when names are long), replaces the 帳號 Account tab with 設定 Settings (account and
language: 繁體中文 or English), and adds the Audio menu on Red in the player.

3.0.4 added the giant crests background in Replays (the focused match's two crests, huge and faded at each side) and changes the replay seek bar keys: Up and Back hide the bar (Up shows it again), Down does nothing, and OK during a move jumps there at once.

3.0.3 added: the 帳號 Account tab (replaces 登入 Sign in), plus everything in 3.0.2
(replay seek bar and minute jumps, team crests).


Change files, bump `version` in `package.json`, push, tag (for example `3.0.1`),
and change the module name in TizenBrew to the new tag.

## What hasn't been tested yet

ELTA blocks video outside Taiwan, and this was built outside Taiwan, so no video
has played through myELTA yet. The screens and keys pass all the desktop tests
against stand-in pages copied from ELTA's real page structure (read while you
were signed in), but nothing has run on the TV itself. Check in this order:

1. **The guide shows channels and what's on.** If titles are missing, the
   channel names still show and OK still plays.
2. **A sports channel plays full screen with sound.** This is the one that
   matters. If it's black or says the device isn't supported, ELTA's player
   doesn't work on the TV's web engine and nothing in myELTA can change that.
3. **Replays lists leagues and matches, and one plays.** If Replays says it
   couldn't read the lists, ELTA has moved its 足球VIP or 賽事影音 links; tell
   me and I'll adjust.
4. **Yellow in the player shows catch-up**, and a 回看 programme plays.
5. **No ELTA menus or pop-ups show.** If ELTA puts a message over the video
   (for example the device limit), press Blue to read it, then Back.
