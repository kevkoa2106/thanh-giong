// Set 5 — the summit of Sóc Sơn at sunset → twilight. Shot 'summit': orbit half-way round, armour hung on the pine, he rises as a light
import * as THREE from 'three';
import { PX, PPM, ramp, fbm, h2, texOf, glow } from './px.js?v=1797350020';
import { mesh, ridge } from './kit.js?v=1797350020';
import { sky, stars, particles } from './fx.js?v=1797350020';
import { makeChar } from './chars.js?v=1797350020';
import { K, tree, faceAll, rig } from './common.js?v=1797350020';
import { T, SHOTS } from './story.js?v=1797350020';
import { seg, ss, lerp, mulberry } from './vendor/lib.js?v=1797350020';

function cloudTex() {
  const P = new PX(128, 128), R = ramp(['#5a3a5a', '#9a5a6e', '#d8888a', '#ffc0a0', '#fff0d8'], .45);
  P.fill((x, y) => { const n = fbm(x * .05, y * .05, 4, 5); return n < .42 ? null : R((n - .42) * 2.4, x, y); });
  const t = texOf(P.done()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); return t;
}

// Sóc Sơn: the summit is a flat top of radius 7 at y = 0; slopes fall about 160 units to a plain at radius MT.R0.
// Three bands of cliff ring the mountain, each with one gentle break (gap: its angle), so the way up zig-zags.
export const MT = { H: 120, R0: 330, Rmax: 470, bands: [[.74, 14, 1.6], [.48, 14, .5], [.22, 14, 1.5]] };   // bands: [where (0 top → 1 foot), drop, gap angle]
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function hAt(x, z) {
  const r = Math.hypot(x, z); if (r <= 7) return 0;
  const th = Math.atan2(z, x), u = Math.min(1, (r - 7) / (MT.R0 - 7));
  let h = -MT.H * Math.pow(u, .85) + (Math.sin(x * .07) + Math.sin(z * .083 + 1.3) + Math.sin((x + z) * .05 + 2)) * 1.5 * Math.min(1, u * 4);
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
  const N = 384, G = ramp(['#26361a', '#3a5024', '#506a30', '#6a863e', '#88a250']), D = ramp(['#4e4a2a', '#686036', '#827a46']);   // dry earth: olive-brown, not red, under the sunset
  const Rk = ramp(['#2e2620', '#483c32', '#635446', '#7e6c5a', '#9c8872', '#b8a68e']);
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
  const m = new THREE.MeshStandardMaterial({ map: gT, roughness: .95, metalness: 0, vertexColors: true });
  m.userData.tile = N / PPM;
  m.onBeforeCompile = sh => {   // the steeper, the more rock (by the world-space normal)
    sh.uniforms.rockMap = { value: rT };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvUp = normalize(mat3(modelMatrix) * objectNormal).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D rockMap; varying float vUp;')
      .replace('#include <map_fragment>', 'diffuseColor *= mix(texture2D(rockMap, vMapUv), texture2D(map, vMapUv), smoothstep(.6, .8, vUp));');
  };
  return m;
}

export function buildSummit() {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#8a5a70', .0028);   // thin enough to see the mountain's shape from its foot
  const SK = sky({ top: '#2a2c68', mid: '#b05a78', hor: '#ffb07a', moonDir: new THREE.Vector3(-1, .03, -.4), moonCol: '#ffd8a8', moonI: .8 }); scene.add(SK.mesh);
  const ST = stars(700, 9); scene.add(ST);
  const L = rig(scene, { keyCol: '#ffa070', keyI: 2.0, keyPos: [-40, 10, 20], hemiTop: '#8a7ab8', hemiBot: '#3a2430', hemiI: 1.1, shadowBox: 25, fillCol: '#ffd8c0', fillI: 2.2 });
  // the mountain (hAt): grass on the gentle slopes, rock where it is steep; pines scattered on the grass
  const pos = [], K = 130, NS = 200, R = MT.Rmax;
  const ringR = k => R * Math.pow(k / K, 1.6), vtx = (k, j) => { const r = ringR(k), a = j / NS * Math.PI * 2, x = r * Math.cos(a), z = r * Math.sin(a); return [x, hAt(x, z), z]; };
  for (let k = 0; k < K; k++) for (let j = 0; j < NS; j++) {
    const a = vtx(k, j), b = vtx(k, j + 1), c = vtx(k + 1, j), d = vtx(k + 1, j + 1);
    pos.push(...a, ...b, ...c, ...b, ...d, ...c);   // counter-clockwise seen from above, so the ground faces up
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const me = mesh(g, terrainMat(), { cast: false }), p = me.geometry.attributes.position, n = new Float32Array(p.count * 3), c = new Float32Array(p.count * 3);
  const col = new THREE.Color(), dry = new THREE.Color('#d8c080');
  for (let v = 0; v < p.count; v++) {   // smooth normals from the slope; broad lighter, darker and drier patches
    const x = p.getX(v), y = p.getY(v), z = p.getZ(v), e = .6;
    const nx = hAt(x - e, z) - hAt(x + e, z), nz = hAt(x, z - e) - hAt(x, z + e), l = Math.hypot(nx, 2 * e, nz);
    n.set([nx / l, 2 * e / l, nz / l], v * 3);
    const patch = fbm(x * .018 + 40, z * .018, 7, 3), high = Math.min(1, Math.max(0, 1 + y / 90));
    col.setScalar(.7 + patch * .6).lerp(dry, Math.max(0, patch - .5) * .9 + high * .2);
    c.set([col.r, col.g, col.b], v * 3);
  }
  me.geometry.setAttribute('normal', new THREE.BufferAttribute(n, 3)); me.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
  scene.add(me);
  const pines = [], Rn = mulberry(4);
  while (pines.length < 70) {
    const r = 14 + Rn() * (MT.R0 - 20), a = Rn() * Math.PI * 2, x = r * Math.cos(a), z = r * Math.sin(a), y = hAt(x, z);
    if (Math.abs(hAt(x + 1, z) - y) + Math.abs(hAt(x, z + 1) - y) > .9) continue;   // only where it is gentle
    const t = tree('pine', x, z, 1.2 + Rn() * .6, pines.length); t.position.y = y; scene.add(t); pines.push([x, z, .8]);
  }
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), new THREE.MeshBasicMaterial({ map: cloudTex(), transparent: true, alphaTest: .4, fog: true })); sea.rotation.x = -Math.PI / 2; sea.position.y = -70;   // a cloud layer half-way down: ride up through it scene.add(sea);
  const r1 = ridge(4000, 50, '#5a3a62', 8, { f: .04, ppm: .6 });   // far hills, wide enough to fill the view from the summit r1.position.set(0, -150, -900); scene.add(r1);
  const r2 = ridge(4000, 40, '#4a3058', 12, { f: .05, ppm: .6 }); r2.position.set(0, -150, 900); r2.rotation.y = Math.PI; scene.add(r2);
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
  return { scene, update, rider, S, pines, L };   // used by the game
}
