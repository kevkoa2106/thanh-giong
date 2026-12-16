// Set 1 — the rice field at Phù Đổng. Shot 'field' (dawn, the footprint) and 'fieldEnd' (dusk, ponds and golden bamboo)
import * as THREE from 'three';
import { wheat } from './farm.js?v=1797404404';
import { pond } from './ponds.js?v=1797404404';
import { mesh, box, ridge } from './kit.js?v=1797404404';
import { sky } from './fx.js?v=1797404404';
import { makeChar } from './chars.js?v=1797404404';
import { K, bamboo, faceAll, paddyMat, earth, footprint, mist, rig } from './common.js?v=1797404404';
import { buildVillagePlan } from './villageplan.js?v=1797404404';
import { T } from './story.js?v=1797404404';
import { track, seg, ss, lerp } from './vendor/lib.js?v=1797404404';

export function buildField(shared = false) {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#d8c6a0', .0042);
  const SK = sky({ top: '#7aa0c8', mid: '#e6c8a0', hor: '#ffd8a0', moonDir: new THREE.Vector3(1, .12, -.6), moonCol: '#fff0c0', moonI: 1.4 }); scene.add(SK.mesh);
  const L = rig(scene, { keyCol: '#ffd9a8', keyI: 1.7, keyPos: [-30, 26, 40], hemiTop: '#cfe0f0', hemiBot: '#5a5236', hemiI: 1.0, shadowBox: 40, fillCol: '#fff0d8', fillI: .9 });
  // paddy and dikes
  const paddies = new THREE.Group(), homes = new THREE.Group();
  scene.add(paddies, homes);
  const bed = shared ? new THREE.BoxGeometry(136, .2, 102).translate(0, -.1, 21) : new THREE.BoxGeometry(260, .2, 260).translate(0, -.1, 0);
  paddies.add(mesh(bed, paddyMat()));
  const dikeM = earth('grass');
  for (const x of [-68, -48, -32, -20, -8, 8, 20, 32, 48, 68]) paddies.add(mesh(new THREE.BoxGeometry(.8, .3, 102).translate(x, .15, 21), dikeM));   // the paddy stops at the village hedge (z -30)
  for (const z of [-26, -17, -8, 8, 18, 42, 72]) paddies.add(mesh(new THREE.BoxGeometry(136, .3, .8).translate(0, .15, z), dikeM));
  for (const x of [-67, 49]) wheat(paddies, x, -25, 18, 42);
  wheat(paddies, -31, -16, 10, 6); wheat(paddies, -19, -7, 10, 14);
  for (const x of [-47, -19, 9, 33]) wheat(paddies, x, 19, 10, 22);
  const fp = footprint('#ffe0b0'); fp.scale.set(2, 2, 1); fp.position.set(0, .02, 0); scene.add(fp);
  // the village beyond the paddy: the shared plan (villageplan.js), turned so its gate (plan -24, 4.6) opens south
  // onto the paddy at (0, -30); plan (x, z) → world (z - 4.6, -x - 54)
  const village = buildVillagePlan(homes, { at: (x, z) => [z - 4.6, -x - 54], rot: Math.PI / 2, ground: true, home: true });
  const bams = [...village.bams];
  for (const [i, [x, z]] of [[-9.5, 9], [-10.5, 6.5], [9.2, -10], [10, -12.5], [-19, -12], [19.5, 3]].entries()) { const b = bamboo(x, z, 1.1, false, i + 3); paddies.add(b); bams.push(b); }
  const gold = bams.map((b, i) => { const g = bamboo(b.position.x, b.position.z, b.scale.x, true, i); g.geometry = b.geometry; g.visible = false; scene.add(g); return g; });
  if (!shared) {
    const r1 = ridge(400, 30, '#8a8a9a', 3, { f: .01 }); r1.position.set(0, 0, -120); scene.add(r1);
    const r2 = ridge(500, 44, '#9aa0b4', 7, { f: .006 }); r2.position.set(40, 0, -170); scene.add(r2);
  }
  // hoofprint ponds (end only): a line leading away toward the hills
  const ponds = [];
  for (let i = 0; i < 8; i++) { const p = pond(2.3 + (i % 3) * .5, i + 1); p.position.set(4 + i * 4.4 + Math.sin(i) * 1.2, .03, -6 - i * 2.6); ponds.push(p); scene.add(p); }   // east along the paddy, clear of the village
  // the old woman
  const W = makeChar('woman', { track: 1 }); scene.add(W.root);
  const M = mist(90, [-40, .2, -40, 40, 3, 20], '#ffe8b8', .22); scene.add(M);
  const camA = track([[0, [-24, 27, 40]], [11.43, [-16.5, 20, 29]]]), lookA = track([[0, [-1, 0, 0]], [11.43, [-.8, .3, 1.2]]]);

  function update(t, shot, cam, post, renderer) {
    const end = shot.id === 'fieldEnd', lt = t - shot.a;
    // light key: dawn gold vs dusk rose
    if (!end) {
      SK.u.top.value.set('#7aa0c8'); SK.u.mid.value.set('#e6c8a0'); SK.u.hor.value.set('#ffd8a0'); SK.u.moonDir.value.set(1, .12, -.6).normalize();
      scene.fog.color.set('#d8c6a0'); L.key.color.set('#ffd49a'); L.key.intensity = 2.3; L.key.position.set(-30, 26, 40); L.hemi.color.set('#cfe0f0'); L.hemi.groundColor.set('#8a7444'); L.hemi.intensity = 1.25;
      renderer.toneMappingExposure = .95; scene.fog.density = .0042;
    } else {
      SK.u.top.value.set('#2a2a58'); SK.u.mid.value.set('#a8566e'); SK.u.hor.value.set('#ffaa70'); SK.u.moonDir.value.set(-1, .08, -.7).normalize();
      scene.fog.color.set('#8a5a66'); L.key.color.set('#ffb486'); L.key.intensity = 1.9; L.key.position.set(-45, 18, 30); L.hemi.color.set('#9a7aa8'); L.hemi.groundColor.set('#5a4040'); L.hemi.intensity = 1.2;
      renderer.toneMappingExposure = 1.25; scene.fog.density = .0035;
    }
    ponds.forEach(p => p.visible = end); bams.forEach(b => b.visible = !end); gold.forEach(g => g.visible = end);
    // camera
    let cp, lk, fov = 30;
    if (!end) { cp = camA(lt); lk = lookA(lt); }
    else { const u = ss(seg(lt, 0, 14)); cp = [lerp(-16.5, -32, u), lerp(20, 40, u), lerp(29, 60, u)]; lk = [lerp(-.8, 9, u), .2, lerp(1.2, -16, u)]; fov = lerp(30, 36, u); }
    cam.position.set(...cp); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(...lk);
    // the woman walks along the paddy and steps into the print
    if (!end) {
      const u = ss(seg(t, .3, T.step)), x = lerp(-6.5, -.6, u), z = lerp(6.8, 3.9, u), walking = t < T.step - .05;
      W.root.visible = true; W.root.position.set(x, 0, z);
      W.frame(walking ? 'w' + (Math.floor(t * 7) % 4) : t < T.step + .5 ? 'step' : t < T.step + 2.2 ? 'look' : (Math.floor(t * 1.2) % 2 ? 'idle' : 'idle1'));
      W.face(cam);
      L.fill.position.set(x + 1.2, 1.6, z + 2);
    } else W.root.visible = false;
    L.key.target.position.set(0, 0, -10);
    faceAll(scene, cam); M.userData.update(t);
    const subj = end ? new THREE.Vector3(6, 0, -14) : W.root.position.clone().setY(.8);
    post.dof.focus = cam.position.distanceTo(subj); post.dof.aper = 520 * K; post.dof.maxCoc = 20 * K;
    post.bloom.strength = .45; post.bloom.threshold = .9;
    return { subj, tiltC: end ? .46 : null };
  }
  if (!shared) { // Sóc Sơn on the horizon, where the game's world puts it from the village (summit.js): a hazy silhouette past the fog
    const m = new THREE.Mesh(new THREE.ConeGeometry(330, 162, 11, 1), new THREE.MeshBasicMaterial({ color: '#b4a68c', fog: false }));
    const d = 1000 / Math.hypot(1006, 30); m.position.set(1006 * d, 81 - 40, 30 * d); scene.add(m);
  }
  return { scene, homes, paddies, update, ponds, W, village, bams, fp, L };   // W, village (its colliders), bams, fp (the footprint), L (its lights): used by the game
}
