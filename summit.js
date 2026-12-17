// Set 5 — the summit of Sóc Sơn at sunset → twilight. Shot 'summit': orbit half-way round, armour hung on the pine, he rises as a light
import * as THREE from 'three';
import { PX, PPM, ramp, fbm, h2, texOf, glow, billboard } from './px.js?v=1797476192';
import { climate, outerHeight, plantRegions } from './biomes.js?v=1797476192';
import { bannerTex } from './battle.js?v=1797476192';
import { mesh, ridge } from './kit.js?v=1797476192';
import { sky, stars, particles } from './fx.js?v=1797476192';
import { makeChar } from './chars.js?v=1797476192';
import { K, tree, bamboo, faceAll, rig } from './common.js?v=1797476192';
import { tileGrid } from './perf.js?v=1797476192';
import { T, SHOTS } from './story.js?v=1797476192';
import { seg, ss, lerp, mulberry } from './vendor/lib.js?v=1797476192';

function cloudTex() {
  const P = new PX(128, 128), R = ramp(['#5a3a5a', '#9a5a6e', '#d8888a', '#ffc0a0', '#fff0d8'], .45);
  P.fill((x, y) => { const n = fbm(x * .05, y * .05, 4, 5); return n < .42 ? null : R((n - .42) * 2.4, x, y); });
  const t = texOf(P.done()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(80, 80); return t;
}

// Sóc Sơn: the summit is a flat top of radius 7 at y = 0; slopes fall about 160 units to a plain at radius MT.R0.
// Three bands of cliff ring the mountain, each with one gentle break (gap: its angle), so the way up zig-zags.
export const MT = { H: 120, R0: 330, bands: [[.74, 14, 1.6], [.48, 14, .5], [.22, 14, 1.5]] };   // bands: [where (0 top → 1 foot), drop, gap angle]
// the guide's way up (the game): below each break in the cliffs, then through it, outer band first; START is where the climb begins
export const WAY = MT.bands.flatMap(([bu, , a]) => { const rc = 7 + bu * (MT.R0 - 7); return [18, -10].map(d => ({ rc, x: Math.cos(a) * (rc + d), z: Math.sin(a) * (rc + d) })); });
export const START = [Math.cos(1.2) * 345, Math.sin(1.2) * 345];
const ROUTE = [{ x: START[0], z: START[1] }, ...WAY, { x: -3.4, z: -2.2 }];
function routeDistance(x, z) {
  let best = Infinity;
  for (let i = 1; i < ROUTE.length; i++) {
    const a = ROUTE[i - 1], b = ROUTE[i], dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, (x - a.x - dx * t) ** 2 + (z - a.z - dz * t) ** 2);
  }
  return Math.sqrt(best);
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const PLAIN = -MT.H - MT.bands.reduce((s, b) => s + b[1], 0);   // the plain's height, from the foot outward
// the ground as drawn and ridden: hAt in ledges STEP high, each rising in a short steep riser (pixel-art terrain is stepped, not smooth);
// STEP divides the plain's depth, so the plain and the summit are both ledges. The horse's steepness test still reads the smooth hAt
const STEP = -PLAIN / 60;
// Keep the guide corridor and the northern arena level with the original ride.
export function hAt(x, z) {
  const radius = Math.hypot(x, z);
  if (radius <= 7) return 0;
  if (radius >= 356) return hGround(x, z);
  const th = Math.atan2(z, x), free = sstep(14, 85, routeDistance(x, z)) * (1 - sstep(276, 356, radius));
  const spine = .13 * Math.cos(2 * th + .9) + .085 * Math.sin(3 * th - .7) + .045 * Math.cos(7 * th + .3);
  const warp = spine * Math.min(radius, 205) + 55 * (fbm(x / 100, z / 80, 19, 3) - .5);
  const r = Math.max(7, radius + free * (warp * sstep(8, 80, radius) - 4 * (1 - sstep(8, 25, radius))));
  const u = Math.min(1, (r - 7) / (MT.R0 - 7));
  let h = -MT.H * Math.pow(u, .85) + (Math.sin(x * .07) + Math.sin(z * .083 + 1.3) + Math.sin((x + z) * .05 + 2)) * 1.5 * Math.min(1, u * 4) * (1 - sstep(MT.R0 - 60, MT.R0, r));   // flat at the foot: the game's battlefield and village stand there
  for (const [bu, drop, gap] of MT.bands) {
    const rc = 7 + bu * (MT.R0 - 7), d = Math.abs(Math.atan2(Math.sin(th - gap), Math.cos(th - gap))), w = 3 + 31 * sstep(.32, .16, d);
    const fracture = (fbm(x / 48, z / 38, drop + Math.floor(rc), 3) - .5) * free;
    const edge = rc + 28 * fracture;
    const fall = sstep(edge - w / 2, edge + w / 2, r);
    h -= drop * fall * (1 + fracture * (1 - sstep(edge, edge + 45, r)));
  }
  // Low, offset knolls break the outline at the foot.
  const knoll = (cx, cz, w, d) => 1 - sstep(.08, 1, Math.abs((x - cx) / w) + Math.abs((z - cz) / d));
  return h + free * (32 * knoll(-247, 100, 78, 118) + 26 * knoll(175, -194, 95, 82) + 19 * knoll(210, 154, 58, 91));
}

// Sample once. Riders, camera and props use the very same triangles as the visible ledges.
// Dense cells for the climb, broad cells for the outer provinces.
const HALF = 256, SIDE = HALF * 2 + 1;
const axis = i => Math.sign(i) * (Math.abs(i) === HALF ? 3000 : Math.abs(i) <= 180 ? Math.abs(i) * 2 : 360 + (Math.abs(i) - 180) * 16);
function indexAt(x) {
  const d = Math.abs(x);
  const cell = d <= 360 ? d / 2 : d <= 1560 ? 180 + (d - 360) / 16 : 255 + (d - 1560) / 1440;
  return HALF + Math.sign(x) * cell;
}
const zones = new Float32Array(SIDE * SIDE * 4);
const heights = new Float32Array(SIDE * SIDE);
for (let i = 0; i < heights.length; i++) {
  const x = axis(i % SIDE - HALF), z = axis(Math.floor(i / SIDE) - HALF);
  if (Math.hypot(x, z) >= 356) {
    zones.set(climate(x, z), i * 4);
    heights[i] = PLAIN + outerHeight(x, z);
    continue;
  }
  const v = hAt(x, z) / STEP, f = Math.floor(v);
  // Soften the risers in patches, leaving exposed shelves between grassy inclines.
  const ledge = .1 + .65 * sstep(.28, .7, fbm(x / 43, z / 39, 83, 3));
  heights[i] = (f + sstep(ledge, 1, v - f)) * STEP;
}
export function hGround(x, z) {
  const u = indexAt(x), v = indexAt(z), i = Math.floor(u), j = Math.floor(v);
  if (i < 0 || j < 0 || i >= SIDE - 1 || j >= SIDE - 1) return PLAIN;
  const k = j * SIDE + i, a = u - i, b = v - j;
  return a + b <= 1
    ? heights[k] * (1 - a - b) + heights[k + 1] * a + heights[k + SIDE] * b
    : heights[k + SIDE + 1] * (a + b - 1) + heights[k + SIDE] * (1 - a) + heights[k + 1] * (1 - b);
}

// the mountain's ground: grass on the slopes blending into layered rock on the steep, from two 16 m seamless textures
// (four times the village's tile, at the same pixel size, so the pattern does not repeat across a cliff), mipmapped for distance
const seam = (f, x, y, w, h) => { const u = x / w, v = y / h; return f(x, y) * (1 - u) * (1 - v) + f(x - w, y) * u * (1 - v) + f(x, y - h) * (1 - u) * v + f(x - w, y - h) * u * v; };
function terrainMat() {
  const N = 384, G = ramp(['#26361a', '#3a5024', '#506a30', '#6a863e', '#88a250']), D = ramp(['#343a1c', '#454c24', '#585e30']);   // bare earth: dark olive, so the warm sunset can't turn it red
  const Rk = ramp(['#2a2a22', '#3e3c30', '#555140', '#6c6650', '#847c62', '#9c9478']);   // olive-grey stone: the pink sunset can't turn it pink
  const grass = new PX(N, N), rock = new PX(N, N);
  grass.fill((x, y) => {
    const m = seam((a, b) => fbm(a * .03, b * .03, 3), x, y, N, N), t = seam((a, b) => fbm(a * .22, b * .22, 5), x, y, N, N);
    return m > .3 ? G(.25 + t * .6 + (h2(x, y, 4) > .94 ? .25 : 0), x, y) : D(.3 + t * .5, x, y);
  });
  rock.fill((x, y) => {
    const t = seam((a, b) => fbm(a * .1, b * .14, 8), x, y, N, N), bend = seam((a, b) => fbm(a * .02, b * .02, 9), x, y, N, N);
    const cr = Math.abs(seam((a, b) => fbm(a * .035, b * .05, 11), x, y, N, N) - .5);
    let v = .3 + t * .55 + Math.sin(y * .13 + bend * 7) * .1;   // strata: layers that bend
    if (cr < .018) v *= .45;
    return Rk(v, x, y);
  });
  const gT = texOf(grass.done(), { mip: true, repeat: [1, 1] }), rT = texOf(rock.done(), { mip: true, repeat: [1, 1] });
  const m = new THREE.MeshStandardMaterial({ map: gT, roughness: .95, metalness: 0, vertexColors: true, flatShading: true });
  m.userData.tile = N / PPM;
  // pixel-art terrain: each face is grass or rock by its own slope (ledge tops grass, risers and cliffs rock), colour patches in
  // steps, and flat-shaded faces so the light falls in facets rather than a smooth gradient
  m.userData.stoneTint = new THREE.Color();
  m.onBeforeCompile = sh => {
    sh.uniforms.stoneTint = { value: m.userData.stoneTint };
    sh.uniforms.rockMap = { value: rT };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec4 region; attribute vec4 zone;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nregion = zone; vWP = transformed;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rockMap; uniform vec3 stoneTint; varying vec3 vWP; varying vec4 region;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= floor(vColor * 6. + .5) / 6.;')
      .replace('#include <map_fragment>', `
        float up = abs(normalize(cross(dFdx(vWP), dFdy(vWP))).y);
        vec3 grass = texture2D(map, vMapUv).rgb;
        vec3 rock = texture2D(rockMap, vMapUv).rgb * stoneTint;
        float grain = .7 + min(1., grass.g * 2.2);
        vec3 soil = up > .78 ? grass : rock * (up > .64 ? vec3(.82,.97,.65) : vec3(1.));
        soil = mix(soil, (up > .68 ? vec3(.57,.78,1.) : vec3(.19,.28,.43)) * grain, region.x);
        float stripe = step(.5, fract(vWP.y * .19));
        soil = mix(soil, (up > .84 ? vec3(.75,.44,.16) : vec3(.44,.15,.048)*(1.+stripe*.4)) * grain, region.y);
        soil = mix(soil, grass * vec3(.54,1.1,1.85), region.z);
        vec2 bank = floor(vWP.xz * 2.) * .5;
        float pool = sin(bank.x*.043 + sin(bank.y*.04)) + cos(bank.y*.081 + bank.x*.02) + .4*(grain-1.);
        soil = mix(soil, pool > .51 ? vec3(.054,.20,.26)*grain : grass*vec3(.7,1.4,1.), region.w);
        diffuseColor.rgb *= soil;`);
  };
  return m;
}

export function buildSummit() {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#8a5a70', .0028);   // thin enough to see the mountain's shape from its foot
  const SK = sky({ top: '#2a2c68', mid: '#b05a78', hor: '#ffb07a', moonDir: new THREE.Vector3(-1, .03, -.4), moonCol: '#ffd8a8', moonI: .8 }); scene.add(SK.mesh);
  const ST = stars(700, 9); scene.add(ST);
  const L = rig(scene, { keyCol: '#ffa070', keyI: 2.0, keyPos: [-40, 10, 20], hemiTop: '#8a7ab8', hemiBot: '#3a2430', hemiI: 1.1, shadowBox: 25, fillCol: '#ffd8c0', fillI: 2.2 });
  const firstLand = scene.children.length;
  // the mountain (hAt): grass on the gentle slopes, rock where it is steep; pines scattered on the grass
  const g = new THREE.PlaneGeometry(1, 1, SIDE - 1, SIDE - 1);
  const grid = g.attributes.position;
  for (let i = 0; i < grid.count; i++) grid.setXYZ(i, axis(i % SIDE - HALF), heights[i], axis(Math.floor(i / SIDE) - HALF));
  g.setAttribute('zone', new THREE.BufferAttribute(zones, 4));
  const c = new Float32Array(grid.count * 3);
  const col = new THREE.Color(), dry = new THREE.Color('#d8c080');
  for (let v = 0; v < grid.count; v++) {   // broad lighter, darker and drier patches (faces are flat-shaded: no normals needed)
    const x = grid.getX(v), z = grid.getZ(v);
    const patch = fbm(x * .012 + 40, z * .012, 7, 3), high = Math.min(1, Math.max(0, 1 + grid.getY(v) / 90));
    col.setScalar(.7 + patch * .6).lerp(dry, Math.max(0, patch - .5) * .9 + high * .2);
    c.set([col.r, col.g, col.b], v * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const me = mesh(g, terrainMat(), { cast: false });
  // Isolate the 1440 m border cells and split at the change in grid spacing (±360 m).
  scene.add(...tileGrid(me, [0, 1, 76, 136, 196, HALF, 316, 376, 436, 511, SIDE - 1]));
  me.geometry.dispose(); me.geometry = new THREE.BufferGeometry();
  // groves of pine (banyans on the lower slopes) and boulders strewn over the slopes and below the cliffs: only where it
  // is gentle, never on the summit; `solids` are their trunks and rocks for the game to ride round
  const solids = [], groves = [], landmarks = [], clutter = [], Rn = mulberry(4), gentle = (x, z) => { const y = hAt(x, z); return Math.abs(hAt(x + 1, z) - y) + Math.abs(hAt(x, z + 1) - y) < .9; };
  plantRegions(scene, hGround, solids);
  for (let gi = 0; gi < 90; gi++) {
    const r0 = 20 + Rn() * (MT.R0 - 10), a0 = gi % 5 < 3 ? .1 + Rn() * 2 : Rn() * Math.PI * 2,   // most where the way up goes (angles .1-2.1)
      n = 4 + Math.floor(Rn() * 7), low = r0 > 230;
    for (let k = 0; k < n; k++) {
      const r = r0 + (Rn() - .5) * 16, a = a0 + (Rn() - .5) * 16 / r0, x = r * Math.cos(a), z = r * Math.sin(a);
      if (r < 14 || r > MT.R0 - 5 || !gentle(x, z) || routeDistance(x, z) < 10) continue;
      const kind = low && Rn() < .35 ? 'banyan' : 'pine', t = tree(kind, x, z, (kind === 'pine' ? 1.1 : .9) + Rn() * .6, solids.length % 6);   // six shared looks, not a texture per tree
      t.position.y = hGround(x, z); scene.add(t); clutter.push(t); solids.push([x, z, kind === 'pine' ? .8 : 1.4]); if (groves.at(-1)?.[2] !== gi) groves.push([x, z, gi]);
    }
  }
  const rockG = new THREE.DodecahedronGeometry(1, 0), rp = rockG.attributes.position;
  for (let i = 0; i < rp.count; i++) rp.setXYZ(i, rp.getX(i) * (1 + (Rn() - .5) * .3), rp.getY(i) * .7, rp.getZ(i) * (1 + (Rn() - .5) * .3));   // squat, uneven
  const rockM = new THREE.MeshStandardMaterial({ color: '#8a7a68', roughness: 1, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockG, rockM, 160), q = new THREE.Object3D();
  let ri = 0;
  for (let attempt = 0; attempt < 800 && ri < 160; attempt++) {
    const band = MT.bands[ri % 3], below = Rn() < .5, r = below ? 7 + band[0] * (MT.R0 - 7) + 4 + Rn() * 10 : 14 + Rn() * (MT.R0 - 14);   // half of them in the scree under a cliff
    const a = Rn() * Math.PI * 2, x = r * Math.cos(a), z = r * Math.sin(a);
    for (let j = 0; j < 4 && ri < 160; j++) {
      const bx = x + (Rn() - .5) * 9, bz = z + (Rn() - .5) * 7;
      if (!gentle(bx, bz) || routeDistance(bx, bz) < 8 || Math.hypot(bx, bz) < 14) continue;
      const sc = j ? .35 + Rn() * .8 : 1.5 + Rn() * 2;
      q.position.set(bx, hGround(bx, bz) + sc * .18, bz); q.rotation.set(Rn() * .4, a + Rn() * .4, Rn() * .4); q.scale.set(sc * 1.25, sc, sc * .8); q.updateMatrix();
      rocks.setMatrixAt(ri++, q.matrix); if (sc > 1) solids.push([bx, bz, sc]);
    }
  }
  rocks.count = ri;
  rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks); clutter.push(rocks);
  // A shallow ford crosses the ride between the village and the mountain.
  const banks = [], faces = [], brook = new THREE.Group(), rng = mulberry(44);
  brook.position.y = PLAIN; scene.add(brook); clutter.push(brook);
  for (let i = 0; i <= 160; i++) {
    const x = (i - 80) * 4.8, z = 665 + 84 * (fbm(i * .055, 2, 34, 3) - .5);
    const w = (2 + fbm(i * .13, 1, 8) * 6) * sstep(0, 15, Math.min(i, 160 - i));
    banks.push(x, .06, z - w, x, .06, z + w);
    const k = i * 2;
    if (i) faces.push(k - 2, k - 1, k, k, k - 1, k + 1);
    if (rng() > .22 || Math.abs(x + 34) < 26) continue;
    const side = rng() < .5 ? 1 : -1;
    for (let j = 0; j < 5; j++) {
      const bx = x + rng() * 9, bz = z + side * (w + 3 + rng() * 7);
      if (hGround(bx, bz) > PLAIN + .1) continue;
      brook.add(j ? bamboo(bx, bz, .7 + rng() * .7, false, j) : tree('banyan', bx, bz, 1.6, i % 5));
      solids.push([bx, bz, j ? .4 : 1.8]);
    }
  }
  // Stagger the groves on both sides of the approach, keeping the guided line open.
  for (let i = 0; i < 30; i++) {
    const z = 385 + rng() * 465, x = 10 - .066 * z + (i % 2 ? -1 : 1) * (38 + rng() ** 2 * 328);
    if (Math.abs(z - 665) < 60) continue;
    for (let j = 0; j < 6; j++) {
      const bx = x + rng() * 24 - 12, bz = z + rng() * 15 - 7;
      if (hGround(bx, bz) > PLAIN + .1) continue;
      brook.add(tree(j % 3 ? 'pine' : 'banyan', bx, bz, 1.1 + rng() * 1.6, j));
      solids.push([bx, bz, 1.3]);
    }
  }
  const stream = new THREE.BufferGeometry();
  stream.setAttribute('position', new THREE.Float32BufferAttribute(banks, 3)); stream.setIndex(faces);
  const ripples = new PX(128, 128), water = ramp(['#334747','#466362','#5a7871','#96a694','#eed6ae']);
  ripples.fill((x,y) => water(.12 + fbm(x*.045, y*.28, 42, 3)*.58 + (h2(x>>2,y,2)>.985 ? .3 : 0), x, y));
  const ford = new THREE.MeshStandardMaterial({ map: texOf(ripples.done(), { mip:true, repeat:[1,1] }), roughness:.38 });
  ford.userData.tile = 12;
  brook.add(mesh(stream, ford, { cast: false }));
  // a cloud layer: the film's is whole, just under the peak; in play it lies half-way down with a hole over the plain (seaRing)
  const seaMat = new THREE.MeshBasicMaterial({ map: cloudTex(), transparent: true, alphaTest: .4, fog: true });
  const [sea, seaRing] = [new THREE.PlaneGeometry(12000, 12000), new THREE.RingGeometry(1500, 6000, 96, 4)].map(g => { const m = new THREE.Mesh(g, seaMat); m.rotation.x = -Math.PI / 2; m.position.y = -70; scene.add(m); return m; });
  // the film's summit floats on the clouds just under the peak; the game rides the whole mountain under them
  sea.position.y = -16;   // the film's height
  let r1, r2;   // far hills (below): in play they stand out past the plain; the film had them close, in its denser haze
  const setPlay = on => {
    sea.visible = !on; seaRing.visible = on; clutter.forEach(o => o.visible = on); scene.fog.density = on ? .0012 : .006;
    r1.position.set(0, on ? PLAIN - 1 : -20, on ? -1800 : -260); r2.position.set(0, on ? PLAIN - 1 : -20, on ? 1800 : 240);
  };
  const horizon = [];
  for (let i = 0; i < 4; i++) {
    const hills = ridge(3100, 116 + i * 9, '#685266', 21 + i, { f: .015, ppm: .35 });
    hills.rotation.y = i * Math.PI / 2; hills.translateZ(-1550); hills.position.y = PLAIN - 2;
    scene.add(hills); clutter.push(hills); horizon.push(hills);
  }
  // far hills, wide enough to fill the view from the summit
  r1 = ridge(4000, 50, '#5a3a62', 8, { f: .04, ppm: .6 }); scene.add(r1);
  r2 = ridge(4000, 40, '#4a3058', 12, { f: .05, ppm: .6 }); r2.rotation.y = Math.PI; scene.add(r2); setPlay(false);
  // a landmark beside each break in the cliffs, outer first: a shrine, a stone marker, an invader banner left behind
  const stoneM = new THREE.MeshStandardMaterial({ color: '#8a8478', roughness: 1, flatShading: true }), roofM = new THREE.MeshStandardMaterial({ color: '#7a3424', roughness: .8, flatShading: true });
  MT.bands.forEach(([bu, , a], i) => {
    const rc = 7 + bu * (MT.R0 - 7), b = a + 8 / rc, x = Math.cos(b) * (rc + 6), z = Math.sin(b) * (rc + 6), y = hGround(x, z), g = new THREE.Group();
    if (i === 0) { g.add(mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2).translate(0, .8, 0), stoneM), mesh(new THREE.ConeGeometry(2.1, 1.4, 4).rotateY(Math.PI / 4).translate(0, 2.3, 0), roofM)); const l = glow('#ffb060', 1.2, 1); l.position.set(0, 1.2, 1.2); g.add(l); }
    else if (i === 1) g.add(mesh(new THREE.BoxGeometry(1.1, 3.4, .5).translate(0, 1.7, 0), stoneM), mesh(new THREE.BoxGeometry(1.6, .5, 1).translate(0, .25, 0), stoneM));
    else { const bn = billboard(bannerTex(7), 26 / 24 * 2.2, 70 / 24 * 2.2, { shadow: true }); bn.userData.face = 1; bn.rotation.z = .25; g.add(bn); }
    g.position.set(x, y, z); if (i < 2) g.rotation.y = -b; scene.add(g); solids.push([x, z, 1.8]); landmarks.push(g); clutter.push(g);   // the banner is a billboard: it turns itself
  });
  scene.add(tree('pine', -3.4, -2.2, 1.5, 5));
  const landscape = new THREE.Group();
  landscape.name = 'Sóc Sơn';
  landscape.add(...scene.children.slice(firstLand)); scene.add(landscape);
  const arm = makeChar('armour', { blob: false }); arm.root.scale.setScalar(3); scene.add(arm.root); arm.frame('hung');
  const rider = makeChar('rider', { track: 1 }); scene.add(rider.root);
  const S = 3, shot = SHOTS.find(s => s.id === 'summit');
  const riderAt = t => { const u = ss(seg(t, T.rise, shot.b + 1)); return new THREE.Vector3(lerp(1, 18, u), u * u * 46, lerp(1, -10, u)); };
  const aura = glow('#fff0c8', 3, 1.3); scene.add(aura);
  const auraL = new THREE.PointLight('#ffe8c0', 0, 30, 1.5); scene.add(auraL);
  const trail = particles(120, (i, t, o) => { const R = mulberry(i * 7 + 3), ph = R(), j = [R() - .5, R() - .5, R() - .5], age = (t * .6 + ph) % 1, src = riderAt(t - age * 1.6); o.x = src.x + j[0] * 2 * age; o.y = src.y + 2 + j[1] * 2 * age; o.z = src.z + j[2] * 2; o.s = .25 * (1 - age); o.a = t > T.rise ? (1 - age) * .9 : 0; o.r = 1; o.g = .9; o.b = .7; }, { soft: 1 }); scene.add(trail);

  // The ride takes place in daylight. The final ascent cutscene still starts at sunset.
  let morning = false;
  function setMorning(on) {
    if (morning === on) return;
    morning = on;
    L.key.color.set(on ? '#fff2d8' : '#ffa070');
    L.key.position.set(-40, on ? 35 : 10, 20);
    L.hemi.color.set(on ? '#d4ecff' : '#8a7ab8');
    L.hemi.groundColor.set(on ? '#a19b78' : '#3a2430');
    SK.u.moonDir.value.set(-1, on ? .58 : .03, -.4).normalize();
    SK.u.moonCol.value.set(on ? '#fff6d5' : '#ffd8a8');
    me.material.color.set(on ? '#e4ffff' : '#ffffff');
    if (on) me.material.userData.stoneTint.setRGB(.91,.82,1.55);
    else me.material.userData.stoneTint.setScalar(1);
    rockM.color.set(on ? '#84847b' : '#8a7a68');
    for (const hill of [...horizon, r1, r2]) {
      if (on) hill.material.color.setRGB(.42, 1.42, 1.18);
      else hill.material.color.setScalar(1);
    }
    seaMat.color.set(on ? '#aaffff' : '#ffffff');
  }
  function update(t, sh, cam, post, renderer) {
    const lt = t - sh.a, dusk = ss(seg(lt, 2, 11));
    if (morning) {
      SK.u.top.value.set('#307fbe'); SK.u.mid.value.set('#63afe6'); SK.u.hor.value.set('#ffe6b9');
      scene.fog.color.set('#90b5c3');
    } else {
      SK.u.top.value.set('#2a2c68').lerp(new THREE.Color('#0c0e2a'), dusk); SK.u.mid.value.set('#b05a78').lerp(new THREE.Color('#3a2a58'), dusk); SK.u.hor.value.set('#ffb07a').lerp(new THREE.Color('#b0606a'), dusk);
      scene.fog.color.set('#8a5a70').lerp(new THREE.Color('#2a2440'), dusk);
    }
    ST.material.uniforms.k.value = dusk; ST.material.uniforms.t.value = t;
    L.key.intensity = lerp(2.6, 1.0, dusk); L.hemi.intensity = lerp(1.5, 1.0, dusk);
    // orbit half-way round, then tilt up after the rising light
    const p = riderAt(t), up = ss(seg(t, T.rise, sh.b)), a = lerp(-.7, 1.0, ss(seg(lt, 0, 9))), R = lerp(24, 30, up);
    cam.position.set(Math.sin(a) * R, lerp(7, 4, up), Math.cos(a) * R); cam.fov = lerp(34, 40, up); cam.updateProjectionMatrix();
    cam.lookAt(lerp(0, p.x * .7, up), lerp(4.5, p.y * .8 + 4, up), lerp(0, p.z * .7, up));
    // armour on → hung on the pine → he rises with the horse
    const armOff = t >= T.armour;
    rider.root.position.copy(p); rider.root.scale.setScalar(S);
    rider.frame(t >= T.rise ? 'fly' : armOff ? 'plain' : 'stand'); rider.face(cam);
    arm.root.visible = armOff; arm.root.position.set(-3.6, 3.3, -1.4); arm.face(cam);
    const k = ss(seg(t, T.rise - .3, T.rise + 2.5));
    aura.position.copy(p).add(new THREE.Vector3(0, 3, -1.2)); aura.scale.setScalar(3 + k * 5); aura.material.opacity = .7 * k;
    auraL.position.copy(aura.position).add(new THREE.Vector3(0, 0, 2)); auraL.intensity = 14 * k;
    trail.userData.update(t);
    L.fill.position.set(p.x + 2, p.y + 3, p.z + 5);
    if (sea.visible) faceAll(scene, cam);   // gameplay faces the final chase camera in frame()
    const subj = p.clone().add(new THREE.Vector3(0, 3, 0));
    post.dof.focus = cam.position.distanceTo(subj); post.dof.aper = 300 * K; post.dof.maxCoc = 20 * K;
    post.bloom.strength = .6 + k * .2; post.bloom.threshold = .8; renderer.toneMappingExposure = 1.3;
    return { subj };
  }
  return { scene, landscape, update, rider, S, solids, L, groves, landmarks, setPlay, setMorning };   // used by the game
}
