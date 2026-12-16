// Set 5 — the summit of Sóc Sơn at sunset → twilight. Shot 'summit': orbit half-way round, armour hung on the pine, he rises as a light
import * as THREE from 'three';
import { PX, PPM, ramp, fbm, h2, texOf, glow, billboard } from './px.js?v=1797392241';
import { bannerTex } from './battle.js?v=1797392241';
import { mesh, ridge } from './kit.js?v=1797392241';
import { sky, stars, particles } from './fx.js?v=1797392241';
import { makeChar } from './chars.js?v=1797392241';
import { K, tree, faceAll, rig } from './common.js?v=1797392241';
import { T, SHOTS } from './story.js?v=1797392241';
import { seg, ss, lerp, mulberry } from './vendor/lib.js?v=1797392241';

function cloudTex() {
  const P = new PX(128, 128), R = ramp(['#5a3a5a', '#9a5a6e', '#d8888a', '#ffc0a0', '#fff0d8'], .45);
  P.fill((x, y) => { const n = fbm(x * .05, y * .05, 4, 5); return n < .42 ? null : R((n - .42) * 2.4, x, y); });
  const t = texOf(P.done()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(80, 80); return t;
}

// Sóc Sơn: the summit is a flat top of radius 7 at y = 0; slopes fall about 160 units to a plain at radius MT.R0.
// Three bands of cliff ring the mountain, each with one gentle break (gap: its angle), so the way up zig-zags.
export const MT = { H: 120, R0: 330, Rmax: 470, bands: [[.74, 14, 1.6], [.48, 14, .5], [.22, 14, 1.5]] };   // bands: [where (0 top → 1 foot), drop, gap angle]
// the guide's way up (the game): below each break in the cliffs, then through it, outer band first; START is where the climb begins
export const WAY = MT.bands.flatMap(([bu, , a]) => { const rc = 7 + bu * (MT.R0 - 7); return [18, -10].map(d => ({ rc, x: Math.cos(a) * (rc + d), z: Math.sin(a) * (rc + d) })); });
export const START = [Math.cos(1.2) * 345, Math.sin(1.2) * 345];
const ROUTE = [{ x: START[0], z: START[1] }, ...WAY, { x: -3.4, z: -2.2 }];
const nearRoute = (x, z, w) => ROUTE.slice(1).some((b, i) => {   // within w of the route's straight legs: kept clear of trees and rocks
  const a = ROUTE[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t) < w;
});
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const PLAIN = -MT.H - MT.bands.reduce((s, b) => s + b[1], 0);   // the plain's height, from the foot outward
// the ground as drawn and ridden: hAt in ledges STEP high, each rising in a short steep riser (pixel-art terrain is stepped, not smooth);
// STEP divides the plain's depth, so the plain and the summit are both ledges. The horse's steepness test still reads the smooth hAt
const STEP = -PLAIN / 60;
export const hGround = (x, z) => { const v = hAt(x, z) / STEP, f = Math.floor(v); return (f + sstep(.55, 1, v - f)) * STEP; };
export function hAt(x, z) {
  const r = Math.hypot(x, z); if (r <= 7) return 0;
  const th = Math.atan2(z, x), u = Math.min(1, (r - 7) / (MT.R0 - 7));
  let h = -MT.H * Math.pow(u, .85) + (Math.sin(x * .07) + Math.sin(z * .083 + 1.3) + Math.sin((x + z) * .05 + 2)) * 1.5 * Math.min(1, u * 4) * (1 - sstep(MT.R0 - 60, MT.R0, r));   // flat at the foot: the game's battlefield and village stand there
  for (const [bu, drop, gap] of MT.bands) {
    const rc = 7 + bu * (MT.R0 - 7), d = Math.abs(Math.atan2(Math.sin(th - gap), Math.cos(th - gap))), w = 3 + 31 * sstep(.32, .16, d);
    h -= drop * sstep(rc - w / 2, rc + w / 2, r);
  }
  return h;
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
  m.onBeforeCompile = sh => {
    sh.uniforms.rockMap = { value: rT };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rockMap; varying vec3 vWP;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb *= floor(vColor * 6. + .5) / 6.;')
      .replace('#include <map_fragment>', 'float up = normalize(cross(dFdx(vWP), dFdy(vWP))).y;\n  diffuseColor *= abs(up) > .88 ? texture2D(map, vMapUv) : texture2D(rockMap, vMapUv);');
  };
  return m;
}

export function buildSummit() {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#8a5a70', .0028);   // thin enough to see the mountain's shape from its foot
  const SK = sky({ top: '#2a2c68', mid: '#b05a78', hor: '#ffb07a', moonDir: new THREE.Vector3(-1, .03, -.4), moonCol: '#ffd8a8', moonI: .8 }); scene.add(SK.mesh);
  const ST = stars(700, 9); scene.add(ST);
  const L = rig(scene, { keyCol: '#ffa070', keyI: 2.0, keyPos: [-40, 10, 20], hemiTop: '#8a7ab8', hemiBot: '#3a2430', hemiI: 1.1, shadowBox: 25, fillCol: '#ffd8c0', fillI: 2.2 });
  // the mountain (hAt): grass on the gentle slopes, rock where it is steep; pines scattered on the grass
  const pos = [], idx = [], KR = 260, NS = 720, R = MT.Rmax;   // KR: rings (not K, the DOF scale)
  const ringR = k => R * Math.pow(k / KR, 1.4);
  for (let k = 0; k <= KR; k++) for (let j = 0; j < NS; j++) { const r = ringR(k), a = j / NS * Math.PI * 2, x = r * Math.cos(a), z = r * Math.sin(a); pos.push(x, hGround(x, z), z); }
  const at = (k, j) => k * NS + j % NS;
  for (let k = 0; k < KR; k++) for (let j = 0; j < NS; j++) idx.push(at(k, j), at(k, j + 1), at(k + 1, j), at(k, j + 1), at(k + 1, j + 1), at(k + 1, j));   // counter-clockwise seen from above, so the ground faces up
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const me = mesh(g, terrainMat(), { cast: false }), p = me.geometry.attributes.position, c = new Float32Array(p.count * 3);
  const col = new THREE.Color(), dry = new THREE.Color('#d8c080');
  for (let v = 0; v < p.count; v++) {   // broad lighter, darker and drier patches (faces are flat-shaded: no normals needed)
    const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
    const patch = fbm(x * .018 + 40, z * .018, 7, 3), high = Math.min(1, Math.max(0, 1 + y / 90));
    col.setScalar(.7 + patch * .6).lerp(dry, Math.max(0, patch - .5) * .9 + high * .2);
    c.set([col.r, col.g, col.b], v * 3);
  }
  me.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
  scene.add(me);
  { // the plain runs on to the horizon, so the far hills stand on ground
    const ring = new THREE.RingGeometry(R - 8, 3000, 96, 1).rotateX(-Math.PI / 2).toNonIndexed(), cnt = ring.attributes.position.count;
    ring.setAttribute('color', new THREE.BufferAttribute(new Float32Array(cnt * 3).fill(.85), 3));
    const plain = mesh(ring, me.material, { cast: false }); plain.position.y = hAt(R, 0) - .05; scene.add(plain);
  }
  // groves of pine (banyans on the lower slopes) and boulders strewn over the slopes and below the cliffs: only where it
  // is gentle, never on the summit; `solids` are their trunks and rocks for the game to ride round
  const solids = [], groves = [], landmarks = [], clutter = [], Rn = mulberry(4), gentle = (x, z) => { const y = hAt(x, z); return Math.abs(hAt(x + 1, z) - y) + Math.abs(hAt(x, z + 1) - y) < .9; };
  for (let gi = 0; gi < 90; gi++) {
    const r0 = 20 + Rn() * (MT.R0 - 10), a0 = gi % 5 < 3 ? .1 + Rn() * 2 : Rn() * Math.PI * 2,   // most where the way up goes (angles .1-2.1)
      n = 4 + Math.floor(Rn() * 7), low = r0 > 230;
    for (let k = 0; k < n; k++) {
      const r = r0 + (Rn() - .5) * 16, a = a0 + (Rn() - .5) * 16 / r0, x = r * Math.cos(a), z = r * Math.sin(a);
      if (r < 14 || r > MT.R0 - 5 || !gentle(x, z) || nearRoute(x, z, 10)) continue;
      const kind = low && Rn() < .35 ? 'banyan' : 'pine', t = tree(kind, x, z, (kind === 'pine' ? 1.1 : .9) + Rn() * .6, solids.length % 6);   // six shared looks, not a texture per tree
      t.position.y = hGround(x, z); scene.add(t); clutter.push(t); solids.push([x, z, kind === 'pine' ? .8 : 1.4]); if (groves.at(-1)?.[2] !== gi) groves.push([x, z, gi]);
    }
  }
  const rockG = new THREE.DodecahedronGeometry(1, 0), rp = rockG.attributes.position;
  for (let i = 0; i < rp.count; i++) rp.setXYZ(i, rp.getX(i) * (1 + (Rn() - .5) * .3), rp.getY(i) * .7, rp.getZ(i) * (1 + (Rn() - .5) * .3));   // squat, uneven
  const rockM = new THREE.MeshStandardMaterial({ color: '#8a7a68', roughness: 1, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockG, rockM, 160), q = new THREE.Object3D();
  let ri = 0;
  while (ri < 160) {
    const band = MT.bands[ri % 3], below = Rn() < .5, r = below ? 7 + band[0] * (MT.R0 - 7) + 4 + Rn() * 10 : 14 + Rn() * (MT.R0 - 14);   // half of them in the scree under a cliff
    const a = Rn() * Math.PI * 2, x = r * Math.cos(a), z = r * Math.sin(a);
    if (!gentle(x, z) || nearRoute(x, z, 8)) continue;
    const sc = .6 + Rn() * Rn() * 2.6;
    q.position.set(x, hGround(x, z) + sc * .25, z); q.rotation.set(Rn() * .4, Rn() * 6.3, Rn() * .4); q.scale.setScalar(sc); q.updateMatrix();
    rocks.setMatrixAt(ri++, q.matrix); if (sc > 1) solids.push([x, z, sc * .9]);
  }
  rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks); clutter.push(rocks);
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
  const arm = makeChar('armour', { blob: false }); arm.root.scale.setScalar(3); scene.add(arm.root); arm.frame('hung');
  const rider = makeChar('rider', { track: 1 }); scene.add(rider.root);
  const S = 3, shot = SHOTS.find(s => s.id === 'summit');
  const riderAt = t => { const u = ss(seg(t, T.rise, shot.b + 1)); return new THREE.Vector3(lerp(1, 18, u), u * u * 46, lerp(1, -10, u)); };
  const aura = glow('#fff0c8', 3, 1.3); scene.add(aura);
  const auraL = new THREE.PointLight('#ffe8c0', 0, 30, 1.5); scene.add(auraL);
  const trail = particles(120, (i, t, o) => { const R = mulberry(i * 7 + 3), ph = R(), j = [R() - .5, R() - .5, R() - .5], age = (t * .6 + ph) % 1, src = riderAt(t - age * 1.6); o.x = src.x + j[0] * 2 * age; o.y = src.y + 2 + j[1] * 2 * age; o.z = src.z + j[2] * 2; o.s = .25 * (1 - age); o.a = t > T.rise ? (1 - age) * .9 : 0; o.r = 1; o.g = .9; o.b = .7; }, { soft: 1 }); scene.add(trail);

  function update(t, sh, cam, post, renderer) {
    const lt = t - sh.a, dusk = ss(seg(lt, 2, 11));
    SK.u.top.value.set('#2a2c68').lerp(new THREE.Color('#0c0e2a'), dusk); SK.u.mid.value.set('#b05a78').lerp(new THREE.Color('#3a2a58'), dusk); SK.u.hor.value.set('#ffb07a').lerp(new THREE.Color('#b0606a'), dusk);
    ST.material.uniforms.k.value = dusk; ST.material.uniforms.t.value = t;
    SK.mesh.position.copy(cam.position); ST.position.copy(cam.position);   // the sky goes with the camera: the game's village is outside a dome centred on the peak
    L.key.intensity = lerp(2.6, 1.0, dusk); L.hemi.intensity = lerp(1.5, 1.0, dusk); scene.fog.color.set('#8a5a70').lerp(new THREE.Color('#2a2440'), dusk);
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
    faceAll(scene, cam);
    const subj = p.clone().add(new THREE.Vector3(0, 3, 0));
    post.dof.focus = cam.position.distanceTo(subj); post.dof.aper = 300 * K; post.dof.maxCoc = 20 * K;
    post.bloom.strength = .6 + k * .2; post.bloom.threshold = .8; renderer.toneMappingExposure = 1.3;
    return { subj };
  }
  return { scene, update, rider, S, solids, L, groves, landmarks, setPlay };   // used by the game
}
