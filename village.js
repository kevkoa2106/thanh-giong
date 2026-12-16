// Set 3 — the village. Shots 'village' (dusk, steep overhead: cooking fires light one per beat, everyone brings rice)
// and 'square' (night: Gióng stands and keeps rising; the iron horse breathes fire and every shadow swings)
import * as THREE from 'three';
import { glow } from './px.js?v=1797404404';
import { mesh, box, fire } from './kit.js?v=1797404404';
import { sky, stars, flick, particles } from './fx.js?v=1797404404';
import { makeChar } from './chars.js?v=1797404404';
import { K, earth, stoneM, faceAll, rig } from './common.js?v=1797404404';
import { buildVillagePlan, PLAN } from './villageplan.js?v=1797404404';
import { T, B, bar } from './story.js?v=1797404404';
import { seg, ss, lerp, mulberry } from './vendor/lib.js?v=1797404404';

export function buildVillage(shared = false) {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#3a2c48', .01);
  const SK = sky({ top: '#1a1638', mid: '#5a3a6a', hor: '#d8846a', moonDir: new THREE.Vector3(.4, .3, -1), moonCol: '#ffe0c0', moonI: .6 }); scene.add(SK.mesh);
  const ST = stars(400, 7); scene.add(ST);
  const L = rig(scene, { keyCol: '#b8a0e0', keyI: .9, keyPos: [-20, 30, 18], hemiTop: '#6a5a9a', hemiBot: '#1e1418', hemiI: 1.1, shadowBox: 30, fillCol: '#c0b0ff', fillI: 1.4 });
  if (!shared) scene.add(mesh(new THREE.BoxGeometry(140, .2, 140).translate(0, -.1, 0), earth('mix')));
  // the village plan (villageplan.js), turned as in the field set; Gióng sits in his yard, in front of the house
  const C = [-2, 8];   // the plan point at the world origin
  const V = buildVillagePlan(scene, { at: (x, z) => [z - C[1], -(x - C[0])], rot: Math.PI / 2, ground: shared, home: true, night: true, win: true });
  // a cooking fire before each of the 12 nearest houses (they face plan +z), and one in Gióng's yard
  const near = V.huts.slice(0, -1).map((h, i) => [h, i]).sort(([a], [b]) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, 12);
  const huts = near.map(([h]) => h.obj);
  const fires = [];
  const fireSpots = near.map(([, i]) => { const [x, z, ry] = PLAN.huts[i]; return V.at(x + Math.sin(ry) * 3, z + Math.cos(ry) * 3); }); fireSpots.push(V.at(-5.5, 10));
  const order = [0, 6, 3, 9, 1, 7, 4, 10, 2, 8, 5, 11, 12];   // lit across the map, not round in a circle
  for (const [x, z] of fireSpots) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    for (let k = 0; k < 3; k++) { const s = box(.28, .25, .28, stoneM()); s.position.set(Math.cos(k * 2.1) * .35, 0, Math.sin(k * 2.1) * .35); g.add(s); }
    const pot = new THREE.Mesh(new THREE.SphereGeometry(.38, 12, 8, 0, Math.PI * 2, 0, Math.PI * .62), new THREE.MeshStandardMaterial({ color: '#1c1a1e', roughness: .5 })); pot.rotation.x = Math.PI; pot.position.y = .62; pot.castShadow = true; g.add(pot);
    const f = fire(.75, { seed: fires.length * 3, i: 3.4 }); f.position.y = .02; g.add(f);
    const gl = glow('#ff9a48', 2.4, 1.2); gl.position.y = .5; g.add(gl);
    const pl = new THREE.PointLight('#ff9a48', 0, 9, 2); pl.position.y = 1.0; g.add(pl);
    scene.add(g); fires.push({ g, f, gl, pl });
  }
  const smoke = particles(130, (i, t, o) => {
    const fi = i % fires.length, on = fires[fi].on ?? 0, R = mulberry(i * 7 + 1), ph = R(), sp = .5 + R() * .4, life = ((t * .25 * sp + ph) % 1);
    const [x, z] = fireSpots[fi]; o.x = x + Math.sin(t * .4 + i) * .4 * life + life * 1.5; o.y = 1 + life * 7; o.z = z - life * .8;
    o.s = .6 + life * 2.2; o.a = on * .16 * (1 - life); o.r = .55; o.g = .5; o.b = .6;
  }, { soft: 1, blend: THREE.NormalBlending }); scene.add(smoke);
  // people: walkers bringing rice; watchers in a ring (square); the growing child / hero; the iron horse
  const kinds = ['villager', 'villager2', 'villager3'];
  const starts = [[-12.5, 3.8], [-14.5, 5.3], [-16.5, 4.4], [-12.3, 17], [-12.3, 13], [10.2, 14], [10.2, 8], [10.2, 0], [-1.5, 19]];   // plan: on the lanes, clear paths to the boy
  const walkers = starts.map((pt, j) => {
    const c = makeChar(kinds[j % 3]); scene.add(c.root); const s = V.at(...pt), d = Math.hypot(...s);
    return { c, s, e: [s[0] / d * 3.6, s[1] / d * 3.6], t0: bar(15) + .4 + j * .55 };
  });
  const inHouse = (x, z) => V.boxes.some(([x0, x1, z0, z1]) => x > x0 - .6 && x < x1 + .6 && z > z0 - .6 && z < z1 + .6);
  const watchers = [...Array(14)].map((_, j) => { const a = j / 14 * Math.PI * 2 + .2, R = 7.5 + (j % 2) * 1.2; return [R * Math.cos(a), R * Math.sin(a), j]; })
    .filter(([x, z]) => !inHouse(x, z)).map(([x, z, j]) => { const c = makeChar(kinds[j % 3]); c.root.position.set(x, 0, z); scene.add(c.root); return c; });
  const baskets = [...Array(14)].map((_, k) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.42, .32, .45, 10), new THREE.MeshStandardMaterial({ color: k % 2 ? '#a08448' : '#8a6e3a', roughness: .9 })); b.position.set(-2.2 + (k % 5) * .7 + (k > 9 ? .35 : 0), .23 + Math.floor(k / 5) * .44, 2 + (k % 3) * .3); b.castShadow = true; scene.add(b); return b; });
  const boy = makeChar('boy'); scene.add(boy.root);
  const hero = makeChar('hero'); hero.root.position.set(-.6, 0, 0); scene.add(hero.root);
  const horse = makeChar('horse'); scene.add(horse.root);
  const rider = makeChar('rider'); rider.root.position.set(.8, 0, -.4); scene.add(rider.root);
  const breath = new THREE.PointLight('#ff7a2a', 0, 60, 1.6); breath.castShadow = true; breath.shadow.bias = -.003; breath.shadow.mapSize.set(1024, 1024); scene.add(breath);
  const bHalo = glow('#ff8a3a', 6, 1.4); scene.add(bHalo);

  function update(t, shot, cam, post, renderer) {
    const sqShot = shot.id === 'square', lt = t - shot.a;
    if (!sqShot) { SK.u.top.value.set('#1a1638'); SK.u.mid.value.set('#5a3a6a'); SK.u.hor.value.set('#d8846a'); L.hemi.intensity = 2.2; L.key.intensity = 1.6; scene.fog.density = .006; }
    else { SK.u.top.value.set('#050614'); SK.u.mid.value.set('#141634'); SK.u.hor.value.set('#3a2a50'); L.hemi.intensity = 1.1; L.key.intensity = .8; scene.fog.density = .004; }
    let pitch = 0;
    if (!sqShot) {
      const u = ss(seg(lt, 0, 11.43)); cam.position.set(lerp(4, -1, u), lerp(40, 36, u), lerp(21, 17, u)); cam.fov = 36; cam.updateProjectionMatrix(); cam.lookAt(lerp(.5, -.5, u), 0, lerp(-.5, -1.5, u)); pitch = .62;
    } else {
      const u = ss(seg(t, T.grow[0] - .4, T.boom + 1.6));
      cam.position.set(lerp(4.6, 15, u), lerp(2.6, 21, u), lerp(8.6, 33, u)); cam.fov = lerp(32, 40, u); cam.updateProjectionMatrix(); cam.lookAt(lerp(0, .5, u), lerp(1.5, 6.5, u), 0);
    }
    // fires: one per beat from fire0; in the square all burn
    fires.forEach((F, n) => {
      const k = order.indexOf(n), tOn = T.fire0 + k * B, on = sqShot ? 1 : ss(seg(t, tOn, tOn + .15)), lv = flick(t, n) * on;
      F.on = on; F.f.visible = on > .01; F.f.userData.update(t, cam, Math.max(.001, lv)); F.gl.material.opacity = .9 * lv; F.pl.intensity = 5 * Math.pow(lv, 1.3);
      const h = huts[n]; if (h?.userData.win) h.userData.win.material.color.setRGB(1.6 * lv, .95 * lv, .45 * lv);
    });
    smoke.userData.update(t);
    walkers.forEach(({ c, s, e, t0 }) => {
      c.root.visible = !sqShot; if (sqShot) return;
      const u = seg(t, t0, t0 + 5.2), k = ss(u); c.root.position.set(lerp(s[0], e[0], k), 0, lerp(s[1], e[1], k));
      c.frame(u > 0 && u < 1 ? 'w' + (Math.floor(t * 8) % 4) : 'idle'); c.face(cam, s[0] > e[0], pitch);
    });
    const arrived = walkers.filter(w => t > w.t0 + 5.2).length;
    baskets.forEach((b, k) => b.visible = sqShot || k < arrived * 1.6);
    watchers.forEach((c, j) => { c.root.visible = sqShot; if (!sqShot) return; c.frame(t > T.boom + .2 ? (Math.floor(t * 3 + j) % 2 ? 'cheer' : 'watch') : 'watch'); c.face(cam, c.root.position.x > 0); });
    // the child grows in steps (village); the hero grows on the downbeats, then mounts (square)
    boy.root.visible = !sqShot;
    if (!sqShot) { boy.root.scale.setScalar([2, 2.8, 3.6, 4.4][[bar(16), bar(17), bar(18)].filter(x => t >= x).length]); boy.frame(Math.floor(t * 3) % 2 ? 'talk' : 'sit'); boy.face(cam, false, pitch); }
    const g = sqShot ? T.grow.filter(x => t >= x).length : 0, s = [1, 1.7, 2.5, 3.4, 4.4][g], mounted = sqShot && t >= T.mount;
    hero.root.visible = horse.root.visible = sqShot && !mounted; rider.root.visible = mounted;
    if (sqShot && !mounted) {
      hero.root.scale.setScalar(s); hero.frame(t >= T.grow[0] && t < T.grow[0] + .35 ? 'stretch' : g >= 3 ? 'raise' : (Math.floor(t * 1.4) % 2 ? 'stand1' : 'stand')); hero.face(cam);
      horse.root.scale.setScalar(s * .9); horse.root.position.set(.6 + 1.5 * s, 0, -.8); horse.frame('idle'); horse.face(cam);
    }
    let subj = sqShot ? new THREE.Vector3(0, 1.4 * s, 0) : new THREE.Vector3(0, 0, 0);
    breath.intensity = 0; bHalo.visible = false;
    if (mounted) {
      rider.root.scale.setScalar(4.4); const fireOn = t >= T.boom && t < T.boom + 1.8;
      rider.frame(fireOn ? 'fire' : 'standUp'); rider.face(cam);
      const ry = rider.root.rotation.y, right = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
      const mouth = rider.root.position.clone().addScaledVector(right, (72 - 40) / 30 * 4.4).add(new THREE.Vector3(0, (70 - 34) / 30 * 4.4, 0));
      const k = fireOn ? Math.min(1, (t - T.boom) / .08) * (1 - ss(seg(t, T.boom + 1.2, T.boom + 1.8))) * flick(t, 9) : 0;
      breath.position.copy(mouth).addScaledVector(right, 2.5).add(new THREE.Vector3(0, -.5, 1.5)); breath.intensity = 90 * k;
      bHalo.position.copy(mouth).addScaledVector(right, 2); bHalo.visible = k > 0; bHalo.material.opacity = k;
      subj = new THREE.Vector3(.8, 4.8, -.4); renderer.toneMappingExposure = 1.25 + .5 * k;
    } else renderer.toneMappingExposure = sqShot ? 1.3 : 1.45;
    L.fill.position.set(subj.x + 1.5, Math.max(1.6, subj.y), subj.z + 3); L.fill.intensity = sqShot ? 2.2 : 1.2;
    faceAll(scene, cam); ST.material.uniforms.t.value = t;
    post.dof.focus = cam.position.distanceTo(subj); post.dof.aper = (sqShot ? 260 : 500) * K; post.dof.maxCoc = 20 * K;
    post.bloom.strength = .65; post.bloom.threshold = .8;
    return { subj, tiltC: sqShot ? null : .5 };
  }
  return { scene, update, boy, walkers, at: V.at };   // boy, walkers, at: used by the game
}
