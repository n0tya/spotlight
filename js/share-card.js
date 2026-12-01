// 結果カードを1枚の画像(PNG)にする。画面のカードと同じ並びを、キャンバスに描き直す
// ・絵はこのゲームのドット絵(枠・背景・バッジ・ロゴ)。ランクで枠の色が変わる
// ・結果画面を出した時点で先に作っておき、シェア・保存のボタンを押したらすぐ使えるようにする
// d = { rank, life, title, sub, badge, name, info, genius, ovr, rareMain, rareSub, abil:[[名前, 値, 評価]], grid:[[値, 説明]], path:[[小見出し, 文]], url }

const U = 3;                 // 1マス = 3px(360 → 1080px)
const CW = 360, FR = 16, PAD = 14;
const IN = FR + PAD;          // 枠の内側の余白
const DELA = "'Dela Gothic One', sans-serif", ROUND = "'M PLUS Rounded 1c', sans-serif";
const SUBC = "#b9c2e3";
export const RANK_FRAME = { D: "frame-d", C: "frame-c", B: "frame-b", A: "frame-a", S: "frame-s", LEGEND: "frame-legend" };
export const RANK_COLOR = { D: ["#d5dcec", "#7d88a6"], C: ["#d9f3ff", "#58b3e8"], B: ["#e2ffd9", "#5cc46a"], A: ["#fff0c2", "#e0a43a"], S: ["#fff6d6", "#ff7a1a"], LEGEND: null };
const RADAR_LABEL = ["シュート", "ドリブル", "パス", "守備", "リバウンド", "身体"];
const RAINBOW = ["#ff4d7a", "#ff9a3d", "#ffe14a", "#4dffa0", "#4dc8ff", "#a06bff"];

const img = src => new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = src; });

// カードの高さ(歩んだ道の行数で伸びる)
export const cardHeight = d => 482 + (d.grid2 ? 56 : 0) + d.path.length * 21 + 44;

export async function renderCardPNG(d) {
  const CH = cardHeight(d);
  const cv = document.createElement("canvas"); cv.width = CW * U; cv.height = CH * U;
  const g = cv.getContext("2d"); g.scale(U, U);
  await Promise.all([`400 30px ${DELA}`, `800 14px ${ROUND}`, `700 12px ${ROUND}`].map(f => document.fonts.load(f).catch(() => {})));
  const [bg, frame, badge, logo] = await Promise.all([
    img("assets/card-bg.png"), img(`assets/${RANK_FRAME[d.rank] || "frame-c"}.png`), img(`assets/badge-${d.badge}.png`).catch(() => null), img("assets/logo.webp"),
  ]);

  const font = (w, s, f = ROUND) => `${w} ${s}px ${f}`;
  const text = (s, x, y, f, fill, align = "left") => { g.font = f; g.textAlign = align; g.fillStyle = fill; g.fillText(s, x, y); return g.measureText(s).width; };
  const fit = (s, x, y, w, size, f, fill, weight = 400) => { let z = size; g.font = font(weight, z, f); while (z > 10 && g.measureText(s).width > w) g.font = font(weight, --z, f); g.textAlign = "left"; g.fillStyle = fill; g.fillText(s, x, y); };
  const rr = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  const paint = (x0, y0, x1, y1) => {
    const c = RANK_COLOR[d.rank];
    const q = c ? g.createLinearGradient(0, y0, 0, y1) : g.createLinearGradient(x0, 0, x1, 0);
    (c ? [[0, "#ffffff"], [0.45, c[0]], [1, c[1]]] : RAINBOW.map((v, i) => [i / (RAINBOW.length - 1), v])).forEach(([o, v]) => q.addColorStop(o, v));
    return q;
  };

  // 地: 紺 + 背景の絵(ドット絵なので拡大はぼかさない)
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#1b2340"; g.fillRect(0, 0, CW, CH);
  const bh = CW * bg.height / bg.width;
  g.drawImage(bg, 0, 0, CW, Math.max(bh, CH));
  g.fillStyle = "rgba(20,26,52,.35)"; g.fillRect(0, 0, CW, CH);
  if (d.rank === "LEGEND" || d.rank === "S") {   // ホロ(斜めの光の帯)
    const q = g.createLinearGradient(0, 0, CW, CH);
    [[0.2, "rgba(255,255,255,0)"], [0.32, "rgba(255,240,200,.16)"], [0.4, "rgba(255,255,255,0)"], [0.62, "rgba(255,255,255,0)"], [0.7, "rgba(200,220,255,.12)"], [0.78, "rgba(255,255,255,0)"]].forEach(([o, c]) => q.addColorStop(o, c));
    g.fillStyle = q; g.fillRect(0, 0, CW, CH);
  }
  // 枠(96px の画像を 32px ずつの9マスに分けて伸ばす)
  const S = 32, src = [0, S, frame.width - S], len = [S, frame.width - 2 * S, S];
  const dx = [0, FR, CW - FR], dw = [FR, CW - 2 * FR, FR], dy = [0, FR, CH - FR], dh = [FR, CH - 2 * FR, FR];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) if (!(r === 1 && c === 1)) g.drawImage(frame, src[c], src[r], len[c], len[r], dx[c], dy[r], dw[c], dh[r]);
  g.imageSmoothingEnabled = true;

  // 上: ロゴ と 何回目の人生
  const lh = 28, lw = lh * logo.width / logo.height;
  g.drawImage(logo, IN - 4, FR + 8, lw, lh);
  text(`${d.life}回目の人生`, CW - IN, FR + 26, font(800, 11), SUBC, "right");

  // 見出し: バッジ・結末・名前、右にランク
  let y = 62;
  if (badge) { g.imageSmoothingEnabled = false; g.drawImage(badge, IN - 2, y, 58, 58 * badge.height / badge.width); g.imageSmoothingEnabled = true; }
  const tx = IN + 64, tw = CW - IN - tx - 64;
  text("BASKETBALL LIFE RESULT", tx, y + 12, font(800, 9), "#ffb36b");
  fit(d.title, tx, y + 40, tw, 22, DELA, d.rank === "LEGEND" || d.rank === "S" || d.rank === "A" ? paint(tx, y + 20, tx + tw, y + 40) : "#ffffff");
  fit(d.sub, tx, y + 58, tw, 11, ROUND, SUBC, 700);
  // ランクの札
  const rx = CW - IN - 58, ry = y + 2;
  rr(rx, ry, 58, 62, 10, "rgba(0,0,0,.35)");
  text("RANK", rx + 29, ry + 15, font(800, 9), SUBC, "center");
  const rs = d.rank === "LEGEND" ? 15 : 34;
  g.font = font(400, rs, DELA); g.textAlign = "center"; g.fillStyle = paint(rx, ry + 20, rx + 58, ry + 54);
  g.fillText(d.rank, rx + 29, d.rank === "LEGEND" ? ry + 44 : ry + 52);

  // 名前
  y = 140;
  g.fillStyle = "rgba(255,255,255,.14)"; g.fillRect(IN, y, CW - 2 * IN, 1); g.fillRect(IN, y + 40, CW - 2 * IN, 1);
  const nw = text(d.name, IN, y + 27, font(800, 18), "#ffffff");
  let ix = IN + nw + 8;
  ix += text(d.info, ix, y + 26, font(700, 10.5), SUBC);
  if (d.genius) text(" ／ 天才", ix, y + 26, font(900, 10.5), "#ffcf5a");

  // 総合 と めずらしさ
  y = 192;
  rr(IN, y, 92, 64, 12, "rgba(255,255,255,.08)");
  text("総合", IN + 46, y + 18, font(800, 10), SUBC, "center");
  text(String(d.ovr), IN + 46, y + 54, font(400, 30, DELA), "#ffffff", "center");
  const rxx = IN + 100, rw = CW - IN - rxx;
  rr(rxx, y, rw, 64, 12, "rgba(255,255,255,.08)");
  g.font = font(400, 20, DELA); let rsz = 20; while (rsz > 12 && g.measureText(d.rareMain).width > rw - 16) g.font = font(400, --rsz, DELA);
  g.textAlign = "center"; g.fillStyle = "#ffcf5a"; g.fillText(d.rareMain, rxx + rw / 2, y + 32);
  fit(d.rareSub, rxx + (rw - Math.min(rw - 16, (g.font = font(700, 10.5), g.measureText(d.rareSub).width))) / 2, y + 51, rw - 16, 10.5, ROUND, SUBC, 700);

  // 能力: 左にレーダー、右に一覧
  y = 268;
  const cx = IN + 62, cy = y + 66, R = 52, n = d.abil.length;
  const pt = (i, r) => [cx + r * Math.sin(i / n * Math.PI * 2), cy - r * Math.cos(i / n * Math.PI * 2)];
  g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 1;
  for (const k of [1, 0.66, 0.33]) { g.beginPath(); for (let i = 0; i <= n; i++) { const [px, py] = pt(i % n, R * k); i ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); }
  g.beginPath(); for (let i = 0; i <= n; i++) { const [px, py] = pt(i % n, R * Math.max(0.06, d.abil[i % n][1] / 99)); i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.fillStyle = "rgba(255,150,60,.45)"; g.fill(); g.strokeStyle = "#ff9a3d"; g.lineWidth = 2; g.stroke();
  RADAR_LABEL.forEach((nm, i) => { const [px, py] = pt(i, R + 12); text(nm, px, py + 3, font(800, 8), SUBC, "center"); });
  const ax = IN + 140, aw = CW - IN - ax;
  d.abil.forEach(([nm, v, gr], i) => {
    const yy = y + 16 + i * 21;
    text(nm, ax, yy, font(700, 11), SUBC);
    text(`${gr} ${v}`, ax + aw, yy, font(800, 12), "#ffffff", "right");
    rr(ax, yy + 5, aw, 3, 2, "rgba(255,255,255,.12)");
    rr(ax, yy + 5, Math.max(3, aw * v / 99), 3, 2, "#ff9a3d");
  });

  // 数字3つ
  y = 412;
  const gw = (CW - 2 * IN - 12) / 3;
  [d.grid, d.grid2].filter(Boolean).forEach((row, j) => row.forEach(([v, lab], i) => {
    const gx = IN + i * (gw + 6), y = 412 + j * 56;
    rr(gx, y, gw, 50, 10, "rgba(255,255,255,.08)");
    g.font = font(400, 17, DELA); let z = 17; while (z > 10 && g.measureText(v).width > gw - 8) g.font = font(400, --z, DELA);
    g.textAlign = "center"; g.fillStyle = "#ffffff"; g.fillText(v, gx + gw / 2, y + 25);
    text(lab, gx + gw / 2, y + 42, font(700, 9.5), SUBC, "center");
  }));

  // 歩んだ道
  y = 482 + (d.grid2 ? 56 : 0);
  g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(IN + 4, y + 4, 2, d.path.length * 21 - 8);
  d.path.forEach(([k, s], i) => {
    const yy = y + i * 21;
    g.beginPath(); g.arc(IN + 5, yy + 4, 4, 0, Math.PI * 2); g.fillStyle = "#ff7a1a"; g.fill();
    const kw = text(k, IN + 16, yy + 8, font(700, 10), SUBC);
    fit(s, IN + 16 + kw + 6, yy + 8, CW - IN - (IN + 22 + kw), 11.5, ROUND, "#dfe4f5", 700);
  });

  // 下: 遊べる場所
  y = CH - FR - 16;
  text(d.url, CW / 2, y, font(800, 10.5), "#ffffff", "center");
  text("#いつかスポットライトの下で", CW / 2, y + 13, font(700, 9), SUBC, "center");

  return new Promise((ok, ng) => cv.toBlob(b => b ? ok(b) : ng(new Error("画像を作れませんでした")), "image/png"));
}
