// 歴代記録とマイ・ベスト5 の計算(画面のことは知らない)
import { POS5 } from "./museum-store.js";
import { RANKS } from "./museum-record.js";
import { completion } from "./museum-trophy.js";

const ABIL_N = ["シュート", "ドリブル", "パス", "ディフェンス", "リバウンド", "身体能力"];
const lgs = p => p.pro ? [...p.pro.teams.map(t => t.league), ...(p.pro.seasons || []).map(s => s.league)] : [];
// 優勝の回数(全国優勝・大学日本一/全米制覇・NBA優勝)
export const winsOf = p => (p.champ || 0) + (p.pro ? p.pro.ring || 0 : 0);
// 称号の数(ZONE の回数は数えない)
export const titlesOf = p => p.awards.filter(a => !a.startsWith("ZONE")).length;

// いちばんの選手。同じ値なら先に登録した人
function top(players, fn, positive = true) {
  let best = null, v = -Infinity;
  for (const p of players) { const x = fn(p); if (x != null && x > v) { v = x; best = p; } }
  return best && (!positive || v > 0) ? { v, p: best } : null;
}

export function computeRecords(m) {
  const P = m.players;
  const old = P.slice().reverse();   // 古い順(同点なら先に出した人を記録者にする)
  const best = [
    { key: "ovr", label: "最高 総合", ...top(old, p => p.peakOvr) },
    { key: "rank", label: "同学年 最高順位", ...(() => { const t = top(old, p => -p.bestRank, false); return t ? { v: -t.v, p: t.p, unit: "位" } : {}; })() },
    ...ABIL_N.map((nm, i) => ({ key: "abil" + i, label: `${nm} 最高`, abil: i, ...top(old, p => p.vals[i]) })),
    { key: "pts", label: "通算得点 最多", ...top(old, p => p.pro && p.pro.total.pts), unit: "点" },
    { key: "earn", label: "生涯年俸 最高", ...top(old, p => p.pro && p.pro.earn), money: true },
    { key: "seasons", label: "プロ生活 最長", ...top(old, p => p.pro && p.pro.seasons ? p.pro.seasons.length : p.pro ? p.retireAge - p.pro.startAge + 1 : null), unit: "年" },
    { key: "wins", label: "優勝 最多", ...top(old, winsOf), unit: "回" },
    { key: "titles", label: "称号 最多", ...top(old, titlesOf), unit: "個" },
  ].filter(r => r.p);
  const c = completion(m);
  const totals = [
    { key: "count", label: "育成完了", v: m.count, unit: "人" },
    { key: "pro", label: "プロになった", v: P.filter(p => p.pro).length, unit: "人" },
    { key: "nba", label: "NBA 到達", v: P.filter(p => lgs(p).some(l => l >= 5)).length, unit: "人" },
    { key: "jpn", label: "日本代表", v: P.filter(p => p.pro && p.pro.jpn).length, unit: "人" },
    { key: "allPts", label: "全員の通算得点", v: P.reduce((a, p) => a + (p.pro ? p.pro.total.pts : 0), 0), unit: "点" },
    { key: "allWins", label: "優勝 合計", v: P.reduce((a, p) => a + winsOf(p), 0), unit: "回" },
    { key: "allTitles", label: "称号 合計", v: P.reduce((a, p) => a + titlesOf(p), 0), unit: "個" },
    { key: "trophy", label: "実績コンプリート率", v: c.pct, unit: "%" },
  ];
  const ranks = Object.fromEntries(RANKS.map(r => [r, P.filter(p => p.rank === r).length]));
  return { best, totals, ranks };
}

// マイ・ベスト5 の5人と、チームの数字
export function teamOf(m) {
  const byId = new Map(m.players.map(p => [p.id, p]));
  const slots = POS5.map(pos => ({ pos, p: byId.get(m.best5[pos]) || null }));
  const members = slots.filter(s => s.p).map(s => s.p);
  const total = members.reduce((a, p) => a + p.peakOvr, 0);
  const avg = members.length ? total / members.length : 0;
  const height = members.length ? members.reduce((a, p) => a + p.height, 0) / members.length : 0;
  // チームの格(5人そろって、平均の最高総合で決める)
  const grade = members.length < 5 ? null : avg >= 85 ? "世界選抜級" : avg >= 75 ? "日本代表級" : avg >= 65 ? "Bプレミア級" : avg >= 55 ? "大学トップ級" : avg >= 45 ? "全国大会級" : "地区大会級";
  return { slots, members, total, avg, height, grade };
}
