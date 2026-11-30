// トロフィールームの実績。1人の記録で決まるもの(one)と、ミュージアム全体で決まるもの(all)がある
// 一度取った実績は、選手を削除しても消えない(museum.trophies に取った日時を残す)
import { POS5 } from "./museum-store.js";

const leagues = p => p.pro ? new Set([...p.pro.teams.map(t => t.league), ...(p.pro.seasons || []).map(s => s.league)]) : new Set();
const award = (p, word) => p.awards.some(a => a.includes(word));

// img: 絵の名前(assets/<img>.png)。secret: 取るまで名前を「？？？」にする
export const TROPHIES = [
  { id: "first", name: "はじめての引退", desc: "1人のバスケ人生を最後まで終える", img: "badge-hs", one: () => true },
  { id: "college", name: "大学でも続けた", desc: "大学に進んでバスケを続ける", img: "badge-uni", one: p => p.path.some(x => x.age === 18 && /大学/.test(x.label)) },
  { id: "national", name: "全国の頂点", desc: "中学か高校で全国大会に優勝する", img: "trophy-national", one: p => p.tours.jh === "全国優勝" || p.tours.hs === "全国優勝" },
  { id: "collegeChamp", name: "大学日本一", desc: "大学日本一か全米制覇を成し遂げる", img: "trophy-college", one: p => /大学日本一|全米制覇/.test(p.tours.uni || "") },
  { id: "pro", name: "プロ契約", desc: "プロのクラブと契約する", img: "badge-bn", one: p => !!p.pro },
  { id: "b1", name: "Bワンの舞台", desc: "Bワンでプレーする", img: "badge-b1", one: p => leagues(p).has(1) },
  { id: "bp", name: "トップリーグ", desc: "Bプレミアでプレーする", img: "badge-bp", one: p => leagues(p).has(2) },
  { id: "bpStar", name: "Bプレミアの主力", desc: "Bプレミアで長く主力として活躍する", img: "badge-bpStar", one: p => p.outcome === "bpStar" },
  { id: "best5", name: "ベスト5", desc: "Bプレミアのベスト5に選ばれる", img: "trophy-best5", one: p => award(p, "ベスト5") },
  { id: "mvp", name: "シーズンMVP", desc: "リーグのシーズンMVPに選ばれる", img: "trophy-mvp", one: p => !!(p.pro && p.pro.mvp) || award(p, "MVP") },
  { id: "jpn", name: "日の丸", desc: "日本代表に選ばれる", img: "badge-jpn", one: p => !!(p.pro && p.pro.jpn) },
  { id: "jpn5", name: "代表の常連", desc: "日本代表に5回選ばれる", img: "badge-jpn", one: p => !!(p.pro && p.pro.jpn >= 5) },
  { id: "abroad", name: "海を渡った", desc: "海外のリーグでプレーする", img: "badge-os", one: p => leagues(p).has(3) },
  { id: "gl", name: "アメリカへ", desc: "Gリーグでプレーする", img: "badge-gl", one: p => leagues(p).has(4) },
  { id: "two", name: "NBA の扉", desc: "NBA と2ウェイ契約を結ぶ", img: "badge-two", one: p => leagues(p).has(5), secret: true },
  { id: "nba", name: "NBA プレーヤー", desc: "NBA と本契約を結ぶ", img: "badge-nba", one: p => leagues(p).has(6), secret: true },
  { id: "ring", name: "チャンピオンリング", desc: "NBA で優勝する", img: "trophy-ring", one: p => !!(p.pro && p.pro.ring), secret: true },
  { id: "rankS", name: "スーパースター", desc: "S ランク以上の選手を育てる", img: "trophy-star", one: p => p.rank === "S" || p.rank === "LEGEND" },
  { id: "legend", name: "生ける伝説", desc: "LEGEND ランクの選手を育てる", img: "trophy-legend", one: p => p.rank === "LEGEND", secret: true },
  { id: "genius", name: "天才との出会い", desc: "天才を最後まで育てる", img: "trophy-genius", one: p => !!p.genius },
  { id: "zone3", name: "ゾーンの申し子", desc: "1つの人生で ZONE に3回入る", img: "trophy-zone", one: p => p.zones >= 3 },
  { id: "allPos", name: "オールラウンダー", desc: "5つのポジションすべてで選手を育てる", img: "trophy-count", all: m => POS5.every(pos => m.players.some(p => p.pos === pos)) },
  { id: "count10", name: "10人の人生", desc: "10人の選手を育てる", img: "trophy-count", all: m => m.count >= 10 },
  { id: "count50", name: "50人の人生", desc: "50人の選手を育てる", img: "trophy-count", all: m => m.count >= 50 },
  { id: "count100", name: "100人の人生", desc: "100人の選手を育てる", img: "trophy-count", all: m => m.count >= 100 },
];

// まだ取っていない実績を調べて、取ったものを museum.trophies に書き込む。新しく取った実績を返す
// players を渡さないときは、ミュージアムにいる全員で調べる(前の版で登録した選手のぶんも拾える)
export function checkTrophies(m, players = m.players, at = new Date().toISOString()) {
  const got = [];
  for (const t of TROPHIES) {
    if (m.trophies[t.id]) continue;
    const ok = t.one ? players.some(p => { try { return t.one(p); } catch { return false; } }) : t.all(m);
    if (ok) { m.trophies[t.id] = at; got.push(t); }
  }
  return got;
}

export const completion = m => {
  const n = TROPHIES.filter(t => m.trophies[t.id]).length;
  return { n, total: TROPHIES.length, pct: Math.round(n / TROPHIES.length * 100) };
};
