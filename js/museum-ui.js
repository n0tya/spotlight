// レジェンドミュージアムの画面(歴代選手・トロフィールーム・マイ・ベスト5・歴代記録)
// 選手の詳細・ベスト5 の選手選びは、下から出るシート(#muSheet)を使い回す
import * as E from "./engine.js";
import { RANKS, GTYPE } from "./museum-record.js";
import { POS5 } from "./museum-store.js";
import { TROPHIES, checkTrophies, completion } from "./museum-trophy.js";
import { computeRecords, teamOf } from "./museum-stats.js";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = n => Math.round(n).toLocaleString("ja-JP");
const yen = man => man >= 10000 ? `${(man / 10000).toFixed(man >= 100000 ? 0 : 1)}億円` : `${fmt(man)}万円`;
const PAGE = 60;
// ベスト5 のコートでの立ち位置(%)。ゴールは上
const B5_XY = { C: [50, 22], PF: [80, 42], SF: [20, 42], SG: [76, 74], PG: [26, 78] };
const TABS = [["players", "歴代選手"], ["trophy", "トロフィー"], ["best5", "ベスト5"], ["records", "歴代記録"]];
const POS_NAME = { PG: "ポイントガード", SG: "シューティングガード", SF: "スモールフォワード", PF: "パワーフォワード", C: "センター" };
const BACKUP_KEY = "bs_museum_backup";   // 最後にバックアップした日時(ミュージアムのデータとは別)
const lastBackup = () => { try { return localStorage.getItem(BACKUP_KEY); } catch { return null; } };

export function createMuseumUI({ store, show, modal, toast, onPlay }) {
  const st = { tab: "players", sort: "new", pos: "all", limit: PAGE, fresh: null };

  function open({ fresh = null, tab = "players" } = {}) {
    st.fresh = fresh; st.tab = tab; st.limit = PAGE;
    store.update(m => checkTrophies(m));   // 前の版で登録した選手のぶんの実績も拾う
    render();
    show("museum");
    document.body.dataset.stage = "museum";
  }

  function render() {
    const m = store.load();
    $("muCount").textContent = m.players.length ? `${fmt(m.players.length)}人` : "";
    $("muTabs").innerHTML = TABS.map(([k, nm]) => `<button type="button" role="tab" class="mu-tab" data-k="${k}" aria-selected="${k === st.tab}">${nm}</button>`).join("");
    $("muBody").innerHTML = st.tab === "players" ? players(m) : st.tab === "trophy" ? trophies(m) : st.tab === "best5" ? best5(m) : records(m);
    if (!store.available()) $("muBody").insertAdjacentHTML("afterbegin", `<p class="mu-warn">この画面では記録を保存できません(シークレットモードなど)。ページを閉じると選手は消えます。</p>`);
  }

  function empty() {
    return `<div class="mu-empty">
      <img src="assets/player-adult-forward.png" alt="" class="mu-empty-img">
      <p class="mu-empty-t">まだ伝説はいない</p>
      <p class="mu-empty-s">バスケ人生を最後まで終えると、その選手がここに飾られます。</p>
      <button type="button" class="btn-start mu-go" data-act="play"><span>最初の1人を育てる</span></button>
    </div>`;
  }

  /* ---------- トロフィールーム ---------- */
  function trophies(m) {
    const c = completion(m);
    const items = TROPHIES.map(t => {
      const got = !!m.trophies[t.id];
      return `<button type="button" class="tr-item ${got ? "got" : "lock"}" data-tid="${t.id}">
        <span class="tr-img"><img src="assets/${t.img}.png" alt=""></span>
        <b>${got || !t.secret ? esc(t.name) : "？？？"}</b>
      </button>`;
    });
    const rows = [];
    for (let i = 0; i < items.length; i += 3) rows.push(`<div class="tr-row">${items.slice(i, i + 3).join("")}</div>`);
    return `<div class="tr-head">
        <div class="tr-rate"><span>実績コンプリート率</span><b>${c.pct}<small>%</small></b></div>
        <i class="mu-bar tr-bar"><b style="width:${c.pct}%"></b></i>
        <small class="tr-n">${c.n} / ${c.total} 個</small>
      </div>
      <div class="tr-hall">${rows.join("")}</div>`;
  }
  function trophyInfo(id) {
    const t = TROPHIES.find(x => x.id === id); if (!t) return;
    const at = store.load().trophies[id];
    const hide = !at && t.secret;
    modal({ kicker: at ? `獲得 ${new Date(at).toLocaleDateString("ja-JP")}` : "まだ取っていない実績", title: hide ? "？？？" : t.name, text: hide ? "とても珍しい実績。いつか誰かが届くかもしれない。" : t.desc, options: [{ key: "ok", label: "OK", ok: true }] });
  }

  /* ---------- マイ・ベスト5 ---------- */
  function best5(m) {
    if (!m.players.length) return empty();
    const T = teamOf(m);
    const slot = s => s.p
      ? `<button type="button" class="b5-slot on r-${s.p.rank.toLowerCase()}" data-slot="${s.pos}" style="--x:${B5_XY[s.pos][0]}%;--y:${B5_XY[s.pos][1]}%">
          <span class="b5-pos">${s.pos}</span><img class="${s.p.genius ? "genius" : ""}" src="assets/player-adult-${esc(s.p.body)}.png" alt="">
          <b>${esc(s.p.name)}</b><small>${s.p.rank} ／ 総合${s.p.peakOvr}</small></button>`
      : `<button type="button" class="b5-slot" data-slot="${s.pos}" style="--x:${B5_XY[s.pos][0]}%;--y:${B5_XY[s.pos][1]}%">
          <span class="b5-pos">${s.pos}</span><span class="b5-add">＋</span><small>${m.players.some(p => p.pos === s.pos) ? "選ぶ" : "まだいない"}</small></button>`;
    return `<div class="b5-court" role="group" aria-label="コート"><i class="b5-lane"></i><i class="b5-arc"></i><i class="b5-hoop"></i>${T.slots.map(slot).join("")}</div>
      <div class="b5-sum">
        <div class="b5-grade"><small>チームの格</small><b>${T.grade || `あと${5 - T.members.length}人`}</b></div>
        <div class="c-grid ms-grid"><div><b>${T.members.length ? Math.round(T.avg) : "-"}</b><small>平均 総合</small></div><div><b>${T.members.length ? fmt(T.total) : "-"}</b><small>合計 総合</small></div><div><b>${T.members.length ? T.height.toFixed(1) : "-"}</b><small>平均 身長cm</small></div></div>
        <p class="b5-note">枠をタップして、そのポジションの歴代選手から選びます。対戦はこれから追加予定です。</p>
      </div>`;
  }
  function picker(pos) {
    const m = store.load();
    const cur = m.best5[pos];
    const list = m.players.filter(p => p.pos === pos).sort((a, b) => b.peakOvr - a.peakOvr);
    $("msBody").innerHTML = `
      <p class="m-kicker">マイ・ベスト5</p>
      <h2 class="ms-title b5-pick-t">${pos}<small>${POS_NAME[pos]}</small></h2>
      ${list.length ? `<ul class="b5-list">${list.map(p => `<li><button type="button" class="b5-row${p.id === cur ? " cur" : ""}" data-act="pick" data-pos="${pos}" data-id="${esc(p.id)}">
          <span class="pc-rank r-${p.rank.toLowerCase()}">${p.rank}</span><img src="assets/player-adult-${esc(p.body)}.png" alt="">
          <span class="b5-row-t"><b>${esc(p.name)}</b><small>${esc(p.title)} ／ ${p.height}cm</small></span>
          <em>${p.peakOvr}</em></button></li>`).join("")}</ul>`
        : `<p class="mu-none">${pos} の選手はまだいません。${POS_NAME[pos]}で人生を始めてみよう。</p>`}
      <div class="ms-actions">${cur ? `<button type="button" class="btn-link ms-del" data-act="unset" data-pos="${pos}">この枠を空ける</button>` : ""}<button type="button" class="btn-sub" data-act="close">閉じる</button></div>`;
    $("muSheet").hidden = false; $("msBody").scrollTop = 0;
  }
  function setBest5(pos, id) { store.update(m => { m.best5[pos] = id; }); closeDetail(); render(); }

  /* ---------- 歴代記録 ---------- */
  function records(m) {
    const R = computeRecords(m);
    const val = r => r.money ? yen(r.v) : `${fmt(r.v)}<small>${r.unit || ""}</small>`;
    const best = R.best.length ? `<div class="rc-grid">${R.best.map(r => `<button type="button" class="rc-item" data-id="${esc(r.p.id)}">
        <span class="rc-l">${r.abil != null ? `<img src="assets/ab-${E.ABIL[r.abil][0]}.png" alt="">` : ""}${r.label}</span>
        <b>${val(r)}</b><small class="rc-who">${esc(r.p.name)}(${r.p.pos})</small></button>`).join("")}</div>` : `<p class="mu-none">まだ記録がありません。最初の1人を育てよう。</p>`;
    const totals = `<ul class="rc-totals">${R.totals.map(t => `<li><span>${t.label}</span><b>${fmt(t.v)}<small>${t.unit}</small></b></li>`).join("")}</ul>`;
    const ranks = `<div class="rc-ranks">${RANKS.slice().reverse().map(r => `<span class="r-${r.toLowerCase()}"><i class="pc-rank">${r}</i>${R.ranks[r]}人</span>`).join("")}</div>`;
    const lb = lastBackup();
    return `<h3 class="ms-h">歴代の最高記録</h3>${best}
      <h3 class="ms-h">ミュージアムの合計</h3>${totals}${ranks}
      <h3 class="ms-h">バックアップ</h3>
      <div class="bk-box">
        <p class="bk-t">記録はこの端末のブラウザの中だけに保存されています。ブラウザのデータを消したり、iPhone で長く開かなかったりすると消えることがあります。ときどきファイルに書き出しておきましょう。</p>
        <p class="bk-last">${lb ? `最後のバックアップ: ${new Date(lb).toLocaleString("ja-JP", { dateStyle: "medium", timeStyle: "short" })}` : "まだバックアップしていません"}</p>
        <div class="r-row"><button type="button" class="btn-sub" data-act="export">書き出す</button><button type="button" class="btn-sub" data-act="import">読み込む</button></div>
        <input id="muFile" type="file" accept="application/json,.json" hidden>
      </div>`;
  }
  function exportFile() {
    const blob = new Blob([store.exportJson()], { type: "application/json" });
    const d = new Date(), ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `basuke-museum-${ymd}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    try { localStorage.setItem(BACKUP_KEY, d.toISOString()); } catch { /* なし */ }
    toast("バックアップを書き出しました"); render();
  }
  async function importFile(file) {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { toast("ファイルが大きすぎます"); return; }
    const text = await file.text();
    const k = await modal({ title: "バックアップを読み込む", text: `「${file.name}」を読み込みます。`, options: [
      { key: "merge", label: "今の記録に足す", desc: "今の選手はそのまま。同じ選手は二重に入りません", ok: true },
      { key: "replace", label: "置き換える", desc: "今の記録を消して、ファイルの中身だけにします" },
      { key: "cancel", label: "やめる" }] });
    if (k === "cancel") return;
    if (k === "replace") {
      const y = await modal({ title: "本当に置き換える？", text: "今ミュージアムにいる選手と実績は消えて、元に戻せません。", options: [{ key: "n", label: "やめる", ok: true }, { key: "y", label: "置き換える" }] });
      if (y !== "y") return;
    }
    const res = store.importJson(text, k);
    if (!res.ok) { toast({ parse: "ファイルを読めませんでした", format: "このゲームのバックアップではありません", newer: "新しい版のバックアップです。ページを更新してください", full: "容量がいっぱいで保存できませんでした" }[res.reason] || "読み込めませんでした"); return; }
    store.update(m => checkTrophies(m));
    toast(`読み込みました(${fmt(res.museum.players.length)}人)`); render();
  }

  function sorted(m) {
    let list = m.players.slice();
    if (st.pos !== "all") list = list.filter(p => p.pos === st.pos);
    if (st.sort === "rank") list.sort((a, b) => RANKS.indexOf(b.rank) - RANKS.indexOf(a.rank) || b.tier - a.tier || b.peakOvr - a.peakOvr);
    else if (st.sort === "ovr") list.sort((a, b) => b.peakOvr - a.peakOvr);
    return list;
  }

  function players(m) {
    if (!m.players.length) return empty();
    const list = sorted(m);
    const bar = `<div class="mu-tools">
      <div class="mu-seg" role="group" aria-label="並べ方">${[["new", "新しい順"], ["rank", "ランク順"], ["ovr", "総合順"]].map(([k, nm]) => `<button type="button" data-sort="${k}" aria-pressed="${st.sort === k}">${nm}</button>`).join("")}</div>
      <div class="mu-seg mu-pos" role="group" aria-label="ポジション">${["all", ...POS5].map(k => `<button type="button" data-pos="${k}" aria-pressed="${st.pos === k}">${k === "all" ? "全員" : k}</button>`).join("")}</div>
    </div>`;
    if (!list.length) return bar + `<p class="mu-none">この条件の選手はまだいません。</p>`;
    const more = list.length > st.limit ? `<button type="button" class="btn-sub mu-more" data-act="more">もっと見る(残り ${fmt(list.length - st.limit)}人)</button>` : "";
    return bar + `<div class="mu-grid">${list.slice(0, st.limit).map(card).join("")}</div>` + more;
  }

  function card(p) {
    const r = p.rank.toLowerCase();
    return `<button type="button" class="pcard r-${r}${p.id === st.fresh ? " fresh" : ""}" data-id="${esc(p.id)}">
      <span class="pc-rank">${p.rank}</span>
      <span class="pc-stage"><img class="pc-player${p.genius ? " genius" : ""}" src="assets/player-adult-${esc(p.body)}.png" alt=""></span>
      <img class="pc-badge" src="assets/badge-${esc(p.outcome)}.png" alt="">
      <b class="pc-name">${esc(p.name)}</b>
      <small class="pc-meta">${p.pos}・${p.height}cm${p.genius ? "・天才" : ""}</small>
      <span class="pc-title">${esc(p.title)}</span>
    </button>`;
  }

  /* ---------- 選手の詳細(下から出るシート) ---------- */
  function detail(id) {
    const p = store.load().players.find(x => x.id === id);
    if (!p) return;
    const r = p.rank.toLowerCase();
    const abil = E.ABIL.map(([k, nm], i) => `<li><img src="assets/ab-${k}.png" alt=""><span>${nm}</span><i class="mu-bar"><b style="width:${p.vals[i]}%"></b></i><em>${E.gradeOf(p.vals[i])} ${p.vals[i]}</em></li>`).join("");
    const life = [...p.path.map(x => [x.age, esc(x.label)])];
    if (p.pro) for (const t of p.pro.teams) life.push([t.age, `${esc(E.LEAGUES[t.league].name)}「${esc(t.team)}」`]);
    life.push([p.retireAge, esc(p.retireReason)]);
    if (typeof p.epilogue === "string") life.push(["その後", esc(p.epilogue)]);
    const tours = [["中学", p.tours.jh], ["高校", p.tours.hs], ["大学", p.tours.uni]].filter(x => x[1]).map(([k, v]) => `<li><small>${k}</small>${esc(v)}</li>`).join("");
    const P = p.pro;
    const proBox = P ? `
      <h3 class="ms-h">プロの成績</h3>
      <div class="c-grid ms-grid"><div><b>${P.seasons ? P.seasons.length : "-"}</b><small>プロ年数</small></div><div><b>${fmt(P.total.pts)}</b><small>通算得点</small></div><div><b>${yen(P.earn)}</b><small>生涯年俸</small></div></div>
      <div class="c-grid ms-grid"><div><b>${fmt(P.total.g)}</b><small>出場試合</small></div><div><b>${fmt(P.total.ast)}</b><small>通算アシスト</small></div><div><b>${fmt(P.total.reb)}</b><small>通算リバウンド</small></div></div>
      ${P.seasons ? `<div class="ms-table-wrap"><table class="ms-table"><thead><tr><th>年齢</th><th>所属</th><th>試合</th><th>得点</th><th>A</th><th>R</th></tr></thead><tbody>${P.seasons.map(s => `<tr${s.award || s.jpn || s.mvp || s.ring ? ' class="hl"' : ""}><td>${s.age}</td><td>${esc(E.LEAGUES[s.league].short)}<small>${esc(s.team)}</small></td><td>${s.g}</td><td>${s.pts}</td><td>${s.ast}</td><td>${s.reb}</td></tr>`).join("")}</tbody></table></div>` : `<p class="ms-note">古い記録のため、シーズンごとの成績は省いています。</p>`}` : "";
    $("msBody").innerHTML = `
      <div class="ms-hero r-${r}">
        <span class="pc-rank ms-rank">${p.rank}</span>
        <img class="ms-player${p.genius ? " genius" : ""}" src="assets/player-adult-${esc(p.body)}.png" alt="">
        <img class="ms-badge" src="assets/badge-${esc(p.outcome)}.png" alt="">
      </div>
      <h2 class="ms-title">${esc(p.title)}</h2>
      <p class="ms-who"><b>${esc(p.name)}</b>${E.POS[p.pos].name} ／ ${p.height}cm ／ ${GTYPE[p.gtype] || ""}${p.genius ? ' ／ <i class="c-genius">天才</i>' : ""}</p>
      <div class="c-grid ms-grid"><div><b>${p.peakOvr}</b><small>最高 総合</small></div><div><b>${fmt(p.bestRank)}位</b><small>同学年 最高順位</small></div><div><b>${p.retireAge}歳</b><small>引退</small></div></div>
      <h3 class="ms-h">最終能力</h3><ul class="ms-abil">${abil}</ul>
      ${p.awards.length ? `<h3 class="ms-h">称号</h3><ul class="ms-tags">${p.awards.map(a => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
      ${tours ? `<h3 class="ms-h">大会の最高成績</h3><ol class="c-path ms-path">${tours}</ol>` : ""}
      <h3 class="ms-h">経歴</h3><ol class="c-path ms-path">${life.map(([a, t]) => `<li><small>${typeof a === "number" ? a + "歳" : a}</small>${t}</li>`).join("")}</ol>
      ${proBox}
      <p class="ms-date">登録 ${new Date(p.savedAt).toLocaleString("ja-JP", { dateStyle: "medium", timeStyle: "short" })}</p>
      <div class="ms-actions"><button type="button" class="btn-sub" data-act="close">閉じる</button><button type="button" class="btn-link ms-del" data-act="del" data-id="${esc(p.id)}">この選手を削除</button></div>`;
    $("muSheet").hidden = false;
    $("msBody").scrollTop = 0;
  }
  const closeDetail = () => { $("muSheet").hidden = true; };

  async function del(id) {
    const p = store.load().players.find(x => x.id === id);
    if (!p) return;
    const k = await modal({ title: `${p.name} を削除する？`, text: "ミュージアムから消えて、元に戻せません。育成完了人数は減りません。", options: [{ key: "n", label: "やめる", ok: true }, { key: "y", label: "削除する" }] });
    if (k !== "y") return;
    store.remove(id); closeDetail(); render(); toast("削除しました");
  }

  /* ---------- 操作 ---------- */
  $("muTabs").onclick = e => { const b = e.target.closest(".mu-tab"); if (!b) return; st.tab = b.dataset.k; render(); };
  $("muBody").onclick = e => {
    const c = e.target.closest(".pcard"); if (c) { detail(c.dataset.id); return; }
    const t = e.target.closest(".tr-item"); if (t) { trophyInfo(t.dataset.tid); return; }
    const sl = e.target.closest(".b5-slot"); if (sl) { picker(sl.dataset.slot); return; }
    const rc = e.target.closest(".rc-item"); if (rc) { detail(rc.dataset.id); return; }
    const s = e.target.closest("[data-sort]"); if (s) { st.sort = s.dataset.sort; st.limit = PAGE; render(); return; }
    const p = e.target.closest("[data-pos]"); if (p) { st.pos = p.dataset.pos; st.limit = PAGE; render(); return; }
    const a = e.target.closest("[data-act]"); if (!a) return;
    if (a.dataset.act === "more") { st.limit += PAGE; render(); }
    if (a.dataset.act === "play") onPlay();
    if (a.dataset.act === "export") exportFile();
    if (a.dataset.act === "import") $("muFile").click();
  };
  $("muBody").onchange = e => { if (e.target.id === "muFile") { importFile(e.target.files[0]); e.target.value = ""; } };
  $("muSheet").onclick = e => {
    if (e.target === $("muSheet")) { closeDetail(); return; }
    const a = e.target.closest("[data-act]"); if (!a) return;
    if (a.dataset.act === "close") closeDetail();
    if (a.dataset.act === "del") del(a.dataset.id);
    if (a.dataset.act === "pick") setBest5(a.dataset.pos, a.dataset.id);
    if (a.dataset.act === "unset") setBest5(a.dataset.pos, null);
  };

  return { open, render, closeDetail };
}
