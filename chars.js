// Pixel characters for Thánh Gióng: drawn pixel by pixel (3/4 side view facing right), one frame per pose → atlas → lit billboard
import * as THREE from 'three';
import { PX, ramp, hex, texOf, billboard, blob } from './px.js?v=1797476192';

export const SPX = 1 / 30;   // character pixel → metres
const R = (cols) => ramp(cols, .22);
const C = {
  skin: R(['#7a4c38', '#ad7254', '#d39a76', '#ecc29c']),
  hairG: R(['#5a565c', '#8a868c', '#bdb9bf']),
  hairK: R(['#0e0a0c', '#1e1618', '#34282a']),
  brownTop: R(['#2a1810', '#4a2a1a', '#6e4228', '#8e5c38']),
  skirt: R(['#120e14', '#221c26', '#3a3040']),
  scarf: R(['#16100e', '#2a1f1a', '#433429']),
  red: R(['#4e080a', '#8e140e', '#cc2a18', '#f8522c', '#ff8a5a']),
  indigo: R(['#0c1030', '#1a2256', '#2c3a7e', '#4858a6']),
  gold: R(['#4a3010', '#8a6420', '#c89a3c', '#f0d070']),
  black: R(['#0a0a0e', '#18181e', '#2a2a32']),
  straw: R(['#5e4822', '#957a40', '#c8ac68', '#eadca2']),
  olive: R(['#22261a', '#3a4228', '#56603a', '#76804e']),
  blueTop: R(['#141c2a', '#243248', '#38506a', '#58708a']),
  pants: R(['#16120e', '#2a221a', '#40362a']),
  leather: R(['#120e0e', '#261c1a', '#3e2e26', '#5a4434']),
  bronze: R(['#2e200c', '#5e4218', '#94682a', '#c49a48']),
  steel: R(['#10141c', '#202a3a', '#36445a', '#56688a', '#8ea2c0']),
  iron: R(['#0c0e14', '#1a1e2a', '#2e3446', '#4a5470', '#7a88aa']),
  wood: R(['#24160c', '#46301a', '#6a4a2a']),
  bamboo: R(['#1c2e12', '#34521e', '#56782c', '#86a44a', '#b8cc78']),
  fire: ramp(['#b3260e', '#f0561a', '#ff9a2a', '#ffd35a', '#fff6c8'], .3),
  basket: R(['#3a2a14', '#6a5028', '#9a7c44', '#c4a868']),
  rice: R(['#bab4a2', '#dcd6c6', '#f6f2e6']),
  pinkTop: R(['#4a1a22', '#7e2a38', '#b44a58', '#d8707a']),
  whiteTop: R(['#5a5448', '#8a8474', '#b8b2a0', '#dcd6c4']),
};
const INK = hex('#1a1016');

// thick line: stamp w×w squares along the segment; col may be f(x,y,u)
function th(P, x0, y0, x1, y1, w, col) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1;
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * u;
    for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) { const X = Math.round(x - w / 2 + a), Y = Math.round(y - w / 2 + b); P.set(X, Y, typeof col === 'function' ? col(X, Y, u, a / Math.max(1, w - 1)) : col); }
  }
}

// —— Generic person. S = spec (palette, hat, prop, robe, scale k); p = pose ——
// Adult reference: 46 px from sole to crown. Coordinates: x right of centre, v up from the ground (in reference px).
function person(P, E, S, p, FW, FH) {
  const k = S.k ?? 1, gy = FH - 2, cx = FW / 2 + (S.dx ?? 0);
  const bow = p.bow ? 1 : 0, bob = p.bob ?? 0;
  const X = x => Math.round(cx + x * k), Y = v => Math.round(gy - (v + (v > 18 ? bob : 0)) * k);
  const lean = v => (v > 20 ? (v - 20) * .18 * bow : 0);       // bowing leans the upper body forward
  const LX = (x, v) => X(x + lean(v)), LY = (v) => Y(v - (v > 20 ? bow * (v - 20) * .1 : 0));
  const top = S.top, w = Math.max(2, Math.round(3 * k));
  // —— legs ——
  const st = p.step ?? -1;
  const feet = st < 0 ? [[-2.5, 0], [2.5, 0]] : [[[-5, 0], [5, 0]], [[-1, 0], [2, 2.5]], [[5, 0], [-5, 0]], [[2, 2.5], [-1, 0]]][st];
  if (!p.noLegs) feet.forEach(([fx, lift], i) => {
    const col = (x, y) => (S.legs ?? C.pants)(i ? .65 : .35, x, y);
    th(P, X(i ? .8 : -.8), Y(20), X(fx), Y(lift + 1.5), w, col);
    P.rect(X(fx) - 1, Y(lift) - Math.max(1, Math.round(k)), Math.round(4 * k), Math.max(1, Math.round(1.5 * k)), (S.feet ?? C.pants)(.15, 0, 0));
  });
  // —— back arm ——
  const arm = p.arm ?? 'low';
  const swing = st < 0 ? 0 : [-2, 0, 2, 0][st];
  const backHand = arm === 'up2' ? [-3, 52] : arm === 'carry' ? [-5, 37] : [-3 - swing, 22];
  th(P, LX(-2.5, 35), LY(35), LX(backHand[0], backHand[1]), LY(backHand[1]), w, (x, y) => top(.2, x, y));
  // —— body: robe or tunic ——
  const hem = S.robe ? (p.hem ?? 0) : 0, botV = S.robe ? 3 : 18, wide = S.robe ? 8 : 5.5;
  P.poly([[LX(-4, 36), LY(36)], [LX(4, 36), LY(36)], [X(wide + hem), Y(botV)], [X(-wide + hem * .5), Y(botV)]], (x, y) => {
    const s = (x - X(-wide)) / Math.max(1, X(wide) - X(-wide)); let v = .25 + s * .55;
    if (S.robe && (x + (y >> 2)) % 5 === 0 && y > Y(20)) v -= .15;
    return top(v, x, y);
  });
  if (S.bare) {   // bare chest (child) with a vermilion yếm (diamond bib)
    P.poly([[LX(-3.6, 35), LY(35)], [LX(3.6, 35), LY(35)], [X(4.4), Y(22)], [X(-4.4), Y(22)]], (x, y) => C.skin(.35 + (x - X(-4)) / (8 * k) * .5, x, y));
    P.poly([[LX(0, 34), LY(34)], [LX(4.2, 27), LY(27)], [X(0), Y(19.5)], [LX(-3.6, 27), LY(27)]], (x, y) => C.red(.45 + (x - X(-3)) / (7 * k) * .4, x, y));
    P.rect(X(-5), Y(19.5), Math.round(10.5 * k), Math.round(3 * k), C.pants(.5, 0, 0));
  }
  if (S.belt) P.rect(X(-5), Y(21), Math.round(10.5 * k), Math.max(1, Math.round(1.6 * k)), S.belt(.7, 0, 0));
  if (S.sash) { th(P, LX(-3.5, 35), LY(35), X(4), Y(21), Math.max(2, Math.round(2 * k)), (x, y) => C.red(.75, x, y)); }
  if (S.cape) P.poly([[LX(-4, 36), LY(36)], [LX(-2, 36), LY(36)], [X(-6 - (p.hem ?? 0)), Y(12)], [X(-9 - (p.hem ?? 0)), Y(14)]], (x, y) => C.red(.3 + ((x + y) % 4 === 0 ? -.1 : 0), x, y));
  // —— head ——
  const hx = LX(0.5, 42), hy = LY(42.5), r = 4.6 * k;
  P.ellipse(hx, hy, r, r * 1.05, (x, y) => C.skin(.45 + (x - hx) / r * .35, x, y));
  const eyeOpen = !p.blink && !p.closed;
  P.set(Math.round(hx + r * .55), Math.round(hy - r * .05), eyeOpen ? INK : C.skin(.15, 0, 0));
  if (k > 1.1 && eyeOpen) P.set(Math.round(hx + r * .55) + 1, Math.round(hy - r * .05), INK);
  if (p.mouth) P.set(Math.round(hx + r * .65), Math.round(hy + r * .5), hex('#5a1a18'));
  hat(P, S.hat, hx, hy, r, k, p);
  // —— front arm + held props ——
  const H = { low: [4 + swing, 22], fwd: [10, 31], up: [5, 52], up2: [5, 52], raise: [8, 47], carry: [6, 37], spear: [6, 27], staff: [7, 27], bow: [5, 24], torch: [8, 33], reach: [9, 26] }[arm] ?? [4, 22];
  const shX = LX(2.5, 35), shY = LY(35), hX = LX(H[0], H[1]), hY = LY(H[1]);
  prop(P, E, S.prop, p, { X, Y, k, hX, hY, shX, shY, gy, FW });
  th(P, shX, shY, (shX + hX) / 2 + k, (shY + hY) / 2, w, (x, y) => top(.75, x, y));
  th(P, (shX + hX) / 2 + k, (shY + hY) / 2, hX, hY, w, (x, y) => (S.sleeve === false ? C.skin : top)(.8, x, y));
  P.rect(hX - 1, hY - 1, Math.max(2, Math.round(2 * k)), Math.max(2, Math.round(2 * k)), C.skin(.7, 0, 0));
  if (S.prop2) prop(P, E, S.prop2, p, { X, Y, k, hX, hY, shX, shY, gy, FW });
}

function hat(P, kind, hx, hy, r, k, p) {
  if (kind === 'scarf') {   // old woman: dark head-cloth with a peak over the brow
    P.ellipse(hx - r * .15, hy - r * .35, r * 1.05, r * .8, (x, y) => C.scarf(.4 + (x - hx) / r * .3, x, y));
    P.poly([[hx + r * .2, hy - r * 1.1], [hx + r * 1.3, hy - r * .5], [hx + r * .5, hy - r * .2]], (x, y) => C.scarf(.7, x, y));
    P.rect(Math.round(hx - r * 1.1), Math.round(hy - r * .2), Math.round(r * .6), Math.round(r * .9), C.hairG(.5, 0, 0));
  } else if (kind === 'non') {   // conical straw hat
    const base = hy - r * .35, tip = base - r * 1.8;
    P.poly([[hx - r * 1.9, base], [hx + r * 1.9, base], [hx, tip]], (x, y) => C.straw(.35 + (x - hx) / r * .2 + ((y | 0) % 3 === 0 ? -.15 : 0), x, y));
  } else if (kind === 'wings') {   // official's black hat with side wings
    P.ellipse(hx, hy - r * .55, r * 1.05, r * .75, (x, y) => C.black(.5 + (x - hx) / r * .3, x, y));
    P.rect(Math.round(hx - r * 2.2), Math.round(hy - r * .8), Math.round(r * 1.1), Math.max(1, Math.round(k * 1.4)), C.black(.8, 0, 0));
    P.rect(Math.round(hx + r * 1.1), Math.round(hy - r * .8), Math.round(r * 1.1), Math.max(1, Math.round(k * 1.4)), C.black(.8, 0, 0));
  } else if (kind === 'helm') {   // invader: bronze helmet with a spike
    P.ellipse(hx - r * .1, hy - r * .4, r * 1.1, r * .85, (x, y) => C.bronze(.4 + (x - hx) / r * .35, x, y));
    th(P, hx, hy - r * 1.2, hx - r * .3, hy - r * 2, Math.max(1, Math.round(k)), C.bronze(.8, 0, 0));
    P.rect(Math.round(hx - r * 1.2), Math.round(hy - r * .1), Math.round(r * 2.2), Math.max(1, Math.round(k)), C.leather(.2, 0, 0));
  } else if (kind === 'knot') {   // child: shaved head with a small tuft
    P.ellipse(hx - r * .2, hy - r * .55, r * .95, r * .6, (x, y) => C.hairK(.5, x, y));
    P.ellipse(hx - r * .5, hy - r * 1.15, r * .4, r * .35, (x, y) => C.hairK(.7, x, y));
  } else if (kind === 'heroHelm') {   // steel helmet, vermilion plume
    P.ellipse(hx - r * .1, hy - r * .4, r * 1.12, r * .9, (x, y) => C.steel(.45 + (x - hx) / r * .35, x, y));
    P.rect(Math.round(hx - r * 1.2), Math.round(hy - r * .05), Math.round(r * 2.3), Math.max(1, Math.round(k)), C.gold(.6, 0, 0));
    P.poly([[hx - r * .2, hy - r * 1.2], [hx + r * .2, hy - r * 1.3], [hx - r * 1.6, hy - r * 2.4 - (p.hem ?? 0)], [hx - r * 1.9, hy - r * 1.6]], (x, y) => C.red(.6, x, y));
  } else if (kind === 'hairG' || kind === 'bun') {   // grey-haired elder / young woman: hair drawn back into a bun
    const H = kind === 'hairG' ? C.hairG : C.hairK;
    P.ellipse(hx - r * .2, hy - r * .5, r * 1.02, r * .72, (x, y) => H(.5, x, y));
    P.ellipse(hx - r * 1.05, hy - r * .55, r * .55, r * .5, (x, y) => H(.75, x, y));
  } else if (kind === 'hairK') {
    P.ellipse(hx - r * .2, hy - r * .5, r * 1.02, r * .7, (x, y) => C.hairK(.5, x, y));
    P.ellipse(hx - r * .9, hy - r * .9, r * .45, r * .4, (x, y) => C.hairK(.7, x, y));
  }
}

function prop(P, E, kind, p, o) {
  const { X, Y, k, hX, hY } = o;
  if (kind === 'baskets') {   // shoulder pole with two rice baskets
    const y0 = Y(37.5);
    th(P, X(-13), y0 + 1, X(13), y0 - 1, Math.max(1, Math.round(k)), C.wood(.6, 0, 0));
    for (const s of [-1, 1]) {
      const bx = X(12 * s), by = Y(14);
      P.line(bx - 3 * k, by - 2, X(12.5 * s), y0, C.wood(.3, 0, 0)); P.line(bx + 3 * k, by - 2, X(12.5 * s), y0, C.wood(.3, 0, 0));
      P.ellipse(bx, by - 2 * k, 4.2 * k, 1.6 * k, (x, y) => C.rice(.5 + (x - bx) / 8, x, y));
      P.poly([[bx - 4.5 * k, by - 1.5 * k], [bx + 4.5 * k, by - 1.5 * k], [bx + 3.2 * k, by + 4 * k], [bx - 3.2 * k, by + 4 * k]], (x, y) => C.basket(.35 + ((x + y) % 3 === 0 ? .25 : 0) + (x - bx) / 20, x, y));
    }
  } else if (kind === 'spear') {
    th(P, hX, hY + 14 * k, hX + 2 * k, hY - 26 * k, Math.max(1, Math.round(k)), C.wood(.5, 0, 0));
    P.poly([[hX + 1 * k, hY - 26 * k], [hX + 3.5 * k, hY - 26 * k], [hX + 2.6 * k, hY - 32 * k]], (x, y) => C.bronze(.8, x, y));
  } else if (kind === 'staff') {
    const up = p.arm === 'raise' || p.arm === 'up';
    if (up) th(P, hX - 10 * k, hY + 10 * k, hX + 8 * k, hY - 12 * k, Math.max(2, Math.round(2 * k)), (x, y, u) => C.iron(.3 + u * .5, x, y));
    else th(P, hX, hY + 22 * k, hX, hY - 20 * k, Math.max(2, Math.round(2 * k)), (x, y, u) => C.iron(.6 - u * .3, x, y));
  } else if (kind === 'stick') {   // an elder's walking stick, from the hand to the ground
    th(P, hX, hY - 2 * k, hX + 2 * k, o.gy, Math.max(1, Math.round(k)), C.wood(.55, 0, 0));
  } else if (kind === 'hoe') {   // over the shoulder, the blade behind
    th(P, hX + 3 * k, hY - 3 * k, hX - 15 * k, hY + 9 * k, Math.max(1, Math.round(k)), C.wood(.55, 0, 0));
    P.rect(Math.round(hX - 17 * k), Math.round(hY + 8 * k), Math.round(3 * k), Math.round(5 * k), C.iron(.6, 0, 0));
  } else if (kind === 'hammer') {   // raised overhead, or brought down in front
    const up = p.arm === 'raise', ex = up ? hX - 3 * k : hX + 7 * k, ey = up ? hY - 8 * k : hY + 3 * k;
    th(P, hX, hY, ex, ey, Math.max(1, Math.round(k)), C.wood(.5, 0, 0));
    P.rect(Math.round(ex - 2 * k), Math.round(ey - 1.5 * k), Math.round(4 * k), Math.round(3 * k), C.iron(.55, 0, 0));
  } else if (kind === 'scroll') {
    P.rect(hX - 1, hY - 2 * k, Math.round(2 * k), Math.round(6 * k), C.rice(.8, 0, 0)); P.rect(hX - 1, hY - 2 * k, Math.round(2 * k), 1, C.gold(.8, 0, 0));
  } else if (kind === 'torch' && p.arm === 'torch') {
    th(P, hX, hY + 2, hX + 2 * k, hY - 8 * k, Math.max(1, Math.round(k)), C.wood(.5, 0, 0));
    for (let j = 0; j < 6 * k; j++) for (let i = -2 * k; i <= 2 * k; i++) {
      const u = j / (6 * k), wdt = (1 - u) * 2.2 * k; if (Math.abs(i) > wdt) continue;
      const c = C.fire(Math.min(.98, 1 - u * .8 - Math.abs(i) / (3 * k)), i | 0, j); const x = Math.round(hX + 2 * k + i), y = Math.round(hY - 8 * k - j);
      P.set(x, y, c); E && E.set(x, y, c);
    }
  }
}

// —— Lying / sitting child (custom bodies for the silent boy) ——
function boyDown(P, E, p, FW, FH) {
  const gy = FH - 2, k = .62;
  if (p.crawl) {   // on hands and knees, facing right (game only); s swaps the near limbs
    const y = gy - 7, x0 = FW / 2 - 2, s = p.crawl === 2 ? 1 : -1;
    th(P, x0 - 5, y + 1, x0 - 6 - s, gy - 1, 3, (x, yy) => C.pants(.3, x, yy));             // far leg
    th(P, x0 - 6 - s, gy - 1, x0 - 12 - s, gy - 1, 3, (x, yy) => C.pants(.3, x, yy));
    th(P, x0 + 5, y + 1, x0 + 6 - s, gy, 2, (x, yy) => C.skin(.3, x, yy));                  // far arm
    P.ellipse(x0, y, 7, 3.5, (x, yy) => C.skin(.62 - (yy - y) * .05, x, yy));              // torso
    P.poly([[x0 - 1, y + 1], [x0 + 6, y + 1], [x0 + 5, y + 4], [x0, y + 4]], (x, yy) => C.red(.55, x, yy)); // yếm
    th(P, x0 - 5, y + 1, x0 - 6 + s, gy - 1, 3, (x, yy) => C.pants(.55, x, yy));             // near leg
    th(P, x0 - 6 + s, gy - 1, x0 - 12 + s, gy - 1, 3, (x, yy) => C.pants(.55, x, yy));
    th(P, x0 + 5, y + 1, x0 + 6 + s, gy, 2, (x, yy) => C.skin(.62, x, yy));                  // near arm
    P.ellipse(x0 + 9, y - 3, 3.2, 3, (x, yy) => C.skin(.66, x, yy));                          // head
    P.ellipse(x0 + 8, y - 5, 2, 1.2, (x, yy) => C.hairK(.6, x, yy));
    P.set(x0 + 11, y - 3, INK);
    return;
  }
  if (p.lie) {   // lying on his back, head to the left; breathing bob on the chest
    const y = gy - 3, x0 = FW / 2 - 9;
    th(P, x0 + 4, y, x0 + 18, y + .5, 4, (x, yy) => C.pants(.5, x, yy));           // legs
    P.rect(x0 + 18, y - 1, 2, 3, C.skin(.5, 0, 0));
    P.ellipse(x0 + 2, y - .5 - (p.bob ?? 0) * .5, 4.5, 3, (x, yy) => C.skin(.4 + (yy - y) * .08, x, yy));   // torso
    P.poly([[x0 - 1, y - 3], [x0 + 5, y - 3], [x0 + 3, y + 1], [x0 - 1, y + 1]], (x, yy) => C.red(.55, x, yy)); // yếm
    P.ellipse(x0 - 6, y - 1.5, 3, 2.8, (x, yy) => C.skin(.5, x, yy));              // head
    P.ellipse(x0 - 7.5, y - 2.4, 1.6, 1.2, (x, yy) => C.hairK(.6, x, yy));
    P.set(x0 - 5, y - 3, p.closed ? C.skin(.2, 0, 0) : INK);
    return;
  }
  // sitting, legs forward
  const cx = FW / 2 - 3;
  th(P, cx, gy - 2, cx + 9, gy - 1.5, 4, (x, y) => C.pants(.55, x, y));
  P.rect(cx + 9, gy - 3, 2, 3, C.skin(.5, 0, 0));
  person(P, E, { k, top: C.pants, bare: 1, hat: 'knot', sleeve: false, dx: -3 }, { arm: p.arm, mouth: p.mouth, blink: p.blink, noLegs: 1 }, FW, FH + 10);
}

// Dismounted Gióng, with a brass-banded rocket tank in the flight frames.
function pilot(P, E, pose, w, h) {
  const flying = pose.jet != null;
  person(P, E, { top: C.steel, legs: C.steel, hat: 'heroHelm', sash: 1, cape: !flying, belt: C.gold, k: 1.15 },
    flying ? { arm: 'fwd', step: 3, hem: pose.jet } : {}, w, h);
  if (!flying) return;
  const tank = (x, y) => C.iron(.95 - Math.abs(x - 28) * .18, x, y);
  P.ellipse(29, 29, 5, 5, tank);
  for (let x = 24; x <= 34; x++) P.rect(x, 29, 1, 16, tank(x, 29));
  for (const y of [29, 41]) P.rect(23, y, 13, 2, C.gold(.8, 0, y));
  P.rect(27, 33, 5, 6, C.red(.5, 0, 0));
  E.rect(28, 34, 3, 3, hex('#ff9828'));
  P.rect(26, 45, 7, 3, INK);
  P.rect(24, 48, 11, 2, C.steel(.7, 0, 0));
  for (const layer of [P, E]) {
    layer.poly([[25,50],[34,50],[29,61 + pose.jet*4]], hex('#ff5814'));
    layer.poly([[27,50],[32,50],[29,57 + pose.jet*2]], hex('#fff59a'));
  }
}

// —— Iron horse (and rider). Frame 76×68, horse faces right ——
function horse(P, E, p, FW, FH) {
  if (p.onFoot) return pilot(P, E, p, FW, FH);
  const gy = FH - 2, ph = p.g ?? -1;
  const bx = 32, by = gy - 23 - (p.rear ? 4 : 0) - (ph === 1 || ph === 3 ? 1 : 0);
  const I = C.iron;
  // legs: [shoulderX, hipY] two-segment, phase table (knee, hoof offsets)
  const legs = [[22, -1], [26, 1], [42, -1], [46, 1]];
  const G = ph < 0 ? [[0, 0], [0, 0], [0, 0], [0, 0]] : [[[-6, 0], [4, -2], [6, -3], [-4, 0]], [[-2, -3], [8, -1], [2, 0], [-6, -2]], [[5, -2], [-5, 0], [-6, 0], [5, -3]], [[2, 0], [-6, -3], [-2, -2], [8, -1]]][ph];
  legs.forEach(([lx, side], i) => {
    const [dx, lift] = p.rear && i >= 2 ? [8, -8] : G[i], tone = side < 0 ? .25 : .55;
    const kneeX = bx + (lx - 32) + dx * .5, kneeY = by + 10 - lift * .5, hx = bx + (lx - 32) + dx, hy = gy + lift;
    th(P, bx + (lx - 32), by + 4, kneeX, kneeY, 3, (x, y) => I(tone, x, y));
    th(P, kneeX, kneeY, hx, hy - 1, 2, (x, y) => I(tone + .1, x, y));
    P.rect(hx - 1, hy - 1, 4, 2, I(.05, 0, 0));
  });
  // tail (glowing red-hot strands)
  for (let j = 0; j < 14; j++) { const x = bx - 15 - j * .8, y = by - 2 + j * .9 + Math.sin(j * .7 + (ph < 0 ? 0 : ph)) * 1.5; const c = C.fire(.55 - j * .02, x | 0, y | 0); P.set(x, y, c); P.set(x - 1, y, c); E.set(x, y, c); E.set(x - 1, y, c); }
  // body
  P.ellipse(bx, by, 16, 7.5, (x, y, dx, dy) => { let v = .55 - dy * .35 + dx * .1; if (((x * 7 + y * 3) % 11) === 0) v += .3; return I(v, x, y); });
  // neck + head
  const nx = bx + 11, ny = by - 3, hx = bx + 23 + (p.rear ? -2 : 0), hy = by - 17 + (p.rear ? -3 : 0);
  P.poly([[nx - 3, ny + 5], [nx + 4, ny - 2], [hx + 1, hy + 2], [hx - 4, hy - 1]], (x, y) => I(.5 + (x - nx) / 30, x, y));
  P.poly([[hx - 3, hy - 3], [hx + 3, hy - 3], [hx + 11, hy + 3], [hx + 10, hy + 6], [hx - 1, hy + 4]], (x, y) => I(.6 + (x - hx) / 40, x, y));
  P.set(hx + 1, hy - 4, I(.7, 0, 0)); P.set(hx + 2, hy - 5, I(.8, 0, 0));          // ear
  P.set(hx + 3, hy - 1, hex('#ff7a2a')); E.set(hx + 3, hy - 1, hex('#ff7a2a'));       // burning eye
  // mane: red-hot
  for (let j = 0; j < 12; j++) { const x = nx + 1 + j * 1.1, y = ny - 3 - j * 1.3; for (let a = 0; a < 2; a++) { const c = C.fire(.7 - a * .25, x | 0, y | 0); P.set(x - 2 - a, y, c); E.set(x - 2 - a, y, c); } }
  // fire breath
  if (p.fire) for (let j = 0; j < 22; j++) for (let i = -6; i <= 6; i++) {
    const u = j / 22, wdt = 1 + u * 6; if (Math.abs(i) > wdt) continue;
    const heat = 1 - u * .8 - Math.abs(i) / (wdt + 2) * .6; if (heat < .15) continue;
    const x = hx + 11 + j, y = hy + 5 + i + u * 2; if (x >= FW) continue; const c = C.fire(Math.min(.98, heat), x | 0, y | 0); P.set(x, y, c); E.set(x, y, c);
  }
  if (p.noRider) return;
  // —— rider on the horse's back ——
  const rk = 1, rx = bx + 1, ry = by - 6;   // saddle point
  const plain = p.plain, top = plain ? C.brownTop : C.steel;
  // leg
  th(P, rx, ry, rx + 4, ry + 8, 3, (x, y) => (plain ? C.pants : C.steel)(.6, x, y)); th(P, rx + 4, ry + 8, rx + 3, ry + 14, 3, (x, y) => (plain ? C.pants : C.steel)(.5, x, y));
  // cape
  if (!plain) P.poly([[rx - 3, ry - 15], [rx, ry - 15], [rx - 9 - (ph < 0 ? 0 : ph % 2) * 2, ry + 2], [rx - 13 - (ph < 0 ? 0 : ph % 2) * 2, ry]], (x, y) => C.red(.35, x, y));
  // torso
  P.poly([[rx - 4, ry - 16], [rx + 4, ry - 16], [rx + 5, ry], [rx - 5, ry]], (x, y) => top(.3 + (x - rx + 5) / 10 * .55, x, y));
  th(P, rx - 3, ry - 15, rx + 4, ry - 1, 2, (x, y) => C.red(.8, x, y));                 // sash
  P.rect(rx - 5, ry - 2, 11, 2, C.gold(.6, 0, 0));
  // head
  const hX = rx + 1, hY = ry - 21;
  P.ellipse(hX, hY, 4.6, 4.8, (x, y) => C.skin(.45 + (x - hX) / 9, x, y));
  P.set(hX + 3, hY, INK);
  hat(P, plain ? 'hairK' : 'heroHelm', hX, hY, 4.6, 1, { hem: ph < 0 ? 0 : ph % 2 });
  // arm + weapon
  const wpn = p.w ?? 'staff', shX = rx + 2, shY = ry - 14;
  let hx2 = rx + 9, hy2 = ry - 8;
  if (wpn === 'staffUp' || wpn === 'bambooUp') { hx2 = rx + 6; hy2 = ry - 24; }
  if (p.fly) { hx2 = rx + 7; hy2 = ry - 22; }
  if (wpn === 'staff') th(P, hx2 - 6, hy2 + 6, hx2 + 16, hy2 - 10, 2, (x, y, u) => C.iron(.3 + u * .5, x, y));
  if (wpn === 'staffUp') th(P, hx2 - 4, hy2 + 14, hx2 + 4, hy2 - 16, 2, (x, y, u) => C.iron(.3 + u * .5, x, y));
  if (wpn === 'stub') th(P, hx2 - 2, hy2 + 3, hx2 + 4, hy2 - 3, 2, C.iron(.5, 0, 0));
  if (wpn === 'bamboo' || wpn === 'bambooUp') {   // a whole clump: stalks + leaves + roots
    const ax = wpn === 'bambooUp' ? 2 : 14, ay = wpn === 'bambooUp' ? -26 : -14;
    for (let s = -2; s <= 2; s++) th(P, hx2 - 3 + s, hy2 + 5, hx2 + ax + s * 3, hy2 + ay - Math.abs(s), 1, (x, y, u) => C.bamboo(.55 + (s % 2) * .15 + (((u * 20) | 0) % 5 === 0 ? -.3 : 0), x, y));
    for (let j = 0; j < 24; j++) { const u = j / 24, x = hx2 + ax * (.6 + u * .5) + Math.sin(j * 2.3) * 6, y = hy2 + ay * (.55 + u * .5) + Math.cos(j * 1.7) * 4; P.rect(x | 0, y | 0, 2, 1, C.bamboo(.3 + (j % 4) * .2, 0, 0)); }
    for (let j = 0; j < 5; j++) P.set(hx2 - 4 + j, hy2 + 6 + (j % 2), C.wood(.4, 0, 0));
  }
  th(P, shX, shY, hx2, hy2, 3, (x, y) => top(.75, x, y));
  P.rect(hx2 - 1, hy2 - 1, 2, 2, C.skin(.7, 0, 0));
}

// —— Armour hanging on a branch (summit) ——
function armourHung(P) {
  const cx = 12; th(P, 0, 4, 24, 3, 2, C.wood(.4, 0, 0));
  P.poly([[cx - 6, 6], [cx + 6, 6], [cx + 7, 22], [cx - 7, 22]], (x, y) => C.steel(.35 + (x - cx + 7) / 14 * .5 + (y % 4 === 0 ? -.15 : 0), x, y));
  P.rect(cx - 7, 21, 15, 2, C.gold(.6, 0, 0)); P.ellipse(cx, 4, 4, 3, (x, y) => C.steel(.6, x, y));
}

// —— Frame tables ——
const W4 = (base) => Object.fromEntries([0, 1, 2, 3].map(s => ['w' + s, { ...base, step: s, bob: s % 2 ? -1 : 0, hem: s === 0 ? 1 : s === 2 ? -1 : 0 }]));
const KINDS = {
  woman: { FW: 34, FH: 52, spec: { top: C.brownTop, robe: 1, legs: C.skirt, hat: 'scarf', k: .95 },
    frames: { idle: { arm: 'low' }, idle1: { arm: 'low', bob: 1 }, ...W4({ arm: 'low' }), step: { step: 1, arm: 'fwd' }, look: { arm: 'low', bow: 1 }, reach: { arm: 'reach', bow: 1 } } },
  mother: { FW: 34, FH: 52, spec: { top: C.brownTop, robe: 1, legs: C.skirt, hat: 'scarf', k: .95 },
    frames: { kneel: { arm: 'low', bow: 1 }, kneelUp: { arm: 'low' }, turn: { arm: 'fwd' } }, kneel: true },
  boy: { FW: 44, FH: 40, custom: boyDown,
    frames: { lie0: { lie: 1, closed: 1 }, lie1: { lie: 1, closed: 1, bob: 1 }, lieOpen: { lie: 1 }, sit: { arm: 'low' }, talk: { arm: 'fwd', mouth: 1 }, crawl0: { crawl: 1 }, crawl1: { crawl: 2 } } },
  envoy: { FW: 36, FH: 54, spec: { top: C.indigo, robe: 1, legs: C.black, hat: 'wings', prop: 'torch', belt: C.gold },
    frames: { idle: { arm: 'torch' }, ...W4({ arm: 'torch' }), call: { arm: 'torch', mouth: 1 }, bow: { arm: 'torch', bow: 1 } } },
  villager: { FW: 40, FH: 54, spec: { top: C.brownTop, legs: C.pants, hat: 'non', prop: 'baskets' },
    frames: { idle: { arm: 'carry' }, ...W4({ arm: 'carry' }), cheer: { arm: 'up', mouth: 1 }, watch: { arm: 'low' } } },
  villager2: { FW: 40, FH: 54, spec: { top: C.blueTop, legs: C.pants, hat: 'non', prop: 'baskets' },
    frames: { idle: { arm: 'carry' }, ...W4({ arm: 'carry' }), cheer: { arm: 'up', mouth: 1 }, watch: { arm: 'low' } } },
  villager3: { FW: 40, FH: 54, spec: { top: C.olive, legs: C.pants, hat: 'hairK' },
    frames: { idle: { arm: 'low' }, ...W4({ arm: 'low' }), cheer: { arm: 'up', mouth: 1 }, watch: { arm: 'low' } } },
  // more of Phù Đổng, with nothing to carry: an elder, a young woman, a farmer, a child, a builder
  elder: { FW: 40, FH: 54, spec: { top: C.indigo, robe: 1, legs: C.black, hat: 'hairG', prop: 'stick', k: .95 },
    frames: { idle: { arm: 'staff' }, ...W4({ arm: 'staff' }), cheer: { arm: 'staff', mouth: 1, bob: 1 }, watch: { arm: 'staff', bow: 1 } } },
  girl: { FW: 40, FH: 54, spec: { top: C.pinkTop, robe: 1, legs: C.skirt, hat: 'bun', k: .92 },
    frames: { idle: { arm: 'low' }, ...W4({ arm: 'low' }), cheer: { arm: 'up', mouth: 1 }, watch: { arm: 'fwd' } } },
  farmer: { FW: 44, FH: 54, spec: { top: C.whiteTop, legs: C.pants, hat: 'non', prop: 'hoe' },
    frames: { idle: { arm: 'carry' }, ...W4({ arm: 'carry' }), cheer: { arm: 'carry', mouth: 1, bob: 1 }, watch: { arm: 'carry' } } },
  child: { FW: 30, FH: 40, spec: { top: C.red, legs: C.pants, hat: 'knot', k: .68 },
    frames: { idle: { arm: 'low' }, ...W4({ arm: 'low' }), cheer: { arm: 'up', mouth: 1 }, watch: { arm: 'low' } } },
  builder: { FW: 44, FH: 56, spec: { top: C.brownTop, legs: C.pants, hat: 'non', prop: 'hammer', sleeve: false },
    frames: { idle: { arm: 'low' }, ...W4({ arm: 'low' }), cheer: { arm: 'up', mouth: 1 }, watch: { arm: 'low' }, hammer0: { arm: 'raise' }, hammer1: { arm: 'fwd', bow: 1 } } },
  soldier: { FW: 36, FH: 60, spec: { top: C.leather, legs: C.leather, hat: 'helm', prop: 'spear', belt: C.bronze },
    frames: { idle: { arm: 'spear' }, ...W4({ arm: 'spear' }), recoil: { arm: 'up', bow: 0 } } },
  soldierDown: { FW: 44, FH: 20, custom: (P, E, p, FW, FH) => {   // fallen invader
    const y = FH - 4; th(P, 6, y, 30, y, 5, (x, yy) => C.leather(.4 + (yy - y) * .1, x, yy)); P.ellipse(34, y - 1, 4, 3.5, (x, yy) => C.bronze(.5, x, yy));
    th(P, 2, y + 2, 40, y - 3, 1, C.wood(.5, 0, 0)); },
    frames: { down: {} } },
  hero: { FW: 44, FH: 66, spec: { top: C.steel, legs: C.steel, hat: 'heroHelm', prop: 'staff', sash: 1, cape: 1, belt: C.gold, k: 1.25 },
    frames: { stand: { arm: 'staff' }, stand1: { arm: 'staff', bob: 1 }, stretch: { arm: 'up2' }, raise: { arm: 'raise', hem: 1 } } },
  rider: { FW: 80, FH: 70, custom: horse,
    frames: {
      landed: { onFoot: true }, jet0: { onFoot: true, jet: 0 }, jet1: { onFoot: true, jet: 1 },
      stand: { w: 'staff' }, standUp: { w: 'staffUp' },
      ...Object.fromEntries([0, 1, 2, 3].map(g => ['run' + g, { g, w: 'staff' }])),
      ...Object.fromEntries([0, 1, 2, 3].map(g => ['gs' + g, { g, w: 'staff', fire: g % 2 === 0 }])),
      ...Object.fromEntries([0, 1, 2, 3].map(g => ['gb' + g, { g, w: 'bamboo' }])),
      fire: { w: 'staffUp', fire: 1 }, rear: { rear: 1, w: 'stub' }, rearB: { rear: 1, w: 'bambooUp' }, swing: { g: 0, w: 'bambooUp' },
      plain: { plain: 1, w: 'none' }, fly: { plain: 1, w: 'none', fly: 1, g: 1 },
    } },
  horse: { FW: 80, FH: 70, custom: horse, frames: { idle: { noRider: 1 }, fire: { noRider: 1, fire: 1 } } },
  armour: { FW: 26, FH: 26, custom: (P) => armourHung(P), frames: { hung: {} } },
};

export function atlas(kind) {
  const K = KINDS[kind], names = Object.keys(K.frames), n = names.length, { FW, FH } = K;
  const P = new PX(FW * n, FH), E = new PX(FW * n, FH);
  names.forEach((name, i) => {
    const p1 = new PX(FW, FH), e1 = new PX(FW, FH), p = K.frames[name];
    if (K.custom) K.custom(p1, e1, p, FW, FH);
    else if (K.kneel) person(p1, e1, K.spec, p, FW, FH + 14);   // kneeling: draw lower so the robe sits on the floor
    else person(p1, e1, K.spec, p, FW, FH);
    p1.outline(.3);
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const c = p1.get(x, y); if (c) P.set(i * FW + x, y, c); const e = e1.get(x, y); if (e) E.set(i * FW + x, y, e); }
  });
  const tex = texOf(P.done()), em = texOf(E.done());
  for (const t of [tex, em]) t.repeat.set(1 / n, 1);
  return { tex, em, names, n, FW, FH, canvas: P.c };
}

const _w = new THREE.Vector3(), wp = o => o.parent && !o.parent.isScene ? o.getWorldPosition(_w) : o.position;   // inside a moved group (the game's world), face from where it really stands
// A character billboard: frame(name), face(cam), and an optional tilt toward a steep camera
export function makeChar(kind, o = {}) {
  const A = atlas(kind), tex = o.shareTex ? A.tex : A.tex, em = A.em;
  const mesh = billboard(tex, A.FW * SPX, A.FH * SPX, { em, emCol: '#ffffff', emI: o.emI ?? 2.4 });
  const root = new THREE.Group(); root.add(mesh); root.userData.char = o.track ? 'hero' : kind;
  const sh = blob(A.FW * SPX * .32, .5); sh.position.y = .02; if (o.blob !== false) root.add(sh);
  return {
    root, mesh, atlas: A, blob: sh,
    frame(name) { const i = A.names.indexOf(name); if (i < 0) throw new Error(kind + ': no frame ' + name); tex.offset.x = em.offset.x = i / A.n; },
    face(cam, flip = false, pitch = 0) { root.rotation.set(0, Math.atan2(cam.position.x - wp(root).x, cam.position.z - wp(root).z), 0); mesh.rotation.x = -pitch; mesh.scale.x = flip ? -1 : 1; },
  };
}
// Many copies of one character sharing the atlas but each with its own frame (crowds)
export function crowd(kind, n) {
  const A = atlas(kind), list = [];
  for (let i = 0; i < n; i++) {
    const tex = A.tex.clone(), em = A.em.clone(); tex.needsUpdate = em.needsUpdate = true;
    const mesh = billboard(tex, A.FW * SPX, A.FH * SPX, { em, emCol: '#ffffff', emI: 2.4 });
    const root = new THREE.Group(); root.add(mesh); const sh = blob(A.FW * SPX * .3, .45); sh.position.y = .02; root.add(sh);
    list.push({ root, mesh, frame(name) { const j = A.names.indexOf(name); tex.offset.x = em.offset.x = j / A.n; }, face(cam, flip = false, pitch = 0) { root.rotation.set(0, Math.atan2(cam.position.x - wp(root).x, cam.position.z - wp(root).z), 0); mesh.rotation.x = -pitch; mesh.scale.x = flip ? -1 : 1; } });
  }
  return list;
}
export const KIND_NAMES = Object.keys(KINDS);
