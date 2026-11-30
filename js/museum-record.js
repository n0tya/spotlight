// 終わった人生(engine の L)から、ミュージアムに残す1人分の記録を作る
import * as E from "./engine.js";

export const BODY_OF = { PG: "guard", SG: "guard", SF: "forward", PF: "center", C: "center" };
export const RANKS = ["D", "C", "B", "A", "S", "LEGEND"];
export const RANK_NAME = { D: "D", C: "C", B: "B", A: "A", S: "S", LEGEND: "LEGEND" };
export const GTYPE = ["早熟", "普通", "晩成"];
// 結末ごとの基本ランク(RANKS の番号)
const BASE = { nba: 5, two: 4, gl: 4, os: 4, jpn: 4, bpStar: 3, bp: 3, b1: 2, bn: 2, corp: 1, uni: 1, hs: 0 };
const PATH_LABEL = { u15: "Bユース U15", jhElite: "強豪中学", jhLocal: "地元の中学", prep: "アメリカのプレップスクール", u18: "Bユース U18", hsElite: "強豪私立高校", hsLocal: "公立高校", uniTop: "関東1部の強豪大学", uniMid: "中堅大学", uniLocal: "地方大学", ncaa: "NCAA 1部の大学", corp: "社会人チーム", pro: "高卒でプロ入り" };

export const newId = () => Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);

// 総合評価ランク。結末で決め、目立つ実績があれば1つ上げる
// (全国優勝は3万人中 約7% と多いので、プロになれなかった人は2回以上で上げる)
export function rankOf(r) {
  let i = BASE[r.outcome] ?? 0;
  const best5 = r.pro && r.pro.seasons ? r.pro.seasons.some(s => s.award === "ベスト5") : r.awards.some(a => a.includes("ベスト5"));
  const mvp = !!(r.pro && r.pro.mvp), ring = !!(r.pro && r.pro.ring);
  if ((i <= 1 && r.champ >= 2) || (i === 2 && r.champ >= 1)) i++;   // 全国優勝・大学日本一の回数
  else if (i === 3 && ((r.pro && r.pro.jpn >= 3) || best5 || mvp)) i++;
  else if (i === 4 && (mvp || ring)) i++;
  return RANKS[i];
}

export function makeRecord(L, { id = L.mid || newId(), savedAt = new Date().toISOString() } = {}) {
  const S = E.summary(L);
  const P = L.pro;
  const ncaa = L.path.includes("ncaa");
  const lv = k => (L.tourBest[k] >= 0 ? L.tourBest[k] : null);
  const tours = {
    jh: lv("jh") != null ? E.TOUR_LABEL.jh[lv("jh")] : null,
    hs: lv("hs") != null ? E.TOUR_LABEL.hs[lv("hs")] : null,
    uni: lv("uni") != null ? E.TOUR_LABEL[ncaa ? "ncaa" : "uni"][lv("uni")] : null,
  };
  const champ = { jh: lv("jh") === 9, hs: lv("hs") === 9, uni: lv("uni") != null && lv("uni") >= (ncaa ? 9 : 8) };
  // 総合値: 最後の値と、一番高かった値
  const hist = L.history.map(h => h.score);
  const ovr = Math.round(P ? E.scoreOfZ(15, P.pz) : E.scoreOf(L));
  const peakOvr = Math.round(Math.max(ovr, ...hist, P ? E.scoreOfZ(15, P.best) : -Infinity));
  const bestRank = Math.min(...L.history.filter(h => h.y > 0).map(h => h.rank), P ? E.rankOfZ(P.best) : Infinity, E.COHORT);
  // 進路
  const path = [{ age: 6, label: "地元のミニバス" }];
  const jh = L.path.find(k => ["u15", "jhElite", "jhLocal"].includes(k));
  const hs = L.path.find(k => ["prep", "u18", "hsElite", "hsLocal"].includes(k));
  const af = L.path.find(k => ["uniTop", "uniMid", "uniLocal", "ncaa", "corp", "pro"].includes(k));
  if (jh) path.push({ age: 12, label: PATH_LABEL[jh] });
  if (hs) path.push({ age: 15, label: PATH_LABEL[hs] });
  if (af) path.push({ age: 18, label: PATH_LABEL[af] });
  if (L.path.includes("early")) path.push({ age: P ? P.startAge : 20, label: "大学を中退してプロへ" });
  // 引退
  const last = P && P.seasons[P.seasons.length - 1];
  const retireAge = last ? last.age : L.outcome === "hs" ? 18 : L.outcome === "uni" ? 22 : L.outcome === "corp" ? 22 : 18;
  const retireReason = last ? last.retire || "引退" : L.outcome === "hs" ? "高校で引退" : L.outcome === "uni" ? "大学で引退" : "社会人チームへ";
  // 称号
  const awards = [];
  if (champ.jh) awards.push("中学 全国優勝");
  if (champ.hs) awards.push("高校 全国優勝");
  if (champ.uni) awards.push(ncaa ? "全米制覇" : "大学日本一");
  if (P) {
    for (const s of P.seasons) {
      if (s.mvp) awards.push(`${E.LEAGUES[s.league].name} シーズンMVP(${s.age}歳)`);
      if (s.ring) awards.push(`NBA優勝(${s.age}歳)`);
      if (s.award) awards.push(`${E.LEAGUES[s.league].name} ${s.award}(${s.age}歳)`);
    }
    if (P.jpn) awards.push(`日本代表 ${P.jpn}回`);
  }
  if (L.zones.length) awards.push(`ZONE ${L.zones.length}回`);
  const pro = P ? {
    mvp: P.seasons.filter(s => s.mvp).length, ring: P.seasons.filter(s => s.ring).length,
    startAge: P.startAge, peak: Math.max(P.peak, ...P.seasons.map(s => s.league)), jpn: P.jpn, earn: P.earn, abroad: !!P.abroad,
    teams: P.moves.map(m => ({ age: m.age, league: m.league, team: m.team })),
    seasons: P.seasons.map(s => ({ age: s.age, league: s.league, team: s.team, role: s.role, g: s.games, pts: s.pts, ast: s.ast, reb: s.reb, ...(s.award ? { award: s.award } : {}), ...(s.jpn ? { jpn: 1 } : {}), ...(s.mvp ? { mvp: 1 } : {}), ...(s.ring ? { ring: 1 } : {}) })),
    total: P.seasons.reduce((a, s) => ({ g: a.g + s.games, pts: a.pts + Math.round(s.pts * s.games), ast: a.ast + Math.round(s.ast * s.games), reb: a.reb + Math.round(s.reb * s.games) }), { g: 0, pts: 0, ast: 0, reb: 0 }),
  } : null;
  const r = {
    id, savedAt, seed: L.seed, ver: 1,
    name: L.name, pos: L.pos, body: BODY_OF[L.pos], height: Math.round(L.height), genius: !!L.genius, gtype: L.gtype,
    vals: L.vals.slice(), ovr, peakOvr, bestRank,
    outcome: S.key, title: S.title, tier: S.tier,
    retireAge, retireReason, path, tours, champ: +champ.jh + +champ.hs + +champ.uni, zones: L.zones.length,
    pro, awards,
    ...(S.epilogue ? { epilogue: S.epilogue } : {}),
  };
  r.rank = rankOf(r);
  return r;
}
