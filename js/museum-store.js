// レジェンドミュージアムの保存(localStorage の "bs_museum")。画面のことは知らない
// 進行中のゲームとは別のキーに置き、引退した選手だけを残す
export const MUSEUM_V = 1;
export const KEY = "bs_museum";
export const POS5 = ["PG", "SG", "SF", "PF", "C"];
const FULL_LIMIT = 800;      // これより古い選手は、シーズンごとの成績だけ省いて容量を節約する

export function emptyMuseum() {
  return { v: MUSEUM_V, players: [], trophies: {}, best5: Object.fromEntries(POS5.map(p => [p, null])), count: 0 };
}

// 1人分の記録として最低限そろっているか(壊れた記録・改造したバックアップを入れない)
export function validPlayer(p) {
  return !!p && typeof p === "object" && typeof p.id === "string" && p.id.length > 0 && p.id.length <= 64
    && typeof p.name === "string" && POS5.includes(p.pos)
    && Array.isArray(p.vals) && p.vals.length === 6 && p.vals.every(v => Number.isFinite(v) && v >= 0 && v <= 99)
    && typeof p.outcome === "string" && typeof p.rank === "string";
}

// 古い形のデータを今の形に直す。形を変えたら MUSEUM_V を上げて、ここに手順を足す
export function migrate(d) {
  if (!d || typeof d !== "object") return emptyMuseum();
  const m = emptyMuseum();
  // (v1 が最初の形。v2 以降を作ったら: if (d.v < 2) { ...直す... })
  const seen = new Set();
  m.players = (Array.isArray(d.players) ? d.players : []).filter(p => validPlayer(p) && !seen.has(p.id) && seen.add(p.id));
  if (d.trophies && typeof d.trophies === "object") for (const [k, t] of Object.entries(d.trophies)) if (typeof t === "string") m.trophies[k] = t;
  if (d.best5 && typeof d.best5 === "object") for (const p of POS5) m.best5[p] = seen.has(d.best5[p]) ? d.best5[p] : null;
  m.count = Math.max(Number.isFinite(d.count) ? d.count : 0, m.players.length);
  return m;
}

function trim(m) {
  for (let i = FULL_LIMIT; i < m.players.length; i++) {
    const p = m.players[i];
    if (p.pro && p.pro.seasons) p.pro.seasons = null;
  }
}

export function createStore(storage = globalThis.localStorage) {
  const api = {
    // 保存できる環境か(シークレットモードや容量切れでは false)
    available() {
      try { const k = KEY + "_t"; storage.setItem(k, "1"); storage.removeItem(k); return true; } catch { return false; }
    },
    load() {
      try { const raw = storage.getItem(KEY); return raw ? migrate(JSON.parse(raw)) : emptyMuseum(); } catch { return emptyMuseum(); }
    },
    save(m) {
      try { storage.setItem(KEY, JSON.stringify(m)); return true; } catch { return false; }
    },
    // 引退した選手を登録する。同じ ID は二度と入れない。書く直前に読み直すので、別のタブの記録を消さない
    add(rec) {
      if (!validPlayer(rec)) return { added: false, reason: "invalid" };
      const m = api.load();
      if (m.players.some(p => p.id === rec.id)) return { added: false, reason: "dup", museum: m };
      m.players.unshift(rec);
      m.count++;
      trim(m);
      return api.save(m) ? { added: true, museum: m } : { added: false, reason: "full", museum: m };
    },
    remove(id) {
      const m = api.load();
      m.players = m.players.filter(p => p.id !== id);
      for (const p of POS5) if (m.best5[p] === id) m.best5[p] = null;
      api.save(m);
      return m;
    },
    update(fn) {
      const m = api.load(); fn(m); api.save(m); return m;
    },
    // バックアップ(JSON の文字列)
    exportJson() {
      return JSON.stringify({ app: "basuke-slot-museum", exportedAt: new Date().toISOString(), ...api.load() });
    },
    // 復元。mode: "merge" は今の記録に足す(重複は除く)、"replace" は置き換える
    importJson(text, mode = "merge") {
      let d;
      try { d = JSON.parse(text); } catch { return { ok: false, reason: "parse" }; }
      if (!d || d.app !== "basuke-slot-museum") return { ok: false, reason: "format" };
      if (d.v > MUSEUM_V) return { ok: false, reason: "newer" };
      const inc = migrate(d);
      let m;
      if (mode === "replace") m = inc;
      else {
        m = api.load();
        const ids = new Set(m.players.map(p => p.id));
        const add = inc.players.filter(p => !ids.has(p.id));
        m.players = [...m.players, ...add].sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
        for (const [k, t] of Object.entries(inc.trophies)) if (!m.trophies[k] || t < m.trophies[k]) m.trophies[k] = t;
        m.count = Math.max(m.count + add.length, m.players.length);
      }
      trim(m);
      return api.save(m) ? { ok: true, museum: m } : { ok: false, reason: "full" };
    },
  };
  return api;
}
