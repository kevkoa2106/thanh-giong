// Shared set pieces for Thánh Gióng: Vietnamese village materials, huts, bamboo, trees, paddy, footprint, ponds, mist, lights
import * as THREE from 'three';
import { PX, ramp, hex, h2, fbm, texOf, shingles, plaster, ground, billboard, glow, mulberry } from './px.js?v=1797400646';
import { mat, mesh, box } from './kit.js?v=1797400646';
import { particles } from './fx.js?v=1797400646';

export const K = 1280 / 1920;   // DOF numbers in the style guide are for 1080p; scale them for 720p

// —— materials (cached) ——
const MC = {};
const cache = (k, f) => MC[k] ?? (MC[k] = f());
export const thatch = (v = 0) => cache('thatch' + v, () => mat(shingles(96, 96, { seed: 1 + v, rh: 3, cw: 3, cols: ['#2a2010', '#4e3c1e', '#77602e', '#9c8444', '#bca660'] })));
export const mud = (v = 0) => cache('mud' + v, () => mat(plaster(96, 96, { seed: 2 + v, wall: v ? ['#4a3a2c', '#64503e', '#7e6a54', '#98846c'] : ['#4e3c2a', '#6a5440', '#86705a', '#a08a70'], beam: ['#2a2416', '#4a4428', '#6c6638'], beams: [{ t: 'h', y: 0 }, { t: 'v', x: 0 }, { t: 'v', x: 48 }] })));
export const earth = (k = 'dirt') => cache('earth' + k, () => mat(ground(96, 96, {
  seed: k.length * 7, mask: { dirt: () => .1, grass: () => .9, mix: () => .5, burnt: () => .3 }[k],
  grass: k === 'burnt' ? ['#1e1a10', '#2e2816', '#463c20', '#5e522c', '#7a6a38'] : ['#1a2414', '#2a3a1c', '#3e5428', '#567036', '#728c46'],
  dirt: k === 'burnt' ? ['#1a120c', '#2e2016', '#4a3420', '#664a2c'] : ['#3a2a1c', '#56402a', '#705638', '#8a6e48'],
})));
export const woodM = () => cache('wood', () => mat((() => { const P = new PX(48, 48), R = ramp(['#1e120a', '#3a2414', '#5a3a20', '#78522e']); P.fill((x, y) => R(.4 + (fbm(x * .5, y * .06, 3) - .5) * .7 + (x % 12 === 0 ? -.3 : 0), x, y)); return P.done(); })()));
export const stoneM = () => cache('stone', () => mat((() => { const P = new PX(96, 96), R = ramp(['#1a1714', '#2e2a26', '#46403a', '#605850', '#7e766c', '#9c9488']); P.fill((x, y) => { const n = fbm(x * .07, y * .1, 5, 5), cr = Math.abs(fbm(x * .03 + 7, y * .05, 8, 3) - .5); let v = .25 + n * .75; if (cr < .025) v *= .3; return R(v, x, y); }); return P.done(); })()));

// —— a thatched hut: mud walls, thick straw roof, dark door, optional warm window ——
export function hut(o) {
  const g = new THREE.Group(), w = o.w ?? 4.6, d = o.d ?? 3.6, h = o.h ?? 2.1, rh = o.rh ?? 1.9, wm = mud(o.v ?? 0), T = thatch(o.v ?? 0);
  g.add(box(w, h, d, wm));
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rh)]);
  for (const s of [-1, 1]) { const tg = new THREE.ShapeGeometry(tri); tg.rotateY(Math.PI / 2 * s); tg.translate(s * w / 2, h, 0); g.add(mesh(tg, wm)); }
  const ov = .55, sl = Math.hypot(d / 2 + ov, rh + ov * rh / (d / 2));
  for (const s of [-1, 1]) { const pg = new THREE.BoxGeometry(w + ov * 2, .32, sl); pg.translate(0, 0, s * sl / 2); const m = mesh(pg, T); m.rotation.x = s * Math.atan2(rh, d / 2); m.position.set(0, h + rh + .08, 0); g.add(m); }
  const ridge = box(w + ov * 2 + .1, .3, .4, T); ridge.position.set(0, h + rh - .05, 0); g.add(ridge);
  const door = box(.95, 1.6, .06, woodM(), { cast: false }); door.position.set(o.door ?? -w * .2, 0, d / 2 + .02); g.add(door);
  if (o.win) {   // a small warm window (emissive), scaled by userData.win.k
    const wq = new THREE.Mesh(new THREE.PlaneGeometry(.7, .55), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb060').multiplyScalar(1.6) }));
    wq.position.set(w * .22, h * .58, d / 2 + .03); g.add(wq); g.userData.win = wq;
  }
  g.position.set(o.x, 0, o.z); g.rotation.y = o.ry ?? 0; return g;
}

// —— foliage canvases (pixel billboards) ——
export function bambooTex(gold = false, seed = 1) {
  return cache('bam' + gold + seed, () => {
    const W = 40, H = 150, P = new PX(W, H), Rn = mulberry(seed);
    const S = ramp(gold ? ['#4a3a10', '#7e6a1c', '#b8a030', '#e2cc5a', '#f8eca0'] : ['#14240e', '#24401a', '#3a6024', '#5a8432', '#86ac50'], .3);
    const L = ramp(gold ? ['#5a4a12', '#948220', '#c8b440', '#ecda70', '#faf0b0'] : ['#10200c', '#1e3a14', '#30561e', '#4a7a2a', '#6e9e3e'], .35);
    const stalks = [...Array(7)].map(() => ({ x: 9 + Rn() * 22, lean: (Rn() - .5) * .22, w: 2 + (Rn() * 2 | 0) }));
    for (const s of stalks) for (let y = H - 1; y > 16; y--) { const x = s.x + s.lean * (H - y); for (let i = 0; i < s.w; i++) { const node = ((y + (s.x | 0)) % 14) === 0; P.set(x + i, y, S(node ? .12 : .3 + i / s.w * .55, x + i, y)); } }
    for (let k = 0; k < 520; k++) { const y = Rn() * Rn() * 100 + 2, x = W / 2 + (Rn() - .5) * W * (.55 + y / 140); const l = 3 + Rn() * 4 | 0, dir = Rn() < .5 ? -1 : 1, v = .25 + Rn() * .65 - y / 260; for (let i = 0; i < l; i++) P.set(x + i * dir, y + i * .45, L(v, x | 0, y | 0)); }
    P.outline(.4); return texOf(P.done());
  });
}
function treeTex(kind, seed) {
  return cache('tree' + kind + seed, () => {
    const Rn = mulberry(seed);
    if (kind === 'banyan') {   // wide dark canopy on a twisted trunk with aerial roots
      const W = 120, H = 110, P = new PX(W, H), L = ramp(['#0c1a0e', '#163020', '#22472a', '#326236', '#4a7e44'], .35), B = ramp(['#1e140e', '#3a2a1c', '#56402a'], .3);
      for (let y = 50; y < H; y++) for (let x = 52; x < 68; x++) { const e = Math.abs(x - 60) - (H - y) * .05; if (e < 7) P.set(x, y, B(.3 + (x - 52) / 22 + (h2(x, y >> 2, 3) - .5) * .3, x, y)); }
      for (let r = 0; r < 14; r++) { const x = 30 + Rn() * 60; for (let y = 40 + Rn() * 10; y < H - Rn() * 20; y++) P.set(x + Math.sin(y * .1) * 1.2, y, B(.25, 0, 0)); }
      for (let k = 0; k < 2600; k++) { const a = Rn() * Math.PI * 2, rr = Math.sqrt(Rn()), x = 60 + Math.cos(a) * rr * 58, y = 34 + Math.sin(a) * rr * 30; P.rect(x | 0, y | 0, 2, 2, L(.25 + (1 - (y / 70)) * .45 + (Rn() - .5) * .3, x | 0, y | 0)); }
      P.outline(.4); return texOf(P.done());
    }
    if (kind === 'pine') {   // gnarled mountain pine: trunk leaning, flat cloud-like needle pads
      const W = 90, H = 160, P = new PX(W, H), L = ramp(['#0e1a16', '#1a2e24', '#284634', '#3a5e44', '#527a52'], .35), B = ramp(['#1a120e', '#33241a', '#4e3828', '#6a4e36'], .3);
      for (let y = 30; y < H; y++) { const x = 44 + Math.sin(y * .045) * 10 - (H - y) * .05; for (let i = -3; i <= 3; i++) P.set(x + i, y, B(.3 + (i + 3) / 8, x + i, y)); }
      for (let pad = 0; pad < 6; pad++) { const py = 20 + pad * 22, px = 30 + Rn() * 30, w = 22 + Rn() * 14; for (let k = 0; k < 340; k++) { const x = px + (Rn() - .5) * w * 2, y = py + (Rn() - .5) * 9 * (1 - Math.abs(x - px) / w / 1.4); P.rect(x | 0, y | 0, 2, 1, L(.3 + (py + 9 - y) / 24 + (Rn() - .5) * .25, x | 0, y | 0)); } }
      P.outline(.4); return texOf(P.done());
    }
    if (kind === 'banana') {
      const W = 44, H = 64, P = new PX(W, H), L = ramp(['#14280e', '#24461a', '#3a6a26', '#5a9038', '#84b452'], .3);
      for (let y = 28; y < H; y++) for (let x = 20; x < 24; x++) P.set(x, y, L(.4 + (x - 20) * .12, x, y));
      for (let f = 0; f < 7; f++) { const a = -Math.PI * (.1 + f * .13), len = 18 + Rn() * 6; for (let j = 0; j < len; j++) { const x = 22 + Math.cos(a) * j, y = 30 + Math.sin(a) * j + j * j * .02; for (let i = -2; i <= 2; i++) P.set(x - Math.sin(a) * i, y + Math.cos(a) * i, L(.35 + (i + 2) * .1 + j / 80, x | 0, y | 0)); } }
      P.outline(.4); return texOf(P.done());
    }
    // areca palm
    const W = 40, H = 150, P = new PX(W, H), L = ramp(['#14280e', '#24461a', '#3a6a26', '#5a9038'], .3), B = ramp(['#3a3428', '#5c5444', '#7e7462'], .3);
    for (let y = 18; y < H; y++) for (let x = 19; x < 21; x++) P.set(x + Math.sin(y * .02) * 2, y, B(.4 + (y % 6 === 0 ? -.3 : 0), x, y));
    for (let f = 0; f < 9; f++) { const a = Math.PI * (f / 8) + Math.PI, len = 14 + Rn() * 5; for (let j = 0; j < len; j++) { const x = 20 + Math.cos(a) * j, y = 18 + Math.sin(a) * j * .6 + j * j * .04; P.set(x, y, L(.5, 0, 0)); if (j % 2) { P.set(x, y + 1, L(.3, 0, 0)); P.set(x, y + 2, L(.2, 0, 0)); } } }
    P.outline(.4); return texOf(P.done());
  });
}
const SIZES = { banyan: [120, 110], pine: [90, 160], banana: [44, 64], areca: [40, 150] };
export function tree(kind, x, z, s = 1, seed = 1) {
  const [w, h] = SIZES[kind], b = billboard(treeTex(kind, seed), w / 24 * s, h / 24 * s, { shadow: true }); b.position.set(x, 0, z); b.userData.face = 1; return b;
}
export function bamboo(x, z, s = 1, gold = false, seed = 1) { const b = billboard(bambooTex(gold, seed % 5), 40 / 24 * s, 150 / 24 * s, { shadow: true }); b.position.set(x, 0, z); b.userData.face = 1; return b; }
const _w = new THREE.Vector3(), wp = o => o.parent && !o.parent.isScene ? o.getWorldPosition(_w) : o.position;   // inside a moved group (the game's world)
export function faceAll(scene, cam) { scene.traverse(o => { if (o.userData.face) { const w = wp(o); o.rotation.y = Math.atan2(cam.position.x - w.x, cam.position.z - w.z); } }); }

// —— paddy: shallow water between rows of rice tufts (4 m tile) ——
export function paddyMat(o = {}) {
  return cache('paddy' + (o.key ?? ''), () => {
    const P = new PX(96, 96), Wt = ramp(o.water ?? ['#3c4a44', '#56665a', '#7a8a74', '#a8b49a'], .45), G = ramp(o.rice ?? ['#22381a', '#3a5a24', '#58802e', '#84a844', '#b4cc6a'], .3);
    P.fill((x, y) => {
      const rx = x % 6, ry = y % 6, tuft = (rx >= 2 && rx <= 3 && ry <= 3) || (ry === 1 && rx >= 1 && rx <= 4);
      if (tuft) return G(.35 + (3 - ry) * .14 + (h2(x >> 1, y >> 1, 4) - .5) * .3, x, y);
      return Wt(.4 + (fbm(x * .05, y * .05, 6) - .5) * .7 + (h2(x, y, 2) > .985 ? .4 : 0), x, y);
    });
    return mat(P.done(), { rough: .55 });
  });
}

// —— footprint: a giant's sole pressed into the mud, holding water (2.8 × 5.6 m, toes toward −z) ——
export function footprint(skyCol) {
  const W = 68, H = 136, P = new PX(W, H), Rim = ramp(['#1a140e', '#2e2418', '#46382a'], .3), Wt = ramp(['#141a1e', '#26343a', '#3e5458', '#6a8484', '#b4c8c0'], .4);
  const inside = (x, y) => {
    const u = (x - W / 2) / (W / 2), v = y / H;
    const heel = ((u / .62) ** 2 + ((v - .83) / .15) ** 2) < 1, ball = (((u + .05) / .9) ** 2 + ((v - .4) / .17) ** 2) < 1;
    const arch = v > .4 && v < .83 && Math.abs(u - .12 + (v - .4) * .1) < .5 - Math.sin((v - .4) / .43 * Math.PI) * .14;
    const toes = [[-.6, .14, .19], [-.24, .09, .15], [.06, .1, .13], [.34, .13, .12], [.6, .18, .11]].some(([tx, ty, r]) => ((u - tx) / r) ** 2 + ((v - ty) / (r * .55)) ** 2 < 1);
    return heel || ball || arch || toes;
  };
  // depth: the giant's weight pushed a mud ridge up around the print; the water lies low inside it
  const IN = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) IN[y * W + x] = inside(x, y) ? 1 : 0;
  const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && IN[y * W + x] === 1;
  const RIM = 6;
  const edge = (x, y) => {   // [inside?, pixel distance to the outline, capped at RIM]
    const me = at(x, y); let d = RIM;
    for (let dy = -RIM; dy <= RIM; dy++) for (let dx = -RIM; dx <= RIM; dx++) if (at(x + dx, y + dy) !== me) d = Math.min(d, Math.hypot(dx, dy));
    return [me, d];
  };
  const height = (x, y) => { const [me, d] = edge(x, y); return me ? .24 * Math.max(0, 1 - d / 3) ** 1.5 : .24 * Math.max(0, 1 - d / RIM) ** 1.2; };
  P.fill((x, y) => {
    const [me, d] = edge(x, y);
    if (!me) return d < RIM ? Rim(.15 + (1 - d / RIM) * .6, x, y) : null;                  // the ridge: lighter at its crest
    if (d < 1.6) return Rim(.12, x, y);                                                        // wet inner wall
    return Wt(.35 + (fbm(x * .08, y * .05, 3) - .5) * .5 + (y / H) * .25, x, y);
  });
  const t = texOf(P.done());
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .5, roughness: .25, metalness: .1, emissive: new THREE.Color(skyCol), emissiveIntensity: .12, emissiveMap: t, polygonOffset: true, polygonOffsetFactor: -2 });
  const g = new THREE.PlaneGeometry(W / 24, H / 24, W, H), pos = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, height(Math.min(W - 1, Math.round(uv.getX(i) * W)), Math.min(H - 1, Math.round((1 - uv.getY(i)) * H))));
  g.computeVertexNormals();
  const me = new THREE.Mesh(g, m); me.rotation.x = -Math.PI / 2; me.receiveShadow = me.castShadow = true; return me;
}

// —— a round pond (a hoofprint filled with sky) ——
export function pond(r, seed = 1, bank = false) {
  const N = 48, P = new PX(N, N), Rim = ramp(['#141a10', '#24301a', '#3a4a26'], .3), Wt = ramp(['#4a3a5a', '#8a5a6a', '#d88a70', '#ffd0a0'], .4);
  P.fill((x, y) => {
    const u = (x + .5) / (N / 2) - 1, v = (y + .5) / (N / 2) - 1;
    const d = bank
      ? Math.hypot(u, v * 1.25 + u * .22) + .13 + (fbm(x * .085, y * .085, seed) - .5) * .48
      : Math.hypot(u, v) + (fbm(x * .2, y * .2, seed) - .5) * .12;
    if (d > 1) return null;
    if (d > .86) return Rim(bank ? h2(x, y, seed) : .4, x, y);
    return Wt(.75 - d * .45 + (fbm(x * .1, y * .3, seed + 4) - .5) * .4, x, y);
  });
  const t = texOf(P.done());
  const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: .5, roughness: .2, emissive: new THREE.Color('#ffffff'), emissiveMap: t, emissiveIntensity: .55, polygonOffset: true, polygonOffsetFactor: -2 });
  const me = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), m); me.rotation.x = -Math.PI / 2; return me;
}

// —— low drifting mist (deterministic) ——
export function mist(n, box, col, a = .18, seed = 3) {
  const Rn = mulberry(seed), S = [...Array(n)].map(() => [Rn(), Rn(), Rn(), Rn()]), c = new THREE.Color(col);
  const [x0, y0, z0, x1, y1, z1] = box;
  return particles(n, (i, t, o) => { const s = S[i]; o.x = x0 + ((s[0] * (x1 - x0) + t * (.25 + s[3] * .3)) % (x1 - x0)); o.y = y0 + s[1] * (y1 - y0); o.z = z0 + s[2] * (z1 - z0); o.s = 3 + s[3] * 4; o.a = a * (.5 + .5 * Math.sin(t * .3 + s[0] * 9)); o.r = c.r; o.g = c.g; o.b = c.b; }, { soft: 1 });
}

// —— standard light rig: one shadow key, hemisphere, front fill ——
export function rig(scene, o) {
  const key = new THREE.DirectionalLight(o.keyCol, o.keyI ?? 1.2); key.position.set(...o.keyPos); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); const s = o.shadowBox ?? 30; Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 260 }); key.shadow.bias = -.0006; key.shadow.normalBias = .02;
  const hemi = new THREE.HemisphereLight(o.hemiTop, o.hemiBot, o.hemiI ?? .8);
  const fill = new THREE.PointLight(o.fillCol ?? '#c8d4ff', o.fillI ?? 1.4, 8, 2);
  scene.add(key, key.target, hemi, fill);
  return { key, hemi, fill };
}
export { glow };
