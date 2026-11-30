// 効果音(音源ファイルを使わず、その場で合成する)
// パチンコ・ソシャゲ風に「キラキラ・ジャラジャラ・ドーン」を重ねて、当たりほど派手に鳴らす
let ctx = null, bus = null, verb = null, muted = false;
try { muted = localStorage.getItem("bs_mute") === "1"; } catch { /* 保存できなくてもよい */ }

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ctx = new C();
    // 全部の音をまとめて、つぶれないように軽く圧縮する
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
    bus = ctx.createGain(); bus.gain.value = 0.9;
    bus.connect(comp).connect(ctx.destination);
    // 響き(短いやまびこ)。キラキラ音を広げる
    verb = ctx.createGain(); verb.gain.value = 0.22;
    const d = ctx.createDelay(); d.delayTime.value = 0.11;
    const fb = ctx.createGain(); fb.gain.value = 0.38;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3800;
    verb.connect(d); d.connect(lp).connect(fb).connect(d); lp.connect(bus);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
const on = () => !muted && ac();

function tone(freq, dur = 0.08, type = "square", vol = 0.06, when = 0, slide = 0, wet = 0) {
  if (!on()) return;
  const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus); if (wet) { const w = ctx.createGain(); w.gain.value = wet; g.connect(w).connect(verb); }
  o.start(t); o.stop(t + dur + 0.03);
}
function noise(dur = 0.25, vol = 0.12, when = 0, hp = 1200, sweep = 0) {
  if (!on()) return;
  const t = ctx.currentTime + when, n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = sweep ? "bandpass" : "highpass"; f.frequency.setValueAtTime(hp, t); if (sweep) { f.Q.value = 1.2; f.frequency.exponentialRampToValueAtTime(hp * sweep, t + dur); }
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.buffer = buf; s.connect(f).connect(g).connect(bus); s.start(t);
}
// キラッ(高い音を2つ重ねてきらめかせる)
function sparkle(f, when = 0, vol = 0.05) { tone(f, 0.35, "sine", vol, when, 0, 0.8); tone(f * 2.01, 0.25, "sine", vol * 0.5, when + 0.01, 0, 0.8); tone(f * 3, 0.12, "triangle", vol * 0.3, when, 0, 0.6); }
// ドンッ(低い音が下がる)
function boom(when = 0, vol = 0.5) { tone(150, 0.45, "sine", vol, when, 0.25); noise(0.25, 0.12, when, 80, 0); }
// 和音をまとめて鳴らす
function chord(fs, dur, type, vol, when = 0, wet = 0.3) { fs.forEach(f => { tone(f, dur, type, vol, when, 0, wet); tone(f * 1.006, dur, type, vol * 0.6, when, 0, wet); }); }
// コインのチャリン
function coin(when = 0, vol = 0.06) { tone(988, 0.07, "square", vol, when); tone(1319, 0.3, "square", vol, when + 0.07, 0, 0.4); }

const MAJ = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5, 1174.7, 1318.5, 1396.9, 1568, 1760, 1975.5, 2093];

export const Sound = {
  get muted() { return muted; },
  toggle() { muted = !muted; try { localStorage.setItem("bs_mute", muted ? "1" : "0"); } catch { /* なし */ } if (!muted) this.pick(); return muted; },
  unlock() { ac(); },
  // 人生スタート: ドリブル2回 + 上がる音
  dribble() { tone(95, 0.12, "sine", 0.45, 0, 0.45); tone(95, 0.12, "sine", 0.4, 0.16, 0.45); [0, 2, 4, 7].forEach((n, i) => tone(MAJ[n], 0.1, "square", 0.04, 0.3 + i * 0.05)); },
  // ボールがネットを通る音 + キラッ
  swish() { noise(0.4, 0.1, 0, 1800, 2.5); sparkle(1568, 0.12, 0.04); },
  // リールが回っている間のカラカラ(少しずつ音程を揺らす)
  tick() { tone(1500 + Math.random() * 500, 0.018, "square", 0.022); },
  // リールが止まる音。当たりほど高く・厚く。k 番目ほど音程が上がる(連続で止まる気持ちよさ)
  reel(tier = 0, k = 0) {
    const base = MAJ[Math.min(MAJ.length - 1, k + tier)];
    tone(base / 2, 0.06, "square", 0.07); tone(base, 0.14, "triangle", 0.12, 0.01);
    if (tier >= 2) coin(0.03, 0.035 + tier * 0.006);
    if (tier >= 4) { sparkle(base * 2, 0.08, 0.05); chord([base, base * 1.25, base * 1.5], 0.3, "triangle", 0.035, 0.05); }
    if (tier >= 6) { boom(0, 0.35); [0, 2, 4, 7, 9].forEach((n, i) => sparkle(MAJ[Math.min(14, n + 5)], 0.08 + i * 0.045, 0.04)); }
  },
  // 前と同じ呼び方(数字のロール・実績など)
  stop(tier = 0) { this.reel(tier, Math.max(0, tier - 1)); },
  // 数字が増えるときのカウントアップ(進むほど高く)
  count(p = 0) { tone(700 + p * 900, 0.03, "square", 0.03); },
  // ZONE: 上がるうなり + 駆け上がるアルペジオ + ドーン
  zone() {
    noise(0.7, 0.12, 0, 300, 12);
    tone(110, 0.8, "sawtooth", 0.06, 0, 4, 0.2);
    for (let i = 0; i < 12; i++) tone(MAJ[i], 0.09, "square", 0.045, 0.05 + i * 0.045, 0, 0.3);
    boom(0.62, 0.55); chord([523.25, 659.25, 783.99, 1046.5], 0.9, "sawtooth", 0.03, 0.62, 0.5); sparkle(2093, 0.66, 0.05);
  },
  // カットインが入るときのシュッ + ドン
  whoosh() { noise(0.35, 0.16, 0, 500, 8); boom(0.28, 0.4); },
  // ファンファーレ(大会の好成績・プロ契約など)
  fanfare() {
    const seq = [[0, 0], [2, 0.1], [4, 0.2], [7, 0.3]];
    seq.forEach(([n, w]) => tone(MAJ[n], 0.16, "square", 0.05, w, 0, 0.25));
    chord([523.25, 659.25, 783.99, 1046.5], 0.7, "sawtooth", 0.028, 0.42, 0.45);
    tone(1046.5, 0.7, "square", 0.04, 0.42, 0, 0.3);
    [0, 1, 2, 3, 4, 5].forEach(i => coin(0.5 + i * 0.07, 0.025));
    sparkle(2093, 0.5, 0.05); boom(0.42, 0.3);
  },
  // 大当たり: ドーン + 長い上昇アルペジオ + コインじゃらじゃら + 大きな和音
  jackpot() {
    boom(0, 0.6); noise(0.5, 0.1, 0, 600, 6);
    for (let i = 0; i < 15; i++) tone(MAJ[i], 0.08, "square", 0.045, 0.08 + i * 0.035, 0, 0.3);
    const t = 0.62;
    boom(t, 0.55);
    chord([523.25, 659.25, 783.99, 1046.5, 1318.5], 1.4, "sawtooth", 0.025, t, 0.5);
    tone(1046.5, 1.2, "square", 0.035, t, 0, 0.4); tone(261.6, 1.2, "triangle", 0.12, t);
    for (let i = 0; i < 14; i++) coin(t + 0.05 + i * 0.06 + Math.random() * 0.02, 0.022);
    for (let i = 0; i < 6; i++) sparkle(MAJ[8 + (i % 7)], t + 0.1 + i * 0.12, 0.04);
  },
  // 実績解除: キラリン×3 + チャリン
  trophy() { [7, 9, 11, 14].forEach((n, i) => sparkle(MAJ[n], i * 0.07, 0.05)); coin(0.3, 0.04); chord([1046.5, 1318.5, 1568], 0.5, "triangle", 0.03, 0.3, 0.5); },
  // 引退: 試合終了ブザー(少し寂しく)
  buzzer() { tone(180, 0.7, "sawtooth", 0.08); tone(186, 0.7, "sawtooth", 0.06); [392, 349.2, 329.6, 261.6].forEach((f, i) => tone(f, 0.3, "triangle", 0.06, 0.8 + i * 0.18, 0, 0.4)); },
  // ボタン: ポコッ + キラッ
  pick() { tone(660, 0.05, "sine", 0.14, 0, 1.6); sparkle(1760, 0.03, 0.025); },
};
