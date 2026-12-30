# What ELTA's site offers beyond live, and how the app can use it

Checked on 2026-12-30 in a cloud browser signed in to William's account (read-only, signed out afterwards).
Nothing played: every stream request from the cloud browser came back HTTP 451 (see "Playback").

## Account facts that matter for the app
- Plan: 愛爾達超值全餐 (yearly, valid to 2027-08-18, auto-renew on). Per /purchase/buy this plan
  includes 足球VIP access and "兩日賽事回看(限體育家族頻道)".
- Device limit: the account lists up to 4 signed-in devices (/member/devices_manage). A 5th sign-in
  is sent to /member/switch_device_list to remove one. The TV will take one slot.
  An older "Linux Chrome" entry (signed in 2026-11-21) may be the TV's browser; worth checking.

## Playback
- Live, catch-up and replay all use **JW Player** (container has aria-label "影片播放器").
- From the cloud browser every manifest request failed with JW error **232451** = HTTP 451
  ("unavailable for legal reasons"), i.e. a geo-block outside Taiwan. So the stream, its DRM and
  whether playback works in the TV's engine are still untested. Test on the TV in Taiwan.
- JW live controls present: 播放, 倒轉 10 秒, 直播中, **即時回看** (live rewind), 設定, 子母畫面, 全螢幕.
- userScript.js keeps working by finding the `<video>` JW creates and elevating it, as now.
  It can also call `jwplayer()` if exposed on the page (unverified), for seek/rewind.

## 1. Live channels
- Channel pages: `/channel/play/<a>/<b>`. Sports: 101/1, 105/5, 110/6, 115/92; MAX1-10:
  540/71, 541/72, 542/73, 543/81, 544/108, 545/109, 546/110, 547/111, 548/140, 549/141.
  Others: 102/3 影劇, 103/2 綜合, 108/112 日韓, 104/4 寵物, plus news/intl channels (see working notes).
- Each live page has a channel strip: every channel's name link + now + next (time, title).
  That gives the app now/next for all channels from one page.

## 2. Catch-up (回看) on the sports channels
- Only 體育1~4台 and MAX1~10台, and only **2 days back** (plan text + page note).
- On a channel page, "本日節目表" lists the day's programmes: time, title, then `回看`
  (or `LIVE` for the current one). Prev/next-day buttons change the date.
- Clicking a row's 回看 does **not** change the URL. It highlights the row and switches the player;
  the line above the strip becomes `現正播映： 【重播】 <title>`.
- App approach: open the channel page, find the schedule row by its time + title text, click it.
  Selectors must be text-based for now (class names weren't readable from here).
- Times on these pages render in the device's time zone (fine on a TV set to Taipei).

## 3. Full-match replays (VOD), the big one for football
- URL: `/sports/play/1/<series>/<video>` (same ids also at
  `/activity_area_football2026/vod/football2026/<series>/<video>`).
- Series page `/sports/play/1/<series>/<any video>` lists the whole season as plain `<a>` links:
  `M/D 聯賽 主隊 VS 客隊 第N輪(version)`. Newest first.
- Football series ids (2026-27):
  - Full matches: 2243 英超, 2304 歐冠, 2303 歐霸, 2302 歐會, 2300 德甲, 2305 義甲, 2296 法甲,
    2299 蘇超, 2151 歐國聯, 2336 蘇格蘭聯賽盃, 2301 歐青, 2293 社區盾, 991 歐洲超級盃,
    1645 德國超級盃, 2100 法國超級盃
  - Highlights: 2320 英超精華, 2323 歐冠精華, 2319 德甲精華, 2318 義甲精華, 2317 法甲精華, 2314 歐國聯精華
  - Shows: 2337 英超戰情室, 2274 英超名人堂, 2322 歐冠足球誌, 2321 歐霸戰國誌, 2313 歐國聯戰報
- One match often has several versions, as separate videos:
  (none) = main Chinese commentary, (原音) original audio, (數據視角) data view,
  (球員特寫視角) / (<player>球員特寫視角) player cam, (加長無廣告版) / (雙語加長無廣告版) / (無廣告版)
  extended or no-ads, (賽前現場直擊-原音) pre-match.
  App approach: group by date + teams, show one tile per match, pick version inside.
- The football index `/activity_area_football2026/vod/football2026` lists every series above
  with its newest 6 videos: good single fetch for a "Replays" home row.

## 4. Team search
- `GET /search/result?search_text2=<text>` (e.g. 曼城) returns every replay with that text in the
  title across competitions, newest first, as `/sports/play/1/<series>/<video>` links.
  Enables a "My team" row (e.g. every Man City match this season, all comps).

## 5. Fixtures
- `/channel/sports_program_detail`: league filter (hash #英超 #德甲 #義甲 #法甲 #蘇超 #NBA ...),
  date strip ~3 days back to ~2 weeks ahead, table 時間 | 賽事 | 內容 | 頻道 (channel as logo image).
- `/football2026` home: per-day match cards with Taipei kick-off time, round, home/away names
  and crest images, and 回看 on ones already played. Best source for crests.
- `/activity_area_football2026/battle_table/football2026`: league tables (not opened yet).

## What the app could offer (for the chosen design)
1. Live row (as now), with now/next from the channel strip.
2. "Last 2 days" catch-up row for matches on the sports channels (click-through to 回看).
3. Replays row per league (英超, 歐冠, 德甲, 義甲, 法甲 ...), one tile per match, versions inside.
4. Highlights row.
5. "My team" row from search.
6. Upcoming fixtures with crests and channel.

## Still unknown
- Whether streams play in the TV's engine (DRM/HLS) in Taiwan: test on the TV first.
- Exact CSS classes/ids (cloud tools only exposed text and roles). Text-based matching works;
  classes would make it sturdier. A quick look in the TV or a desktop DevTools session can confirm.
- How far back catch-up really reaches beyond the stated 2 days.
- Whether the TV counts as a new device (likely yes).

## Build rule from William (Dec 30): nothing hard-coded, always fresh
"There might be more matches that can be replayed." So the replay screens must discover what ELTA
offers each time, not use the series ids listed above (those are examples only).
- Find sections at run time: read the football index (`賽事影音` page, reached from the 足球VIP link
  on the homepage, since the `football2026` slug will change next season) and the `/sports/` index.
  Every heading with a `更多` link is a section: leagues, cups, highlights, shows, and any new ones.
- Read each section's list fresh when the screen opens (cache a few minutes at most), so new
  replays appear and removed ones disappear.
- Group versions of the same match by date + teams from the title; unknown versions still show.
- If a section can't be read, show the rest and a small "couldn't load" note, never an empty screen.
- Catch-up (回看) is separate: it's the channel's own re-air, 2 days back, read from each sports
  channel's schedule when opened.

## Live scores (checked Dec 30)
- ELTA itself has no scores: match cards and schedules show teams and times only. The 戰績表 page
  (/activity_area_football2026/battle_table/football2026) has league tables (W/D/L/pts) for
  英超, 德甲, 義甲, 法甲, 歐冠 as plain text, stamped with a last-update time, not live.
- Outside sources a module could call:
  - ESPN's undocumented scoreboard feed (site.api.espn.com/apis/site/v2/sports/soccer/<league>/scoreboard):
    no key, near-live, but unofficial and can change or stop without notice.
  - API-Football (api-sports.io): official, live scores, free plan 100 requests/day; free plans are
    "limited in terms of available seasons" (may exclude the current season); paid plans for more.
  - football-data.org: free plan 10 req/min, ~12 competitions, but scores are delayed. Not live.
- Practical notes: ELTA uses Chinese team names, the feeds use English, so match by league +
  kick-off time, or keep a small name map. A key should be typed in on the TV and kept in the
  TV's local storage, never put in the public repo. Browser calls from ELTA's page need the feed
  to allow cross-site requests; if not, TizenBrew's service file (Node on the TV) can fetch instead.
  - FotMob (William's suggestion): www.fotmob.com/api/matches?date=YYYYMMDD works without a key,
    but it's unversioned and FotMob's terms (fotmob.com/tos.txt) forbid "automatic services" and
    "systematic, regular, or bulk retrieval of data" without written consent. Not used.
  - ESPN's terms weren't checked; treat that feed as unofficial too.
  - Recommendation: API-Football is the only option checked that clearly permits this use.

## Team crests (3.0.2)

- Source: ELTA's own pages. The 足球VIP page's schedule cards and its 戰績表 (standings,
  tabs 義甲 / 英超 / 德甲 / 法甲 / UEFA歐冠) and 轉播表 pages put a crest image beside each
  team name. myELTA reads those pages once a day on the TV and keeps "team name -> image
  address". No crest files are stored in the repo and no outside source is used.
- Coverage: the teams ELTA shows crests for. The standings cover 義甲, 英超, 德甲, 法甲
  and the 歐冠 league phase if ELTA's page includes every tab's table in its HTML (only the
  義甲 tab was confirmed from here); the schedule adds the teams playing that week
  (蘇超, 歐霸, 歐會 etc.). Anything else stays text only.
- Names match because the guide and replay titles use ELTA's own Chinese team names.
