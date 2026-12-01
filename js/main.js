// いつか、スポットライトの下で。(旧名: バスケ人生スロット): 画面と演出(計算は engine.js)
import * as E from "./engine.js";
import { Sound } from "./sound.js";
import { createFx } from "./fx.js";
import { createStore } from "./museum-store.js";
import { makeRecord, newId, BODY_OF } from "./museum-record.js";
import { renderCardPNG, RANK_FRAME } from "./share-card.js";
import { createMuseumUI } from "./museum-ui.js";
import { checkTrophies } from "./museum-trophy.js";
import { makePlay, sendPlay, deviceId } from "./telemetry.js";

const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmt = n => Math.round(n).toLocaleString("ja-JP");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const IS_LOCAL = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) || location.protocol === "file:";
const QS = new URLSearchParams(location.search);
const AUTO = IS_LOCAL && QS.has("auto");   // 確認用の自動プレイ(遊んだ回数・ミュージアムには数えない)

const store = {
  get(k, d) { try { const v = localStorage.getItem("bs_" + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem("bs_" + k, JSON.stringify(v)); } catch { /* 保存できなくても遊べる */ } },
};
const fx = createFx($("fx"));
const museum = createStore();
const museumUI = createMuseumUI({ store: museum, show: id => show(id), modal: o => modal(o), toast: t => toast(t), onPlay: () => { refreshTitle(); show("title"); } });
const TIER_COL = ["var(--t0)", "var(--t1)", "var(--t2)", "var(--t3)", "var(--t4)", "var(--t5)", "#fff"];

let L = null;
const U = { busy: false, skip: false, pos: store.get("pos", "PG"), name: store.get("name", "") };

/* ---------- 画面の切り替え ---------- */
function show(id) { if (id === "title") { document.body.classList.remove("pro"); delete document.body.dataset.stage; } for (const s of document.querySelectorAll(".screen")) s.classList.toggle("on", s.id === id); scrollTo(0, 0); }
let toastT = 0;
function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 1800); }
const wait = ms => sleep(U.skip ? Math.min(ms, 30) : ms);

/* ---------- タイトル ---------- */
function buildTitle() {
  const box = $("posPick");
  box.innerHTML = E.POS_KEYS.map(k => `<button class="pos-btn" type="button" role="radio" data-k="${k}" aria-checked="${k === U.pos}">${k}<small>${E.POS[k].short}</small></button>`).join("");
  box.onclick = e => { const b = e.target.closest(".pos-btn"); if (!b) return; U.pos = b.dataset.k; Sound.pick(); refreshTitle(); };
  $("nameIn").value = U.name;
  refreshTitle();
}
const POS_TXT = {
  PG: "司令塔。パスとドリブルが大事。身長の不利が小さい。",
  SG: "点取り屋。シュートがすべて。",
  SF: "万能型。何でもこなすほど評価が上がる。",
  PF: "ゴール下の柱。リバウンドと体の強さ。",
  C: "大黒柱。リバウンドと守備。身長が伸びるかが運命の分かれ目。",
};
function refreshTitle() {
  for (const b of document.querySelectorAll(".pos-btn")) b.setAttribute("aria-checked", b.dataset.k === U.pos);
  $("posDesc").textContent = `${E.POS[U.pos].name}: ${POS_TXT[U.pos]}`;
  const plays = store.get("plays", 0), best = store.get("best", null);
  $("startSub").textContent = `${plays + 1}回目の人生`;
  const mc = museum.load().players.length;
  $("museumSub").textContent = mc ? `レジェンドミュージアム ／ ${fmt(mc)}人の選手` : "レジェンドミュージアム ／ 育てた選手を飾る殿堂";
  $("record").innerHTML = plays ? `これまで ${fmt(plays)}回の人生${best ? ` ／ 最高: <b>${esc(best)}</b>` : ""}` : "";
}

/* ---------- ゲーム開始 ---------- */
function start() {
  Sound.unlock(); Sound.dribble();
  U.name = $("nameIn").value.trim(); store.set("name", U.name); store.set("pos", U.pos);
  const seed = IS_LOCAL && QS.has("seed") ? Number(QS.get("seed")) : undefined;
  L = E.newLife({ pos: U.pos, name: U.name, seed });
  L.mid = newId();   // ミュージアムの重複登録を防ぐための、この人生だけの ID
  $("feed").innerHTML = "";
  $("game").classList.remove("zone");
  document.body.classList.remove("pro");
  buildReels(); buildTrack();
  $("reels").hidden = false; $("proBoard").hidden = true;
  render();
  addFeed("", `${L.name}(${L.pos})のバスケ人生が始まった。素質: ${["早熟", "普通", "晩成"][L.gtype]}タイプ`);
  show("game");
  if (L.genius) {
    addFeed("", `${GENIUS_TXT}。毎年すべての能力が人より +${E.GENIUS_ADD} 多く伸びる`, "zone");
    Sound.jackpot(); fx.burst(160, ["#ffcf5a", "#fff0aa", "#ffffff"], true);
    cutin("genius", "天才 誕生！", 1900);
  }
}
const GENIUS_TXT = `★天才だ！(${Math.round(1 / E.GENIUS_P)}人に1人)`;

function buildReels() {
  $("reels").innerHTML = E.ABIL.map(([, nm], i) => `
    <div class="reel ${i === L.good ? "good" : ""}" data-i="${i}">
      <div class="reel-head"><img class="ab-ic" src="assets/ab-${E.ABIL[i][0]}.png" width="20" height="20" alt=""><span class="ab">${nm}</span></div>
      <div class="win"><div class="strip"><div class="cell q">?</div></div></div>
      <div class="reel-foot"><span class="gr"></span><div class="bar"><i></i></div><span class="val"></span></div>
    </div>`).join("");
}
function buildTrack() {
  const items = E.YEARS.map((_, i) => `<li class="${i === 6 || i === 9 || i === 12 ? "gap" : ""}" title="${E.YEARS[i]}"></li>`).join("") + `<li class="pro gap" title="プロ"></li>`;
  $("track").innerHTML = items;
}

/* ---------- 表示の更新 ---------- */
function render() {
  const pro = L.phase === "pro" || (L.phase === "done" && L.pro);
  const yi = Math.min(L.year, 15);
  document.body.dataset.stage = pro ? (L.pro.league >= 5 ? "nba" : "pro") : yi < 6 ? "mini" : yi < 9 ? "jh" : yi < 12 ? "hs" : "uni";
  $("yearLabel").textContent = pro ? `${L.pro.age + (L.phase === "pro" ? 1 : 0)}歳` : L.phase === "done" ? "おわり" : E.YEARS[yi];
  $("envLabel").textContent = pro ? E.LEAGUES[L.pro.league].name : E.ENV[L.env].label;
  const role = pro ? null : L.role;
  const chip = $("roleChip"); chip.hidden = !role; chip.textContent = role || ""; chip.className = "chip" + (role === "エース" ? " ace" : role === "ベンチ外" ? " out" : "");
  setPlayer();
  // 学年の目盛り
  const lis = $("track").children;
  for (let i = 0; i < lis.length; i++) {
    const isPro = i === lis.length - 1;
    lis[i].classList.toggle("done", isPro ? L.phase === "done" && !!L.pro : i < L.year);
    lis[i].classList.toggle("now", isPro ? L.phase === "pro" : i === L.year && L.phase !== "done" && L.phase !== "pro");
  }
  // 数字
  const z = pro ? L.pro.pz : L.z;
  $("ovr").textContent = Math.round(pro ? E.scoreOfZ(15, z) : E.scoreOf(L));
  $("height").textContent = (Math.round(L.height * 10) / 10).toFixed(1);
  $("rank").textContent = L.year === 0 && !pro ? "-" : fmt(E.rankOfZ(z));
  if (!pro) for (const el of document.querySelectorAll(".reel")) {
    const i = +el.dataset.i, v = L.vals[i];
    el.querySelector(".val").textContent = v;
    const g = el.querySelector(".gr"); g.textContent = E.gradeOf(v); g.style.color = gradeCol(v);
    el.querySelector(".bar i").style.width = v + "%";
  }
  // ボタン
  const sm = $("spinMain"), ss = $("spinSub");
  if (L.phase === "pro") { sm.textContent = "シーズン開始"; ss.textContent = `${L.pro.age + 1}歳のシーズンへ`; }
  else if (L.phase === "done") { sm.textContent = "結果を見る"; ss.textContent = "あなたのバスケ人生"; }
  else { sm.textContent = "シュート！"; ss.textContent = `${E.YEARS[yi]}の1年をすすめる`; }
}
// 主人公: 年代で絵を変え、大きさはその人生の身長で伸ばす
function setPlayer() {
  const yi = L.phase === "pro" || L.pro ? 99 : L.year;
  const stage = yi < 6 ? "kid" : yi < 12 ? "teen" : "adult";
  const nominal = { kid: 128, teen: 168, adult: 180 }[stage];
  const img = $("playerImg");
  const src = `assets/player-${stage}-${BODY_OF[L.pos]}.png`;
  if (!img.src.endsWith(src)) img.src = src;
  img.classList.toggle("genius", !!L.genius);
  const k = Math.max(0.82, Math.min(1.2, L.height / nominal));
  img.style.setProperty("--ph", Math.round(80 * k) + "px");
}
function gradeCol(v) { return v >= 90 ? "#e0329b" : v >= 80 ? "#9b3fd9" : v >= 70 ? "#e8402e" : v >= 60 ? "#f08018" : v >= 50 ? "#c99a00" : v >= 40 ? "#2b9a46" : v >= 20 ? "#3a8fd0" : "#8b93a3"; }

function addFeed(y, text, cls = "") {
  const li = document.createElement("li"); if (cls) li.className = cls;
  li.innerHTML = `${y ? `<span class="y">${esc(y)}</span>` : ""}<span>${esc(text)}</span>`;
  $("feed").prepend(li);
}

/* ---------- 1年ぶんの演出 ---------- */
async function animYear(r) {
  $("yearLabel").textContent = r.label;
  $("game").classList.toggle("zone", r.zone);
  if (r.zone) { Sound.zone(); await cutin("zone", "ZONE 突入！", 1300); }
  const reels = [...document.querySelectorAll(".reel")];
  const CH = reels[0].querySelector(".win").offsetHeight || 62;
  const runs = reels.map((el, k) => {
    const rr = r.reels[k];
    el.classList.remove("hit", "t0", "t1", "t2", "t3", "t4", "t5", "t6");
    const strip = el.querySelector(".strip");
    const fake = Array.from({ length: 14 }, () => `<div class="cell">+${[0, 1, 2, 3, 4, 6, 9][Math.floor(Math.random() * 7)]}</div>`).join("");
    strip.innerHTML = fake + `<div class="cell">+${rr.add}</div>`;
    strip.style.transition = "none"; strip.style.transform = "translateY(0)"; void strip.offsetWidth;
    const dur = U.skip ? 60 : 650 + k * 170;
    strip.style.transition = `transform ${dur}ms cubic-bezier(.15,.7,.2,1)`;
    strip.style.transform = `translateY(${-14 * CH}px)`;
    return sleep(dur).then(() => {
      el.style.setProperty("--c", TIER_COL[rr.tier]);
      el.classList.add("hit", "t" + Math.min(6, rr.tier));
      if (!U.skip) Sound.reel(Math.min(6, rr.tier), k);
      const v = el.querySelector(".val"), g = el.querySelector(".gr");
      v.textContent = rr.val; g.textContent = E.gradeOf(rr.val); g.style.color = gradeCol(rr.val);
      el.querySelector(".bar i").style.width = rr.val + "%";
    });
  });
  // 回っている間のカチカチ
  let ticking = true; (async () => { while (ticking && !U.skip) { Sound.tick(); await sleep(70); } })();
  await Promise.all(runs); ticking = false;
  // 身長と順位
  if (r.dh > 0.05) { const p = $("dh"); p.textContent = `+${r.dh.toFixed(1)}`; p.classList.add("on"); setTimeout(() => p.classList.remove("on"), 1600); }
  { const p = $("playerImg"); p.classList.remove("hop"); void p.offsetWidth; p.classList.add("hop"); setPlayer(); }
  await countTo($("ovr"), Math.round(r.score));
  $("height").textContent = r.height.toFixed(1);
  $("rank").textContent = fmt(r.rank);
  if (r.zone) addFeed(r.label, "ゾーンの1年。全部の能力が大きく伸びた", "zone");
  if (r.tour) {
    const big = r.tour.lv >= (r.tour.kind === "mini" ? 8 : 6);
    addFeed(r.label, `${r.role ? `【${r.role}】` : ""}${r.tour.label}`, big ? "big" : "");
    if (big) { Sound.fanfare(); fx.burst(60); }
  }
  const best = Math.max(...r.reels.map(x => x.tier));
  if (best >= 6 && !r.zone) Sound.jackpot();
  if (best >= 6 && !r.zone) toast("超大当たり！ +" + Math.max(...r.reels.map(x => x.add)));
}
async function countTo(el, to) {
  const from = Number(el.textContent) || 0; if (U.skip || from === to) { el.textContent = to; return; }
  const n = 12; for (let i = 1; i <= n; i++) { el.textContent = Math.round(from + (to - from) * i / n); if (to > from) Sound.count(i / n); await sleep(22); }
}

/* ---------- プロのシーズン ---------- */
function showProBoard() {
  $("reels").hidden = true; $("proBoard").hidden = false; $("game").classList.remove("zone");
  document.body.classList.add("pro");
  const P = L.pro, lg = E.LEAGUES[P.league];
  const b = $("leagueBadge"); b.textContent = lg.short; b.className = "league l" + P.league;
  document.body.dataset.stage = P.league >= 5 ? "nba" : "pro";
  $("teamName").textContent = P.team;
  $("proMeta").textContent = `${lg.name} ／ プロ${P.seasons.length + 1}年目`;
}
async function rollNum(el, to, ms) {
  if (U.skip) { el.textContent = to.toFixed(1); return; }
  const end = performance.now() + ms;
  while (performance.now() < end) { el.textContent = (Math.random() * 30).toFixed(1); Sound.tick(); await sleep(60); }
  el.textContent = to.toFixed(1); Sound.stop(to >= 15 ? 5 : to >= 8 ? 3 : 1);
}
async function animSeason(r) {
  const s = r.s;
  const lg = E.LEAGUES[s.league];
  $("yearLabel").textContent = `${s.age}歳`;
  $("leagueBadge").textContent = lg.short; $("leagueBadge").className = "league l" + s.league;
  $("teamName").textContent = s.team;
  $("proMeta").textContent = `${lg.name} ／ プロ${L.pro.seasons.length}年目 ／ ${s.games}試合`;
  $("proRole").textContent = s.role;
  await Promise.all([rollNum($("pPts"), s.pts, 700), rollNum($("pAst"), s.ast, 950), rollNum($("pReb"), s.reb, 1200)]);
  $("proPay").textContent = `年俸 ${yen(s.pay)}`;
  addFeed(`${s.age}歳`, `${lg.name}「${s.team}」${s.role}  ${s.pts}点 ${s.ast}A ${s.reb}R`);
}
const yen = man => man >= 10000 ? `${(man / 10000).toFixed(man >= 100000 ? 0 : 1)}億円` : `${fmt(man)}万円`;

/* ---------- お知らせ・選択 ---------- */
function modal({ kicker = "", title, text = "", options }) {
  return new Promise(res => {
    $("mKicker").textContent = kicker; $("mTitle").textContent = title; $("mText").textContent = text;
    const box = $("mOpts");
    box.innerHTML = options.map(o => `<button class="m-opt ${o.ok ? "ok" : ""}" type="button" data-k="${esc(o.key)}"><b>${esc(o.label)}</b>${o.desc ? `<small>${esc(o.desc)}</small>` : ""}</button>`).join("");
    $("modal").hidden = false;
    box.onclick = e => { const b = e.target.closest(".m-opt"); if (!b) return; Sound.pick(); $("modal").hidden = true; box.onclick = null; res(b.dataset.k); };
  });
}
// 大きな出来事のカットイン。少し待つか、タップで閉じる
function cutin(key, text, ms = 1600) {
  return new Promise(res => {
    const el = $("cutin"); let done = false;
    $("cutImg").src = `assets/cut-${key}.png`; $("cutText").textContent = text;
    el.className = "cutin " + key; el.hidden = false; Sound.whoosh();
    const close = () => { if (done) return; done = true; el.classList.add("out"); setTimeout(() => { el.hidden = true; el.onclick = null; res(); }, 250); };
    el.onclick = close; setTimeout(close, ms);
  });
}
const announce = (title, text, kicker = "") => modal({ kicker, title, text, options: [{ key: "ok", label: "OK", ok: true }] });

async function handleEvents(events, y) {
  for (const ev of events || []) {
    if (ev.t === "pro") { Sound.jackpot(); fx.burst(140, undefined, true); await cutin("pro", "プロ契約！"); await announce("プロ契約！", ev.text, `${L.pro.age}歳`); showProBoard(); }
    else if (ev.t === "nba") { Sound.jackpot(); fx.burst(200, ["#1d428a", "#c8102e", "#ffffff", "#ffcf5a"], true); await cutin("nba", "NBA 本契約"); await announce("NBA 本契約", "世界最高峰のリーグで、正式にロスター入りした。", `${L.pro.age}歳`); }
    else if (ev.t === "jpn") { Sound.fanfare(); fx.burst(120, ["#ffffff", "#bc002d"]); if (!L.cutJpn) { L.cutJpn = true; await cutin("japan", "日本代表に選出！"); } addFeed(y, ev.text, "big"); }
    else if (ev.t === "award") { addFeed(y, ev.text, "big"); fx.burst(60); }
    else if (ev.t === "mvp") { Sound.fanfare(); fx.burst(150, ["#ffcf5a", "#fff0aa", "#ffffff"], true); toast("シーズンMVP！"); addFeed(y, ev.text, "big"); }
    else if (ev.t === "ring") { Sound.jackpot(); fx.burst(220, ["#1d428a", "#c8102e", "#ffcf5a", "#ffffff"], true); await cutin("nba", "NBA 優勝！"); addFeed(y, ev.text, "big"); }
    else if (ev.t === "retire") { Sound.buzzer(); await cutin("retire", "引退", 1900); addFeed(y, ev.text, "big"); }
    else addFeed(y, ev.text, ev.t === "move" ? "big" : "");
  }
}

async function handlePending() {
  while (L.pending) {
    const p = L.pending;
    const key = await modal({ kicker: p.id === "move" ? `${L.pro.age}歳のオフ` : E.YEARS[Math.min(L.year - 1, 15)] + "の終わり", title: p.title, text: p.text, options: p.options });
    const out = E.choose(L, key);
    const y = L.pro ? `${L.pro.age}歳` : E.YEARS[Math.min(L.year - 1, 15)];
    addFeed(y, `→ ${out.label}`);
    await handleEvents(out.events, y);
    if (L.phase === "pro" && $("proBoard").hidden) showProBoard();
    if (p.id === "move" && out.key !== "stay") { showProBoard(); toast(`${E.LEAGUES[L.pro.league].name}へ`); }
  }
}

/* ---------- 回す ---------- */
async function onSpin() {
  if (U.busy) { U.skip = true; return; }
  if (!L) return;
  if (L.phase === "done") { showResult(); return; }
  if (L.pending) { await handlePending(); render(); return; }
  U.busy = true; U.skip = false; $("spinBtn").classList.add("busy");
  Sound.unlock(); Sound.swish();
  try {
    const r = E.spin(L);
    if (r.kind === "year") { await animYear(r); await handleEvents(r.events, r.label); }
    else { await animSeason(r); await handleEvents(r.events, `${r.s.age}歳`); }
  } finally { U.busy = false; U.skip = false; $("spinBtn").classList.remove("busy"); }
  await handlePending();
  render();
  if (L.phase === "done") { await sleep(500); showResult(); }
}

/* ---------- 結果 ---------- */
const PATH_LABEL = { u15: "Bユース U15", jhElite: "強豪中学", jhLocal: "地元の中学", prep: "アメリカのプレップスクール", u18: "Bユース U18", hsElite: "強豪私立高校", hsLocal: "公立高校", uniTop: "関東1部の強豪大学", uniMid: "中堅大学", uniLocal: "地方大学", ncaa: "NCAA 1部の大学", corp: "社会人チーム", quit: "引退", pro: "高卒でプロ入り", early: "大学を中退してプロ入り" };
function showResult() {
  const S = E.summary(L);
  const first = !L.saved; L.saved = true;   // 結果画面を開き直しても数えない・登録しない
  if (first && !AUTO) {
    const plays = store.get("plays", 0) + 1; store.set("plays", plays);
    const bestTier = store.get("bestTier", -1);
    if (S.tier >= bestTier) { store.set("bestTier", S.tier); store.set("best", S.title); }
  }
  const rec = makeRecord(L);
  const D = cardData(S, rec);
  const grid3 = a => `<div class="c-grid">${a.map(([v, k]) => `<div><b>${esc(v)}</b><small>${esc(k)}</small></div>`).join("")}</div>`;
  $("card").className = `card t${S.tier} rk-${rec.rank.toLowerCase()}`;
  $("card").style.borderImageSource = `url("assets/${RANK_FRAME[rec.rank]}.png")`;
  $("card").innerHTML = `
    <div class="c-top"><img src="assets/logo.webp" width="1200" height="412" alt="いつか、スポットライトの下で。"><span>${D.life}回目の人生</span></div>
    <div class="c-head">
      <img class="c-badge" src="assets/badge-${esc(D.badge)}.png" width="256" height="296" alt="">
      <div class="c-head-t">
        <div class="c-k">BASKETBALL LIFE RESULT</div>
        <h2 class="c-title">${esc(S.title)}</h2>
        <p class="c-sub">${esc(S.sub)}</p>
      </div>
      <div class="c-rank"><small>RANK</small><b>${rec.rank}</b></div>
    </div>
    <div class="c-who"><b>${esc(L.name)}</b><span>${esc(D.info)}${L.genius ? ` ／ <i class="c-genius">天才</i>` : ""}</span></div>
    <div class="c-score"><div class="c-ovr"><small>総合</small><b>${D.ovr}</b></div><div class="c-rare"><div class="n">${esc(D.rareMain)}</div><small>${esc(D.rareSub)}</small></div></div>
    <div class="c-mid">${radarSvg(D.abil)}<div class="c-abil">${D.abil.map(([nm, v, gr]) => `<span>${nm}<b>${gr} ${v}</b><i style="--v:${v}"></i></span>`).join("")}</div></div>
    ${grid3(D.grid)}${D.grid2 ? grid3(D.grid2) : ""}
    <ol class="c-path">${D.path.map(([k, t]) => `<li><small>${esc(k)}</small>${esc(t)}</li>`).join("")}</ol>`;
  show("result");
  if (first && !AUTO) saveToMuseum(rec);   // 確認用の自動プレイはミュージアムに入れない
  // シェア・保存用の画像を先に作っておく
  U.png = null; U.cardData = D;
  renderCardPNG(D).then(b => { if (U.cardData === D) U.png = b; }).catch(e => console.warn("結果の画像を作れませんでした", e));
  if (S.tier >= 5) { Sound.jackpot(); fx.burst(160, undefined, true); }
  else if (S.tier >= 3) { Sound.fanfare(); fx.burst(80); }
  else Sound.trophy();
  U.result = S;
}
// ミュージアムへの自動登録(1つの人生につき1回)
function saveToMuseum(rec) {
  // 遊んだ結果を記録する(名前は送らない)。手元のパソコンでは ?fb を付けたときだけ送る
  if (!IS_LOCAL || QS.has("fb")) sendPlay(makePlay(L, rec, { did: deviceId(), plays: store.get("plays", 0) }));
  const res = museum.add(rec);
  const btn = $("toMuseumBtn"); btn.hidden = false; btn.dataset.id = rec.id;
  if (res.added) {
    $("toMuseumSub").textContent = `${rec.rank} ランクとして登録しました(${fmt(res.museum.players.length)}人目)`;
    setTimeout(() => toast("ミュージアムに登録しました"), 900);
    let got = [];
    museum.update(m => { got = checkTrophies(m, [rec]); });
    if (got.length) { $("toMuseumSub").textContent += ` ／ 実績 ${got.length}個 解除`; showTrophies(got); }
    if (res.museum.players.length % 10 === 0) setTimeout(() => toast("記録が増えてきました。歴代記録の画面からバックアップできます"), 1800 + got.length * 2500);
    if (res.museum.players.length === 1) navigator.storage?.persist?.().catch(() => {});   // 対応ブラウザでは「消さないで」と頼む
  } else if (res.reason === "dup") {
    $("toMuseumSub").textContent = "この選手は登録済みです";
  } else {
    $("toMuseumSub").textContent = "記録を保存できませんでした";
    toast("ミュージアムに保存できませんでした");
  }
}
// 取った実績を1つずつ上から出す
async function showTrophies(list) {
  await sleep(1500);
  const el = $("trophyPop");
  for (const t of list) {
    $("tpImg").src = `assets/${t.img}.png`; $("tpName").textContent = t.name;
    el.classList.add("on"); Sound.trophy();
    await sleep(2100);
    el.classList.remove("on");
    await sleep(400);
  }
}
// 結果カードに描く中身(画面のカードと画像で同じものを使う)
function cardData(S, rec) {
  const known = S.perCohort != null && S.perCohort > 0;
  const rareMain = known ? (S.perCohort >= 1 ? `3万人中 約${fmt(S.perCohort)}人` : `${fmt(1 / S.rate)}人に1人`) : `高校での順位 ${S.hsRank ? fmt(S.hsRank) + "位" : "-"}`;
  const rareSub = known ? (S.perCohort >= 1 ? `${fmt(1 / S.rate)}人に1人の人生` : "同学年に1人いるかどうかの人生") : "同学年 30,000人中";
  const path = [["小学生", "地元のミニバス"]];
  const jh = L.path.find(k => ["u15", "jhElite", "jhLocal"].includes(k)), hs = L.path.find(k => ["prep", "u18", "hsElite", "hsLocal"].includes(k)), af = L.path.find(k => ["uniTop", "uniMid", "uniLocal", "ncaa", "corp", "quit", "pro"].includes(k));
  if (jh) path.push(["中学", PATH_LABEL[jh]]);
  if (hs) path.push(["高校", PATH_LABEL[hs] + (S.hsRank ? `(同学年 ${fmt(S.hsRank)}位)` : "")]);
  if (af && af !== "quit") path.push(["18歳", PATH_LABEL[af]]);
  if (L.path.includes("early")) path.push(["大学", "中退してプロへ"]);
  if (L.pro) for (const m of L.pro.moves) path.push([`${m.age}歳`, `${E.LEAGUES[m.league].name}「${m.team}」`]);
  if (L.pro) { const last = L.pro.seasons[L.pro.seasons.length - 1]; if (last) path.push([`${last.age}歳`, "引退"]); }
  else if (L.outcome === "hs") path.push(["18歳", "高校で引退"]);
  else if (L.outcome === "uni") path.push(["22歳", "大学で引退"]);
  if (S.epilogue) path.push(["その後", S.epilogue]);
  const pro = L.pro && S.career;
  return {
    rank: rec.rank, life: Math.max(1, store.get("plays", 0)), title: S.title, sub: S.sub, badge: S.key || "hs",
    name: L.name, info: `${E.POS[L.pos].name} ／ ${S.height}cm ／ ${["早熟", "普通", "晩成"][L.gtype]}`, genius: !!L.genius,
    ovr: rec.ovr, rareMain, rareSub,
    abil: E.ABIL.map(([, nm], i) => [nm, L.vals[i], E.gradeOf(L.vals[i])]),
    grid: pro ? [[String(S.seasons), "プロ年数"], [String(S.career.pts), "通算 平均得点"], [yen(S.earn), "生涯年俸"]]
              : [[String(S.height), "身長 cm"], [String(Math.round(E.scoreOf(L))), "最終 総合"], [tourBestLabel(), "最高成績"]],
    grid2: pro ? [[fmt(S.career.g), "出場試合"], [String(S.career.ast), "平均アシスト"], S.jpn ? [S.jpn + "回", "日本代表"] : [String(S.career.reb), "平均リバウンド"]] : null,
    path, url: "n0tya.github.io/spotlight",
  };
}
// 能力のレーダー(6角形)。角の名前は短くする
const RADAR_LABEL = ["シュート", "ドリブル", "パス", "守備", "リバウンド", "身体"];
function radarSvg(abil) {
  const n = abil.length, c = 60, R = 40;
  const xy = (i, r) => [c + r * Math.sin(i / n * Math.PI * 2), c - r * Math.cos(i / n * Math.PI * 2)];
  const pts = (f) => abil.map((a, i) => xy(i, f(a)).map(v => v.toFixed(1)).join(",")).join(" ");
  return `<svg class="c-radar" viewBox="0 0 120 120" aria-hidden="true">${[1, 0.66, 0.33].map(k => `<polygon points="${pts(() => R * k)}" fill="none" stroke="rgba(255,255,255,.18)"/>`).join("")}<polygon points="${pts(([, v]) => R * Math.max(0.06, v / 99))}" fill="rgba(255,150,60,.45)" stroke="#ff9a3d" stroke-width="2" stroke-linejoin="round"/>${abil.map(([nm], i) => { const [x, y] = xy(i, R + 11); return `<text x="${x.toFixed(1)}" y="${(y + 3).toFixed(1)}" text-anchor="middle">${RADAR_LABEL[i]}</text>`; }).join("")}</svg>`;
}
function tourBestLabel() {
  const b = L.tourBest; const hs = b.hs;
  if (b.uni >= 3) return b.uni >= 8 ? "大学日本一" : "大学選手権";
  if (hs >= 4) return hs >= 9 ? "全国優勝" : hs >= 7 ? "全国4強" : "全国出場";
  return hs >= 1 ? "県大会" : "-";
}
function shareText() {
  const S = U.result; if (!S) return "";
  const r = S.rate ? (S.perCohort >= 1 ? `同学年3万人中 約${fmt(S.perCohort)}人の人生` : `${fmt(1 / S.rate)}人に1人の人生`) : `高校では同学年${S.hsRank ? fmt(S.hsRank) : "-"}位`;
  return `【いつか、スポットライトの下で。】\n${L.name}(${L.pos}・${S.height}cm${L.genius ? "・天才" : ""})の結末は「${S.title}」\n${r}\n#いつかスポットライトの下で`;
}
const pageUrl = () => location.origin + location.pathname;

/* ---------- ボタン ---------- */
$("startBtn").onclick = start;
$("spinBtn").onclick = onSpin;
$("againBtn").onclick = () => { $("nameIn").value = U.name; refreshTitle(); show("title"); scrollTo(0, 0); };
$("backBtn").onclick = async () => {
  if (L && L.phase !== "done") { const k = await modal({ title: "最初の画面に戻る？", text: "この人生は記録されずに終わります。", options: [{ key: "y", label: "戻る" }, { key: "n", label: "続ける", ok: true }] }); if (k !== "y") return; }
  refreshTitle(); show("title");
};
$("museumBtn").onclick = () => { Sound.pick(); museumUI.open(); };
$("toMuseumBtn").onclick = () => { Sound.pick(); museumUI.open({ fresh: $("toMuseumBtn").dataset.id }); };
$("muBack").onclick = () => { museumUI.closeDetail(); refreshTitle(); show("title"); };
$("muteBtn").onclick = () => { const m = Sound.toggle(); $("muteBtn").classList.toggle("off", m); };
$("muteBtn").classList.toggle("off", Sound.muted);
// シェア: スマホなど画像を渡せるところでは画像つきで。できないときは文だけで X を開く
$("shareBtn").onclick = async () => {
  const file = U.png && new File([U.png], "spotlight-result.png", { type: "image/png" });
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], text: `${shareText()}\n${pageUrl()}` }); } catch { /* 取り消したときは何もしない */ }
    return;
  }
  open(`https://x.com/intent/post?text=${encodeURIComponent(shareText())}&url=${encodeURIComponent(pageUrl())}`, "_blank", "noopener");
};
// 画像を保存
$("saveBtn").onclick = () => {
  if (!U.png) { toast("画像を作っています。少し待ってからもう一度押してください"); return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(U.png); a.download = "spotlight-result.png";
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast("画像を保存しました");
};
$("copyBtn").onclick = async () => { try { await navigator.clipboard.writeText(shareText() + "\n" + pageUrl()); toast("コピーしました"); } catch { toast("コピーできませんでした"); } };
document.addEventListener("keydown", e => { if ((e.key === " " || e.key === "Enter") && $("game").classList.contains("on") && $("modal").hidden && document.activeElement === document.body) { e.preventDefault(); onSpin(); } });

buildTitle();
// 背景を先に読み込んでおき、年代が変わった瞬間に絵が消えないようにする
addEventListener("load", () => { for (const f of ["mini", "jh", "hs", "b", "nba"]) new Image().src = `assets/bg-${f}.webp`; for (const c of ["zone", "pro", "japan", "nba", "retire", "genius"]) new Image().src = `assets/cut-${c}.png`; });
// 確認用: ?auto を付けると最後まで自動で進める(手元のパソコンのときだけ)
if (AUTO) { start(); E.autoplay(L); render(); showResult(); }
