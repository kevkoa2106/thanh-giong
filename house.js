// Set 2 — the house at night (cutaway diorama). Shots 'house' (the silent child) and 'yard' (the envoy's gong, the first words)
import * as THREE from 'three';
import { PX, ramp, h2, texOf, glow } from './px.js?v=1797417991';
import { mesh, box, fire } from './kit.js?v=1797417991';
import { sky, stars, flick } from './fx.js?v=1797417991';
import { makeChar } from './chars.js?v=1797417991';
import { K, thatch, mud, earth, woodM, faceAll, mist, rig } from './common.js?v=1797417991';
import { buildVillagePlan } from './villageplan.js?v=1797417991';
import { T } from './story.js?v=1797417991';
import { track, seg, ss, lerp } from './vendor/lib.js?v=1797417991';

function matTex() {   // woven rush mat
  const P = new PX(40, 56), R = ramp(['#4a3a1c', '#7a6230', '#a48a48', '#c8b06a'], .3);
  P.fill((x, y) => { const wv = ((x >> 1) + (y >> 1)) % 2, edge = x < 2 || x > 37 || y < 2 || y > 53; return R(edge ? .2 : .45 + wv * .25 + (h2(x, y, 3) - .5) * .2, x, y); });
  return texOf(P.done());
}

export function buildHouse(shared = false) {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#1e2a46', .016);
  const SK = sky({ top: '#04060f', mid: '#0e1730', hor: '#24345a', moonDir: new THREE.Vector3(-.5, .45, -1), moonCol: '#dfe8ff' }); scene.add(SK.mesh);
  const ST = stars(500, 4); scene.add(ST);
  const L = rig(scene, { keyCol: '#8fa8e0', keyI: 1.5, keyPos: [-14, 18, -8], hemiTop: '#6a7cb0', hemiBot: '#2a2228', hemiI: 1.8, shadowBox: 14, fillCol: '#b0c0f0', fillI: 2.2 });
  // yard and house platform
  if (!shared) scene.add(mesh(new THREE.BoxGeometry(60, .2, 60).translate(0, -.1, 0), earth('mix')));
  scene.add(mesh(new THREE.BoxGeometry(8.4, .25, 5.8).translate(0, .125, 0), earth('dirt')));
  const wm = mud(1), wd = woodM(), th = thatch(0);
  const walls = [], wall = (w, h, d, x, z) => { const m = box(w, h, d, wm); m.position.set(x, .25, z); scene.add(m); walls.push(m); return m; };
  wall(8.2, 3, .22, 0, -2.8);                                       // back wall
  wall(.22, 3, 2.5, -4.1, -1.55); wall(.22, 3, 1.4, -4.1, 2.2);     // left wall, door gap z∈[-.3, 1.5]
  wall(.22, 1.2, 5.6, 4.1, 0);                                      // right half-wall
  for (const x of [-4.1, 4.1]) { const p = box(.2, 3.1, .2, wd); p.position.set(x, .25, 2.75); scene.add(p); }
  const beam = box(8.6, .2, .2, wd); beam.position.set(0, 3.2, 2.75); scene.add(beam);
  const lintel = box(.26, .25, 1.9, wd); lintel.position.set(-4.1, 2.1, .6); scene.add(lintel);
  const roof = mesh(new THREE.BoxGeometry(9.4, .4, 4.6).translate(0, 0, -2.3), th); roof.rotation.x = .5; roof.position.set(0, 4.5, .1); scene.add(roof);
  const ridgeB = box(9.6, .35, .45, th); ridgeB.position.set(0, 4.35, .15); scene.add(ridgeB);
  // interior: mat, low table, oil lamp, altar, jars
  const mt = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.4), new THREE.MeshStandardMaterial({ map: matTex(), roughness: .9 })); mt.rotation.x = -Math.PI / 2; mt.rotation.z = Math.PI / 2; mt.position.set(.9, .26, .5); mt.receiveShadow = true; scene.add(mt);
  const table = box(.8, .32, .55, wd); table.position.set(-.7, .25, .3); scene.add(table);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(.09, .06, .05, 10), new THREE.MeshStandardMaterial({ color: '#5a4030' })); dish.position.set(-.7, .6, .3); scene.add(dish);
  const flame = fire(.3, { seed: 2, i: 3.4 }); flame.position.set(-.7, .62, .3); scene.add(flame);
  const lamp = new THREE.PointLight('#ffae55', 6, 11, 2); lamp.castShadow = true; lamp.shadow.bias = -.004; lamp.shadow.mapSize.set(1024, 1024); scene.add(lamp);
  const halo = glow('#ffb060', 1.2, 1.1); halo.position.set(-.7, .75, .3); scene.add(halo);
  const altar = box(1.8, 1.1, .55, wd); altar.position.set(1.4, .25, -2.35); scene.add(altar);
  const incense = glow('#ff7a3a', .35, 1.4); incense.position.set(1.4, 1.55, -2.3); scene.add(incense);
  const redP = new THREE.Mesh(new THREE.PlaneGeometry(.5, 1.3), new THREE.MeshStandardMaterial({ color: '#8a1a14', emissive: '#3a0806' })); redP.position.set(1.4, 2.2, -2.68); scene.add(redP);
  for (const [x, z, r] of [[3.3, -2, .38], [3.5, -1.1, .3], [-3.4, -2.1, .34]]) { const j = new THREE.Mesh(new THREE.CylinderGeometry(r * .8, r, r * 2.2, 10), new THREE.MeshStandardMaterial({ color: '#6a3e26', roughness: .8 })); j.position.set(x, .25 + r * 1.1, z); j.castShadow = j.receiveShadow = true; scene.add(j); }
  // the yard and the village around it: one plan shared with the other sets (villageplan.js)
  const village = buildVillagePlan(scene, { night: true, ground: shared });
  // people
  const boy = makeChar('boy'); boy.root.position.set(.9, .26, .5); scene.add(boy.root); boy.blob.position.y = .015; boy.mesh.position.y = -.06;   // sprite rows below the feet are empty: sink it onto the mat
  const mom = makeChar('mother'); mom.root.position.set(-1.6, .25, .9); scene.add(mom.root);
  const env = makeChar('envoy'); scene.add(env.root);
  const torch = new THREE.PointLight('#ff9a48', 4, 9, 2); torch.castShadow = true; torch.shadow.bias = -.004; scene.add(torch);
  const tHalo = glow('#ffa050', .9, 1.2); scene.add(tHalo);
  const M = mist(40, [-14, .2, -10, 10, 1.6, 10], '#9fb2e8', .08); scene.add(M);
  const camH = track([[0, [3.9, 4.1, 6.4]], [11.43, [3.0, 3.4, 5.2]]]);

  function update(t, shot, cam, post, renderer) {
    const lt = t - shot.a, yard = shot.id === 'yard';
    if (!yard) { cam.position.set(...camH(lt)); cam.fov = 30; cam.updateProjectionMatrix(); cam.lookAt(-.2, .55, .3); }
    else {
      const u = ss(seg(lt, 0, 16)), r = ss(seg(t, T.sit - .6, T.sit + 2.4));
      cam.position.set(lerp(lerp(7.4, 6.2, u), 3.4, r), lerp(3.6, 2.5, r), lerp(lerp(9.4, 8.2, u), 4.9, r)); cam.fov = lerp(33, 30, u); cam.updateProjectionMatrix();
      cam.lookAt(lerp(-3.4, .2, r), lerp(.9, .6, r), lerp(2.2, .6, r));
    }
    // the boy: still, eyes closed; opens them at the gong; sits up and speaks
    const talking = yard && [[T.sit + 1.3, T.sit + 4.6], [T.sit + 4.8, T.sit + 9.8]].some(([a, b]) => t > a && t < b && Math.floor(t * 7) % 2 === 0);
    boy.frame(!yard ? (Math.floor(t * .8) % 2 ? 'lie1' : 'lie0') : t < T.gong + .4 ? 'lie0' : t < T.sit ? 'lieOpen' : talking ? 'talk' : 'sit');
    boy.face(cam, false, yard && t >= T.sit ? .25 : 1.15);   // lying: lean the billboard back onto the mat
    // mother: bowed by the lamp, turns to the door at the gong, then to her son
    const turned = yard && t > T.gong + .6 && t < T.sit + .2;
    mom.frame(!yard || t < T.gong + .6 ? 'kneel' : turned ? 'turn' : 'kneelUp');
    mom.face(cam, turned);
    // the envoy: through the gate to the doorway, torch raised
    env.root.visible = yard;
    if (yard) {
      const [a, b] = T.envoyWalk, u = ss(seg(t, a, b)), x = lerp(-10.4, -5.1, u), z = lerp(4.6, .7, u);
      env.root.position.set(x, 0, z); env.frame(t > a && t < b ? 'w' + (Math.floor(t * 7) % 4) : t < T.sit ? 'call' : 'bow'); env.face(cam);
      const tp = new THREE.Vector3(x + .3, 1.7, z + .2); tHalo.position.copy(tp); torch.position.copy(tp).add(new THREE.Vector3(.35, 0, .35));
      torch.intensity = 4 * flick(t, 5); tHalo.visible = true;
    } else { torch.intensity = 0; tHalo.visible = false; }
    // the lamp breathes: one level drives flame, light and halo
    const lv = flick(t, 1);
    lamp.position.set(-.4, .85, .65); lamp.intensity = 6 * Math.pow(lv, 1.3); halo.material.opacity = .8 * lv; flame.userData.update(t, cam, lv);
    L.fill.position.set(1.6, 1.4, 2.6);
    faceAll(scene, cam); M.userData.update(t); ST.material.uniforms.t.value = t;
    // focus: house = the boy; yard = rack from the envoy to the boy as he sits up
    const pb = boy.root.position.clone().setY(.6), pe = env.root.position.clone().setY(1.2);
    const subj = yard ? pe.clone().lerp(pb, ss(seg(t, T.sit - .3, T.sit + .6))) : pb;
    post.dof.focus = cam.position.distanceTo(subj); post.dof.aper = 300 * K; post.dof.maxCoc = 22 * K;
    post.bloom.strength = .7; post.bloom.threshold = .8; renderer.toneMappingExposure = 1.6;
    return { subj };
  }
  return { scene, update, boy, mom, walls, wall, env, torch, tHalo, village, roof };   // the game: boy is the act 2 player; walls/wall/roof close the cutaway in play; mom/env/torch/tHalo for its scripted scenes
}
