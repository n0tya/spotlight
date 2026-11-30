// 遊んだ結果を Firebase(Firestore)に1件ずつ記録する。ランキングは作らない(読み出しはしない)
// ・名前は送らない(自由に書ける欄なので、個人の情報が入るかもしれない)
// ・端末ごとの番号(did)は、ランダムに作った番号。だれかは分からない。同じ人が何回遊んだかを数えるためだけに使う
// ・Firebase プロジェクト: basketslot-46be9。設定を空にすると何もしなくなる。手順は FIREBASE_SETUP.md
// ・送る項目を変えたら、firestore.rules も同じように直すこと(ルールに無い項目があると保存が断られる)

const firebaseConfig = {
  apiKey: "AIzaSyCus-HV7sCnEd2cgDW_tV9zzT92LYyI8e0",
  authDomain: "basketslot-46be9.firebaseapp.com",
  projectId: "basketslot-46be9",
  storageBucket: "basketslot-46be9.firebasestorage.app",
  messagingSenderId: "845241194991",
  appId: "1:845241194991:web:88e89a253fcd6a1893fe1a",
};
export const COLLECTION = "basuke_plays";
export const PLAY_V = 1;

const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
let ready = null;
function db() {
  if (!firebaseConfig.apiKey || !firebaseConfig.projectId) return null;
  return ready || (ready = (async () => {
    const { initializeApp } = await import(SDK + "firebase-app.js");
    const fs = await import(SDK + "firebase-firestore.js");
    return { fs, col: fs.collection(fs.getFirestore(initializeApp(firebaseConfig)), COLLECTION) };
  })().catch(e => { console.warn("Firebase の準備に失敗", e); ready = null; return null; }));
}
export const enabled = () => !!(firebaseConfig.apiKey && firebaseConfig.projectId);

// 端末ごとのランダムな番号(初めて遊んだときに作る)
export function deviceId(storage = globalThis.localStorage) {
  try {
    let id = storage.getItem("bs_did");
    if (!id || !/^[a-z0-9]{8,40}$/.test(id)) { id = (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, "") : Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 32); storage.setItem("bs_did", id); }
    return id;
  } catch { return "nostorage"; }
}

const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || 0)));
const PATH_KEYS = ["u15", "jhElite", "jhLocal", "prep", "u18", "hsElite", "hsLocal", "uniTop", "uniMid", "uniLocal", "ncaa", "corp", "quit", "pro", "early"];

// 送る1件を作る(ミュージアムの記録 rec と人生 L から)。項目は firestore.rules と1対1
export function makePlay(L, rec, { did, plays }) {
  const P = rec.pro;
  return {
    v: PLAY_V,
    did: String(did).slice(0, 40),
    plays: int(plays, 0, 1000000),        // この端末で何回目の人生か
    pos: rec.pos,
    outcome: String(rec.outcome).slice(0, 12),
    tier: int(rec.tier, 0, 9),
    rank: rec.rank,                       // ミュージアムのランク D〜LEGEND
    genius: !!rec.genius,
    gtype: int(rec.gtype, 0, 2),
    height: int(rec.height, 100, 250),
    ovr: int(rec.ovr, 0, 200),
    peakOvr: int(rec.peakOvr, 0, 200),
    bestRank: int(rec.bestRank, 1, 30000),
    vals: rec.vals.map(v => int(v, 0, 99)),
    champ: int(rec.champ, 0, 3),
    zones: int(rec.zones, 0, 30),
    path: L.path.filter(k => PATH_KEYS.includes(k)).slice(0, 10),
    pro: !!P,
    proPeak: P ? int(P.peak, 0, 6) : -1,
    proYears: P ? int(P.seasons.length, 0, 40) : 0,
    mvp: P ? int(P.mvp, 0, 40) : 0,
    ring: P ? int(P.ring, 0, 40) : 0,
    jpn: P ? int(P.jpn, 0, 40) : 0,
    retireAge: int(rec.retireAge, 10, 60),
    epilogue: !!rec.epilogue,
  };
}

// 送る(失敗してもゲームは止めない)
export async function sendPlay(play) {
  const d = await db(); if (!d) return false;
  try { await d.fs.addDoc(d.col, { ...play, t: d.fs.serverTimestamp() }); return true; }
  catch (e) { console.warn("記録の送信に失敗", e); return false; }
}
