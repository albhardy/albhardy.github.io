// Logo motions, shared by the header logo (Header.astro) and the logo motion
// lab (src/pages/lab/logo-motion/). Each runner animates one or more logo SVGs
// drawn by LogoLabMark.astro and resolves when the logo is back to normal.
// Styles live in src/styles/_logo-motion.scss.

const random = (min: number, max: number) => min + Math.random() * (max - min);
/* ---------- Liquid refill (same timeline as the header logo) ---------- */
const easeInOut = (p: number) => 0.5 - Math.cos(Math.PI * p) / 2;
function drawLiquid(paths: SVGPathElement[], level: number, amplitude: number, phase: number, tilt: number) {
  let d = '';
  for (let x = -2; x <= 42; x += 1) {
    const wave =
      Math.sin((2 * Math.PI * x) / 14 + phase) * 0.7 + Math.sin((2 * Math.PI * x) / 7.3 - 1.7 * phase) * 0.3;
    d += (d ? 'L' : 'M') + x + ' ' + (level + amplitude * wave + tilt * (x - 20)).toFixed(2);
  }
  paths.forEach((p) => p.setAttribute('d', d + 'L42 44L-2 44Z'));
}
export function runLiquid(marks: SVGSVGElement[]): Promise<void> {
  return new Promise((done) => {
    const paths = marks.flatMap((m) => [...m.querySelectorAll<SVGPathElement>('.lm-liquid')]);
    const FULL = -3, EMPTY = 42, DRAIN = 1800, PAUSE = 900, FILL = 2000;
    const start = performance.now();
    const frame = (now: number) => {
      const t = now - start;
      const phase = t * 0.006;
      if (t < DRAIN) {
        const p = t / DRAIN;
        drawLiquid(paths, FULL + (EMPTY - FULL) * easeInOut(p), 0.4 + 1.3 * Math.sin(Math.PI * p), phase, 0.05 * Math.sin(3 * Math.PI * p) * (1 - p));
      } else if (t < DRAIN + PAUSE) {
        drawLiquid(paths, EMPTY, 0.4, phase, 0);
      } else if (t < DRAIN + PAUSE + FILL) {
        const p = (t - DRAIN - PAUSE) / FILL;
        drawLiquid(paths, EMPTY + (FULL - EMPTY) * easeInOut(p), 0.5 + 1.8 * Math.sin(Math.PI * p), phase * 1.3, 0.07 * Math.sin(4 * Math.PI * p) * (1 - p));
      } else {
        paths.forEach((p) => p.setAttribute('d', 'M-2 -2H42V42H-2Z'));
        done();
        return;
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const HOLE = { x: 22.47, y: 16.82, r: 7.71 }; // the logo's hole (LOGO_HOLE in site.ts)
const smooth = (p: number) => p * p * (3 - 2 * p);
const clamp01 = (p: number) => Math.min(1, Math.max(0, p));

/* ---------- Spark of inspiration ---------- */
// 1) Swirl: the hole spins like a whirlpool (fast, then slowing) as red floods
// in; the white left over curls into three liquid lobes (the gooey filter
// joins and stretches them). 2) Flow: the lobes keep flowing round each other.
// 3) Glow: the middle swells as the lobes draw in. 4) Eureka: a white star
// flashes, rays and sparks burst out, the logo pops. 5) Open: the light widens
// into the hole, ending as the logo.
const RING = { x: 22.7, y: 16.43 }; // centre of the ring
function sparkBurst(rays: Element) {
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + random(-0.1, 0.1);
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('x1', (RING.x + Math.cos(a) * 15).toFixed(2));
    line.setAttribute('y1', (RING.y + Math.sin(a) * 15).toFixed(2));
    line.setAttribute('x2', (RING.x + Math.cos(a) * 19).toFixed(2));
    line.setAttribute('y2', (RING.y + Math.sin(a) * 19).toFixed(2));
    rays.appendChild(line);
    line.animate(
      [
        { transform: 'translate(0, 0)', opacity: 1 },
        { transform: `translate(${(Math.cos(a) * 6).toFixed(2)}px, ${(Math.sin(a) * 6).toFixed(2)}px)`, opacity: 0 },
      ],
      { duration: 550, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
    ).onfinish = () => line.remove();
    const dot = document.createElementNS(SVG_NS, 'circle');
    const b = a + Math.PI / 10;
    dot.setAttribute('cx', (RING.x + Math.cos(b) * 14).toFixed(2));
    dot.setAttribute('cy', (RING.y + Math.sin(b) * 14).toFixed(2));
    dot.setAttribute('r', random(0.7, 1.1).toFixed(2));
    rays.appendChild(dot);
    dot.animate(
      [
        { transform: 'translate(0, 0)', opacity: 1 },
        { transform: `translate(${(Math.cos(b) * 10).toFixed(2)}px, ${(Math.sin(b) * 10 + 3).toFixed(2)}px)`, opacity: 0 },
      ],
      { duration: 750, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
    ).onfinish = () => dot.remove();
  }
}
export function runSpark(marks: SVGSVGElement[]): Promise<void> {
  return new Promise((done) => {
    const parts = marks.map((m) => {
      const mind = m.querySelector('.lm-spark-mind')!;
      mind.replaceChildren();
      const drops = Array.from({ length: 4 }, () => {
        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('r', '0');
        mind.appendChild(c);
        return c;
      });
      return {
        body: m.querySelector<SVGGElement>('.lm-body')!,
        fill: m.querySelector<SVGCircleElement>('.lm-spark-fill')!,
        core: m.querySelector<SVGCircleElement>('.lm-spark-core')!,
        star: m.querySelector<SVGPathElement>('.lm-spark-star')!,
        rays: m.querySelector('.lm-spark-rays')!,
        mind,
        drops,
      };
    });
    const SWIRL = 950, FLOW = 1800, GLOW = 400, FLASH = 450, OPEN = 650;
    const T_FLOW = SWIRL, T_GLOW = T_FLOW + FLOW, T_FLASH = T_GLOW + GLOW, END = T_FLASH + FLASH + OPEN;
    const spin = Math.random() < 0.5 ? 1 : -1; // the whirlpool can turn either way
    const start = performance.now();
    let last = start;
    let turn = random(0, Math.PI * 2);
    let burst = false;
    const frame = (now: number) => {
      const t = Math.min(now - start, END);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const swirlP = clamp01(t / SWIRL);
      const glowP = clamp01((t - T_GLOW) / GLOW);
      const flashP = clamp01((t - T_FLASH) / FLASH);
      const openP = clamp01((t - T_FLASH - FLASH) / OPEN);

      // The whirlpool spins fast at first and slows to a lazy flow.
      turn += spin * (2.2 + 7 * Math.pow(1 - swirlP, 2)) * dt;
      // Droplets [middle, three lobes]. At the start the middle drop is the
      // whole hole; it shrinks as the red floods in, and the lobes it leaves
      // curl inwards from near the hole's edge into the flowing shape.
      const s = easeInOut(swirlP);
      const settle = smooth(glowP);
      const drops = [0, 1, 2, 3].map((i) => {
        if (i === 0) return { x: HOLE.x, y: HOLE.y, r: HOLE.r + (2.2 - HOLE.r) * s + 1.3 * settle };
        const a = turn + (i * 2 * Math.PI) / 3;
        const wobble = 0.25 * s * Math.sin(t * 0.0023 + i * 2.1);
        const reach = (5.5 + (4.4 - 5.5) * s) * (1 + wobble) * (1 - 0.3 * settle);
        return {
          x: HOLE.x + Math.cos(a) * reach,
          y: HOLE.y + Math.sin(a) * reach * 0.92,
          r: 2 + 0.45 * s * Math.sin(t * 0.003 + i),
        };
      });
      const dropsOn = flashP < 0.35; // the flash takes over from the drop

      // One pop at the flash.
      const scale = flashP > 0 ? 1 + 0.08 * Math.sin(Math.PI * Math.min(1, flashP * 1.6)) : 1;
      // Flash: a white star swells in the middle, then gives way to the light.
      const starScale = flashP > 0 ? 9 * Math.sin(Math.PI * Math.min(1, flashP * 1.1)) * (1 - 0.3 * openP) : 0;
      const starRot = 45 * flashP;
      // The light grows a little during the flash, then opens to the hole's size
      // (overshooting by about 5% before it settles).
      const core = openP > 0 ? Math.max(2.5, HOLE.r * backOutSpark(openP)) : flashP > 0.5 ? 5 * (flashP - 0.5) : 0;

      parts.forEach((k) => {
        k.fill.setAttribute('r', (HOLE.r + 0.6).toFixed(2));
        k.body.setAttribute('transform', `translate(${RING.x} ${RING.y}) scale(${scale.toFixed(4)}) translate(${-RING.x} ${-RING.y})`);
        k.drops.forEach((c, i) => {
          const d = drops[i];
          c.setAttribute('cx', d.x.toFixed(2));
          c.setAttribute('cy', d.y.toFixed(2));
          c.setAttribute('r', dropsOn ? Math.max(0, d.r).toFixed(2) : '0');
        });
        k.star.setAttribute('transform', `translate(${HOLE.x} ${HOLE.y}) rotate(${starRot.toFixed(1)}) scale(${starScale.toFixed(3)})`);
        k.core.setAttribute('r', Math.max(0, core).toFixed(2));
      });

      // Eureka: rays and sparks burst outwards, once.
      if (!burst && flashP > 0) {
        burst = true;
        parts.forEach((k) => sparkBurst(k.rays));
      }
      if (t < END) return void requestAnimationFrame(frame);
      // Done: the logo underneath has the real hole.
      parts.forEach((k) => {
        k.fill.setAttribute('r', '0');
        k.core.setAttribute('r', '0');
        k.star.setAttribute('transform', `translate(${HOLE.x} ${HOLE.y}) scale(0)`);
        k.body.removeAttribute('transform');
        k.mind.replaceChildren();
      });
      done();
    };
    requestAnimationFrame(frame);
  });
}
// Ease with a small overshoot (the spark popping in, the light opening).
const backOutSpark = (u: number) => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2); // peaks about 5% over

/* ---------- Dolphin leap ---------- */
// The body follows a path; its nose (the top of the ring) always points the
// way it's travelling, so it noses up out of the water, levels off and noses
// down on the way back in, like a real leap. The water line hides whatever is
// below the surface. Leaping left mirrors it, so the fin (the speech tail)
// stays on top.
const WATER = 33; // the water line, in logo units
const DOLPHIN = 0.62; // its size while leaping
type Point = { x: number; y: number };
const quad = (a: Point, c: Point, b: Point, u: number): Point => ({
  x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * c.x + u * u * b.x,
  y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * c.y + u * u * b.y,
});
const leap = (x0: number, x1: number, apex: number) => (u: number): Point => ({
  x: x0 + (x1 - x0) * u,
  y: 46 - 4 * (46 - apex) * u * (1 - u),
});
// Each step: how long it takes, where the body is (u from 0 to 1), its size,
// and which way it faces (1 right, -1 left).
// `drain` (0 to 1) lowers and fades the water.
const DOLPHIN_STEPS: {
  ms: number;
  at: (u: number) => Point;
  size: (u: number) => number;
  face: number;
  spyhop?: boolean;
  drain?: (u: number) => number;
  /** Stay upright (no turning to follow the path). */
  still?: boolean;
  /** Landing squash (0 = none): wider and shorter, with its base kept on the spot. */
  squash?: (u: number) => number;
}[] = [
  // Dive: arc forward from the logo's place and nose into the water.
  { ms: 700, at: (u) => quad({ x: 20, y: 20 }, { x: 27, y: 8 }, { x: 28, y: 46 }, u), size: (u) => 1 + (DOLPHIN - 1) * smooth(u), face: 1 },
  { ms: 180, at: () => ({ x: 3, y: 60 }), size: () => DOLPHIN, face: 1 }, // under water
  { ms: 1000, at: leap(3, 37, 6), size: () => DOLPHIN, face: 1 }, // leap right
  { ms: 180, at: () => ({ x: 37, y: 60 }), size: () => DOLPHIN, face: -1 }, // turn under water
  { ms: 900, at: leap(37, 5, 12), size: () => DOLPHIN, face: -1 }, // leap left
  { ms: 220, at: () => ({ x: 4, y: 60 }), size: () => DOLPHIN, face: 1 }, // under water
  // Last leap, already full size and upright the whole way: out of the water
  // at the lower left, up the diagonal to a peak just above its spot, then down
  // onto it (a real jump: steady gravity, slowing sideways as it lands).
  {
    ms: 950,
    at: (u) => ({ x: -10 + 30 * (1 - (1 - u) * (1 - u)), y: 54 - 90.7 * u + 56.7 * u * u }),
    size: () => 1,
    face: 1,
    still: true,
  },
  // Landing: a soft squash and rebound on the spot.
  { ms: 320, at: () => ({ x: 20, y: 20 }), size: () => 1, face: 1, still: true, squash: (u) => 0.06 * Math.sin(Math.PI * u) * (1 - 0.4 * u) },
  // Then it looks around and blinks as the water drains away.
  { ms: 900, at: () => ({ x: 20, y: 20 }), size: () => 1, face: 1, spyhop: true, drain: (u) => smooth(clamp01((u - 0.15) / 0.7)) },
];
function splash(group: Element, x: number, big: boolean) {
  const ring = document.createElementNS(SVG_NS, 'ellipse');
  ring.setAttribute('cx', x.toFixed(2));
  ring.setAttribute('cy', String(WATER));
  ring.setAttribute('rx', '8');
  ring.setAttribute('ry', '1.4');
  ring.style.transformBox = 'fill-box';
  ring.style.transformOrigin = 'center';
  group.appendChild(ring);
  ring.animate(
    [
      { transform: 'scale(0.12)', opacity: 0.9 },
      { transform: 'scale(1)', opacity: 0 },
    ],
    { duration: 700, easing: 'ease-out' }
  ).onfinish = () => ring.remove();
  const n = big ? 7 : 5;
  for (let i = 0; i < n; i++) {
    const d = document.createElementNS(SVG_NS, 'circle');
    d.setAttribute('cx', x.toFixed(2));
    d.setAttribute('cy', String(WATER));
    d.setAttribute('r', random(0.45, 0.85).toFixed(2));
    group.appendChild(d);
    const vx = random(-5, 5), up = random(5, big ? 10 : 7);
    // A droplet's arc: up, then back down under gravity.
    d.animate(
      [0, 0.25, 0.5, 0.75, 1].map((p) => ({
        transform: `translate(${(vx * p).toFixed(2)}px, ${(-up * 4 * p * (1 - p) + 2 * p).toFixed(2)}px)`,
        opacity: p < 0.8 ? 1 : 0,
      })),
      { duration: 650, easing: 'linear' }
    ).onfinish = () => d.remove();
  }
}
export function runDolphin(marks: SVGSVGElement[]): Promise<void> {
  return new Promise((done) => {
    const parts = marks.map((m) => ({
      m,
      body: m.querySelector<SVGGElement>('.lm-body')!,
      clip: m.querySelector<SVGRectElement>('.lm-water-clip')!,
      water: m.querySelector<SVGPathElement>('.lm-water')!,
      splash: m.querySelector('.lm-splash')!,
      pupil: m.querySelector<SVGGElement>('.lm-pupil')!,
      lid: m.querySelector('.lm-lid')!,
    }));
    const total = DOLPHIN_STEPS.reduce((n, st) => n + st.ms, 0);
    const start = performance.now();
    let prevY = 20;
    let blinked = false;
    parts.forEach((k) => k.m.classList.add('is-swimming'));
    const frame = (now: number) => {
      const t = Math.min(now - start, total);
      let i = 0, t0 = 0;
      while (i < DOLPHIN_STEPS.length - 1 && t >= t0 + DOLPHIN_STEPS[i].ms) t0 += DOLPHIN_STEPS[i++].ms;
      const step = DOLPHIN_STEPS[i];
      const u = clamp01((t - t0) / step.ms);
      const p = step.at(u);
      const size = step.size(u);
      // Nose along the direction of travel (sampled just ahead on the path).
      const q = step.at(Math.min(1, u + 0.01));
      const back = step.at(Math.max(0, u - 0.01));
      let rot = step.spyhop ? 0 : (Math.atan2(q.y - back.y, (q.x - back.x) * step.face) * 180) / Math.PI + 90;
      if (i === 0) rot *= smooth(Math.min(1, u * 2.5)); // ease out of the logo's upright pose
      if (step.still) rot = 0;
      // Squash keeps the base (18 units below the centre) planted on the spot.
      const sq = step.squash ? step.squash(u) : 0;
      const transform = `translate(${p.x.toFixed(2)} ${(p.y + 18 * sq).toFixed(2)}) scale(${(step.face * size * (1 + 0.8 * sq)).toFixed(3)} ${(size * (1 - sq)).toFixed(3)}) rotate(${rot.toFixed(2)}) translate(-20 -20)`;

      // The water: appears as it dives in, drains away at the end.
      const drained = step.drain ? step.drain(u) : 0;
      const waterY = WATER + 14 * drained;
      const waterOpacity = i === 0 ? smooth(Math.min(1, u * 1.6)) : 1 - drained;
      let wave = '';
      for (let x = -10; x <= 50; x += 2) wave += (wave ? 'L' : 'M') + x + ' ' + (waterY + 0.35 * Math.sin(x * 0.45 + t * 0.006)).toFixed(2);

      // The eye looks ahead; in the spyhop it looks left, right, then blinks.
      let lookX = 0, lookY = -3;
      if (step.spyhop) {
        lookX = 3 * Math.sin(u * Math.PI * 2);
        lookY = -0.5;
        if (!blinked && u > 0.75) {
          blinked = true;
          parts.forEach((k) => {
            k.lid.classList.remove('is-blinking');
            void (k.lid as SVGElement).getBoundingClientRect();
            k.lid.classList.add('is-blinking');
          });
        }
      }
      parts.forEach((k) => {
        k.body.setAttribute('transform', transform);
        k.clip.setAttribute('height', String(waterY + 60));
        k.water.setAttribute('d', wave);
        k.water.style.opacity = String(waterOpacity);
        k.pupil.style.transform = `translate(${lookX.toFixed(2)}px, ${lookY.toFixed(2)}px)`;
      });
      // Splash whenever it breaks the surface, out or in.
      if (!drained && (prevY - WATER) * (p.y - WATER) < 0 && Math.abs(p.y - prevY) < 10) {
        parts.forEach((k) => splash(k.splash, p.x, p.y < prevY));
      }
      prevY = p.y;
      if (t < total) return void requestAnimationFrame(frame);
      parts.forEach((k) => {
        k.body.removeAttribute('transform');
        k.clip.setAttribute('height', '160');
        k.water.setAttribute('d', '');
        k.m.classList.remove('is-swimming');
        k.pupil.style.transform = '';
      });
      done();
    };
    requestAnimationFrame(frame);
  });
}

/* ---------- Rocket launch ---------- */
// Tilt 30.5° anticlockwise so the two tails become symmetrical fins, ignite
// (rumble, flame, smoke), lift off through clouds and out of view, then come
// back up from below, throttle down onto the spot and tilt upright again.
// Every launch is different (drift, speed, clouds), and now and then there's
// a surprise: a sputter, a barrel roll, a twinkle or a wobble on landing.
const ROCKET_TILT = -30.5;
const FLAME_BASE = { x: 15.6, y: 27.2 }; // where the flame starts, in logo units
function rocketPoint(px: number, py: number, x: number, y: number, rot: number, rollX: number) {
  const a = (rot * Math.PI) / 180;
  const dx = px - 20, dy = py - 20;
  return { x: x + (dx * Math.cos(a) - dy * Math.sin(a)) * rollX, y: y + dx * Math.sin(a) + dy * Math.cos(a) };
}
function puff(group: Element, x: number, y: number, dx: number, dy: number, r: number, ms: number) {
  const c = document.createElementNS(SVG_NS, 'circle');
  c.setAttribute('cx', x.toFixed(2));
  c.setAttribute('cy', y.toFixed(2));
  c.setAttribute('r', r.toFixed(2));
  c.style.transformBox = 'fill-box';
  c.style.transformOrigin = 'center';
  group.appendChild(c);
  c.animate(
    [
      { transform: 'translate(0, 0) scale(0.5)', opacity: 0.95 },
      { transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) scale(2.2)`, opacity: 0 },
    ],
    { duration: ms, easing: 'cubic-bezier(0.2, 0.6, 0.3, 1)' }
  ).onfinish = () => c.remove();
}
function cloud(group: Element, x: number, size: number, ms: number, delay: number) {
  const g = document.createElementNS(SVG_NS, 'g');
  [
    [-3.2, 0.4, 2.6],
    [-0.6, -1.4, 3.4],
    [2.6, -0.4, 3],
    [4.8, 0.8, 2.2],
    [0.6, 1.2, 2.6],
  ].forEach(([cx, cy, r]) => {
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('cx', (x + cx * size).toFixed(2));
    c.setAttribute('cy', (cy * size).toFixed(2));
    c.setAttribute('r', (r * size).toFixed(2));
    g.appendChild(c);
  });
  group.appendChild(g);
  // Clouds rush downwards past the climbing rocket.
  g.animate([{ transform: 'translate(0, -30px)' }, { transform: 'translate(0, 80px)' }], {
    duration: ms,
    delay,
    easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)',
    fill: 'backwards',
  }).onfinish = () => g.remove();
}
export function runRocket(marks: SVGSVGElement[]): Promise<void> {
  return new Promise((done) => {
    const parts = marks.map((m) => ({
      body: m.querySelector<SVGGElement>('.lm-body')!,
      flames: [...m.querySelectorAll<SVGLineElement>('.lm-flame-line')],
      smoke: m.querySelector('.lm-smoke')!,
      back: m.querySelector('.lm-clouds--back')!,
      front: m.querySelector('.lm-clouds--front')!,
      twinkle: m.querySelector('.lm-twinkle')!,
    }));
    // This launch's personality.
    const drift = random(-7, 7); // sideways drift on the way up
    const climb = random(850, 1100); // how long it takes to leave
    const sputter = Math.random() < 0.25;
    const roll = !sputter && Math.random() < 0.25;
    const twinkle = Math.random() < 0.35;
    const wobble = Math.random() < 0.35;
    const clouds = 1 + Math.floor(Math.random() * 3);
    const TILT = 450, IGNITE = 750, GONE = 450, RETURN = 1050, SETTLE = 550;
    const T_IGNITE = TILT, T_LIFT = TILT + IGNITE, T_GONE = T_LIFT + climb, T_RETURN = T_GONE + GONE;
    const T_SETTLE = T_RETURN + RETURN, END = T_SETTLE + SETTLE;
    const start = performance.now();
    let nextPuff = T_IGNITE + 60;
    let cloudsSent = false, twinkled = false;
    const frame = (now: number) => {
      const t = Math.min(now - start, END);
      let x = 20, y = 20, rot = ROCKET_TILT, flame = 0, rollX = 1;
      if (t < T_IGNITE) {
        // Tilt back, with a little overshoot.
        const p = t / TILT;
        rot = ROCKET_TILT * backOutSpark(p);
      } else if (t < T_LIFT) {
        // Ignition: the flame grows and flickers, and the rocket rumbles.
        const p = (t - T_IGNITE) / IGNITE;
        flame = 0.75 * smooth(clamp01(p * 1.6)) * (0.85 + 0.15 * Math.sin(t * 0.06));
        x += 0.35 * Math.sin(t * 0.11) * p;
        y += 0.2 * Math.sin(t * 0.17) * p;
      } else if (t < T_GONE) {
        // Lift-off: accelerate up and out of view, drifting and leaning a little.
        const p = (t - T_LIFT) / climb;
        let e = p * p * p;
        flame = (1.05 + 0.2 * Math.sin(t * 0.08)) * (0.9 + 0.1 * Math.random());
        if (sputter && p > 0.22 && p < 0.36) {
          // The engine coughs: the flame dies for a moment and it sags a little.
          flame = 0.15;
          e -= 0.012 * Math.sin(((p - 0.22) / 0.14) * Math.PI);
        }
        x = 20 + drift * e * 3;
        y = 20 - 95 * e;
        rot = ROCKET_TILT + drift * 1.2 * Math.min(1, p * 2);
        if (roll && p > 0.3 && p < 0.75) rollX = Math.cos(((p - 0.3) / 0.45) * Math.PI * 2);
        if (!cloudsSent) {
          cloudsSent = true;
          for (let i = 0; i < clouds; i++) {
            const front = Math.random() < 0.35;
            parts.forEach((k) => cloud(front ? k.front : k.back, random(2, 36), random(0.9, 1.5), random(700, 1000), i * random(150, 300)));
          }
        }
      } else if (t < T_RETURN) {
        // Out of view for a moment; sometimes a star twinkles where it went.
        y = -80;
        if (twinkle && !twinkled) {
          twinkled = true;
          parts.forEach((k) => {
            const star = document.createElementNS(SVG_NS, 'path');
            const sx = 20 + drift * 2.2, sy = -6, r = 2.2;
            star.setAttribute('d', `M${sx} ${sy - r}Q${sx} ${sy} ${sx + r} ${sy}Q${sx} ${sy} ${sx} ${sy + r}Q${sx} ${sy} ${sx - r} ${sy}Q${sx} ${sy} ${sx} ${sy - r}Z`);
            star.style.transformBox = 'fill-box';
            star.style.transformOrigin = 'center';
            k.twinkle.appendChild(star);
            star.animate(
              [
                { transform: 'scale(0) rotate(0deg)', opacity: 1 },
                { transform: 'scale(1.3) rotate(45deg)', opacity: 1, offset: 0.4 },
                { transform: 'scale(0) rotate(90deg)', opacity: 0 },
              ],
              { duration: 600, easing: 'ease-out' }
            ).onfinish = () => star.remove();
          });
        }
      } else if (t < T_SETTLE) {
        // Back up from below, slowing and throttling down onto the spot.
        const p = (t - T_RETURN) / RETURN;
        const e = 1 - Math.pow(1 - p, 3);
        y = 85 + (20 - 85) * e;
        flame = 0.8 * (1 - smooth(p)) + 0.1;
        if (p > 0.92) flame *= (1 - p) / 0.08;
      } else {
        // Land and tilt upright, with a small settle (or a relieved wobble).
        const p = (t - T_SETTLE) / SETTLE;
        rot = ROCKET_TILT * (1 - backOutSpark(p));
        if (wobble) x += 0.8 * Math.sin(p * Math.PI * 4) * (1 - p);
      }

      // Smoke from the tip of the flame: billowing sideways on the pad, trailing in flight.
      if (flame > 0.2 && t >= nextPuff && t < T_GONE) {
        nextPuff = t + (t < T_LIFT ? 70 : 45);
        const base = rocketPoint(FLAME_BASE.x, FLAME_BASE.y, x, y, rot, rollX);
        const down = ((rot - ROCKET_TILT) * Math.PI) / 180; // the flame points straight down when upright
        const tipX = base.x - Math.sin(down) * 13 * flame, tipY = base.y + Math.cos(down) * 13 * flame;
        const onPad = t < T_LIFT;
        parts.forEach((k) => {
          const side = Math.random() < 0.5 ? -1 : 1;
          puff(k.smoke, tipX, tipY, onPad ? side * random(5, 11) : random(-2.5, 2.5), onPad ? -random(0, 2.5) : random(2, 7), random(1.4, 2.4), random(800, 1200));
        });
      }
      const transform = `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${rollX.toFixed(3)} 1) rotate(${rot.toFixed(2)}) translate(-20 -20)`;
      // Exhaust: the middle stroke longest, the side ones shorter and splaying
      // out a little; each flickers on its own rhythm.
      const lengths = [11 * (0.88 + 0.12 * Math.sin(t * 0.07)), 7 * (0.85 + 0.15 * Math.sin(t * 0.09 + 2)), 7 * (0.85 + 0.15 * Math.sin(t * 0.08 + 4))];
      parts.forEach((k) => {
        k.body.setAttribute('transform', transform);
        k.flames.forEach((l, i) => {
          const y1 = Number(l.getAttribute('y1'));
          const x1 = Number(l.getAttribute('x1'));
          l.style.opacity = flame > 0.03 ? '1' : '0';
          l.setAttribute('x2', (x1 * (1 + 0.45 * flame)).toFixed(2));
          l.setAttribute('y2', (y1 + lengths[i] * flame).toFixed(2));
        });
      });
      if (t < END) return void requestAnimationFrame(frame);
      parts.forEach((k) => {
        k.body.removeAttribute('transform');
        k.flames.forEach((l) => {
          l.style.opacity = '0';
          l.setAttribute('x2', l.getAttribute('x1')!);
          l.setAttribute('y2', l.getAttribute('y1')!);
        });
      });
      done();
    };
    requestAnimationFrame(frame);
  });
}

/* ---------- Curious eye ---------- */
// The pupil appears, looks left, right and up, blinks, then fades away.
const MAX_LOOK = 4; // how far the pupil can move inside the hole (logo units)
export function lookAt(marks: SVGSVGElement[], x: number, y: number) {
  marks.forEach((m) => {
    const pupil = m.querySelector<SVGGElement>('.lm-pupil');
    if (pupil) pupil.style.transform = `translate(${(x * MAX_LOOK).toFixed(2)}px, ${(y * MAX_LOOK).toFixed(2)}px)`;
  });
}
export function blink(marks: SVGSVGElement[]) {
  marks.forEach((m) => {
    const lid = m.querySelector<SVGElement>('.lm-lid');
    if (!lid) return;
    lid.classList.remove('is-blinking');
    void lid.getBoundingClientRect();
    lid.classList.add('is-blinking');
    lid.addEventListener('animationend', () => lid.classList.remove('is-blinking'), { once: true });
  });
}
export function runEye(marks: SVGSVGElement[]): Promise<void> {
  return new Promise((done) => {
    marks.forEach((m) => m.classList.add('is-looking'));
    const steps: [number, () => void][] = [
      [250, () => lookAt(marks, -1, 0.1)],
      [750, () => lookAt(marks, 1, 0.1)],
      [1250, () => lookAt(marks, 0.2, -1)],
      [1750, () => blink(marks)],
      [2150, () => lookAt(marks, 0, 0)],
      [2500, () => marks.forEach((m) => m.classList.remove('is-looking'))],
      [2850, done],
    ];
    steps.forEach(([at, step]) => window.setTimeout(step, at));
  });
}

/* ---------- CSS motions: drop pin, typing bubble, jitter, glint, breathing ---------- */
const CSS_MOTIONS: Record<string, number> = { drop: 1300, typing: 2500, jitter: 450, glint: 1400, breathe: 6400 };
function runCss(motion: string, marks: SVGSVGElement[]): Promise<void> {
  return new Promise((done) => {
    if (motion === 'jitter') {
      const dir = Math.random() < 0.5 ? '1' : '-1';
      marks.forEach((m) => m.querySelector<SVGGElement>('.lm-body')?.style.setProperty('--jitter', dir));
    }
    // Restart the animations by toggling .is-playing.
    marks.forEach((m) => {
      m.classList.remove('is-playing');
      void m.getBoundingClientRect();
      m.classList.add('is-playing');
    });
    window.setTimeout(() => {
      marks.forEach((m) => m.classList.remove('is-playing'));
      done();
    }, CSS_MOTIONS[motion] + 100);
  });
}

/* ---------- Playing a motion ---------- */
export const MOTIONS = ['liquid', 'spark', 'drop', 'dolphin', 'rocket', 'eye', 'typing', 'jitter', 'glint', 'breathe'] as const;
export type Motion = (typeof MOTIONS)[number];
const RUNNERS: Partial<Record<Motion, (marks: SVGSVGElement[]) => Promise<void>>> = {
  liquid: runLiquid,
  spark: runSpark,
  dolphin: runDolphin,
  rocket: runRocket,
  eye: runEye,
};
// Play a motion on these logos. A logo that's drawn for several motions (the
// header's) gets the motion's class only while it plays, so each motion's
// styles apply just then. Resolves when the logo is back to normal.
export async function playMotion(motion: Motion, marks: SVGSVGElement[]) {
  const cls = `lm-mark--${motion}`;
  const added = marks.filter((m) => !m.classList.contains(cls));
  added.forEach((m) => m.classList.add(cls));
  try {
    const run = RUNNERS[motion];
    await (run ? run(marks) : runCss(motion, marks));
  } finally {
    added.forEach((m) => m.classList.remove(cls));
  }
}
