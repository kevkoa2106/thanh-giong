// Set 4 — the battlefield in smoke. Shots 'charge' (lateral track with the charge) and 'bamboo' (dive: the staff breaks, the bamboo)
import * as THREE from 'three';
import { PX, ramp, texOf, billboard, glow } from './px.js?v=1797463958';
import { mesh, fire, ridge } from './kit.js?v=1797463958';
import { sky, flick, particles } from './fx.js?v=1797463958';
import { makeChar, crowd } from './chars.js?v=1797463958';
import { K, earth, bamboo, tree, faceAll, rig } from './common.js?v=1797463958';
import { T, SHOTS } from './story.js?v=1797463958';
import { seg, ss, lerp, mulberry } from './vendor/lib.js?v=1797463958';

export function bannerTex(seed) {   // invader banner: dark cloth on a pole
  const P = new PX(26, 70), R = ramp(['#1a0c0c', '#3a1414', '#5a1e18', '#7a2a1e'], .3), Pl = ramp(['#1e140c', '#3a2a18'], .3);
  for (let y = 4; y < 70; y++) { P.set(2, y, Pl(.5, 2, y)); P.set(3, y, Pl(.2, 3, y)); }
  for (let y = 6; y < 34; y++) for (let x = 4; x < 24; x++) { const wv = Math.sin(y * .3 + x * .2 + seed) * 2; if (x > 22 + wv * .5 && y > 26) continue; P.set(x, y, R(.35 + (x - 4) / 40 + Math.sin(x * .5 + y * .2) * .15, x, y)); }
  P.outline(.4); return texOf(P.done());
}

export function buildBattle(shared = false) {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#7a5a44', .005);
  const SK = sky({ top: '#3a2c34', mid: '#9a6844', hor: '#e8a868', moonDir: new THREE.Vector3(.6, .1, -1), moonCol: '#ffd8a0', moonI: 1.2 }); scene.add(SK.mesh);
  const L = rig(scene, { keyCol: '#ffc890', keyI: 1.5, keyPos: [-30, 24, 34], hemiTop: '#c8a080', hemiBot: '#3a2a20', hemiI: 1.15, shadowBox: 40, fillCol: '#ffe0c0', fillI: 2 });
  if (!shared) {
    scene.add(mesh(new THREE.BoxGeometry(500, .2, 400).translate(60, -.1, -100), earth('burnt')));
    const r1 = ridge(500, 26, '#6a4a3a', 5, { f: .012 }); r1.position.set(60, 0, -80); scene.add(r1);
    // background layers (fill the field once the haze is thin): far hills, near hills, a tree line, the invaders' camp with burning tents
    const r2 = ridge(700, 48, '#8a6a5a', 9, { f: .007 }); r2.position.set(60, 0, -150); scene.add(r2);
    const r0 = ridge(400, 12, '#4a3428', 13, { f: .02 }); r0.position.set(60, 0, -46); scene.add(r0);
  }
  const n0 = scene.children.length;   // everything after this is the battle itself: the game lifts it into its open world as `G`
  const grove = new THREE.Group(); scene.add(grove);
  for (let i = 0; i < 26; i++) grove.add(tree(i % 3 ? 'areca' : 'banyan', -40 + i * 6 + Math.sin(i * 2.3) * 2, -32 - (i % 4) * 2.5, i % 3 ? 1.1 : .9, i));
  const tentM = new THREE.MeshStandardMaterial({ color: '#4a2a20', roughness: .9 });
  const camp = [...Array(14)].map((_, i) => { const x = -30 + i * 8.5 + Math.sin(i) * 2, z = -19 - (i % 3) * 3; const c = new THREE.Mesh(new THREE.ConeGeometry(1.8, 2.6, 7), tentM); c.position.set(x, 1.3, z); c.castShadow = c.receiveShadow = true; scene.add(c);
    const b = billboard(bannerTex(i + 20), 26 / 24 * 1.6, 70 / 24 * 1.6, { shadow: true }); b.position.set(x + 2.2, 0, z + .5); b.userData.face = 1; scene.add(b); return [x, z]; });
  camp.filter((_, i) => i % 3 === 1).forEach(([x, z], i) => { const f = fire(2.6, { seed: 40 + i, i: 3.2 }); f.position.set(x, .4, z + .3); f.userData.bg = 1; scene.add(f); const g = glow('#ff8a3a', 5, 1); g.position.set(x, 1.5, z); scene.add(g); });
  const columns = particles(90, (i, t, o) => { const R = mulberry(i * 17 + 3), [x0, z0] = camp[(i % 4) * 3 + 1], life = (t * .08 + R()) % 1; o.x = x0 + life * 6 + Math.sin(t * .3 + i) * life; o.y = 2 + life * 22; o.z = z0; o.s = 3 + life * 7; o.a = .22 * Math.sin(life * Math.PI); o.r = .22; o.g = .18; o.b = .17; }, { soft: 1, blend: THREE.NormalBlending }); scene.add(columns);
  const bgFires = []; scene.traverse(o => o.userData.bg && bgFires.push(o));
  // the invading army: ranks of soldiers; each falls when the charge reaches it
  const Rn = mulberry(11), NS = 64, men = crowd('soldier', NS), down = crowd('soldierDown', NS);
  const pos = men.map((m, i) => { const x = -2 + (i % 16) * 4 + Rn() * 2, z = -7 + Math.floor(i / 16) * 3.5 + Rn() * 1.5; scene.add(m.root); scene.add(down[i].root); return [x, z, Rn()]; });
  for (let i = 0; i < 14; i++) { const b = billboard(bannerTex(i), 26 / 24 * 1.4, 70 / 24 * 1.4, { shadow: true }); b.position.set(i < 9 ? 4 + i * 7 : -20 + (i - 9) * 22, 0, i < 9 ? -9 + (i % 3) * 5 : 13); b.userData.face = 1; scene.add(b); }
  for (let i = 0; i < 26; i++) grove.add(bamboo(44 + (i % 9) * 1.6 + Math.sin(i) * .6, -10 + Math.floor(i / 9) * 1.4, 1.3 + (i % 3) * .1, false, i));
  const grassFires = [...Array(22)].map((_, i) => { const f = fire(1.1 + (i % 3) * .3, { seed: i, i: 3.2 }); f.position.set(-22 + i * 3.2, 0, -1 + Math.sin(i * 1.9) * 2.5); scene.add(f); const g = glow('#ff8a3a', 2.2, 1); g.position.copy(f.position).setY(.6); scene.add(g); return { f, g }; });
  const smoke = particles(160, (i, t, o) => { const R = mulberry(i * 13 + 5), ph = R(), x0 = -40 + R() * 110, z0 = -16 + R() * 26, life = (t * .07 + ph) % 1; o.x = x0 + life * 10; o.y = .5 + life * 12; o.z = z0; o.s = 4 + life * 6; o.a = .05 * Math.sin(life * Math.PI); o.r = .5; o.g = .42; o.b = .36; }, { soft: 1, blend: THREE.NormalBlending }); scene.add(smoke);
  const sparks = particles(90, (i, t, o) => { const R = mulberry(i * 3 + 2), ph = R(), x0 = -22 + R() * 70, z0 = -2 + R() * 5, life = (t * .9 + ph) % 1; o.x = x0 + life * 2; o.y = life * 6; o.z = z0; o.s = .08; o.a = (1 - life) * .9; o.r = 1; o.g = .6; o.b = .2; }); scene.add(sparks);
  const rider = makeChar('rider', { track: 1 }); scene.add(rider.root);
  const S = 3.2;   // the giant on his horse
  const breath = new THREE.PointLight('#ff7a2a', 0, 40, 1.6); breath.castShadow = true; breath.shadow.bias = -.003; breath.shadow.mapSize.set(1024, 1024); scene.add(breath);
  const bHalo = glow('#ff8a3a', 5, 1.3); scene.add(bHalo);
  const pieces = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(.18, 3.2, .18), new THREE.MeshStandardMaterial({ color: '#3a4256', roughness: .5 })); m.castShadow = true; scene.add(m); return m; });
  const dirt = particles(80, (i, t, o) => { const R = mulberry(i * 5 + 9), vx = (R() - .5) * 8, vy = 4 + R() * 7, vz = (R() - .5) * 6, s = .14 + R() * .1, dt = t - T.rip; if (dt < 0 || dt > 2) { o.a = 0; return; } o.x = 44 + vx * dt; o.y = Math.max(0, 1 + vy * dt - 9 * dt * dt); o.z = -6 + vz * dt; o.s = s; o.a = 1 - dt / 2; o.r = .35; o.g = .26; o.b = .16; }, { blend: THREE.NormalBlending }); scene.add(dirt);
  const charge = SHOTS.find(s => s.id === 'charge'), bam = SHOTS.find(s => s.id === 'bamboo');
  // rider x over time: gallop across, slow into the grove, rear (snap, rip, swings), then ride on with the bamboo
  let xo = null;   // the game: the furthest the player has ridden (fires burn behind him, the light follows)
  const rx = t => xo ?? (t < bam.a ? lerp(-26, 30, (t - charge.a) / (bam.a - charge.a)) : t < T.snap ? 30 + 8.1 * ss(seg(t, bam.a, T.snap)) : t < T.swing[2] + .3 ? 38.1 : 38.1 + (t - T.swing[2] - .3) * 6);

  function update(t, shot, cam, post, renderer) {
    const x = rx(t), inBam = shot.id === 'bamboo';
    rider.root.position.set(x, 0, 0); rider.root.scale.setScalar(S);
    const gal = Math.floor(t * 9) % 4;
    let fr;
    if (!inBam || t < T.snap - .5) fr = 'gs' + gal;
    else if (t < T.snap) fr = 'standUp';
    else if (t < T.rip) fr = 'rear';
    else if (t < T.swing[2] + .3) fr = T.swing.some(s => t > s - .12 && t < s + .25) ? 'swing' : 'rearB';
    else fr = 'gb' + gal;
    rider.frame(fr);
    if (!inBam) { cam.position.set(x + 8, 12.5, 30); cam.fov = 30; cam.updateProjectionMatrix(); cam.lookAt(x + 5, 3.2, 0); }
    else {
      const u = ss(seg(t, bam.a, T.rip)), v = ss(seg(t, T.swing[2], bam.b));
      cam.position.set(lerp(x + 12, 43, u) + v * 4, lerp(14, 5.6, u) + v * 3, lerp(26, 16.5, u) + v * 5); cam.fov = 30; cam.updateProjectionMatrix();
      cam.lookAt(lerp(x + 4, 39.8, u) + v * 3, lerp(3.2, 4.6, u), 0);
    }
    rider.face(cam);
    // soldiers: stand, flee as he nears, fall when reached (the grove group falls to the bamboo swings)
    men.forEach((m, i) => {
      const [sx, sz, r] = pos[i];
      const reached = sx < 36 ? x > sx - 3 : t > T.swing[i % 3];
      const near = x > sx - 16;
      m.root.visible = !reached; down[i].root.visible = reached;
      if (!reached) { m.root.position.set(sx + (near ? (x - (sx - 16)) * .25 : 0), 0, sz); m.frame(near ? 'w' + ((Math.floor(t * 10) + i) % 4) : 'idle'); m.face(cam, near); }
      else { down[i].root.position.set(sx + 3 + r * 3, 0, sz + (r - .5) * 3); down[i].frame('down'); down[i].face(cam, r > .5); }
    });
    grassFires.forEach(({ f, g }, i) => { const on = ss(seg(x - f.position.x, 2, 5)); f.visible = on > .01; f.userData.update(t, cam, Math.max(.001, on * flick(t, i))); g.material.opacity = .8 * on * flick(t, i); });
    pieces.forEach((p, k) => { const dt = t - T.snap; p.visible = inBam && dt > 0 && dt < 2.2; if (!p.visible) return; const s = k ? 1 : -1; p.position.set(41 + s * 1.5 + s * 5 * dt, Math.max(.1, 9 + 6 * dt - 9.8 * dt * dt), 1.5 + dt * 2); p.rotation.set(dt * 6 * s, 0, dt * 9 * s); });
    // the breath light follows the gallop frames that breathe fire
    const fireOn = fr.startsWith('gs') && gal % 2 === 0, ry = rider.root.rotation.y, right = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
    const mouth = rider.root.position.clone().addScaledVector(right, (72 - 40) / 30 * S).add(new THREE.Vector3(0, (70 - 34) / 30 * S, 0));
    breath.position.copy(mouth).addScaledVector(right, 2).add(new THREE.Vector3(0, -.5, 1.4)); breath.intensity = fireOn ? 40 * flick(t, 3) : 6;
    bHalo.position.copy(mouth).addScaledVector(right, 1.6); bHalo.material.opacity = fireOn ? .9 : .15;
    smoke.userData.update(t); sparks.userData.update(t); dirt.userData.update(t); columns.userData.update(t);
    bgFires.forEach((f, i) => f.userData.update(t, cam, flick(t, 30 + i)));
    L.fill.position.set(x + 2, 4, 6); L.key.target.position.set(x, 0, 0); L.key.position.set(x - 30, 24, 34);
    faceAll(scene, cam);
    const subj = new THREE.Vector3(x + .5, 3.5, 0);
    post.dof.focus = cam.position.distanceTo(subj); post.dof.aper = (inBam ? 180 : 360) * K; post.dof.maxCoc = 22 * K;
    post.bloom.strength = .6; post.bloom.threshold = .82;
    // the snap flashes; the bamboo rip is the film's one impact shake
    renderer.toneMappingExposure = 1.1 + (t >= T.snap ? Math.exp(-(t - T.snap) / .12) * .8 : 0);
    if (t > T.rip && t < T.rip + .4) cam.position.y += Math.sin(t * 90) * .12 * (1 - (t - T.rip) / .4);
    return { subj };
  }
  const G = new THREE.Group(); scene.children.slice(n0).forEach(o => G.add(o)); scene.add(G);
  return { scene, update, rider, men, down, pos, breath, bHalo, S, G, grove, setX: v => xo = v };   // used by the game
}
