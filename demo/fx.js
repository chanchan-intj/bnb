// Canvas motion for one mockup. FX is a list of effects in background-image coordinates.
export const scene = (root, FX) => {
const mul = root.querySelector('.mul').getContext('2d');
const scr = root.querySelector('.scrn').getContext('2d');
const top_ = root.querySelector('.back').getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed = 7;
const R = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
const TAU = Math.PI * 2;
const dot = (c, x, y, r, color, a) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${color},${a})`); g.addColorStop(1, `rgba(${color},0)`);
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
};
const clipRects = (c, rects) => { c.beginPath(); rects.forEach(r => c.rect(...r)); c.clip(); };

const make = {
  motes(o) {
    const [x, y, w, h] = o.rect;
    const ps = Array.from({ length: o.n }, () => ({ x: R(x, x + w), y: R(y, y + h), r: R(...o.size), p: R(0, TAU), v: R(5, 18) }));
    return t => ps.forEach(p => {
      const yy = y + ((p.y - y - t * p.v) % h + h) % h, xx = p.x + Math.sin(t * .5 + p.p) * 16;
      const a = .45 + .5 * Math.sin(t * 1.1 + p.p);
      if (a <= 0) return;
      dot(scr, xx, yy, p.r * 3.2, o.color, a * .55); dot(scr, xx, yy, p.r, '255,255,255', a);
    });
  },
  rain(o) {
    const area = o.rects.reduce((s, r) => s + r[2] * r[3], 0);
    const ds = o.rects.flatMap(r => Array.from({ length: Math.round(o.n * r[2] * r[3] / area) }, () => ({ r, x: R(r[0], r[0] + r[2]), y: R(0, r[3]), k: R(.7, 1.3) })));
    return t => { scr.save(); clipRects(scr, o.rects); scr.lineCap = 'round';
      ds.forEach(d => {
        const y = d.r[1] + (d.y + t * o.speed * d.k) % d.r[3], len = o.len * d.k;
        const g = scr.createLinearGradient(d.x, y - len, d.x - len * .14, y);
        g.addColorStop(0, 'rgba(200,220,255,0)'); g.addColorStop(1, `rgba(220,235,255,${o.alpha * d.k})`);
        scr.strokeStyle = g; scr.lineWidth = 1.3 * d.k; scr.beginPath(); scr.moveTo(d.x + len * .14, y - len); scr.lineTo(d.x, y); scr.stroke();
      }); scr.restore(); };
  },
  drops(o) {
    const ds = Array.from({ length: o.n }, (_, i) => { const r = o.rects[i % o.rects.length]; return { r, x: R(r[0] + 4, r[0] + r[2] - 4), y: R(0, r[3]), s: R(1.8, 4), v: R(14, 60), p: R(0, TAU) }; });
    return t => { scr.save(); clipRects(scr, o.rects);
      ds.forEach(d => {
        // a drop hangs, then slides
        const slide = t * d.v + Math.sin(t * .9 + d.p) * d.v * .9;
        const y = d.r[1] + ((d.y + slide) % d.r[3] + d.r[3]) % d.r[3];
        const g = scr.createLinearGradient(d.x, y - 44, d.x, y);
        g.addColorStop(0, 'rgba(190,215,255,0)'); g.addColorStop(1, 'rgba(190,215,255,.34)');
        scr.fillStyle = g; scr.fillRect(d.x - d.s * .4, y - 44, d.s * .8, 44);
        scr.fillStyle = 'rgba(205,225,255,.55)'; scr.beginPath(); scr.ellipse(d.x, y, d.s * .8, d.s * 1.15, 0, 0, TAU); scr.fill();
        scr.fillStyle = 'rgba(255,255,255,.95)'; scr.beginPath(); scr.arc(d.x - d.s * .25, y - d.s * .4, d.s * .32, 0, TAU); scr.fill();
      }); scr.restore(); };
  },
  glow(o) {
    return t => { const f = 1 + .10 * Math.sin(t * 1.7) + .06 * Math.sin(t * 6.1) * Math.sin(t * 2.3);
      dot(scr, o.x, o.y, o.r * f, o.color, o.alpha * f); dot(scr, o.x, o.y, o.r * .28 * f, o.color, o.alpha * 1.4 * f); };
  },
  twinkle(o) {
    const ps = o.pts.map(p => ({ x: p[0], y: p[1], r: p[2], p: R(0, TAU), v: R(.9, 2.6) }));
    return t => ps.forEach(p => {
      const a = Math.pow(.5 + .5 * Math.sin(t * p.v + p.p), 2);
      dot(scr, p.x, p.y, p.r * (2 + 1.6 * a), o.color, o.alpha * a);
      if (a > .7 && p.r < 20) { const l = p.r * 2.6 * a; scr.strokeStyle = `rgba(255,250,225,${(a - .7) * 2.6})`; scr.lineWidth = 1.2;
        scr.beginPath(); scr.moveTo(p.x - l, p.y); scr.lineTo(p.x + l, p.y); scr.moveTo(p.x, p.y - l); scr.lineTo(p.x, p.y + l); scr.stroke(); }
    });
  },
  neon(o) {
    const ps = o.pts.map((p, i) => ({ x: p[0], y: p[1], r: p[2], c: p[3].join(','), p: R(0, TAU), v: R(.6, 2.4), flick: i % 6 === 0 }));
    return t => ps.forEach(p => {
      let a = .12 + .55 * Math.pow(.5 + .5 * Math.sin(t * p.v + p.p), 2);
      if (p.flick && Math.sin(t * 13 + p.p) > .72) a = .05;
      dot(scr, p.x, p.y, p.r * 2.4, p.c, a);
    });
  },
  crt(o) {
    return t => { scr.save(); scr.beginPath(); scr.roundRect(o.x, o.y, o.w, o.h, 14); scr.clip();
      for (let i = 0; i < 260; i++) { scr.fillStyle = `rgba(220,245,255,${Math.random() * .3})`; scr.fillRect(o.x + Math.random() * o.w, o.y + Math.random() * o.h, 3, 2); }
      const y = o.y + (t * 70) % (o.h + 40) - 20; scr.fillStyle = 'rgba(235,250,255,.32)'; scr.fillRect(o.x, y, o.w, 14); scr.restore(); };
  },
  steam(o) {
    return t => { for (let k = 0; k < 3; k++) for (let i = 0; i < 24; i++) {
      const u = ((i / 24) + t * .12 + k * .33) % 1;
      const x = o.x + (k - 1) * 9 + Math.sin(u * 7 + t * 1.3 + k * 2) * 11 * u;
      dot(scr, x, o.y - u * 88, 5 + u * 12, o.color, .16 * Math.sin(u * Math.PI));
    } };
  },
  record(o) {
    return t => { scr.save(); scr.translate(o.cx, o.cy); scr.rotate(o.rot * Math.PI / 180); scr.scale(1, o.ry / o.rx);
      scr.beginPath(); scr.arc(0, 0, o.rx, 0, TAU); scr.arc(0, 0, o.rx * .36, 0, TAU, true); scr.clip();
      scr.rotate(t * 1.6);
      const g = scr.createConicGradient(0, 0, 0);
      [[0, 0], [.07, .55], [.14, 0], [.5, 0], [.57, .34], [.64, 0], [1, 0]].forEach(([s, a]) => g.addColorStop(s, `rgba(${o.color},${a})`));
      scr.fillStyle = g; scr.fillRect(-o.rx, -o.rx, o.rx * 2, o.rx * 2);
      for (let r = o.rx * .42; r < o.rx; r += 9) { scr.strokeStyle = `rgba(${o.color},.28)`; scr.lineWidth = 1; scr.beginPath(); scr.arc(0, 0, r, r * .13, r * .13 + .8); scr.stroke(); }
      scr.restore(); };
  },
  shade(o) {
    const leaf = document.createElement('canvas'); leaf.width = leaf.height = 460;
    const c = leaf.getContext('2d'); c.filter = 'blur(5px)'; c.fillStyle = c.strokeStyle = `rgb(${o.color})`;
    c.lineWidth = 6; c.beginPath(); c.moveTo(230, 10); c.quadraticCurveTo(262, 190, 214, 420); c.stroke();
    for (let i = 0; i < 24; i++) { const y = 40 + i * 15, side = i % 2 ? 1 : -1;
      c.save(); c.translate(236 - (i > 12 ? (i - 12) * 2 : 0), y); c.rotate(side * R(.25, 1.1) + (side < 0 ? Math.PI : 0));
      const l = R(64, 118); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(l * .3, -l * .28, l * .75, -l * .22, l, 0); c.bezierCurveTo(l * .75, l * .22, l * .3, l * .28, 0, 0); c.fill(); c.restore(); }
    return t => o.clusters.forEach(([x, y, s, p]) => {
      mul.save(); mul.translate(x, y - 160); mul.rotate(Math.sin(t * .75 + p) * .085 + Math.sin(t * 1.9 + p * 2) * .018); mul.scale(s, s);
      mul.globalAlpha = o.alpha * 2 * (.85 + .15 * Math.sin(t + p)); mul.drawImage(leaf, -230, 0); mul.restore(); });
  },
  shade_flat(o) { return () => { mul.fillStyle = `rgba(${o.color},${o.alpha})`; mul.fillRect(0, 0, 1376, 768); }; },
  beam(o) {
    return t => [0, 1, 2].forEach(i => {
      scr.save(); scr.translate(o.x + i * o.w * .5 + Math.sin(t * .35 + i) * 36, o.y); scr.rotate(o.a * Math.PI / 180);
      const g = scr.createLinearGradient(0, 0, o.w * .3, 0), a = o.alpha * (.65 + .35 * Math.sin(t * .6 + i * 2));
      g.addColorStop(0, `rgba(${o.color},0)`); g.addColorStop(.5, `rgba(${o.color},${a})`); g.addColorStop(1, `rgba(${o.color},0)`);
      scr.fillStyle = g; scr.fillRect(0, 0, o.w * .3, o.h); scr.restore(); });
  },
  ripples(o) {
    const ps = o.pts.map((p, i) => ({ x: p[0], y: p[1], r: p[2], p: R(0, 1), v: R(.35, .6) }));
    return t => ps.forEach(p => [0, .33, .66].forEach(k => {
      const u = (t * p.v + p.p + k) % 1;
      scr.strokeStyle = `rgba(${o.color},${(1 - u) * .7})`; scr.lineWidth = 1.6 * (1 - u) + .5;
      scr.beginPath(); scr.ellipse(p.x, p.y, 4 + u * p.r, (4 + u * p.r) * .36, 0, 0, TAU); scr.stroke(); }));
  },
  petals(o) {
    const ps = Array.from({ length: o.n }, () => ({ x: R(0, 1500), y: R(0, 900), s: R(7, 13), v: R(24, 56), p: R(0, TAU) }));
    return t => ps.forEach(p => {
      const y = (p.y + t * p.v) % 900 - 30, x = ((p.x - t * p.v * .35 + Math.sin(t * .9 + p.p) * 30) % 1500 + 1500) % 1500 - 60;
      top_.save(); top_.translate(x, y); top_.rotate(t * .7 + p.p); top_.scale(1, .35 + .65 * Math.abs(Math.cos(t * 1.1 + p.p)));
      top_.shadowColor = 'rgba(70,60,40,.22)'; top_.shadowBlur = 6; top_.fillStyle = `rgba(${o.color},.94)`;
      if (o.center) { for (let i = 0; i < 8; i++) { top_.rotate(TAU / 8); top_.beginPath(); top_.ellipse(p.s * .62, 0, p.s * .55, p.s * .22, 0, 0, TAU); top_.fill(); }
        top_.shadowBlur = 0; top_.fillStyle = `rgb(${o.center})`; top_.beginPath(); top_.arc(0, 0, p.s * .28, 0, TAU); top_.fill(); }
      else { top_.beginPath(); top_.moveTo(-p.s, 0); top_.quadraticCurveTo(0, -p.s * .75, p.s, 0); top_.quadraticCurveTo(0, p.s * .75, -p.s, 0); top_.fill(); }
      top_.restore(); });
  },
  rainbow(o) {
    const hues = [350, 30, 55, 140, 200, 260];
    return t => [-2.55, -2.0, -1.45, -1.0, .15, 2.9].forEach((ang, i) => {
      const a = ang + Math.sin(t * .45 + i) * .09, len = 520 + 60 * Math.sin(t * .7 + i * 2), al = o.alpha * (.6 + .4 * Math.sin(t * .9 + i * 1.7));
      hues.forEach((h, k) => { const b = a + (k - 2.5) * .022;
        const g = scr.createLinearGradient(o.x, o.y, o.x + Math.cos(b) * len, o.y + Math.sin(b) * len);
        g.addColorStop(0, `hsla(${h},95%,66%,${al})`); g.addColorStop(1, `hsla(${h},95%,70%,0)`);
        scr.strokeStyle = g; scr.lineWidth = 13; scr.beginPath(); scr.moveTo(o.x, o.y); scr.lineTo(o.x + Math.cos(b) * len, o.y + Math.sin(b) * len); scr.stroke(); }); });
  },
  rainbow_front(o) {
    return t => { for (let i = 0; i < o.n; i++) {
      const x = ((t * 34 + i * 420) % 1900) - 300;
      top_.save(); top_.globalCompositeOperation = 'source-over'; top_.translate(x, 0); top_.rotate(.42);
      const g = top_.createLinearGradient(0, 0, 90, 0);
      ['255,120,150', '255,190,110', '255,235,120', '130,230,170', '130,190,255', '190,150,255'].forEach((c, k) => g.addColorStop(.08 + k * .17, `rgba(${c},.13)`));
      g.addColorStop(0, 'rgba(255,120,150,0)'); g.addColorStop(1, 'rgba(190,150,255,0)');
      top_.fillStyle = g; top_.fillRect(0, -300, 90, 1500); top_.restore(); } };
  },
  glints(o) {
    const ps = o.pts.map((p, i) => ({ x: p[0], y: p[1], p: i * 1.9 }));
    return t => ps.forEach(p => { const a = Math.pow(Math.max(0, Math.sin(t * 1.5 + p.p)), 4); if (a < .02) return;
      const l = 30 * a; dot(scr, p.x, p.y, 26 * a, o.color, a);
      scr.strokeStyle = `rgba(${o.color},${a})`; scr.lineWidth = 1.6; scr.beginPath(); scr.moveTo(p.x - l, p.y); scr.lineTo(p.x + l, p.y); scr.moveTo(p.x, p.y - l); scr.lineTo(p.x, p.y + l); scr.stroke(); });
  },
};
make.clouds = o => {
  const cs = o.rects.flatMap(r => Array.from({ length: 4 }, () => ({ r, x: R(0, r[2]), y: R(r[1] + 20, r[1] + r[3] * .38), s: R(34, 70), v: R(5, 11) })));
  return t => { scr.save(); clipRects(scr, o.rects);
    cs.forEach(c => { const x = c.r[0] - c.s * 2 + (c.x + t * c.v) % (c.r[2] + c.s * 4);
      scr.save(); scr.translate(x, c.y); scr.scale(2.2, .7); dot(scr, 0, 0, c.s, '255,255,255', .42); dot(scr, c.s * .5, -c.s * .25, c.s * .7, '255,255,255', .34); scr.restore(); });
    scr.restore(); };
};
make.fireflies = o => {
  const [x, y, w, h] = o.rect;
  const ps = Array.from({ length: o.n }, () => ({ x: R(x, x + w), y: R(y, y + h), a: R(.25, .7), b: R(.2, .6), p: R(0, TAU), r: R(2, 3.4) }));
  return t => ps.forEach(p => {
    const px = p.x + Math.sin(t * p.a + p.p) * 42 + Math.sin(t * p.b * 2.3) * 14, py = p.y + Math.cos(t * p.b + p.p) * 30;
    const a = Math.pow(.5 + .5 * Math.sin(t * (1 + p.a) + p.p), 2);
    dot(scr, px, py, p.r * 6, o.color, .55 * a); dot(scr, px, py, p.r, '255,255,235', .25 + .75 * a);
  });
};
make.snow = o => {
  const area = o.rects.reduce((s, r) => s + r[2] * r[3], 0);
  const ps = o.rects.flatMap(r => Array.from({ length: Math.round(o.n * r[2] * r[3] / area) }, () => ({ r, x: R(0, r[2]), y: R(0, r[3]), s: R(.8, 2.4), v: R(14, 40), p: R(0, TAU) })));
  return t => { scr.save(); clipRects(scr, o.rects);
    ps.forEach(p => { const y = p.r[1] + (p.y + t * p.v) % p.r[3], x = p.r[0] + p.x + Math.sin(t * .7 + p.p) * 8; dot(scr, x, y, p.s * 2, '255,255,255', .85); });
    scr.restore(); };
};
make.snowfall = o => {
  const ps = Array.from({ length: o.n }, () => ({ x: R(0, 1360), y: R(0, 850), s: R(2, 5.5), v: R(18, 46), p: R(0, TAU) }));
  return t => ps.forEach(p => { const y = (p.y + t * p.v) % 870 - 10, x = p.x + Math.sin(t * .6 + p.p) * 24; dot(top_, x, y, p.s * 1.6, o.color, .8); });
};
const list = FX.map(o => make[o.t](o));
return t => {
  mul.clearRect(0, 0, 1376, 768); scr.clearRect(0, 0, 1376, 768); top_.clearRect(0, 0, 1360, 850);
  list.forEach(f => f(t));
};
};
