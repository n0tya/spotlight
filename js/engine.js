// いつか、スポットライトの下で。(旧名: バスケ人生スロット): 画面を持たない計算部分
// 乱数はすべて L.rng() を使う。DOM は使わないので Node でも動く(tools/calibrate.mjs が使う)。
// 境目の値(TH)と順位表(Q)・結末の出現率(OUTCOME)は tables.js にあり、calibrate.mjs が書き出す。
import { TABLES as T0 } from "./tables.js";

let TABLES = T0;
export function setTables(t) { TABLES = t; }
export function getTables() { return TABLES; }

/* ---------- 決まりごと ---------- */
export const COHORT = 30000;   // 同学年の高校男子バスケ部員(全国高体連の登録者数から推計)
export const ABIL = [["shoot", "シュート"], ["handle", "ドリブル"], ["pass", "パス"], ["defense", "ディフェンス"], ["rebound", "リバウンド"], ["athletic", "身体能力"]];
export const POS = {
  PG: { hk: 0.3, name: "ポイントガード", short: "司令塔", w: [0.25, 0.30, 0.30, 0.10, 0.00, 0.05], ideal: 177 },
  SG: { hk: 0.3, name: "シューティングガード", short: "点取り屋", w: [0.40, 0.20, 0.10, 0.15, 0.00, 0.15], ideal: 183 },
  SF: { hk: 0.33, name: "スモールフォワード", short: "万能型", w: [0.25, 0.15, 0.10, 0.20, 0.10, 0.20], ideal: 189 },
  PF: { hk: 0.37, name: "パワーフォワード", short: "ゴール下", w: [0.15, 0.05, 0.10, 0.20, 0.30, 0.20], ideal: 194 },
  C: { hk: 0.42, name: "センター", short: "大黒柱", w: [0.10, 0.00, 0.10, 0.25, 0.35, 0.20], ideal: 200 },
};
export const POS_KEYS = Object.keys(POS);
export const YEARS = ["小学1年", "小学2年", "小学3年", "小学4年", "小学5年", "小学6年", "中学1年", "中学2年", "中学3年", "高校1年", "高校2年", "高校3年", "大学1年", "大学2年", "大学3年", "大学4年"];
export const GRADES = [[90, "S"], [80, "A"], [70, "B"], [60, "C"], [50, "D"], [40, "E"], [20, "F"], [0, "G"]];
export const gradeOf = v => GRADES.find(g => v >= g[0])[1];
export const TYPES = ["早熟", "普通", "晩成"];

export const ENV = {
  mini: { label: "地元のミニバス", m: 1.0, base: 0, starter: -9 },
  jhLocal: { label: "地元の中学 バスケ部", m: 1.0, base: 0, starter: 0.4 },
  jhElite: { label: "強豪中学", m: 1.10, base: 1.3, starter: 1.5 },
  u15: { label: "Bユース U15", m: 1.14, base: 1.0, starter: 1.9 },
  hsLocal: { label: "公立高校 バスケ部", m: 1.0, base: 0, starter: 0.6 },
  hsElite: { label: "強豪私立高校", m: 1.12, base: 1.9, starter: 2.0 },
  u18: { label: "Bユース U18", m: 1.14, base: 1.2, starter: 2.2 },
  prep: { label: "アメリカのプレップスクール", m: 1.18, base: 1.5, starter: 2.6 },
  uniLocal: { label: "地方大学 バスケ部", m: 0.95, base: 0, starter: 1.4 },
  uniMid: { label: "中堅大学 バスケ部", m: 1.0, base: 0.7, starter: 1.9 },
  uniTop: { label: "関東1部の強豪大学", m: 1.10, base: 1.5, starter: 2.5 },
  ncaa: { label: "NCAA 1部の大学(アメリカ)", m: 1.15, base: 1.7, starter: 3.0 },
};

// 抽選の中身
const ADD = [0, 2, 3, 4, 6, 9, 14];
const W = [12, 40, 27, 13, 5.5, 2, 0.5];
const TAL_P = [0.25, 0.30, 0.25, 0.13, 0.05, 0.02], TAL_M = [0.82, 0.92, 1.0, 1.10, 1.22, 1.36];
export const TALENT_LABEL = ["1", "2", "3", "4", "5", "6"];
const TYPE_P = [0.25, 0.5, 0.25];
// 天才: まれに生まれる。毎年すべての能力の上がり幅が GENIUS_ADD だけ増え、プロでも伸びやすい
export const GENIUS_P = 0.004, GENIUS_ADD = 1, GENIUS_PRO = 0.015;
const STAGE = [0.8, 0.8, 0.8, 0.8, 0.8, 0.8, 1.1, 1.1, 1.1, 1.05, 1.05, 1.05, 0.75, 0.75, 0.75, 0.75];
const ZONE_IN = [   // ゾーン(1年まるごと絶好調)に入る確率。早熟/普通/晩成
  [.03, .03, .10, .10, .22, .22, .14, .14, .14, .05, .05, .05, .02, .02, .02, .02],
  [.01, .01, .04, .04, .10, .10, .24, .24, .24, .12, .12, .12, .05, .05, .05, .05],
  [0, 0, .02, .02, .04, .04, .12, .12, .12, .26, .26, .26, .15, .15, .15, .15]];
// 大人の身長に対する割合(小1=7歳〜高3=18歳)。早熟/普通/晩成でずらす
const HF = [
  [.715, .745, .775, .81, .85, .895, .935, .965, .985, .995, 1, 1],
  [.70, .73, .76, .79, .82, .86, .90, .94, .97, .985, .995, 1],
  [.69, .715, .74, .77, .80, .83, .865, .905, .945, .97, .99, 1]];

// 大会の勝ち上がり
export const TOUR_LABEL = {
  mini: ["初戦敗退", "地区大会ベスト8", "地区大会ベスト4", "県大会出場", "県大会ベスト8", "県大会ベスト4", "県大会準優勝", "県大会優勝", "全国大会出場", "全国大会ベスト4"],
  jh: ["地区予選で敗退", "地区大会ベスト8", "地区大会ベスト4", "県大会出場", "県大会ベスト8", "県大会ベスト4", "全国大会に出場", "全国ベスト8", "全国準優勝", "全国優勝"],
  hs: ["地区予選で敗退", "県大会ベスト16", "県大会ベスト8", "県大会ベスト4", "全国大会に出場", "全国ベスト16", "全国ベスト8", "全国ベスト4", "全国準優勝", "全国優勝"],
  uni: ["リーグ戦で下位", "リーグ戦で中位", "リーグ戦で上位", "全日本大学選手権に出場", "大学選手権ベスト16", "大学選手権ベスト8", "大学選手権ベスト4", "大学選手権準優勝", "大学日本一", "大学日本一(連覇の立役者)"],
  ncaa: ["カンファレンスで下位", "カンファレンスで中位", "カンファレンスで上位", "全米トーナメントに出場", "全米トーナメント2回戦", "全米ベスト16", "全米ベスト8", "全米ベスト4", "全米準優勝", "全米制覇"],
};
const OPP = [-1.3, -0.6, 0, 0.6, 1.2, 1.7, 2.2, 2.7, 3.2];

// プロのリーグ(下から順)
export const LEAGUES = [
  { key: "bn", name: "Bネクスト", short: "B.NEXT", games: 52, pay: [300, 700] },
  { key: "b1", name: "Bワン", short: "B.ONE", games: 54, pay: [500, 1800] },
  { key: "bp", name: "Bプレミア", short: "B.PREMIER", games: 60, pay: [1000, 15000] },
  { key: "os", name: "海外リーグ(欧州・豪州)", short: "OVERSEAS", games: 34, pay: [2000, 9000] },
  { key: "gl", name: "Gリーグ", short: "G LEAGUE", games: 50, pay: [600, 1200] },
  { key: "two", name: "NBA(2ウェイ契約)", short: "NBA 2WAY", games: 50, pay: [8000, 9000] },
  { key: "nba", name: "NBA", short: "NBA", games: 82, pay: [20000, 300000] },
];
// 架空のクラブ名
const TEAMS = {
  bn: ["しまなみ ウェーブス", "甲信 アルプス", "南紀 マーリンズ", "奥羽 スノーベアーズ", "阿蘇 ボルケーノ", "伊予 オレンジズ"],
  b1: ["湘南 シーガルズ", "北陸 サンダーズ", "静岡 フジホークス", "岡山 ピーチエンジェル", "長崎 ランタンズ", "群馬 からっかぜ"],
  bp: ["東京 スカイラインズ", "大阪 ブレイズ", "横浜 ハーバーズ", "名古屋 ゴールデンシャチ", "福岡 ドンタクス", "仙台 ジャイロス", "札幌 オーロラズ", "千葉 ジェッツストリーム", "広島 カープス"],
  os: ["メルボルン(豪州)", "パース(豪州)", "ベオグラード(セルビア)", "ビルバオ(スペイン)", "リヨン(フランス)", "ミュンヘン(ドイツ)"],
  gl: ["サンタクルーズ傘下チーム", "メイン州傘下チーム", "テキサス傘下チーム", "アイオワ傘下チーム"],
  two: ["ウエスト・コースト球団", "ミッドウエスト球団", "サウスイースト球団", "ノースイースト球団"],
  nba: ["ウエスト・コースト球団", "ミッドウエスト球団", "サウスイースト球団", "ノースイースト球団", "サウスウエスト球団"],
};
const SEI = ["佐藤", "鈴木", "高橋", "田中", "伊藤", "渡辺", "山本", "中村", "小林", "加藤", "吉田", "山田", "松本", "井上", "木村", "林", "清水", "森", "池田", "橋本"];
const MEI = ["陽翔", "蓮", "湊", "悠真", "大和", "颯太", "樹", "陸", "翔", "健太", "大翔", "蒼", "律", "朝陽", "悠人", "一輝", "拓海", "航", "颯", "晴"];

/* ---------- 小さな道具 ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sigm = x => 1 / (1 + Math.exp(-x));
const rnd = (L, a, b) => a + Math.floor(L.rng() * (b - a + 1));
const pickW = (L, w) => { let s = 0; for (const x of w) s += x; let u = L.rng() * s; for (let i = 0; i < w.length; i++) { u -= w[i]; if (u < 0) return i; } return w.length - 1; };
const pick = (L, a) => a[Math.floor(L.rng() * a.length)];
const gauss = L => { let u = L.rng(); if (u < 1e-12) u = 1e-12; return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * L.rng()); };
const sround = (L, x) => { const f = Math.floor(x); return f + (L.rng() < x - f ? 1 : 0); };
export const phi = z => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };

export function createRng(seed) {
  let a = Number(seed) >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let seedCounter = 0;
export function autoSeed() { seedCounter++; const now = typeof performance !== "undefined" ? Math.floor(performance.now() * 1000) : 0; return ((Date.now() ^ now) + Math.imul(seedCounter, 0x9E3779B1)) >>> 0; }

/* ---------- 順位(同学年 3万人の中で) ---------- */
// Q[y] は z = -3.0, -2.9, ... の点での総合値。無いあいだは大ざっぱな正規分布で代用
const ZG0 = -3, ZGS = 0.1;
function zOfScore(y, s) {
  const q = TABLES.Q && TABLES.Q[y];
  if (!q) { const mu = 6 + y * 3.3, sd = 1.2 + y * 0.55; return (s - mu) / sd; }
  if (s <= q[0]) return ZG0 - (q[0] - s) / Math.max(0.01, q[1] - q[0]) * ZGS;
  const n = q.length - 1;
  if (s >= q[n]) { const slope = Math.max(0.01, q[n] - q[n - 5]) / (5 * ZGS); return ZG0 + n * ZGS + (s - q[n]) / slope; }
  let lo = 0, hi = n;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (q[m] <= s) lo = m; else hi = m; }
  return ZG0 + (lo + (s - q[lo]) / Math.max(1e-9, q[hi] - q[lo])) * ZGS;
}
export function scoreOfZ(y, z) {
  const q = TABLES.Q && TABLES.Q[y];
  if (!q) { const mu = 6 + y * 3.3, sd = 1.2 + y * 0.55; return mu + z * sd; }
  const n = q.length - 1, f = (z - ZG0) / ZGS;
  if (f <= 0) return q[0];
  if (f >= n) { const slope = (q[n] - q[n - 5]) / 5; return q[n] + (f - n) * slope; }
  const i = Math.floor(f); return q[i] + (q[i + 1] - q[i]) * (f - i);
}
export const rankOfZ = z => clamp(Math.round(COHORT * (1 - phi(z))) + 1, 1, COHORT);

/* ---------- 総合値 ---------- */
export function scoreOf(L) {
  const w = POS[L.pos].w;
  let s = 0; for (let i = 0; i < 6; i++) s += w[i] * L.vals[i];
  const yi = Math.min(L.year, 11);
  const proj = L.height / HF[L.gtype][Math.max(0, yi - 1)];
  // 身長は同学年の平均(約174cm)との差で効く。効き方はポジションしだい(センターほど大きい)
  return s + clamp((proj - 174) * POS[L.pos].hk, -8, 8);
}

/* ---------- 新しい人生 ---------- */
export function newLife({ pos, name, seed } = {}) {
  const sd = seed == null ? autoSeed() : seed >>> 0;
  const L = { seed: sd, rng: createRng(sd) };
  const good = rnd(L, 0, 5);
  Object.assign(L, {
    pos: POS[pos] ? pos : pick(L, POS_KEYS),
    name: (name && String(name).trim().slice(0, 12)) || (pick(L, SEI) + " " + pick(L, MEI)),
    vals: Array.from({ length: 6 }, () => rnd(L, 3, 8)),
    talent: pickW(L, TAL_P), gtype: pickW(L, TYPE_P), good, bad: (good + rnd(L, 1, 5)) % 6,
    adultH: 174 + 6.3 * gauss(L),
    year: 0, phase: "school", env: "mini", envHist: {}, role: null, z: 0, rank: COHORT,
    tour: {}, tourBest: { jh: -1, hs: -1, uni: -1 }, zones: [], history: [], pending: null,
    path: [], pro: null, outcome: null, early: false,
  });
  L.height = L.adultH * HF[L.gtype][0] * (1 + 0.012 * gauss(L));
  L.genius = L.rng() < GENIUS_P;
  L.z = zOfScore(0, scoreOf(L));
  return L;
}

/* ---------- 学年ごとの1回転 ---------- */
function roleOf(L, y) {
  const e = ENV[L.env];
  if (y < 4) return null;
  const grade = y >= 12 ? y - 12 : y >= 9 ? y - 9 : y >= 6 ? y - 6 : y - 3;
  const top = y >= 12 ? 3 : y >= 6 ? 2 : 2;
  const z = L.z - (top - grade) * (y >= 12 ? 0.28 : 0.45);
  if (z >= e.starter + 0.8) return "エース";
  if (z >= e.starter) return "スタメン";
  if (z >= e.starter - 1.0) return "ベンチ";
  return "ベンチ外";
}
const ROLE_M = { "エース": 1.04, "スタメン": 1.0, "ベンチ": 0.97, "ベンチ外": 0.93 };
const ROLE_T = { "エース": 0.5, "スタメン": 0.3, "ベンチ": 0.05, "ベンチ外": 0 };

function tourOf(L, y) {
  const kind = y < 6 ? "mini" : y < 9 ? "jh" : y < 12 ? "hs" : L.env === "ncaa" ? "ncaa" : "uni";
  const e = ENV[L.env];
  const th = e.base + 0.45 * Math.max(0, L.z) + (ROLE_T[L.role] || 0) + gauss(L);
  let lv = 0;
  for (const o of OPP) { if (L.rng() < sigm(th - o)) lv++; else break; }
  return { kind, lv, label: TOUR_LABEL[kind][lv] };
}

export function spin(L) {
  if (L.pending) throw new Error("選択待ち");
  if (L.phase === "pro") return spinSeason(L);
  if (L.phase !== "school" && L.phase !== "uni") throw new Error("終了済み");
  const y = L.year;
  const zone = L.rng() < ZONE_IN[L.gtype][y];
  if (zone) L.zones.push(y);
  L.role = roleOf(L, y);
  const envM = ENV[L.env].m * (ROLE_M[L.role] || 1) * (L.role === "ベンチ" && ENV[L.env].base > 1 ? 0.99 : 1);
  const m = TAL_M[L.talent];
  const reels = [];
  for (let i = 0; i < 6; i++) {
    const tilt = i === L.good ? 1.2 : i === L.bad ? 0.85 : 1;
    const w = W.map((x, k) => x * Math.pow(m * tilt, k - 1));
    const tier = pickW(L, w);
    let add = sround(L, ADD[tier] * STAGE[y] * envM * (zone ? 1.6 : 1));
    if (L.genius) add += GENIUS_ADD;
    if (zone) add = Math.max(add, 3);
    const before = L.vals[i];
    L.vals[i] = Math.min(99, before + add);
    reels.push({ i, add: L.vals[i] - before, tier: zone ? Math.max(tier, 4) : tier, val: L.vals[i] });
  }
  // 身長
  let dh = 0;
  if (y > 0 && y < 12) {
    L.adultH += 0.45 * gauss(L);
    const target = L.adultH * HF[L.gtype][y];
    dh = Math.max(0, target - L.height);
    L.height += dh;
  }
  L.year++;
  const score = scoreOf(L);
  L.z = zOfScore(y, score);
  L.rank = rankOfZ(L.z);
  const tour = y >= 4 ? tourOf(L, y) : null;
  if (tour) {
    const k = tour.kind === "mini" ? null : tour.kind === "ncaa" ? "uni" : tour.kind;
    if (k) L.tourBest[k] = Math.max(L.tourBest[k], tour.lv);
  }
  const res = { kind: "year", y, label: YEARS[y], env: ENV[L.env].label, role: L.role, zone, reels, dh, height: L.height, score, z: L.z, rank: L.rank, tour, events: [] };
  L.history.push({ y, label: YEARS[y], env: L.env, role: L.role, rank: L.rank, score: Math.round(score), zone, tour: tour && tour.label, height: Math.round(L.height) });
  afterYear(L, y, res);
  return res;
}

/* ---------- 節目(進学・進路) ---------- */
const opt = (key, label, desc) => ({ key, label, desc });
function afterYear(L, y, res) {
  const TH = TABLES.TH || {};
  if (y === 5) {
    if (L.z >= (TH.u15 ?? 1.9)) L.pending = { id: "jh", title: "中学のスカウトが来た", text: "ミニバスでの活躍が目に留まった。どこで中学3年間を過ごす？", options: [opt("u15", "Bユース U15", "プロクラブの育成チーム。伸びは大きいが、上には上がいる"), opt("jhElite", "強豪中学", "全国を狙うチーム。試合に出られるかは実力しだい"), opt("jhLocal", "地元の中学", "仲間と一緒に。主力として試合に出やすい")] };
    else if (L.z >= (TH.jhElite ?? 1.0)) L.pending = { id: "jh", title: "強豪中学から声がかかった", text: "県内の強豪中学の監督が見に来ていた。", options: [opt("jhElite", "強豪中学に行く", "全国を狙うチーム。試合に出られるかは実力しだい"), opt("jhLocal", "地元の中学", "仲間と一緒に。主力として試合に出やすい")] };
    else { L.env = "jhLocal"; L.path.push("jhLocal"); res.events.push({ t: "info", text: "地元の中学のバスケ部に入部した" }); }
  } else if (y === 8) {
    if (L.z >= (TH.prep ?? 2.9)) L.pending = { id: "hs", title: "全国からオファーが殺到", text: "世代トップクラスとして名前が知られ始めた。高校はどうする？", options: [opt("prep", "アメリカのプレップスクールへ", "英語漬けの留学。NCAA への道が開ける"), opt("u18", "Bユース U18", "プロの練習環境。そのままプロ入りもありうる"), opt("hsElite", "強豪私立(特待生)", "全国の頂点を狙う王道ルート")] };
    else if (L.z >= (TH.u18 ?? 2.0)) L.pending = { id: "hs", title: "高校の進路", text: "複数の高校とクラブから誘いが来た。", options: [opt("u18", "Bユース U18", "プロの練習環境。伸びは大きい"), opt("hsElite", "強豪私立(特待生)", "全国の頂点を狙う王道ルート"), opt("hsLocal", "公立高校", "1年から試合に出られそう")] };
    else if (L.z >= (TH.hsElite ?? 1.1)) L.pending = { id: "hs", title: "高校の進路", text: "強豪私立から一般入部なら歓迎と言われた。", options: [opt("hsElite", "強豪私立に一般入部", "部員は100人。ベンチに入れるかは実力しだい"), opt("hsLocal", "公立高校", "1年から試合に出られそう")] };
    else { L.env = "hsLocal"; L.path.push("hsLocal"); res.events.push({ t: "info", text: "公立高校に進学してバスケ部に入った" }); }
  } else if (y === 11) {
    const zs = L.z + 0.06 * Math.max(0, L.tourBest.hs) + (L.role === "エース" ? 0.15 : 0) + 0.3 * gauss(L);
    L.zs = zs;
    const o = [];
    if (zs >= (TH.hsPro ?? 3.7)) o.push(opt("pro", "高卒でプロ入り", "Bプレミアのクラブから契約の話が来ている"));
    if (zs >= (TH.ncaa ?? 3.3) || (L.env === "prep" && zs >= (TH.uniTop ?? 2.2))) o.push(opt("ncaa", "NCAA 1部の大学へ", "全米の舞台で4年間。NBA への最短ルート"));
    if (zs >= (TH.uniTop ?? 2.2)) o.push(opt("uniTop", "関東1部の強豪大学へ", "推薦入学。大学日本一とプロ入りを狙う"));
    if (zs >= (TH.uniMid ?? 1.0) && zs < (TH.ncaa ?? 3.3)) o.push(opt("uniMid", "中堅大学でバスケを続ける", "試合に出ながら力をつける"));
    if (zs >= (TH.uniLocal ?? 0.3) && zs < (TH.uniTop ?? 2.2)) o.push(opt("uniLocal", "地方の大学でバスケを続ける", "勉強と両立。大学で化けるかも"));
    o.push(opt("quit", "高校でバスケを引退", "ここで人生のまとめへ"));
    L.pending = { id: "after", title: "高校卒業後の進路", text: `スカウトの評価は同学年 ${rankOfZ(zs).toLocaleString("ja-JP")}位相当。どの道を選ぶ？`, options: o.slice(0, 4) };
  } else if (y === 13 || y === 14) {
    if (L.env !== "ncaa" && !L.early && L.z + 0.2 * gauss(L) >= (TH.bp ?? 3.3) + 0.25) L.pending = { id: "early", title: "アーリーエントリーの誘い", text: "Bプレミアのクラブから「大学を辞めてすぐ来てほしい」と言われた。", options: [opt("go", "大学を辞めてプロへ", "早く上の舞台で揉まれる"), opt("stay", "卒業まで大学でやる", "仲間と大学日本一を狙う")] };
  } else if (y === 15) {
    draft(L, res);
  }
}

export function choose(L, key) {
  const p = L.pending; if (!p) return null;
  const o = p.options.find(x => x.key === key) || p.options[0];
  L.pending = null;
  const out = { id: p.id, key: o.key, label: o.label, events: [] };
  if (p.id === "jh" || p.id === "hs") { L.env = o.key; L.path.push(o.key); }
  else if (p.id === "after") {
    L.path.push(o.key);
    if (o.key === "quit") finish(L, "hs");
    else if (o.key === "pro") startPro(L, L.zs, 18, out);
    else { L.env = o.key; L.phase = "uni"; }
  } else if (p.id === "early") {
    if (o.key === "go") { L.early = true; L.path.push("early"); startPro(L, L.z + 0.1, 18 + (L.year - 12), out); }
    else L.early = true;
  } else if (p.id === "move") {
    const P = L.pro;
    if (o.key !== "stay") { P.league = Number(o.key); P.team = pick(L, TEAMS[LEAGUES[P.league].key]); P.moves.push({ age: P.age + 1, league: P.league, team: P.team }); if (P.league >= 3) P.abroad = true; }
  }
  return out;
}

function draft(L, res) {
  const TH = TABLES.TH || {};
  const zu = L.z + 0.05 * Math.max(0, L.tourBest.uni) + (L.role === "エース" ? 0.12 : 0) + 0.3 * gauss(L);
  L.zu = zu;
  if (L.env === "ncaa") {
    if (zu >= (TH.os ?? 4.0) - 0.3) { startPro(L, zu, 22, res, zu >= (TH.two ?? 4.6) ? 5 : zu >= (TH.gl ?? 4.3) ? 4 : 3); return; }
  }
  if (zu >= (TH.bn ?? 2.75)) { startPro(L, zu, 22, res); return; }
  // プロから声がかからなければ、大学で引退(選んでも結末が同じなので、選択肢は出さない)
  res.events.push({ t: "info", text: "プロからの声はかからなかった。大学4年間をやりきって引退" });
  finish(L, "uni");
}

/* ---------- プロ ---------- */
function leagueFor(z) { const TH = TABLES.TH || {}; const t = [TH.bn ?? 2.75, TH.b1 ?? 3.0, TH.bp ?? 3.3]; let lv = -1; for (let i = 0; i < 3; i++) if (z >= t[i]) lv = i; return lv; }
export function leagueZ(i) { const TH = TABLES.TH || {}; return [TH.bn ?? 2.75, TH.b1 ?? 3.0, TH.bp ?? 3.3, TH.os ?? 4.0, TH.gl ?? 4.3, TH.two ?? 4.6, TH.nba ?? 5.0][i]; }

function startPro(L, z, age, res, forceLv) {
  const lv = forceLv ?? Math.max(0, leagueFor(z));
  const TH = TABLES.TH || {};
  const round = forceLv != null ? null : age === 18 && L.year <= 12 ? "高卒" : z >= (TH.bp1 ?? 3.6) ? "1巡目" : lv === 2 ? "2巡目以降・自由交渉" : null;
  L.phase = "pro";
  L.pro = { age, league: lv, team: pick(L, TEAMS[LEAGUES[lv].key]), pz: z, seasons: [], earn: 0, jpn: 0, cut: 0, abroad: lv >= 3, peak: lv, moves: [], round, best: z, startAge: age };
  L.pro.moves.push({ age, league: lv, team: L.pro.team });
  (res.events || (res.events = [])).push({ t: "pro", text: `${LEAGUES[lv].name}「${L.pro.team}」に入団${round ? `(${round})` : ""}` });
}

// MVP: 主力の外国籍選手も多いリーグで、日本人がとるのはまれ。NBA優勝: 30チームなので1シーズン約1/30
const MVP_LEAGUES = [0, 1, 2, 3, 6], MVP_PERF = 1.0, MVP_P = 0.2, RING_P = 1 / 30;
const GROW = [[21, 0.09], [24, 0.055], [27, 0.02], [30, -0.03], [33, -0.10], [99, -0.18]];
const ROLE_P = [[0.45, "エース", 34], [0.15, "主力", 27], [-0.15, "ローテーション", 18], [-99, "ベンチ", 8]];
function payOf(L, lv, perf) { const [a, b] = LEAGUES[lv].pay; const t = clamp((perf + 0.4) / 1.2, 0, 1); return Math.round((a + (b - a) * Math.pow(t, 2.2)) * (0.9 + 0.2 * L.rng()) / 10) * 10; }

export function spinSeason(L) {
  const P = L.pro, TH = TABLES.TH || {};
  P.age++;
  const g = GROW.find(x => P.age <= x[0])[1] + (L.gtype === 0 ? (P.age > 25 ? -0.02 : 0.01) : L.gtype === 2 ? (P.age > 25 ? 0.015 : -0.01) : 0) + (L.genius ? GENIUS_PRO : 0);
  P.pz += g + 0.12 * gauss(L);
  P.best = Math.max(P.best, P.pz);
  if (P.age <= 30) P.best30 = Math.max(P.best30 ?? -9, P.pz);
  const lv = P.league, perf = P.pz - leagueZ(lv) + 0.2 * gauss(L);
  const [, role, min] = ROLE_P.find(r => perf >= r[0]);
  const games = Math.round(LEAGUES[lv].games * clamp(0.6 + 0.4 * L.rng() + (role === "ベンチ" ? -0.25 : 0), 0.2, 1));
  const eff = clamp(0.55 + perf * 0.5, 0.25, 1.4);
  const w = POS[L.pos].w;
  const pts = +(min / 36 * (8 + 14 * eff) * (0.85 + 0.3 * L.rng()) * (1 + w[0] * 0.6)).toFixed(1);
  const ast = +(min / 36 * (1 + 7 * eff * (w[2] + w[1] * 0.5) * 2) * (0.8 + 0.4 * L.rng())).toFixed(1);
  const reb = +(min / 36 * (2 + 9 * eff * (w[4] * 2 + 0.15)) * (0.8 + 0.4 * L.rng())).toFixed(1);
  const pay = payOf(L, lv, perf);
  P.earn += pay;
  const ev = [];
  const s = { age: P.age, league: lv, team: P.team, role, games, min, pts, ast, reb, pay, perf };
  // 日本代表
  if (lv >= 2 && P.pz >= (TH.jpn ?? 3.9) && L.rng() < 0.85) { P.jpn++; s.jpn = true; ev.push({ t: "jpn", text: P.jpn === 1 ? "日本代表に初選出！" : `日本代表に選出(${P.jpn}回目)` }); }
  // 表彰
  if (lv === 2 && perf >= 0.75 && L.rng() < 0.5) { s.award = "ベスト5"; ev.push({ t: "award", text: "Bプレミアのベスト5に選ばれた" }); }
  // MVP と NBA優勝。人生の進み方を変えないよう、いつもの乱数とは別の乱数で決める(結果の記録と演出だけに使う)
  const r2 = L.rng2 || (L.rng2 = createRng((L.seed ^ 0x9E3779B9) >>> 0));
  const mvpRoll = r2(), ringRoll = r2();
  if (MVP_LEAGUES.includes(lv) && role === "エース" && perf >= MVP_PERF && mvpRoll < MVP_P) { s.mvp = true; ev.push({ t: "mvp", text: `${LEAGUES[lv].name}のシーズンMVPに選ばれた！` }); }
  if (lv === 6 && ringRoll < RING_P * (role === "ベンチ" ? 0.7 : 1)) { s.ring = true; ev.push({ t: "ring", text: `「${P.team}」が NBA で優勝！ チャンピオンリングを手にした` }); }
  P.seasons.push(s);
  // 来季の動き
  if (perf < -0.3) P.cut++; else P.cut = 0;
  let retire = null;
  if (P.cut >= 2) {
    P.cut = 0;
    if (lv >= 3 && lv <= 5) { const nl = 2; ev.push({ t: "move", text: `契約が切れて日本に戻った(${LEAGUES[nl].name})` }); P.league = nl; P.team = pick(L, TEAMS.bp); P.moves.push({ age: P.age + 1, league: nl, team: P.team }); }
    else if (lv === 6) { P.league = 5; P.team = pick(L, TEAMS.two); ev.push({ t: "move", text: "本契約を解除され、2ウェイ契約に" }); P.moves.push({ age: P.age + 1, league: 5, team: P.team }); }
    else if (lv > 0) { P.league = lv - 1; P.team = pick(L, TEAMS[LEAGUES[lv - 1].key]); ev.push({ t: "move", text: `契約満了。${LEAGUES[lv - 1].name}の「${P.team}」へ移籍` }); P.moves.push({ age: P.age + 1, league: P.league, team: P.team }); }
    else retire = "契約してくれるクラブがなくなった";
  }
  if (!retire) {
    const age = P.age;
    if (age >= 40) retire = "40歳。体力の限界";
    else if (age >= 33 && L.rng() < 0.1 + 0.07 * (age - 33) + (role === "ベンチ" ? 0.15 : 0)) retire = `${age}歳。惜しまれつつ引退`;
  }
  if (retire) { s.retire = retire; ev.push({ t: "retire", text: retire }); finish(L, "pro"); return { kind: "season", s, events: ev, pro: P }; }
  // 上の舞台からの誘い
  if (!L.pending && P.league === s.league) {
    const nz = P.pz;
    if (lv < 2 && perf >= 0.25 && nz >= leagueZ(lv + 1) - 0.05) L.pending = { id: "move", title: "上のリーグからオファー", text: `${LEAGUES[lv + 1].name}のクラブが獲得に動いている。`, options: [opt(String(lv + 1), `${LEAGUES[lv + 1].name}に移籍`, "上の舞台で勝負する"), opt("stay", "残留する", "今のチームで中心選手を続ける")] };
    else if (lv === 2 && nz >= leagueZ(3) && P.age <= 30) {
      const o = [opt("3", "海外リーグに挑戦", "欧州・豪州のクラブから契約の話")];
      if (nz >= leagueZ(4)) o.unshift(opt("4", "Gリーグから NBA を目指す", "NBA の下部リーグ。年俸は下がるが夢に近い"));
      o.push(opt("stay", "日本に残る", "Bプレミアの顔として戦う"));
      L.pending = { id: "move", title: "海外から声がかかった", text: "日本での活躍が海外のスカウトの目に留まった。", options: o };
    } else if ((lv === 3 || lv === 4) && nz >= leagueZ(5) && perf >= 0.1) L.pending = { id: "move", title: "NBA から2ウェイ契約のオファー", text: "NBA の球団が2ウェイ契約を提示してきた。", options: [opt("5", "NBA に挑戦する", "NBA とGリーグを行き来する契約"), opt("stay", "今のチームに残る", "安定を選ぶ")] };
    else if (lv === 5 && nz >= leagueZ(6) && perf >= 0.15) { P.league = 6; P.team = pick(L, TEAMS.nba); P.moves.push({ age: P.age + 1, league: 6, team: P.team }); ev.push({ t: "nba", text: "NBA 本契約を勝ち取った！" }); }
  }
  P.peak = Math.max(P.peak, P.league, lv);
  return { kind: "season", s, events: ev, pro: P };
}

/* ---------- 結末 ---------- */
function finish(L, kind) {
  L.phase = "done";
  L.outcome = outcomeOf(L, kind);
}
function outcomeOf(L, kind) {
  if (kind !== "pro") return kind;
  const P = L.pro;
  const peak = Math.max(P.peak, ...P.seasons.map(s => s.league));
  if (peak >= 6 && P.seasons.some(s => s.league === 6)) return "nba";
  if (peak >= 5) return "two";
  if (peak >= 4) return "gl";
  if (peak >= 3) return "os";
  if (P.jpn > 0) return "jpn";
  if (peak >= 2) { const core = P.seasons.filter(s => s.league === 2 && (s.role === "エース" || s.role === "主力")).length; return core >= 6 ? "bpStar" : "bp"; }
  return peak >= 1 ? "b1" : "bn";
}
export const OUTCOME_INFO = {
  nba: { title: "NBA プレーヤー", sub: "世界最高峰のコートに立った", tier: 7 },
  two: { title: "NBA の扉をこじ開けた男", sub: "2ウェイ契約で NBA の一員に", tier: 6 },
  gl: { title: "アメリカで戦った男", sub: "Gリーグで NBA を目指した", tier: 5 },
  os: { title: "海を渡ったプロ", sub: "海外リーグでプレーした", tier: 5 },
  jpn: { title: "日の丸を背負った男", sub: "日本代表に選ばれた", tier: 5 },
  bpStar: { title: "Bプレミアの主力", sub: "トップリーグで長く主力として活躍", tier: 4 },
  bp: { title: "Bプレミアの選手", sub: "日本のトップリーグでプレー", tier: 3 },
  b1: { title: "Bリーガー", sub: "Bワンでプロとしてプレー", tier: 3 },
  bn: { title: "プロバスケ選手", sub: "Bネクストでプロになった", tier: 2 },
  corp: { title: "社会人プレーヤー", sub: "働きながらバスケを続けた", tier: 1 },   // 今は選べない。前の版でミュージアムに入った選手の表示用
  uni: { title: "大学までやりきった", sub: "4年間、大学でバスケを続けた", tier: 1 },
  hs: { title: "高校で引退", sub: "3年間をバスケに捧げた", tier: 0 },
};

// 高校・大学で引退した人の「その後」。一部の人だけ、社会人になってもバスケを続けた一言が付く。
// 人生の流れを変えないよう、本編の乱数は使わず種から決める(同じ種なら毎回同じ)
export const EPILOGUE_P = 0.3;
const EPILOGUES = [
  "就職してからも、地元の社会人チームで週末にボールを追い続けた",
  "仕事終わりの体育館で、社会人リーグを10年続けた",
  "会社のバスケ部に入り、県の社会人大会に出場した",
  "社会人チームでキャプテンを任された",
  "30歳を過ぎても、昔の仲間とチームを組んで大会に出ている",
  "働きながら社会人チームでプレーし、地域の大会で優勝した",
];
// 大学まで続けた人向け(実業団・全日本社会人選手権などに出られる)
const EPILOGUES_UNI = [
  "就職先の実業団チームで、働きながらプレーを続けた",
  "社会人チームに入り、全日本社会人選手権に出場した",
  "会社のバスケ部でエースとして活躍した",
  "社会人リーグで長く主力を務め、引退後はコーチになった",
  "仕事終わりの体育館で、社会人リーグを10年続けた",
  "社会人チームでキャプテンを任され、県の大会で優勝した",
];
export function epilogueOf(L) {
  const list = L.outcome === "hs" ? EPILOGUES : L.outcome === "uni" ? EPILOGUES_UNI : null;
  if (!list) return null;
  const r = createRng((L.seed ^ 0x5BD1E995) >>> 0);
  if (r() >= EPILOGUE_P) return null;
  return list[Math.floor(r() * list.length)];
}

export function summary(L) {
  const info = OUTCOME_INFO[L.outcome] || OUTCOME_INFO.hs;
  const rate = TABLES.OUTCOME && TABLES.OUTCOME[L.outcome];
  const P = L.pro;
  const tot = P ? P.seasons.reduce((a, s) => ({ g: a.g + s.games, pts: a.pts + s.pts * s.games, ast: a.ast + s.ast * s.games, reb: a.reb + s.reb * s.games }), { g: 0, pts: 0, ast: 0, reb: 0 }) : null;
  return {
    key: L.outcome, ...info, rate, epilogue: epilogueOf(L),
    perCohort: rate != null ? rate * COHORT : null,
    hsRank: (L.history.find(h => h.y === 11) || {}).rank,
    height: Math.round(L.height),
    seasons: P ? P.seasons.length : 0,
    earn: P ? P.earn : 0,
    jpn: P ? P.jpn : 0,
    career: tot && tot.g ? { g: tot.g, pts: +(tot.pts / tot.g).toFixed(1), ast: +(tot.ast / tot.g).toFixed(1), reb: +(tot.reb / tot.g).toFixed(1) } : null,
  };
}

/* ---------- 計算用: 選択肢はいつも一番上を選んで最後まで進める ---------- */
export function autoplay(L, pickFn = p => p.options[0].key) {
  let guard = 0;
  while (L.phase !== "done" && guard++ < 200) {
    if (L.pending) { choose(L, pickFn(L.pending, L)); continue; }
    spin(L);
  }
  return L;
}
