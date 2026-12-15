// Set 5 — the summit of Sóc Sơn at sunset → twilight. Shot 'summit': orbit half-way round, armour hung on the pine, he rises as a light
import * as THREE from 'three';
import { PX, ramp, fbm, texOf, glow } from './px.js';
import { mesh, ridge } from './kit.js';
import { sky, stars, particles } from './fx.js';
import { makeChar } from './chars.js';
import { K, stoneM, earth, tree, faceAll, rig } from './common.js';
import { T, SHOTS } from './story.js';
import { seg, ss, lerp, mulberry } from './vendor/lib.js';

function cloudTex() {
  const P = new PX(128, 128), R = ramp(['#5a3a5a', '#9a5a6e', '#d8888a', '#ffc0a0', '#fff0d8'], .45);
  P.fill((x, y) => { const n = fbm(x * .05, y * .05, 4, 5); return n < .42 ? null : R((n - .42) * 2.4, x, y); });
  const t = texOf(P.done()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); return t;
}

export function buildSummit() {
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#8a5a70', .006);
  const SK = sky({ top: '#2a2c68', mid: '#b05a78', hor: '#ffb07a', moonDir: new THREE.Vector3(-1, .03, -.4), moonCol: '#ffd8a8', moonI: .8 }); scene.add(SK.mesh);
  const ST = stars(700, 9); scene.add(ST);
  const L = rig(scene, { keyCol: '#ffa070', keyI: 2.0, keyPos: [-40, 10, 20], hemiTop: '#8a7ab8', hemiBot: '#3a2430', hemiI: 1.1, shadowBox: 25, fillCol: '#ffd8c0', fillI: 2.2 });
  // the mountain: jittered cylinders stacked downward from a flat summit at y = 0
  const rock = stoneM(), Rn = mulberry(4);
  [[7.5, 10, 6], [10, 16, 10], [16, 30, 22], [30, 60, 40]].reduce((y, [r0, r1, h]) => {
    const g = new THREE.CylinderGeometry(r0, r1, h, 11, 3), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + (Rn() - .5) * .22; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.translate(0, y - h / 2, 0); scene.add(mesh(g, rock)); return y - h;
  }, 0);
  scene.add(mesh(new THREE.CylinderGeometry(7.2, 7.2, .1, 24).translate(0, .05, 0), earth('grass'), { cast: false }));
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial({ map: cloudTex(), transparent: true, alphaTest: .4, fog: true })); sea.rotation.x = -Math.PI / 2; sea.position.y = -16; scene.add(sea);
  const r1 = ridge(700, 50, '#5a3a62', 8, { f: .008 }); r1.position.set(0, -20, -260); scene.add(r1);
  const r2 = ridge(700, 40, '#4a3058', 12, { f: .01 }); r2.position.set(0, -20, 240); r2.rotation.y = Math.PI; scene.add(r2);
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
    L.key.intensity = lerp(2.0, .7, dusk); L.hemi.intensity = lerp(1.1, .7, dusk); scene.fog.color.set('#8a5a70').lerp(new THREE.Color('#2a2440'), dusk);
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
    post.bloom.strength = .6 + k * .2; post.bloom.threshold = .8; renderer.toneMappingExposure = 1.15;
    return { subj };
  }
  return { scene, update, rider, S };   // used by the game
}
