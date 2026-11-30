// 紙吹雪
export function createFx(canvas) {
  const c = canvas.getContext("2d");
  let parts = [], raf = 0;
  const fit = () => { const r = devicePixelRatio || 1; canvas.width = innerWidth * r; canvas.height = innerHeight * r; c.setTransform(r, 0, 0, r, 0, 0); };
  fit(); addEventListener("resize", fit);
  function loop() {
    c.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => p.life > 0);
    for (const p of parts) {
      p.vy += 0.18; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life--;
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = Math.min(1, p.life / 30);
      c.fillStyle = p.col;
      if (p.ball) { c.beginPath(); c.arc(0, 0, p.s, 0, Math.PI * 2); c.fill(); c.strokeStyle = "#3a1a00"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-p.s, 0); c.lineTo(p.s, 0); c.moveTo(0, -p.s); c.lineTo(0, p.s); c.stroke(); }
      else c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      c.restore();
    }
    raf = parts.length ? requestAnimationFrame(loop) : 0;
  }
  return {
    burst(n = 80, cols = ["#ff7a1a", "#ffcf5a", "#ffffff", "#1b2340", "#2bb673"], balls = false) {
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) n = Math.min(n, 20);
      for (let i = 0; i < n; i++) {
        parts.push({ x: innerWidth / 2 + (Math.random() - 0.5) * 120, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 11 - 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, s: 6 + Math.random() * 8, col: cols[i % cols.length], life: 90 + Math.random() * 60, ball: balls && i % 6 === 0 });
      }
      if (!raf) raf = requestAnimationFrame(loop);
    },
  };
}
