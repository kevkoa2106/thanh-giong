// Thánh Gióng — the playable legend: the film's scenes as play, with the film itself as the cutscenes.
// The worlds are the film's sets; the cutscenes are the film itself, rendered live with its own soundtrack.
import { soundtrack } from './soundtrack.js?v=1797476192';
import * as THREE from 'three';
import { makePost } from './post_ts.js?v=1797476192';
import { T, SHOTS, DUR, bar, shotAt } from './story.js?v=1797476192';
import { drawPonds } from './ponds.js?v=1797476192';
import { PLAN } from './villageplan.js?v=1797476192';
import { buildField } from './field.js?v=1797476192';
import { buildHouse } from './house.js?v=1797476192';
import { buildVillage } from './village.js?v=1797476192';
import { buildBattle } from './battle.js?v=1797476192';
import { buildSummit, hAt, hGround, MT, WAY, PLAIN, START as CLIMB_START } from './summit.js?v=1797476192';
import { animals } from './farm.js?v=1797476192';
import { buildHamlet } from './hamlet.js?v=1797476192';
import { particles } from './fx.js?v=1797476192';
import { drawOverlay, overlayReady } from './ui.js?v=1797476192';
import { K, faceAll, bamboo } from './common.js?v=1797476192';
import { glow } from './px.js?v=1797476192';
import { loadFighter } from './fighter.js?v=1797476192';
import { buildTemple } from './temple.js?v=1797476192';
import { batchBillboards, perfOverlay, mergeStatic } from './perf.js?v=1797476192';
import { makeChar, SPX } from './chars.js?v=1797476192';

const W = 1280, H = 720;
const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('stage').appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(30, W / H, .1, 2000);
const field = buildField(true), house = buildHouse(true), village = buildVillage(true), battle = buildBattle(true), summit = buildSummit();
const SETS = { field, fieldEnd: field, house, yard: house, village, square: village, charge: battle, bamboo: battle, summit };
const setOf = id => SETS[id];
// anti-aliasing (settings): Off = no multisampling, MSAA = 4× multisampling, SSAA = also render at 2× and scale down
const AA = { Off: 0, MSAA: 1, 'SSAA 2×': 2 };
let aa = 'MSAA', post, V;
try { const s = localStorage.getItem('tg.aa'); if (s in AA) aa = s; } catch {}
function buildPost() {
  post?.composer.passes.forEach(p => p.dispose?.()); post?.composer.dispose();
  post = makePost(renderer, field.scene, camera, W, H, { ssaa: Math.max(1, AA[aa]) });
  if (!AA[aa]) post.dof.rt.samples = 0;   // not yet allocated on the GPU, so this takes
  V = post.vig.uniforms;
}
buildPost();
await overlayReady();
const ov = $('ov').getContext('2d');
const fit = () => { const s = Math.min(innerWidth / W, innerHeight / H); $('wrap').style.transform = `scale(${s}) translate(-50%,-50%)`; };
addEventListener('resize', fit); fit();

// —— rendering: same post settings as the film (main.js) ——
const _v = new THREE.Vector3();
// render distance (gameplay only): cut the camera's far plane and fade the world into the set's fog before it
// far: draw distance; blur: how much of the tilt-shift/focus blur stage 1 keeps (stage 2 always keeps the film's)
const DIST = { Near: { far: 35, blur: 1 }, Medium: { far: 70, blur: .65 }, Far: { far: 140, blur: .3 }, Max: { far: 2000, blur: 0 } };
let dist = 'Max';
try { const s = localStorage.getItem('tg.dist'); if (s in DIST) dist = s; } catch {}
function frame(S, t, shot, after, distBlur = false) {
  if (S !== WORLD) summit.setMorning(false);
  placeLandscape(S);
  if (S === field) for (const b of THICKET) b.material = shot.id === 'fieldEnd' ? b.userData.gold : b.userData.green;
  jet.visible = exhaust.visible = false;
  battle.rider.blob.position.y = .02;
  post.dof.scene = S.scene; camera.far = after && !cut ? DIST[dist].far : 2000;   // every camera path below updates the projection
  V.fade.value = 1; post.bloom.strength = .55; post.bloom.radius = .75; post.bloom.threshold = .85; renderer.toneMappingExposure = 1.15;
  V.warm.value = .1; V.sat.value = 1.05; V.amt.value = .62; V.contrast.value = .2;
  let r = S.update(t, shot, camera, post, renderer);
  if (after) r = after(r);                       // gameplay: move the camera and player after the film's update
  let tc = r?.tiltC ?? .45;
  if (r?.tiltC == null && r?.subj) { camera.updateMatrixWorld(); _v.copy(r.subj).project(camera); tc = Math.min(.8, Math.max(.2, _v.y * .5 + .5)); }
  post.dof.tiltAmt = 17 * K; post.dof.tiltC = tc; post.dof.tiltW = .075; post.dof.tiltF = .3;
  post.dof.maxCoc = Math.max(post.dof.maxCoc, 24 * K); V.sat.value *= 1.16; V.contrast.value = .28;
  if (after && distBlur) { post.dof.maxCoc *= DIST[dist].blur; post.dof.tiltAmt *= DIST[dist].blur; }
  const fog = S.scene.fog, d0 = fog.density;
  if (after && !cut && camera.far < 2000) fog.density = Math.max(d0, 1.9 / DIST[dist].far);
  if (S === field || S === WORLD || S === summit) faceAll(S.scene, camera);
  if (S === house) faceAll(summit.landscape, camera, Math.PI/2);
  camera.updateMatrixWorld();
  summit.landscape.updateWorldMatrix(true, false);
  animalCamera.matrixWorld.copy(summit.landscape.matrixWorld).invert().multiply(camera.matrixWorld);
  animalCamera.position.setFromMatrixPosition(animalCamera.matrixWorld);
  updateAnimals(clock, animalCamera);
  const ponds = S.ponds?.[0]?.visible ? S.ponds : VIL.ponds;
  drawPonds(ponds, S.scene, camera, renderer, cut ? t : clock, S.riderPosition, ponds === VIL.ponds ? behindHill : null);   // the open world's ponds can hide behind the mountain
  post.composer.render(); fog.density = d0;
}
const filmFrame = t => {
  const shot = shotAt(t), moved = shot.id === 'field';   // the footprint shot, played where the game hid the print
  frame(setOf(shot.id), t, shot, moved ? r => {
    const d = new THREE.Vector3(PRINT.x - PRINT_FILM.x, 0, PRINT.z - PRINT_FILM.z);
    camera.position.add(d); field.W.root.position.add(d); field.L.fill.position.add(d); field.L.key.position.add(d); field.L.key.target.position.copy(d);
    const cx = camera.position.x - PRINT.x, cz = camera.position.z - PRINT.z, cl = Math.hypot(cx, cz);
    for (const b of THICKET) { const bx = b.position.x - PRINT.x, bz = b.position.z - PRINT.z; b.visible = (bx * cx + bz * cz) / (Math.hypot(bx, bz) * cl) < .35; }   // cut away the stems in front
    return r?.subj ? { ...r, subj: r.subj.clone().add(d) } : r;
  } : undefined);
  drawOverlay(t); ov.setTransform(1, 0, 0, 1, 0, 0);   // ui.js leaves its 1920→1280 scale set; the game's clearRect needs it off
};

const AC = new AudioContext();
const sound = soundtrack(AC);
// Browsers require a user gesture before menu music can start.
for (const event of ['pointerdown', 'keydown']) {
  addEventListener(event, () => {
    AC.resume();
    if ($('menu').style.display === 'flex') sound.music.play('ripples');
  }, { once: true });
}
const setting = (k, d) => { try { const v = localStorage.getItem('tg.' + k); return v == null ? d : v; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem('tg.' + k, v); } catch {} };
let sens = +setting('sens', 1), fps = setting('fps', '60');

const keys = {};
let yaw = Math.PI, pitch = .42, locked = false;
let interact = null, attack = null, paused = false, turn = 0, tilt = 0;
const OK_KEYS = ['KeyE', 'Enter', 'Space'];
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Backquote' && !e.repeat) return debug($('debug').style.display !== 'flex');
  if (e.code === 'Enter' && cut) cut.skip = true;
  if (e.code === 'KeyP' && !cut && $('menu').style.display === 'none') return settings(!paused);
  if (paused || cut || e.repeat) return;
  if (picker) {                                          // a choice is open: move, confirm, or pick by number
    if (e.code === 'KeyW' || e.code === 'ArrowUp') picker.up();
    else if (e.code === 'KeyS' || e.code === 'ArrowDown') picker.down();
    else if (OK_KEYS.includes(e.code)) picker.ok();
    else if (/^Digit[1-9]$/.test(e.code)) picker.n(+e.code.slice(5) - 1);
    return;
  }
  if (typing && OK_KEYS.includes(e.code)) return typing();
  if (advance && OK_KEYS.includes(e.code)) return advance();
  if (e.code === 'KeyE') interact?.();
  if (e.code === 'KeyF') attack?.('fire');
  if (e.code === 'Space' || e.code === 'KeyJ') {
    if (play?.rideKey) play.rideKey(e.code);
    else attack?.('swing');
  }
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === $('wrap');
  turn = tilt = 0;
});
addEventListener('mousemove', e => {
  if (!locked || paused || cut || scripted || !play) return;
  turn -= e.movementX * .0025 * sens;
  tilt = THREE.MathUtils.clamp(pitch + tilt + e.movementY * .002 * sens, -.6, 1.1) - pitch;
});
// Consume accumulated mouse motion before movement so steering and the view stay aligned.
function updateLook(dt) {
  const k = 1 - Math.exp(-32 * dt);
  yaw += turn * k; pitch += tilt * k;
  turn *= 1 - k; tilt *= 1 - k;
}
$('wrap').addEventListener('click', () => {
  if (paused || $('menu').style.display !== 'none') return;
  if (typing) return typing();                                           // a line still appearing: show it all
  if (advance) return advance();                                         // a scripted line: click to continue
  if (picker) return;
  if ($('dlg').style.display === 'block' && interact) return interact(); // a villager's line
  if (attack && locked) return attack('swing');
  if (!scripted && !locked) lock();
});
const lock = () => Promise.resolve($('wrap').requestPointerLock()).catch(() => {});   // refused when the page isn't focused: click again
const axis = (a, b) => (keys[a[0]] || keys[a[1]] ? 1 : 0) - (keys[b[0]] || keys[b[1]] ? 1 : 0);

// —— the guide: marching dots from the player to the goal, a ring and a bobbing arrow over it ——
const gMat = new THREE.MeshBasicMaterial({ color: '#fff0b8', toneMapped: false, transparent: true, opacity: .95, depthWrite: false });
const NDOT = 90, dots = new THREE.InstancedMesh(new THREE.CircleGeometry(.17, 12).rotateX(-Math.PI / 2), gMat, NDOT);
const ring = new THREE.Mesh(new THREE.RingGeometry(.85, 1, 40).rotateX(-Math.PI / 2), gMat);
const arrow = new THREE.Mesh(new THREE.ConeGeometry(.22, .55, 4).rotateX(Math.PI), gMat);
dots.frustumCulled = false;   // its bounds are computed once from stale instances: never cull it
const guide = new THREE.Group(); guide.add(dots, ring, arrow);
const _m = new THREE.Object3D();
function drawGuide(scene, from, to, y, s, t, ah = 1.9) {
  if (guide.parent !== scene) scene.add(guide);
  guide.visible = true;
  const dx = to.x - from.x, dz = to.z - from.z, len = Math.hypot(dx, dz), gap = .6 * s, off = (t * 1.5 * s) % gap;
  let n = 0;
  for (let d = .6 * s + off; d < len - 1.1 * s && n < NDOT; d += gap, n++) {
    const gx = from.x + dx * d / len, gz = from.z + dz * d / len;
    _m.position.set(gx, (typeof y === 'function' ? y(gx, gz) : y) + .03, gz); _m.scale.setScalar(s); _m.updateMatrix(); dots.setMatrixAt(n, _m.matrix);
  }
  dots.count = n; dots.instanceMatrix.needsUpdate = true;
  const ty = typeof y === 'function' ? y(to.x, to.z) : y;   // y: a height, or the ground's height function
  ring.position.set(to.x, ty + .03, to.z); ring.scale.setScalar(s * (1 + .08 * Math.sin(t * 4)));
  arrow.position.set(to.x, ty + (ah + .2 * Math.sin(t * 3)) * s, to.z); arrow.scale.setScalar(s); arrow.rotation.y = t;
}

// —— a third-person walker ——
// shortcut: circle colliders and hand-placed walls, no physics; fine for two small maps
function walker(p, o, dt) {
  const fw = axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']), rt = axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']);
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
  let mx = fx * fw + rx * rt, mz = fz * fw + rz * rt; const l = Math.hypot(mx, mz);
  if (l < .01) return false;
  const sp = o.speed * (keys.ShiftLeft || keys.ShiftRight ? 1.8 : 1) * dt;
  mx /= l; mz /= l;
  p.x += mx * sp; p.z += mz * sp; window.GAME.p = p;
  for (let k = 0; k < 2; k++) for (const [x0, x1, z0, z1] of o.boxes ?? []) {   // walls and furniture: push the body (radius o.r) out of each box
    const r = o.r ?? .3, cx = Math.max(x0, Math.min(x1, p.x)), cz = Math.max(z0, Math.min(z1, p.z)), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d > 1e-5) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; continue; }
    const e = [p.x - x0, x1 - p.x, p.z - z0, z1 - p.z], i = e.indexOf(Math.min(...e));   // centre inside: out through the nearest side
    if (i === 0) p.x = x0 - r; else if (i === 1) p.x = x1 + r; else if (i === 2) p.z = z0 - r; else p.z = z1 + r;
  }
  for (const [cx, cz, r] of o.solids) { const ddx = p.x - cx, ddz = p.z - cz, d = Math.hypot(ddx, ddz); if (d < r && d > 1e-4) { p.x = cx + ddx / d * r; p.z = cz + ddz / d * r; } }
  const [x0, x1, z0, z1] = o.bounds; p.x = Math.min(x1, Math.max(x0, p.x)); p.z = Math.min(z1, Math.max(z0, p.z));
  const side = mx * rx + mz * rz; if (Math.abs(side) > .15) o.flip = side < 0;   // sprites are drawn facing right
  return true;
}
// blockers fade out and back in rather than popping (each gets its own copy of its materials, once)
function fadeTo(objs, target, k) {
  for (const o of objs) {
    const u = o.userData;
    if (u.op === undefined) { u.op = 1; u.mats = []; o.traverse(m => { if (m.material) { m.material = m.material.clone(); u.mats.push(m.material); } }); }
    u.op += (target - u.op) * k;
    for (const m of u.mats) { m.transparent = u.op < .99; m.opacity = u.op; m.depthWrite = u.op > .6; }
    o.visible = u.op > .03;
  }
}
let followY, clearance = 0;
let lift = 0;   // eased extra pitch while something stands behind the player
const LOW = .12;   // under this pitch he is looking up: the camera dips below his head instead of orbiting
const _low = new THREE.Vector3();
function chase(p, d, h, y = 0, blockers = [], dt = 0, ground = null) {
  if (ground) {
    // Soften small ledges while keeping the rider in frame on long climbs.
    const lag = THREE.MathUtils.clamp((followY ?? y) - y, -1.25, 1.25);
    y += lag * Math.exp(-11 * dt);
    followY = y;
  }
  const base = Math.max(LOW, pitch); let pp = base;
  const at = d => camera.position.set(p.x + Math.sin(yaw) * Math.cos(pp) * d, y + h + Math.sin(pp) * d, p.z + Math.cos(yaw) * Math.cos(pp) * d);
  const c = camera.position, blocks = b => {                         // does the sight line pass through this hut or wall?
    for (let s = .15; s <= 1; s += .085) if (b.hit(p.x + (c.x - p.x) * s, p.z + (c.z - p.z) * s, y + h + (c.y - y - h) * s)) return true;
    return false;
  };
  at(d); while (pp < .8 && blockers.some(blocks)) { pp += .05; at(d); }  // something behind the player: how far to rise over it
  lift += (pp - base - lift) * (1 - Math.exp(-5 * dt)); pp = Math.min(1.1, base + lift); at(d);   // ease there instead of jumping
  for (const b of blockers) fadeTo(b.objs, blocks(b) ? 0 : 1, Math.min(1, dt * 7));   // whatever still hides them fades away
  if (ground) {
    // Clear the entire sight line, then ease back down once past a ridge.
    let rise = 0;
    for (let i = 1; i <= 32; i++) {
      const t = i / 32;
      const floor = ground(p.x + (c.x-p.x)*t, p.z + (c.z-p.z)*t);
      rise = Math.max(rise, (floor + .5 + 1.5*t - (y+h)) / t - (c.y-y-h));
    }
    clearance = Math.max(rise, clearance * Math.exp(-7 * dt));
    c.y += clearance;
  }
  if (pitch < LOW) {   // looking up, as in Minecraft's third-person view: the camera swings under his head along the
    // look line and slides in toward him where it meets the ground, so he stays centred with the sky behind him
    const sp = Math.sin(pitch), cp = Math.cos(pitch), hy = y + h, bx = Math.sin(yaw) * cp, bz = Math.cos(yaw) * cp;
    let dd = d;
    for (let i = 0; i < 3; i++) { const fl = (ground ? ground(p.x + bx * dd, p.z + bz * dd) : y) + .6; if (hy + sp * dd < fl) dd = Math.max(1.5, (hy - fl) / -sp); }
    _low.set(p.x + bx * dd, hy + sp * dd, p.z + bz * dd);
    c.lerp(_low, THREE.MathUtils.clamp((LOW - pitch) / .15, 0, 1));   // blend in from the usual orbit, no jump
  }
  camera.fov = 40; camera.updateProjectionMatrix(); camera.lookAt(p.x, y + h, p.z);
}

// —— game state ——
let play = null, cut = null, clock = 0;
const hint = (s) => { $('hint').style.opacity = s ? 1 : 0; if (s) $('hint').textContent = s; };
const keysLine = s => $('keys').textContent = s;
const fade = (o, ms = 600) => new Promise(r => { $('fade').style.transition = `opacity ${ms}ms`; $('fade').style.opacity = o; setTimeout(r, ms); });

// Act 1 — the old woman in the village; the light leads to the footprint
// the village (villageplan.js) as the field set placed it: houses are boxes; hedge, trees, posts are circles
const toField = field.village.at;
const HUT_BLOCK = field.village.huts.map(h => ({ hit: (px, pz, yy) => yy < 4.6 && Math.hypot(px - h.x, pz - h.z) < h.r + .2, objs: [h.obj] }));
const fieldSolids = [...field.village.circles, ...field.bams.slice(field.village.bams.length).map(b => [b.position.x, b.position.z, .45])];
const PRINT_FILM = new THREE.Vector3(-.6, 0, 3.9), PRINT = new THREE.Vector3();
const GAP = Math.atan2(6.8 - 3.9, -6.5 + .6);
const entrance = new THREE.Vector3();
const THICKET = [...Array(14)].map((_, i) => i / 14 * Math.PI * 2)
  .filter(a => Math.abs(Math.atan2(Math.sin(a-GAP), Math.cos(a-GAP))) > .5)
  .map((a,i) => {
    const b = bamboo(0, 0, 1.2 + (i%3)*.1, false, 40+i);
    b.userData.green = b.material;
    b.userData.gold = bamboo(0,0,1,true,40+i).material;
    b.userData.angle = a; field.paddies.add(b); return b;
  });
function placePrint(start) {
  // Sample clear paddy interiors, leaving room for the entire thicket and its approach.
  PRINT.set(0,0,1);
  for (let i=0; i<100; i++) {
    const x = Math.random()*45-22, z = Math.random()*26-13;
    if (Math.hypot(x-start.x,z-start.z)>50 || [-20,-8,8,20].some(d=>Math.abs(x-d)<3.5)
      || [-17,-8,8,18].some(d=>Math.abs(z-d)<3.5) || (x < -8 && z > -9)
      || field.ponds.some(p => Math.hypot(x-p.position.x,z-p.position.z) < 5+p.geometry.parameters.width/2)
      || fieldSolids.some(([u,v,r]) => Math.hypot(x-u,z-v)<7+r)) continue;
    PRINT.set(x,0,z); break;
  }
  entrance.set(PRINT.x+6*Math.cos(GAP),0,PRINT.z+6*Math.sin(GAP));
  for (const b of THICKET) {
    const a = b.userData.angle;
    b.position.set(PRINT.x+4.6*Math.cos(a),0,PRINT.z+4.6*Math.sin(a));
    const c = b.userData.collider;
    c[0] = origin.x-b.position.x; c[1] = origin.z-b.position.z;
    b.visible = true; b.material = b.userData.green;
  }
  field.fp.position.set(PRINT.x,.02,PRINT.z);
  field.L.key.target.position.set(0,0,0);
}
// villagers: walk their paths, stop and turn to her when she is near; Tâm knows about the footprint
// positions are plan coordinates (villageplan.js), placed with the field set's transform
const NPCS = [
  { kind: 'farmer', name: 'Farmer Tâm', at: [-26, 6.6], key: true, lines: ['Grandmother! I was just coming to find you.', 'At dawn I saw something in the paddy: a footprint, bigger than a buffalo!', 'Look for a ring of bamboo in the paddies beyond the gate.', 'There’s a gap between the stems. Go and see it for yourself!'] },
  { kind: 'villager', name: 'Mrs. Hoa', path: [[-14, 3.7], [-22, 3.7]], lines: ['The rice is heavy this year. Heaven is kind to Phù Đổng.'] },
  { kind: 'villager2', name: 'Mr. Bảo', path: [[-12.3, -17], [-12.3, -3]], lines: ['Traders say invaders are gathering beyond the river…', 'May the King keep us safe.'] },
  { kind: 'girl', name: 'Mrs. Lan', path: [[-12.3, 9], [-12.3, 21]], lines: ['Good morning, Grandmother! Off to the fields so early?'] },
  { kind: 'elder', name: 'Old Phúc', path: [[10.2, -11], [10.2, 20]], lines: ['My buffalo wandered off again.', 'If you see him, send him home!'] },
  { kind: 'builder', name: 'Mr. Đức', path: [[-10, -12.75], [8, -12.75]], lines: ['I’m patching my roof before the rains come.', 'Shall I look at yours too, Grandmother?'] },
  { kind: 'girl', name: 'Miss Thảo', path: [[13, 21.8], [-2, 21.8]], lines: ['The well water is so cold this morning!'] },
  { kind: 'villager2', name: 'Mrs. Mai', at: [-19, 14], lines: ['Come by later, Grandmother. I’m making sticky rice cakes.'] },
  { kind: 'villager3', name: 'Mrs. Cúc', at: [2.5, -5.4], lines: ['You look tired, Grandmother. Don’t work too hard in the fields today.'] },
  { kind: 'child', name: 'Young Hùng', path: [[-21, 5.5], [-13.5, 5.5]], lines: ['They say a giant once walked these hills.', 'My grandfather swore it was true!'] },
].map(d => ({ ...d, at: d.at && toField(...d.at), path: d.path?.map(([x, z]) => toField(x, z)) }))
  .map(d => { const c = makeChar(d.kind); field.scene.add(c.root); const [x, z] = d.at ?? d.path[0]; return { ...d, c, pos: new THREE.Vector3(x, 0, z), seg: 1, wait: 0, walk: 0, flip: false }; });
const TALK_R = 2.2, FIND_TAM = 'Find Farmer Tâm at the village gate. Something happened this morning.';
const START = toField(-18, 4.6);
function moveNpcs(dt, p, talking) {
  for (const n of NPCS) {
    n.moving = false;
    if (!n.path || n === talking || p.distanceTo(n.pos) < TALK_R) continue;
    if (n.wait > 0) { n.wait -= dt; continue; }
    const [tx, tz] = n.path[n.seg], dx = tx - n.pos.x, dz = tz - n.pos.z, d = Math.hypot(dx, dz);
    if (d < .05) { n.seg = (n.seg + 1) % n.path.length; n.wait = 1.5 + (n.name.length % 3); continue; }
    const s = Math.min(d, 1.1 * dt); n.pos.x += dx / d * s; n.pos.z += dz / d * s; n.moving = true; n.dx = dx; n.dz = dz; n.walk += dt;
  }
}
function drawNpcs(p) {
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  for (const n of NPCS) {
    n.c.root.position.copy(n.pos);
    if (n.moving) n.flip = n.dx * rx + n.dz * rz < 0;
    else if (p.distanceTo(n.pos) < TALK_R + 1) n.flip = (p.x - n.pos.x) * rx + (p.z - n.pos.z) * rz < 0;   // turn to her
    n.c.frame(n.moving ? 'w' + (Math.floor(n.walk * 6) % 4) : 'idle'); n.c.face(camera, n.flip);
  }
}
const FAR_AWAY = new THREE.Vector3(1e4, 0, 1e4);
const nearestNpc = p => NPCS.filter(n => p.distanceTo(n.pos) < TALK_R).sort((a, b) => p.distanceTo(a.pos) - p.distanceTo(b.pos))[0];
let typing = null, typeTok = 0;   // typing: while a line is still appearing, calling it shows the rest at once
function say(n, i) {
  const tok = ++typeTok, span = $('dlg').querySelector('span'); typing = null;
  sound.duck(!!n);
  $('dlg').style.display = n ? 'block' : 'none';
  if (!n) return;
  $('dlg').querySelector('b').textContent = n.name;
  const words = n.lines[i].split(' '); let k = 0;
  const show = all => { if (tok !== typeTok) return; k = all ? words.length : k + 1; span.textContent = words.slice(0, k).join(' '); typing = k < words.length ? () => show(true) : null; if (typing) setTimeout(show, 110); };   // a word at a time
  show();
}

function act1() {
  const p = new THREE.Vector3(START[0], 0, START[1]);
  const ground = (x,z) => hGround(origin.x-x,origin.z-z)-PY;
  placePrint(p);
  const solids = [...summit.solids,...VIL.circles,[PINE.x,PINE.z,1.6]].map(([x,z,r])=>[origin.x-x,origin.z-z,r]);
  const boxes = VIL.boxes.map(([a,b,c,d])=>[origin.x-b,origin.x-a,origin.z-d,origin.z-c]);
  const o = { speed: 2.2, boxes, r: .35, bounds: [origin.x-1500,origin.x+1500,origin.z-1500,origin.z+1500], flip: false };
  followY = undefined; clearance = 0;
  const tam = NPCS.find(n => n.key);
  yaw = Math.PI; pitch = .42; lift = 0; let walk = 0, stomp = 0, told = false, toldAt = 0, talking = null, line = 0;
  o.solids = [...solids, ...NPCS.map(n => [n.pos.x, n.pos.z, .55])];
  field.riderPosition = p;
  hint(FIND_TAM); keysLine('WASD move · mouse look (click) · Shift run · E talk · P settings');
  sound.music.play('overheat');
  interact = () => {
    if (talking) {
      if (++line < talking.lines.length) return say(talking, line);
      if (talking.key && !told) { told = true; toldAt = clock; }
      hint(told ? 'Find the footprint inside the bamboo ring beyond the gate' : FIND_TAM);
      talking = null; return say(null);
    }
    const n = nearestNpc(p); if (n) { talking = !n.key && Math.random() < .12 ? { name: n.name, pos: n.pos, lines: ['Duma, why touch me?'] } : n; line = 0; say(talking, 0); hint(''); }   // now and then, a villager who'd rather not
  };
  play = dt => {
    moveNpcs(dt, p, talking);
    NPCS.forEach((n,i) => { const c = o.solids[solids.length+i]; c[0] = n.pos.x; c[1] = n.pos.z; });
    const ox = p.x, oz = p.z;
    let moving = !stomp && !talking && walker(p, o, dt);
    if (moving) {
      if (Math.hypot(origin.x-p.x,origin.z-p.z)>1450 || ground(p.x,p.z)-p.y > 1.25*Math.hypot(p.x-ox,p.z-oz)) {
        p.x = ox; p.z = oz; moving = false;
      } else { p.y = ground(p.x,p.z); walk += dt; }
    }
    if (!stomp) {
      sound.landscape(origin.x-p.x, origin.z-p.z);
      if (p.distanceTo(PRINT) < 12) sound.music.play('eastern-thought');
    }
    const near = !talking && !stomp && nearestNpc(p);
    $('talk').textContent = near ? `E — talk to ${near.name}` : '';
    if (!stomp && p.distanceTo(PRINT) < 1.1) { stomp = clock; interact = null; hint(''); keysLine(''); p.copy(PRINT); sound.bed(null); }
    if (stomp && clock - stomp > 1.1) { play = null; toCut(T.step - .8, SHOTS[1].b, act2); }
    frame(field, clock, SHOTS[0], () => {
      const Wm = field.W; Wm.root.position.copy(p);
      Wm.frame(stomp ? 'step' : moving ? 'w' + (Math.floor(walk * 7) % 4) : (Math.floor(clock * 1.2) % 2 ? 'idle' : 'idle1'));
      chase(p, 7.5, 1.2, p.y, HUT_BLOCK, dt, ground);
      field.scene.fog.density = .0012;
      if (talking) o.flip = (talking.pos.x - p.x) * Math.cos(yaw) - (talking.pos.z - p.z) * Math.sin(yaw) < 0;   // face whoever she talks to
      Wm.face(camera, o.flip); drawNpcs(p);
      if (stomp || talking) guide.visible = false;
      else if (told && (p.distanceTo(PRINT) < 14 || clock - toldAt > 90)) drawGuide(field.scene, p, p.distanceTo(PRINT) < 5.6 ? PRINT : entrance, ground, 1, clock);   // only close by, or after a long search
      else if (told) guide.visible = false;
      else drawGuide(field.scene, p, tam.pos, ground, .8, clock, 3.1);
      const subj = p.clone().setY(p.y+.9); post.dof.focus = camera.position.distanceTo(subj);
      return { subj };
    }, true);
  };
}

// Act 2 — the silent child explores the night house, then crawls back to his mat; the film's gong scene follows
const MAT = new THREE.Vector3(.9, 0, .5), DOOR_OUT = new THREE.Vector3(-4.9, 0, .6), BABY = .6;   // the boy sprite is sized for the film's close-ups: smaller in play
// round things: jars, the kneeling mother, gate posts, the haystack, tree trunks
const houseSolids = [[3.3, -2, .4], [3.5, -1.1, .33], [-3.4, -2.1, .36], [-1.6, .9, .4], ...house.village.circles];
// walls (door gap z -.3…1.5 in the left wall) and furniture: low table, altar cabinet
const houseBoxes = [[-4.21, 4.21, -2.91, -2.69], [-4.21, -3.99, -2.91, -.3], [-4.21, -3.99, 1.5, 2.91], [3.99, 4.21, -2.91, 2.91], [-4.21, 4.21, 2.69, 2.91],
  [-1.1, -.3, .02, .58], [.5, 2.3, -2.69, -2.07], ...house.village.boxes];
// the film's house is a cutaway (no front wall, a half-height right wall); in play it is closed, and any wall
// between the camera and the baby is cut away instead
const [backW, leftW1, leftW2, rightW] = house.walls;
const frontW = house.wall(8.2, 3, .22, 0, 2.8), rightUp = house.wall(.22, 1.8, 5.6, 4.1, 0); rightUp.position.y = .25 + 1.2;
// and a whole gable roof over it (the film's is one slanted piece for its cutaway camera)
const [roofB, roofF] = [1, -1].map(s => { const m = new THREE.Mesh(new THREE.BoxGeometry(9.4, .3, 3.9), house.roof.material); m.position.set(0, 4.25, -s * 1.55); m.rotation.x = -s * .62; m.castShadow = true; house.scene.add(m); house.walls.push(m); return m; });   // each slope high at the ridge (z 0)
const gables = [-1, 1].map(s => { const sh = new THREE.Shape([new THREE.Vector2(-3, 0), new THREE.Vector2(3, 0), new THREE.Vector2(0, 2.1)]), m = new THREE.Mesh(new THREE.ShapeGeometry(sh), house.walls[0].material.clone()); m.material.side = THREE.DoubleSide; m.rotation.y = Math.PI / 2; m.position.set(s * 4.1, 3.25, 0); house.scene.add(m); house.walls.push(m); return m; });   // the triangles under the roof's ends
const PLAY_WALLS = [frontW, rightUp, roofB, roofF, ...gables];
const filmWalls = () => { house.walls.forEach(m => m.visible = !PLAY_WALLS.includes(m)); house.roof.visible = true; };
filmWalls();
const rect = (x0, x1, z0, z1) => (x, z, yy) => yy < 3.3 && x > x0 && x < x1 && z > z0 && z < z1;
const WALL_BLOCK = [
  { hit: rect(-4.2, 4.2, -2.95, -2.65), objs: [backW] }, { hit: rect(-4.25, -3.95, -2.85, -.3), objs: [leftW1] },
  { hit: rect(-4.25, -3.95, 1.5, 2.9), objs: [leftW2] }, { hit: rect(3.95, 4.25, -2.85, 2.85), objs: [rightW, rightUp] },
  { hit: rect(-4.2, 4.2, 2.65, 2.95), objs: [frontW] }, { hit: (x, z, yy) => yy > 3 && Math.abs(x) < 4.8 && Math.abs(z) < 3.3, objs: [roofB, roofF, ...gables] },
];
function act2() {
  const boy = house.boy, p = MAT.clone(), o = { speed: .8, solids: houseSolids, boxes: houseBoxes, r: .22, bounds: [-3.8, 3.8, -2.5, 2.5], flip: false };   // indoors: he can't crawl off before bed
  yaw = .35; pitch = .55; let walk = 0, moved = false, night = false;
  boy.root.scale.setScalar(BABY); fadeTo(WALL_BLOCK.flatMap(b => b.objs), 1, 1); house.roof.visible = false; lift = 0;
  hint('Three years passed. Gióng could not speak, smile or walk.'); keysLine('WASD crawl · mouse look (click) · P settings');
  sound.music.play('ripples'); sound.bed('night');
  play = dt => {
    const moving = walker(p, o, dt); if (moving) { walk += dt; moved = true; }
    if (!night && clock > 6) hint(moved ? '' : 'Crawl around the house (WASD)');
    if (!night && ((moved && p.distanceTo(MAT) > 2.2 && clock > 10) || clock > 45)) { night = true; hint('It is late. Crawl back to your mat.'); }
    if (night && p.distanceTo(MAT) < .45) {
      play = null; hint(''); keysLine('');
      return envoyNight();
    }
    const y = Math.abs(p.x) < 4.2 && Math.abs(p.z) < 2.9 ? .26 : 0;
    frame(house, bar(5) + 1 + clock % 9, SHOTS[1], () => {
      boy.root.position.set(p.x, y, p.z);
      boy.frame(moved ? 'crawl' + (Math.floor(walk * 3) % 2) : Math.floor(clock * .8) % 2 ? 'lie1' : 'lie0');
      chase(p, 2.6, .25, y, WALL_BLOCK, dt); boy.face(camera, o.flip, moved ? .2 : 1.15);
      const indoors = p.x > -4.1 && p.x < 4.1 && p.z > -2.8 && p.z < 2.8;                     // outside: lead to the door first
      if (night) drawGuide(house.scene, p, indoors ? MAT : DOOR_OUT, y, .4, clock); else guide.visible = false;
      const subj = p.clone().setY(y + .2); post.dof.focus = camera.position.distanceTo(subj); post.dof.aper = 300 * K;
      return { subj };
    });
    ov.clearRect(0, 0, W, H);
  };
}

// —— scripted scenes (the envoy's night): lines, choices and walking actors, driven by plain async code ——
const waits = [];
const wait = sec => new Promise(r => waits.push({ t: clock + sec, r }));   // game time: pauses with the settings page
let advance = null, picker = null, scripted = false;
function line(name, text, auto = 0) {   // auto = seconds before it moves on by itself; 0 waits for E / click
  say({ name, lines: [text] }, 0); $('dlg').classList.toggle('auto', !!auto); stage.talker = name;
  return new Promise(r => {
    const done = () => { if (advance !== done) return; advance = null; stage.talker = null; r(); };
    advance = done; if (auto) wait(auto).then(done);
  });
}
const ARROW = '<i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h14M13 6l6 6-6 6"/></svg></i>';
function choose(opts, refuse = []) {   // refuse: options that lead nowhere; picking one just shakes it
  return new Promise(r => {
    const box = $('choices'); box.innerHTML = ''; let sel = 0;
    const mark = i => { sel = i; [...box.children].forEach((b, j) => { b.classList.toggle('on', j === i); b.setAttribute('aria-selected', j === i); }); };
    const pick = i => {
      if (refuse.includes(i)) { const b = box.children[i]; b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
      box.style.display = 'none'; picker = null; r(i);
    };
    opts.forEach((o, i) => {
      const b = document.createElement('button'); b.setAttribute('role', 'option'); b.innerHTML = ARROW; b.append(o);
      b.onclick = e => { e.stopPropagation(); pick(i); }; b.onmouseenter = () => mark(i); box.appendChild(b);
    });
    mark(0); box.style.display = 'flex'; document.exitPointerLock(); $('dlg').classList.add('auto');   // no "continue" cue while choosing
    picker = { up: () => mark((sel + opts.length - 1) % opts.length), down: () => mark((sel + 1) % opts.length), ok: () => pick(sel), n: i => i < opts.length && pick(i) };
  });
}

// the cast beyond the film's: the mother on her feet, villagers who come out to hear the envoy
const momW = makeChar('woman'), folk = ['villager3', 'elder', 'farmer', 'girl', 'child'].map(k => makeChar(k));
[momW, ...folk].forEach(c => { c.root.visible = false; house.scene.add(c.root); });
const actor = (c, o = {}) => ({ c, x: 0, z: 0, on: false, frame: 'idle', face: null, walk: 0, to: null, ...o });
const A = { env: actor(house.env), mom: actor(momW), folk: folk.map(c => actor(c, { frame: 'watch' })) };
const stage = { cam: null, subj: null, boy: 'lieOpen', kneel: 'kneel', talker: null };
const walkTo = (a, x, z, sp = 1.5) => new Promise(r => { a.to = [x, z, sp, r]; });
const floorY = (x, z) => Math.abs(x) < 4.2 && Math.abs(z) < 2.9 ? .25 : 0;   // the house platform
const _R = new THREE.Vector3();
function stepCast(cast, dt) {
  for (const a of cast) if (a.to) {
    const [tx, tz, sp, res] = a.to, dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
    if (d < .03) { a.to = null; res(); } else { const st = Math.min(d, sp * dt); a.x += dx / d * st; a.z += dz / d * st; a.dx = dx; a.dz = dz; a.walk += dt; }
  }
}
function aimStage() {
  const [cp, cl, fov] = stage.cam; camera.position.set(...cp); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(...cl);
  camera.updateMatrixWorld(); _R.setFromMatrixColumn(camera.matrixWorld, 0);   // screen-right, to turn sprites
}
const talking = who => stage.talker === who && Math.floor(clock * 7) % 2 === 0;
function showCast(cast, y = () => 0) {
  for (const a of cast) {
    a.c.root.visible = a.on; if (!a.on) continue;
    a.c.root.position.set(a.x, y(a.x, a.z), a.z);
    const fx = a.to ? a.dx : a.face ? a.face[0] - a.x : 1, fz = a.to ? a.dz : a.face ? a.face[1] - a.z : 0;
    a.c.frame(a.to ? 'w' + (Math.floor(a.walk * 7) % 4) : a === A.env && talking('ENVOY') ? 'call' : a.frame);
    a.c.face(camera, fx * _R.x + fz * _R.z < 0);
  }
}
function focusStage() {
  const subj = stage.subj ? new THREE.Vector3(...stage.subj()) : null;
  if (subj) post.dof.focus = camera.position.distanceTo(subj);
  return subj ? { subj } : { tiltC: .5 };
}
function drawStage(dt) {
  const cast = [A.env, A.mom, ...A.folk];
  stepCast(cast, dt);
  frame(house, bar(5) + 1 + clock % 9, SHOTS[1], () => {
    aimStage();
    const boy = house.boy; boy.root.position.set(.9, .26, .5);
    boy.frame(stage.boy === 'sit' && talking('GIÓNG') ? 'talk' : stage.boy);
    boy.face(camera, false, stage.boy === 'sit' ? .25 : 1.15);
    house.mom.root.visible = !A.mom.on; house.mom.frame(stage.kneel); house.mom.face(camera, stage.kneel === 'turn');
    showCast(cast, floorY);
    if (A.env.on) {   // the envoy's torch goes where he goes
      const tp = new THREE.Vector3(A.env.x + .3, 1.7, A.env.z + .2); house.tHalo.position.copy(tp); house.tHalo.visible = true;
      house.torch.position.copy(tp).add(new THREE.Vector3(.35, 0, .35)); house.torch.intensity = 4;
    }
    return focusStage();
  });
  ov.clearRect(0, 0, W, H);
}

// the next dusk, in the village (village.js, before its first cooking fire): the mother asks the neighbours for help
const vMom = makeChar('woman'), vFolk = ['elder', 'girl', 'farmer', 'villager3', 'child'].map(k => makeChar(k));
[vMom, ...vFolk].forEach(c => { c.root.visible = false; village.scene.add(c.root); });
const VA = { mom: actor(vMom), folk: vFolk.map(c => actor(c, { frame: 'watch' })) };   // folk[0] is Old Phúc, folk[1] Mrs. Hoa
const vp = (x, z, y) => { const [wx, wz] = village.at(x, z); return y == null ? [wx, wz] : [wx, y, wz]; };   // village plan → world
const place = (a, x, z, o = {}) => { const [wx, wz] = vp(x, z); Object.assign(a, { on: true, x: wx, z: wz, to: null, ...o }); };
function drawVillage(dt) {
  const cast = [VA.mom, ...VA.folk];
  stepCast(cast, dt);
  frame(village, bar(15) + .3, SHOTS[3], () => {
    aimStage(); faceAll(village.scene, camera);
    village.walkers.forEach(w => w.c.root.visible = false);   // the film's rice-bearers come later
    village.boy.frame(talking('GIÓNG') ? 'talk' : 'sit'); village.boy.face(camera, false, .2);
    showCast(cast);
    post.dof.aper = 160 * K;   // the film's overhead miniature blur is too strong this close
    return focusStage();
  });
  ov.clearRect(0, 0, W, H);
}

async function motherAsks() {
  scripted = true; await fade(1, 700);
  play = drawVillage; stage.talker = null;
  [momW, ...folk].forEach(c => c.root.visible = false); house.mom.root.visible = true;   // the house set, back as the film left it
  for (const a of [A.env, A.mom, ...A.folk]) { a.on = false; a.to = null; }
  Object.assign(stage, { boy: 'lieOpen', kneel: 'kneel' });

  // 1 · the lane by Gióng's yard gate: she goes out to the neighbours
  place(VA.mom, -9.3, 4.5, { frame: 'idle', face: vp(-15, 4.6) });
  const spots = [[-15.6, 3.4], [-14.4, 2.6], [-16.9, 4.0], [-14.6, 7.4], [-17.4, 3.0]];   // off the camera's line to her
  VA.folk.forEach((f, i) => place(f, ...spots[i], { frame: 'watch', face: vp(-12.6, 4.6) }));
  stage.cam = [vp(-20.2, 8.4, 3.2), vp(-13.8, 4.4, 1), 38]; stage.subj = () => [VA.mom.x, 1, VA.mom.z];
  sound.music.play('ripples'); sound.bed('night'); fade(0, 700);
  await walkTo(VA.mom, ...vp(-12.6, 4.6), 1.4);
  VA.mom.face = vp(-15.6, 3.4);
  await line('MOTHER', 'Neighbours! Please, I need your help.', 2.8);
  await line('OLD PHÚC', 'Gióng’s mother? What’s the matter, dear?');
  VA.mom.frame = 'look';
  await line('MOTHER', 'Ever since the envoy came, my boy won’t stop eating. Pot after pot… the rice jar is empty.');
  await line('MRS. HOA', 'Your Gióng? The little one who never even sat up?');
  VA.mom.frame = 'idle';
  await line('MOTHER', 'He sits up now. He talks! He says he’ll fight the invaders for the King. For all of us.');
  VA.mom.frame = 'reach';
  await line('MOTHER', 'I can’t feed him on my own. Please, come and see him.');
  say(null); VA.mom.frame = 'idle';
  await walkTo(VA.mom, ...vp(-10.4, 4.5), 1.4);
  await fade(1, 600);

  // 2 · the yard: they see him for themselves
  place(VA.mom, -1.2, 5.4, { frame: 'idle', face: vp(-2, 8) });   // beside him, not behind him
  const ring = [[-6.6, 10.4], [-7.4, 8.4], [-5.2, 12], [-8.2, 10.6], [-7.6, 12.4]];
  VA.folk.forEach((f, i) => place(f, ...ring[i], { frame: 'watch', face: vp(-2, 8) }));
  stage.cam = [vp(3.4, 12.2, 3), vp(-4.2, 8.6, .9), 40]; stage.subj = () => [0, .9, 0];   // the boy sits at the set's origin
  await fade(0, 600);
  await line('GIÓNG', 'Mother, I’m still hungry!', 2.4);
  await line('MRS. HOA', 'Heavens… look at the size of him!');
  stage.subj = () => [VA.folk[0].x, 1.2, VA.folk[0].z];
  await line('OLD PHÚC', 'Heaven has sent us this child. If he will fight for Văn Lang, Phù Đổng will feed him.');
  VA.folk[0].frame = 'cheer';
  await line('OLD PHÚC', 'Every house, light your fire! Bring all the rice you have!');
  VA.folk.forEach(f => f.frame = 'cheer'); VA.mom.frame = 'look';
  await wait(1.4); say(null); scripted = false;

  // then the film: chapter II, the village cooking for him
  toCut(SHOTS[3].a, SHOTS[5].a, rideOut, () => {   // the feeding, then he grows and mounts the iron horse
    play = null; [vMom, ...vFolk].forEach(c => c.root.visible = false);
    for (const a of [VA.mom, ...VA.folk]) { a.on = false; a.to = null; }
  });
}

async function envoyNight() {
  play = null; scripted = true; hint(''); keysLine(''); document.exitPointerLock();
  await fade(1, 600); guide.visible = false; fadeTo(ALL_BLOCKERS(), 1, 1); filmWalls();
  house.boy.root.scale.setScalar(1); play = drawStage;

  // 1 · the village lane: the envoy comes through the gate, the neighbours come out, the gong, the King's call
  Object.assign(A.env, { on: true, x: -27.5, z: 4.6, frame: 'call', face: [-14, 8] });
  A.folk.forEach((f, i) => Object.assign(f, { on: true, x: [-13.2, -17.8, -19.6, -14.8, -21.2][i], z: [2.3, 7.2, 2.6, 7.6, 7.4][i], face: [-16, 4.6] }));
  stage.cam = [[-12.6, 2.7, 8.4], [-19, 1.4, 4.4], 38]; stage.subj = () => [A.env.x, 1.2, A.env.z];
  sound.music.stop(1); sound.film(T.gong - 4.2, T.gong + 7);   // the film's quiet bar, then its gong as he stops
  fade(0, 700); await walkTo(A.env, -16, 4.6, 2.9);
  await wait(.5);
  await line('ENVOY', 'Invaders come! The King seeks a hero!', 3.6);
  await line('ENVOY', 'Is there anyone in Phù Đổng who will answer the King’s call?', 4);
  say(null); await fade(1, 600);

  // 2 · inside: the boy hears it. Call the envoy in, refuse, or ask
  A.folk.forEach(f => f.on = false); A.env.on = false;
  stage.cam = [[3.6, 3.4, 5.8], [-.5, .5, .4], 32]; stage.subj = () => [.9, .6, .5]; stage.boy = 'lieOpen'; stage.kneel = 'turn';
  sound.music.play('ripples'); sound.bed('night'); await fade(0, 700);
  await line('ENVOY', '(far off) …who will answer the King’s call?', 3);
  await line('MOTHER', 'The King’s envoy… and my poor son cannot even sit up.');
  let spoke = false;
  for (;;) {
    const c = await choose(['Mother, call the envoy in.', 'Refuse. (Shake your head and stay still.)', 'Mother… who is shouting outside?'], [1]);
    if (c === 0) break;
    if (c === 2) {
      await line('GIÓNG', 'Mother… who is shouting outside?');
      if (!spoke) { stage.kneel = 'kneelUp'; await line('MOTHER', 'You… you spoke! Oh, my baby, you spoke!'); spoke = true; }
      await line('MOTHER', 'That’s the King’s messenger, sweetheart. Bad men are coming, and nobody dares to answer him.');
    }
  }
  stage.boy = 'sit'; await wait(.5);
  await line('GIÓNG', 'Mother, call the envoy in.');
  stage.kneel = 'kneelUp';
  await line('MOTHER', spoke ? 'Call him in? Oh, you funny little thing… alright, alright, I’ll go get him.' : 'You… you spoke! Oh, my darling boy! …Alright, alright, I’ll go get him.');
  say(null); await fade(1, 600);

  // 3 · the yard: she goes out and calls him; he comes through the yard gate to the door
  stage.cam = [[5.6, 4.2, 11], [-5.8, .8, 2.8], 40]; stage.subj = () => [A.mom.x, 1, A.mom.z];
  Object.assign(A.mom, { on: true, x: -1.6, z: .9, frame: 'idle', face: [-9, 3] });
  Object.assign(A.env, { on: true, x: -14, z: 4.6, frame: 'idle', face: [-5, 1] });
  await fade(0, 600);
  await walkTo(A.mom, -3.6, .6, 1.4); await walkTo(A.mom, -6.4, 1.9, 1.4);
  A.mom.frame = 'reach';
  await line('MOTHER', 'Sir! Please, come to our house. My son is asking for you!', 3.4);
  A.mom.frame = 'idle'; stage.subj = () => [A.env.x, 1.2, A.env.z];
  const envIn = walkTo(A.env, -9.6, 4.6, 1.9).then(() => walkTo(A.env, -5.1, .7, 1.9)).then(() => walkTo(A.env, -3.4, .6, 1.2));   // one step inside
  await wait(1.2); await walkTo(A.mom, -3.6, .6, 1.4); await walkTo(A.mom, -1.6, .9, 1.4); A.mom.on = false;
  await envIn; Object.assign(A.env, { face: [.9, .5], frame: 'idle' });
  say(null); await fade(1, 500);

  // 4 · the boy and the envoy, face to face
  stage.cam = [[-1.25, 2.4, 8.8], [-1.25, 1.35, .55], 40]; stage.subj = () => [-1.25, .8, .55];   // centred between the envoy (x -3.4) and the boy (x .9)
  await fade(0, 600);
  await line('ENVOY', 'Child… was it you who sent for me? You are only three years old!');
  for (;;) {
    const c = await choose(['Go back to the King. Tell him to forge me an iron horse, iron armour and an iron staff.', 'I heard the King’s call. I will answer it.', 'How strong are the invaders?']);
    if (c === 0) break;
    if (c === 1) { await line('GIÓNG', 'I heard the King’s call. I will answer it.'); await line('ENVOY', 'You? A child who has never walked? …And yet your eyes burn like a soldier’s.'); }
    if (c === 2) { await line('GIÓNG', 'How strong are the invaders?'); await line('ENVOY', 'The Ân army burns every village in its path. Our soldiers cannot hold them back.'); }
  }
  await line('GIÓNG', 'Go back to the King. Tell him to forge me an iron horse, iron armour and an iron staff.');
  await line('GIÓNG', 'With them, I will drive the invaders from our land.');
  A.env.frame = 'bow';
  await line('ENVOY', 'An iron horse… I will ride to the King tonight!');
  await line('MOTHER', 'Heaven protect us… my little son.');
  say(null); scripted = false;
  motherAsks();
}

// —— the open world, from the ride out to the summit: Sóc Sơn's set, with the battlefield (battle.js's G) on the plain at its
// foot and a copy of the village beyond it; cutscenes put the battlefield back in its own set for the film
const PY = PLAIN, BO = new THREE.Vector3(44, PY, 1011);   // the plain's height; the battlefield's origin (he charges along +x, onto the mountain's foot)
const villG = new THREE.Group(); villG.position.y = PY; summit.landscape.add(villG);
const TEMPLE = new THREE.Vector3(-92, PY, 962);   // where the village builds Gióng's temple: its north edge, at the end of a lane
const VIL = buildHamlet(villG, { exit: [-56, 1006.4], centre: [-98, 1012], temple: [TEMPLE.x, TEMPLE.z], seed: 7 }), VILMERGE = mergeStatic(villG);   // its houses, lanes and fences: a few draws instead of hundreds   // a village grown from a seed; its main lane leaves at the ride out's start
const wildlife = new THREE.Group(), animalCamera = new THREE.Camera();
summit.landscape.add(wildlife);
const updateAnimals = animals(wildlife, hGround, VIL.farm);
const WORLD = { ponds: VIL.ponds, scene: summit.scene, update(t, shot, cam, pst, r) { battle.update(t, CHARGE, cam, pst, r); return summit.update(SHOTS[7].a + .5, SHOTS[7], cam, pst, r); } };
// Keep the local coordinates used by each story camera. Move the same land beneath it.
// The village faces north over its paddies toward Sóc Sơn.
const origin = new THREE.Vector3(32, PY, 1136);
const [gateX,gateZ] = toField(...PLAN.gate);
const GATE = new THREE.Vector3(origin.x-gateX, PY, origin.z-gateZ-5);
const MID = origin.clone().lerp(BO,.5);
const homestead = new THREE.Group();
homestead.rotation.y = Math.PI;
homestead.name = 'Phù Đổng paddies';
homestead.position.copy(origin); homestead.position.y += .01;
homestead.add(field.paddies, field.homes, field.fp);
battle.grove.position.copy(BO);
summit.landscape.add(battle.grove);
for (const b of THICKET) {
  b.userData.collider = [0,0,1.25];
  VIL.circles.push(b.userData.collider);
}
summit.landscape.add(homestead);
for (const [x,z,r] of fieldSolids) VIL.circles.push([origin.x-x,origin.z-z,r]);
for (const [a,b,c,d] of field.village.boxes) VIL.boxes.push([origin.x-b,origin.x-a,origin.z-d,origin.z-c]);
function placeLandscape(set) {
  const land = summit.landscape;
  if (land.parent === set.scene) return;
  set.scene.add(land);
  land.rotation.y = 0;
  land.position.set(0,0,0);
  if (set === battle) land.position.sub(BO);
  if (set === field || set === house || set === village) {
    land.rotation.y = set === house ? Math.PI/2 : Math.PI;
    land.position.copy(origin).negate().applyEuler(land.rotation);
    const [hx,hz] = toField(0,0);
    if (set === house) land.position.add(new THREE.Vector3(hz,0,-hx));
    if (set === village) {
      const [vx,vz] = village.at(0,0);
      land.position.add(new THREE.Vector3(vx-hx,0,vz-hz));
    }
  }
  field.homes.visible = set !== house && set !== village;
  THICKET.forEach(b => { b.visible = true; b.material = b.userData.green; });
  if (set !== field) field.bams.forEach(b => b.visible = true);
}
summit.setPlay(true);
const toWorld = (morning = false) => { summit.setMorning(morning); if (battle.G.parent !== summit.scene) { summit.scene.add(battle.G); battle.G.position.copy(BO); } summit.rider.root.visible = false; };
const toFilm = () => { battle.scene.add(battle.G); battle.G.position.set(0, 0, 0); summit.rider.root.visible = true; };
const worldLight = () => { summit.L.hemi.intensity = 2.3; summit.L.key.intensity = 3.1; renderer.toneMappingExposure = 1.5; };   // the low sun leaves the plain and slopes too dark to read
const freshFoes = () => battle.pos.map(([x, z, r]) => ({ x, z, r, alive: true, fled: false, hp: 2, cd: 0, stun: 0, hitT: -9 }));
function moveFoes(dt, p, won) {   // standing invaders close in round the horse; when the battle is won they run for their camp
  for (const [i, f] of foes.entries()) {
    if (!f.alive || f.fled || f.stun > clock) { f.walking = false; continue; }
    const tx = won ? f.x : p.x + Math.cos(i * 2.4) * 5.5, tz = won ? -50 : p.z + Math.sin(i * 2.4) * 5, dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz);
    f.walking = (won || Math.hypot(f.x - p.x, f.z - p.z) < 40) && d > .3;
    if (f.walking) { const st = Math.min(d, (won ? 3.2 : 2.2) * dt); f.x += dx / d * st; f.z += dz / d * st; f.dx = dx; }
    if (won && f.z < -44) f.fled = true;   // out past their camp
  }
}
function drawFoes() {
  camera.updateMatrixWorld(); _R.setFromMatrixColumn(camera.matrixWorld, 0);
  foes.forEach((f, i) => {
    const m = battle.men[i], dn = battle.down[i];
    m.root.visible = f.alive && !f.fled; dn.root.visible = !f.alive;
    if (m.root.visible) { m.root.position.set(f.x, 0, f.z); m.frame(clock - f.hitT < .25 || f.stun > clock ? 'recoil' : f.walking ? 'w' + ((Math.floor(clock * 10) + i) % 4) : 'idle'); m.face(camera, (f.dx ?? 1) * _R.x < 0); }
    if (dn.root.visible) { dn.root.position.set(f.x, 0, f.z); dn.frame('down'); dn.face(camera, f.r > .5); }
  });
}
// wind on the mountain: looped noise through a band-pass, louder and brighter the higher he rides
let wind = null;
function windOn() {
  if (wind) return;
  const n = AC.sampleRate * 2, b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.Q.value = .8; g.gain.value = 0;
  s.connect(f).connect(g).connect(sound.levels.ambience); s.start(); wind = { s, f, g };
}
function windOff() { if (!wind) return; wind.g.gain.setTargetAtTime(0, AC.currentTime, .3); wind.s.stop(AC.currentTime + 1.5); wind = null; }
// birds: a flock bursts from a grove as he rides past it, flapping up and away from him
const rnd = k => { const s = Math.sin(k * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
let flock = null;
const birds = particles(30, (i, t, o) => {
  const age = flock ? t - flock.t : 99;
  o.r = o.g = o.b = .06; o.s = 1.1 + .6 * Math.abs(Math.sin(t * 16 + i * 1.7));   // wings: the dot grows and shrinks
  if (age > 8) {   // no flock flushed: they wheel round high over the peak
    const a = t * .22 + i * .21, R = 62 + (i % 5) * 4;
    o.x = Math.cos(a) * R; o.z = Math.sin(a) * R; o.y = 34 + Math.sin(t * .6 + i) * 2 + (i % 3) * 1.5; o.a = 1; return;
  }
  const sp = 5 + rnd(i) * 3;
  o.x = flock.x + (rnd(i + 50) - .5) * 5 + flock.dx * age * sp + Math.sin(age * 2 + i) * .8;
  o.z = flock.z + (rnd(i + 90) - .5) * 5 + flock.dz * age * sp + Math.cos(age * 2.3 + i) * .8;
  o.y = flock.y + 1.5 + age * (2 + rnd(i + 20) * 2.5);
  o.a = 1;
}, { blend: THREE.NormalBlending });
summit.scene.add(birds);

// —— Act 3 — the battle: ride the iron horse through the invaders; the staff breaks, then the bamboo ——
const CHARGE = SHOTS[5], BAM = SHOTS[6], GOAL = 25, HP = 100;   // invaders to drive back with the staff, then as many with the bamboo; his strength
const GROVE = battle.grove.children.map(({position:p}) => [p.x,p.z,1]);
for (const [x,z,r] of GROVE) VIL.circles.push([x+BO.x,z+BO.z,r]);
let foes = [], kills = 0, farX = -26, hp = HP;   // farX: the furthest he has ridden; the grass burns behind it
const flicker = () => .8 + .2 * Math.sin(clock * 37) * Math.sin(clock * 23);
// Use the same footprint for damage and ground sparks. Record contacts before knockback.
const FIRE = { start: 2, end: 13, half: 3.5, duration: .8 };
const contacts = [], muzzle = new THREE.Vector3();
const jet = particles(240, (i, age, o) => {
  const u = (age * 2.8 + i * .618034) % 1, side = Math.sin(i * 57.3);
  const fade = Math.min(1, (FIRE.duration - age) * 6);
  if (i < 120) {
    const t = Math.min(1, u * 1.65);
    o.x = muzzle.x * (1 - t) + (FIRE.start + u * (FIRE.end - FIRE.start)) * t;
    o.z = muzzle.z * (1 - t) + side * FIRE.half * u;
    o.y = muzzle.y * (1 - u) + u * (.45 + Math.cos(i * 11) * .4);
    o.s = .26 + .48 * u; o.a = .88 * fade;
  } else if (i < 176) {
    o.x = i < 152 ? FIRE.start + (i - 120) / 32 * (FIRE.end - FIRE.start) : FIRE.end;
    o.z = i < 152 ? (i % 2 ? 1 : -1) * FIRE.half : (i - 152) / 23 * 2 * FIRE.half - FIRE.half;
    o.y = .15 + .75 * u; o.s = .5; o.a = (1 - u * .55) * fade;
  } else {
    if (!contacts.length) { o.a = 0; return; }
    const hit = contacts[(i - 176) % contacts.length];
    o.x = hit.x + u * side; o.z = hit.z + u * Math.cos(i * 57.3);
    o.y = .35 + 5.5 * u; o.s = .58 - .26 * u; o.a = (1 - u * .7) * fade;
  }
  o.r = 1.45; o.g = .075 + .46 * (1 - u); o.b = .012;
});
jet.name = 'Horse breath'; jet.visible = false; battle.G.add(jet);
function showBreath(act, dir) {
  const on = act?.kind === 'fire', k = on ? flicker() : 0;
  battle.breath.intensity = 45 * k; battle.bHalo.material.opacity = .38 * k;
  if (!on) return;
  const { root, mesh } = battle.rider;
  jet.visible = true; jet.position.copy(root.position); jet.rotation.y = -Math.atan2(dir.z, dir.x);
  // The horse always faces the camera, while the breath travels along the ride direction.
  muzzle.set(26 * mesh.scale.x, 37, 0).multiplyScalar(SPX * battle.S).applyQuaternion(root.quaternion);
  battle.bHalo.position.copy(root.position).add(muzzle);
  battle.breath.position.copy(battle.bHalo.position).addScaledVector(dir, 2);
  muzzle.applyAxisAngle(THREE.Object3D.DEFAULT_UP, -jet.rotation.y);
  jet.userData.update(Math.max(0, FIRE.duration + clock - act.t));
}
function attackSound(kind) {
  if (kind === 'fire') sound.effect(T.boom, 1.4);
  else sound.effect(T.swing[0] - .15, .55);
}
function battleAct(phase = 0, from = null) {   // 0: the iron staff; 1: the bamboo; from: where he rode in (battlefield coordinates)
  toWorld();
  if (!phase || !foes.length) { foes = freshFoes(); kills = phase ? GOAL : 0; farX = -26; }
  const start = foes.map(f => ({ ...f })), kills0 = kills;   // if he is overwhelmed, this half starts again from here
  const p = from ?? (phase ? new THREE.Vector3(38.1, 0, 0) : new THREE.Vector3(-24, 0, 0)), dir = new THREE.Vector3(1, 0, 0);
  const o = { speed: 9, solids: GROVE, r: 1.2, bounds: [-40, 72, -28, 22], flip: false };
  const goal = GOAL * (phase + 1), reach = phase ? 8.5 : 6.5;
  let act = null, ready = 0, fireReady = 0, walk = 0, hurt = -9, calm = 0; hp = HP;
  if (!from) { yaw = -Math.PI / 2; pitch = .32; lift = 0; } scripted = false;
  const score = () => hint(`Invaders driven back: ${kills} / ${goal}`);
  $('hud').style.display = 'flex'; score(); keysLine('WASD ride · mouse look (click) · Space / click swing · F breathe fire · Shift gallop · P settings');
  sound.music.play('five-armies'); sound.bed('battle');
  const rel = f => { const rx = f.x - p.x, rz = f.z - p.z; return [Math.hypot(rx, rz), rx * dir.x + rz * dir.z, Math.abs(rx * dir.z - rz * dir.x), rx, rz]; };
  const strike = (hit, max, dmg) => {   // the blow lands on the nearest `max` invaders it reaches
    foes.filter(f => f.alive && !f.fled && hit(...rel(f))).sort((a, b) => rel(a)[0] - rel(b)[0]).slice(0, max).forEach(f => {
      const [d, along, , rx, rz] = rel(f);
      if (act.kind === 'fire') contacts.push({ x: along, z: rz * dir.x - rx * dir.z });
      f.hp -= dmg; f.stun = clock + .8;
      const push = f.hp > 0 ? 2.5 : 2 + f.r * 3; f.x += rx / (d || 1) * push; f.z += rz / (d || 1) * push;
      if (f.hp <= 0) { f.alive = false; kills++; }
    });
    score();
  };
  attack = kind => {
    if (act || clock < (kind === 'fire' ? fireReady : ready)) return;
    act = { kind, t: clock + (kind === 'fire' ? FIRE.duration : .35) };
    attackSound(kind);
    if (kind === 'fire') { fireReady = clock + 4; contacts.length = 0; dir.set(-Math.sin(yaw), 0, -Math.cos(yaw)); strike((d, along, lat) => along > FIRE.start && along < FIRE.end && lat < FIRE.half, 8, 2); }
    else { ready = clock + .6; strike(d => d < reach, phase ? 4 : 3, 2); }   // a sweep all the way round him
  };
  play = dt => {
    if (act && clock > act.t) act = null;
    const px = p.x, pz = p.z, moving = !act && walker(p, o, dt); if (moving) walk += dt;
    if (Math.hypot(p.x - px, p.z - pz) > 1e-4) dir.set(p.x - px, 0, p.z - pz).normalize();   // blows and breath go the way he rides
    farX = Math.max(farX, p.x); battle.setX(farX);
    moveFoes(dt, p, false);
    // the three nearest who can reach him thrust their spears, each on its own beat; away from them he gets his strength back
    const close = foes.filter(f => f.alive && f.stun < clock && Math.hypot(f.x - p.x, f.z - p.z) < 6.5).sort((a, b) => rel(a)[0] - rel(b)[0]).slice(0, 3);
    for (const f of close) if (clock > f.cd) { if (f.cd) { hp -= 3; hurt = clock; f.hitT = clock; f.cd = clock + 2 + f.r * 1.5; } else f.cd = clock + .5 + f.r * .5; }   // first thrust soon after he arrives
    calm = close.length ? 0 : calm + dt; if (calm > 1.5) hp = Math.min(HP, hp + 15 * dt);
    $('hpbar').firstChild.style.width = Math.max(0, hp) + '%'; $('hurt').style.opacity = clock - hurt < .2 ? 1 : 0;
    $('fireCd').textContent = clock < fireReady ? `Fire breath in ${Math.ceil(fireReady - clock)}s` : 'Fire breath ready (F)';
    if (hp <= 0) {
      play = null; attack = null; hint('Gióng is overwhelmed! The invaders regroup…'); $('hurt').style.opacity = 0;
      return fade(1, 900).then(() => { foes = start.map(f => ({ ...f })); kills = kills0; clock = 0; battleAct(phase); fade(0, 700); });
    }
    if (kills >= goal) {
      attack = null; play = null;
      if (!phase) return toCut(BAM.a, T.rip + 1.2, () => battleAct(1));   // the iron staff breaks; he tears up the bamboo
      return fleeScene(p);                                                // they flee; he rides home, and the village welcomes him
    }
    frame(WORLD, CHARGE.a + clock % (BAM.a - CHARGE.a - .1), CHARGE, () => {
      const pw = p.clone().add(BO);
      chase(pw, 18, 4.5, PY, [], dt); worldLight();
      const R = battle.rider, gal = Math.floor(clock * 9) % 4;
      R.root.position.copy(p); R.root.scale.setScalar(battle.S);
      R.frame(act ? (phase && act.kind !== 'fire' ? 'swing' : 'standUp') : moving ? (phase ? 'gb' : 'run') + gal : phase ? 'gb0' : 'stand');
      R.face(camera, o.flip);
      drawFoes();
      showBreath(act, dir);
      const near = foes.filter(f => f.alive).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (near && Math.hypot(near.x - p.x, near.z - p.z) > 20) drawGuide(summit.scene, pw, { x: near.x + BO.x, z: near.z + BO.z }, PY, 2.2, clock, 3.2); else guide.visible = false;
      const subj = new THREE.Vector3(pw.x, PY + 3.5, pw.z); post.dof.focus = camera.position.distanceTo(subj);
      return { subj };
    }, true);
  };
}

// —— Act 4 — Sóc Sơn (summit.js): ride up the mountain itself; cliffs turn you back, their breaks lead on; then the pine ——
// the same loop rides out from the village to the battle (out), and on from the battle to the top
// the cliff-break landmarks say something when you stop to read them (summit.js builds them in this order)
let reading = null;
const STONES = [
  { name: 'SHRINE', verb: 'look at the shrine', lines: ['A little roadside shrine. Someone has left an offering: one sticky rice cake, and a note that says “for the horse”.'] },
  { name: 'GRAVESTONE', verb: 'read the gravestone', lines: ['HERE LIES MY WILL TO CLIMB THIS MOUNTAIN. 2nd century BC – just now. Below, freshly carved: “Press F to pay respects.”'] },
  { name: 'BANNER', verb: 'look at the banner', lines: ['An invader’s banner, dropped in the retreat. Someone has scrawled across it in charcoal: “skill issue”.'] },
];
// the world's scripted scenes: the village (VIL) welcomes him home, and later builds his temple
const hMom = makeChar('woman'), hFolk = ['elder', 'girl', 'farmer', 'child', 'villager3', 'girl', 'villager', 'child'].map(k => makeChar(k));
[hMom, ...hFolk].forEach(c => { c.root.visible = false; summit.scene.add(c.root); });
const HA = { mom: actor(hMom), folk: hFolk.map(c => actor(c, { frame: 'cheer' })) };
const wy = (x, z, y = 0) => [x, PY + y, z];   // a world point on the plain
let homeRider = null;   // where the giant stands in these scenes (world), or null
const TA = [];   // more cast for these scenes (the temple's builders and porters)
function drawWorldStage(dt, extra) {
  const cast = [HA.mom, ...HA.folk, ...TA];
  stepCast(cast, dt);
  frame(WORLD, CHARGE.a + clock % (BAM.a - CHARGE.a - .1), CHARGE, () => {
    aimStage(); worldLight(); summit.scene.fog.density = .0012; guide.visible = false;
    const R = battle.rider; R.root.visible = !!homeRider;
    if (homeRider) {
      R.root.position.copy(homeRider).sub(BO); R.root.scale.setScalar(battle.S);
      R.frame(talking('GIÓNG') ? 'gb1' : 'gb0');
      // Face the gate during the welcome and keep watching the retreat after battle.
      R.face(camera, !HA.mom.on || (GATE.x - homeRider.x) * _R.x + (GATE.z - homeRider.z) * _R.z < 0);
    }
    battle.breath.intensity = 0; battle.bHalo.material.opacity = 0;
    drawFoes(); extra?.();
    showCast(cast, () => PY);
    return focusStage();
  }, true);
  ov.clearRect(0, 0, W, H);
}
const endCast = () => { for (const a of [HA.mom, ...HA.folk, ...TA]) { a.on = false; a.to = null; a.c.root.visible = false; } homeRider = null; battle.rider.root.visible = true; };
async function fleeScene(p) {   // the battle won: the last invaders break and run for their camp, then he rides home himself
  scripted = true; $('hud').style.display = 'none'; $('hurt').style.opacity = 0; hint(''); keysLine(''); document.exitPointerLock();
  const pw = p.clone().add(BO); homeRider = pw;
  stage.cam = [wy(pw.x + 14, pw.z + 16, 7), wy(pw.x - 2, pw.z - 14, 1), 40]; stage.subj = () => wy(pw.x - 2, pw.z - 10, 1);
  play = dt => { moveFoes(dt, null, true); drawWorldStage(dt); };
  await line('OLD PHÚC', 'Look! The invaders are throwing down their spears and running!');
  await wait(1.5); say(null);
  homeRider = null; scripted = false; summitAct(false, pw, false, false, true);
}
async function homecoming() {
  play = null; attack = null; scripted = true; $('hud').style.display = 'none'; hint(''); keysLine(''); document.exitPointerLock();
  await fade(1, 800);
  toWorld(); foes.forEach(f => { if (f.alive) f.fled = true; }); battle.setX(66);
  const {x,z} = GATE;
  homeRider = GATE.clone(); homeRider.z -= 4;
  Object.assign(HA.mom, { on: true, x, z: z+4, frame: 'idle', face: [x,z-4] });
  const ring = [[-4,1],[4,1],[-6,2],[6,2],[-3,3],[3,3],[-5,3],[5,3]];
  HA.folk.forEach((f,i) => Object.assign(f, { on:true, x:x+ring[i][0], z:z+ring[i][1], frame:'cheer', face:[x,z-4] }));
  stage.cam = [wy(x-12,z-8,5), wy(x,z,2.2), 38]; stage.subj = () => wy(HA.mom.x, HA.mom.z, 1);
  play = drawWorldStage; sound.music.play('ripples'); sound.bed('field'); fade(0, 800);
  await walkTo(HA.mom, x, z-1.5, 1.6);
  HA.mom.frame = 'reach';
  await line('MOTHER', 'Gióng! My son, you came home!');
  await line('OLD PHÚC', 'The invaders are running for the river! Phù Đổng is saved!');
  await line('MRS. HOA', 'Light every fire! Tonight the whole village feasts for our hero!');
  stage.subj = () => [homeRider.x, homeRider.y + 4, homeRider.z];
  await line('GIÓNG', 'I fought for all of you, and for our land. Now we can live in peace.');
  HA.mom.frame = 'look'; await wait(1.2); say(null);
  await fade(1, 900); play = null; endCast();
  hint('Peace returned to Văn Lang. But Gióng did not stay long among men…'); await wait(3.6);
  hint('Then one morning, suddenly, he heard Sóc Sơn calling him…'); await wait(3.6); hint('');
  scripted = false; summitAct(false, null, false, true);
}
// after he rises: the village builds his temple (temple.js) between their gate and the battlefield, in a cartoon timelapse
const temple = buildTemple(); temple.position.copy(TEMPLE); temple.visible = false; summit.scene.add(temple);
temple.userData.rider.mesh.material.emissiveIntensity = 0;   // bronze doesn't glow
const builders = [...Array(6)].map(() => actor(makeChar('builder'))), porters = ['villager', 'villager2', 'farmer', 'villager'].map(k => actor(makeChar(k)));
[...builders, ...porters].forEach(a => { a.c.root.visible = false; summit.scene.add(a.c.root); });
TA.push(...builders, ...porters);
const dust = [...Array(10)].map(() => { const d = glow('#d8c8a0', 3, 1); d.visible = false; summit.scene.add(d); return { d, t: -9 }; });
async function templeScene() {
  scripted = true; toWorld(); temple.visible = true;
  const parts = temple.userData.parts, at = (x, z) => [TEMPLE.x + x, TEMPLE.z + z], PILE = at(0, 24);   // the timber pile out on the square
  renderer.localClippingEnabled = true; temple.updateMatrixWorld(true);
  parts.forEach(o => {   // each part gets its own materials, cut off above a height that rises as it is built
    if (!o.userData.clip) {
      const pl = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), b = new THREE.Box3().setFromObject(o);
      o.traverse(m => { if (m.material) { m.material = m.material.clone(); m.material.clippingPlanes = [pl]; m.material.clipShadows = true; } });
      o.userData.clip = { pl, y0: b.min.y - .05, y1: b.max.y + .05 };
    }
    o.visible = false; o.userData.begun = false;
  });
  temple.userData.hallLamp.intensity = 0;
  Object.assign(HA.mom, { on: true, x: TEMPLE.x - 6, z: TEMPLE.z + 16, frame: 'look', face: at(0, 0) });
  HA.folk.forEach((f, i) => Object.assign(f, { on: true, x: TEMPLE.x - 12 + i * 3, z: TEMPLE.z + 19 + (i % 2) * 1.5, frame: 'watch', face: at(0, 0) }));
  builders.forEach((b, i) => Object.assign(b, { on: true, x: TEMPLE.x - 10 + i * 4, z: TEMPLE.z + 3 + (i % 2) * 2, frame: 'hammer0', face: at(-10 + i * 4, 0) }));
  const fetch = a => { a.to = [...(a.carry ? PILE : at(-2 + Math.random() * 4, 7 + Math.random() * 3)), 11, () => { a.carry = !a.carry; fetch(a); }]; };   // to the timber pile and back, at a run
  porters.forEach((a, i) => { Object.assign(a, { on: true, x: PILE[0] + i, z: PILE[1], carry: false, frame: 'idle' }); fetch(a); });
  stage.cam = [wy(TEMPLE.x + 10, TEMPLE.z + 34, 7.5), wy(TEMPLE.x, TEMPLE.z - 2, 5), 40]; stage.subj = () => wy(TEMPLE.x, TEMPLE.z, 4);
  let tb = Infinity, done = false, dolly = -1;
  play = dt => drawWorldStage(dt, () => {
    const u = Math.min(1, (clock - tb) / 12), building = u >= 0 && u < 1;
    for (const o of parts) {   // each part rises from its base to its top while it is built (the scaffold comes down again at the end)
      const { pl, y0, y1 } = o.userData.clip, { at, dur, out } = o.userData;
      let k = Math.min(1, Math.max(0, (u - at) / dur)); if (out != null && u > out) k = Math.max(0, 1 - (u - out) / .06);
      o.visible = k > 0; pl.constant = y0 + (y1 - y0) * k;
      if (k > 0 && !o.userData.begun) { o.userData.begun = true; const d = dust.find(d => clock - d.t > .6); if (d) { d.t = clock; o.getWorldPosition(d.d.position).y += 1; } }   // dust as work starts
    }
    for (const d of dust) { const k = (clock - d.t) / .6; d.d.visible = k < 1; d.d.scale.setScalar(3 + k * 6); d.d.material.opacity = .7 * (1 - k); }
    if (building) {   // days fly past: the sun wheels, builders hammer at double speed
      const day = .5 + .5 * Math.sin((clock - tb) * 2.2);
      summit.L.key.intensity = .7 + 2.4 * day; summit.L.hemi.intensity = 1 + 1.3 * day; renderer.toneMappingExposure = 1.05 + .45 * day;   // nights dim, not dark: the building stays watchable
      hint(`Day ${1 + Math.floor(u * 365)}`);
      builders.forEach((b, i) => b.frame = Math.floor(clock * 14 + i) % 2 ? 'hammer0' : 'hammer1');
    } else if (!done) builders.forEach(b => b.frame = 'watch');
    for (const f of temple.userData.flags) f.userData.cloth.rotation.y = Math.sin(clock * 3 + f.position.x) * .25;   // flags stir
    temple.userData.rider.face(camera, true);
    if (dolly >= 0) {   // through the middle arch to the statue in the hall
      const k = Math.min(1, (clock - dolly) / 6), e = k * k * (3 - 2 * k);
      stage.cam = [wy(TEMPLE.x + 10 * (1 - e) * (1 - e), TEMPLE.z + 34 - 26 * e, 7.5 - 4.6 * Math.pow(e, .7)), wy(TEMPLE.x, TEMPLE.z - 2 + .8 * e, 5 - 2.4 * e), 40 - 6 * e];   // through the gate's middle arch, up the steps, to the open doors
      stage.subj = () => wy(TEMPLE.x, TEMPLE.z - 1.2 * e, 4 - 1.4 * e); temple.userData.hallLamp.intensity = 5 * e;
    }
  });
  sound.music.play('ripples'); sound.bed('field'); await fade(0, 900);
  hint('The people of Phù Đổng never forgot the boy who saved them.'); await wait(3);
  tb = clock; await wait(12.4);
  done = true; porters.forEach(a => { a.to = null; a.frame = 'cheer'; a.face = at(0, 0); }); builders.forEach(b => b.frame = 'cheer');
  HA.folk.forEach(f => f.frame = 'cheer'); HA.mom.frame = 'reach';
  hint('Near the field where he rode out to battle, they built a temple in his name.'); await wait(4);
  dolly = clock; hint('Inside, a small bronze Gióng still rears on his iron horse.'); await wait(6.5);
  hint('And every spring, at the Gióng festival, they honour him still.'); await wait(4);
  hint(''); await fade(1, 900); play = null; endCast(); temple.visible = false; scripted = false;
  theEnd();
}
// —— a secret round the far side of Sóc Sơn, away from the guided way: a statue; summon him and he fights ——
const STATUE = new THREE.Vector3(0, PY, -365);
let statue = null, goku = null;
fetch('models/goku.bin').then(r => r.arrayBuffer()).then(b => {   // goku.bin: uint32 nv, ni; float32 xyz × nv; uint32 indices (Y-up, base at 0, height 1)
  const [nv, ni] = new Uint32Array(b, 0, 2), pos = new Float32Array(b, 8, nv * 3), idx = new Uint32Array(b, 8 + nv * 12, ni);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  statue = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#a29c90', roughness: 1, flatShading: true }));
  statue.scale.setScalar(11); statue.position.copy(STATUE); statue.rotation.y = Math.PI; statue.castShadow = statue.receiveShadow = true; summit.scene.add(statue);
}).catch(e => console.warn('no statue', e));
let fighter = null;   // the summoned Goku: a rigged model posed by fighter.js
loadFighter('models/goku.glb', 7).then(f => { fighter = f; goku = f.root; goku.visible = false; summit.scene.add(goku); }).catch(e => console.warn('no fighter', e));
const aura = glow('#ffe070', 5, 1.4), auraL = new THREE.PointLight('#ffd060', 0, 30, 1.6); aura.visible = false; summit.scene.add(aura, auraL);
const kiPool = [...Array(6)].map(() => { const k = glow('#a0e0ff', 1.6, 1.5); k.visible = false; summit.scene.add(k); return k; });
function gokuFight(p) {   // p: where he stands (world); afterwards the climb goes on from there
  const P = p.clone(), G = new THREE.Vector3(STATUE.x, PY, STATUE.z - 16), dir = new THREE.Vector3(0, 0, -1), blasts = [];
  const o = { speed: 13, solids: [[STATUE.x, STATUE.z, 4]], r: 1, bounds: [STATUE.x - 60, STATUE.x + 60, STATUE.z - 85, STATUE.z + 8], flip: false };
  let ghp = 100, act = null, ready = 0, fireReady = 0, shoot = clock + 2, punch = 0, tele = clock + 6, hurt = -9, hit = -9, walk = 0, over = false, jab = false;
  hp = HP; $('hud').style.display = 'flex'; keysLine('WASD ride · Space / click swing · F breathe fire · Shift gallop'); sound.music.play('five-armies'); sound.bed('battle'); windOff();
  goku.visible = true; aura.visible = true; fighter.set('stance');
  const score = () => hint(`GOKU ${'▮'.repeat(Math.ceil(Math.max(0, ghp) / 10))}${'▯'.repeat(10 - Math.ceil(Math.max(0, ghp) / 10))}`);
  score(); line('GOKU', 'Hey! You look strong. Let’s see what you’ve got!', 2.6);
  attack = kind => {
    if (act || over || clock < (kind === 'fire' ? fireReady : ready)) return;
    act = { kind, t: clock + (kind === 'fire' ? FIRE.duration : .35) };
    const d = Math.hypot(G.x - P.x, G.z - P.z);
    attackSound(kind);
    if (kind === 'fire') { fireReady = clock + 4; if (d < 15) { ghp -= 7; hit = clock; fighter.act('hit', .35); } }
    else { ready = clock + .55; if (d < 9) { ghp -= 4; hit = clock; fighter.act('hit', .25); G.x += (G.x - P.x) / d * 4; G.z += (G.z - P.z) / d * 4; } }
    score();
  };
  const finish = async won => {
    over = true; attack = null; play = drawOnly; blasts.forEach(b => b.k.visible = false); $('hud').style.display = 'none'; hint(''); fighter.set(won ? 'hit' : 'win');
    await line('GOKU', won ? 'Hahaha! That was awesome! You’re really strong. Let’s fight again sometime!' : 'Not bad at all! Train hard and come back. I’ll be waiting!');
    say(null); await fade(1, 600); goku.visible = aura.visible = false; fighter.set('stance'); auraL.intensity = 0; hp = HP; summitAct(false, P); fade(0, 600);
  };
  const draw = dt => frame(WORLD, CHARGE.a + clock % (BAM.a - CHARGE.a - .1), CHARGE, () => {
    chase(P, 18, 4.5, PY, [], dt); worldLight(); summit.scene.fog.density = .0012;
    const R = battle.rider, gal = Math.floor(clock * 9) % 4; R.root.visible = true; R.root.position.copy(P).sub(BO); R.root.scale.setScalar(battle.S);
    R.frame(act ? (act.kind === 'fire' ? 'fire' : 'swing') : walk && keysDown() ? 'gb' + gal : 'gb0'); R.face(camera, o.flip);
    const fk = act?.kind === 'fire' ? flicker() : 0, mouth = P.clone().addScaledVector(dir, 32 / 30 * battle.S).setY(PY + 36 / 30 * battle.S);
    battle.breath.position.copy(mouth).sub(BO).addScaledVector(dir, 2); battle.breath.intensity = 90 * fk; battle.bHalo.position.copy(mouth).sub(BO).addScaledVector(dir, 1.6); battle.bHalo.material.opacity = fk;
    const bob = Math.sin(clock * 3) * .4;
    goku.position.set(G.x, PY + 1 + bob, G.z); goku.rotation.y = Math.atan2(P.x - G.x, P.z - G.z); fighter.update(dt);
    aura.position.set(G.x, PY + 4 + bob, G.z); aura.scale.setScalar(7 + Math.sin(clock * 9) * .6); aura.material.opacity = .55;
    auraL.position.set(G.x, PY + 5, G.z); auraL.intensity = 25;
    drawFoes(); guide.visible = false;
    const subj = new THREE.Vector3((P.x + G.x) / 2, PY + 3, (P.z + G.z) / 2); post.dof.focus = camera.position.distanceTo(subj);
    return { subj };
  }, true);
  const drawOnly = dt => draw(dt);
  play = dt => {
    if (act && clock > act.t) act = null;
    const px = P.x, pz = P.z; walk = !act && walker(P, o, dt);
    if (Math.hypot(P.x - px, P.z - pz) > 1e-4) dir.set(P.x - px, 0, P.z - pz).normalize();
    const dx = P.x - G.x, dz = P.z - G.z, d = Math.hypot(dx, dz) || 1;
    // he circles at striking distance, teleports behind you now and then, punches up close, throws ki blasts from range
    const want = d > 10 ? 1 : d < 7 ? -1 : 0, side = Math.sin(clock * .8);
    G.x += (dx / d * want * 7 - dz / d * side * 5) * dt; G.z += (dz / d * want * 7 + dx / d * side * 5) * dt;
    if (clock > tele) {   // vanishes and comes down behind you with a flying kick
      tele = clock + 3.5 + Math.random() * 2; G.set(P.x - dir.x * 9, PY, P.z - dir.z * 9); hint('Instant Transmission!'); wait(.8).then(() => !over && score());
      fighter.act('fly', .25, 'kick'); wait(.25).then(() => { if (over) return; fighter.act('kick', .45); if (Math.hypot(P.x - G.x, P.z - G.z) < 9) { hp -= 7; hurt = clock; } });
    }
    if (d < 6 && clock > punch) { punch = clock + .8; fighter.act((jab = !jab) ? 'punchR' : 'punchL', .28); wait(.12).then(() => { if (!over && Math.hypot(P.x - G.x, P.z - G.z) < 7) { hp -= 10; hurt = clock; } }); }   // the blow lands as the arm straightens
    if (clock > shoot && d > 8) {   // pulls both hands back to his side, then throws the ki blast from his palms
      shoot = clock + 1.6 + Math.random() * .8; fighter.act('kiCharge', .45, 'ki');
      wait(.45).then(() => {
        const k = kiPool.find(k => !k.visible); if (over || !k) return;
        fighter.act('ki', .35); const ex = P.x - G.x, ez = P.z - G.z, e = Math.hypot(ex, ez) || 1;
        k.visible = true; k.position.set(G.x + ex / e * 2.5, PY + 4.6, G.z + ez / e * 2.5); blasts.push({ k, v: new THREE.Vector3(ex / e * 26, -.4, ez / e * 26), t: clock });
      });
    }
    for (let i = blasts.length; i--;) {
      const b = blasts[i]; b.k.position.addScaledVector(b.v, dt);
      if (Math.hypot(b.k.position.x - P.x, b.k.position.z - P.z) < 2.6) { hp -= 10; hurt = clock; b.t = -99; }
      if (clock - b.t > 2.5) { b.k.visible = false; blasts.splice(i, 1); }
    }
    $('hpbar').firstChild.style.width = Math.max(0, hp) + '%'; $('hurt').style.opacity = clock - hurt < .2 ? 1 : 0;
    $('fireCd').textContent = clock < fireReady ? `Fire breath in ${Math.ceil(fireReady - clock)}s` : 'Fire breath ready (F)';
    if (ghp <= 0) return finish(true);
    if (hp <= 0) { $('hurt').style.opacity = 0; return finish(false); }
    draw(dt);
  };
}
const keysDown = () => ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].some(k => keys[k]);
const PINE = new THREE.Vector3(-3.4, 0, -2.2), CLIMB = 1.25;   // CLIMB: the steepest rise per unit he can ride up (cliffs are ~7)
// The nozzle sits 11 pixels left of centre. Parenting to the sprite mirrors the plume too.
const exhaust = particles(42, (i, t, o) => {
  const age = (i / 42 + t * 1.65) % 1;
  o.x = (-11 - 13*age + Math.sin(i*73)*(1 + 6*age))*SPX;
  o.y = (11 - 32*age)*SPX;
  o.z = -.02;
  o.s = .38 + age*.85;
  o.a = Math.min(1, t*1.65 >= age ? (1-age)*1.3 : 0);
  o.r = .7; o.g = .74; o.b = .8;
}, { blend: THREE.NormalBlending });
battle.rider.mesh.add(exhaust);
const landing = new THREE.Vector3(3, 0, 4);
landing.y = hGround(landing.x, landing.z);
const rideOut = () => summitAct(false, null, true);
function summitAct(atTop = false, from = null, out = false, home = false, back = false) {   // from: where he is (no fade); out: ride out to battle; home: set off from the village; back: ride home from the won battle
  attack = null; $('hud').style.display = 'none'; $('hurt').style.opacity = 0;
  const ride = out || back;   // on the plain, not the mountain: no landmarks, statue or pine
  const go = () => {
    toWorld(!ride);
    followY = undefined; clearance = 0; lift = 0;
    const p = from ? from.clone() : out || home ? GATE.clone() : atTop ? landing.clone() : new THREE.Vector3(CLIMB_START[0], 0, CLIMB_START[1]), to = new THREE.Vector3();
    if (!from && (out || home)) p.z -= 4;   // clear the gate roof in the chase view
    p.y = hGround(p.x, p.z);
    if (out) { foes = freshFoes(); kills = 0; farX = -26; }
    else if (!foes.length) { foes = freshFoes().map(f => ({ ...f, fled: true })); farX = 66; }   // straight here (debug): the battle is already won
    battle.setX(farX);
    const o = { speed: 13, solids: [[PINE.x, PINE.z, 1.6], [STATUE.x, STATUE.z, 4], ...summit.solids, ...VIL.circles], boxes: VIL.boxes, r: 1, bounds: [-1500, 1500, -1500, 1500], flip: false };
    let lookBack = 0, lookDown = 0;
    let velocity = null, presses = 0, flight = null, landed = false, footView = 0;
    let walk = 0, steep = -9, top = false, resumed = false, viewing = false, ready = false, panorama = 0, wi = atTop ? WAY.length : 0;
    if (!from) { yaw = out || home ? 0 : Math.atan2(p.x, p.z); pitch = out || home ? .48 : .35; lift = 0; clock = 0; }
    if (back) { yaw = Math.atan2(p.x - GATE.x, p.z - (GATE.z - 4)); pitch = .32; }   // face the village gate (forward is −sin yaw, −cos yaw)
    const t0 = clock, seen = new Set(); interact = null; flock = null; reading = null; let busy = false;
    if (!ride) windOn();
    const controls = 'WASD ride · mouse look (click) · Space jump · Shift gallop · P settings';
    keysLine(controls);
    sound.music.play(back ? 'ripples' : out ? 'five-armies' : 'overheat');
    play = dt => {
      const ox = p.x, oz = p.z;
      if (viewing && !keysDown()) ready = true;
      if (viewing && ready && keysDown()) viewing = false;
      if (top && !viewing && !resumed) { sound.music.play('overheat'); resumed = true; }
      if (!viewing) landed = false;
      const moving = !flight && !viewing && !busy && walker(p, o, dt);
      if (flight) {
        const u = Math.min(1, (clock - flight.start) / 4);
        const ease = THREE.MathUtils.smoothstep;
        const turnStep = ease(u, 0, .16);
        yaw += flight.yaw * (turnStep - flight.turn);
        pitch = THREE.MathUtils.clamp(pitch + flight.pitch * (turnStep - flight.turn), -.6, 1.1);
        flight.turn = turnStep;
        p.lerpVectors(flight.from, landing, ease(u, .14, .91));
        p.y = THREE.MathUtils.lerp(flight.from.y, 35, ease(u, 0, .45))
          + (landing.y - 35)*ease(u, .75, 1);
        if (u === 1) { flight = null; landed = true; keysLine(controls); }
      } else {
        const radius = Math.hypot(p.x, p.z);
        if (radius > 1450) { p.x *= 1450/radius; p.z *= 1450/radius; }
        // Ballistic jump in world space. A cliff still blocks a horse below its lip.
        if (velocity !== null) { p.y += (velocity - 16*dt)*dt; velocity -= 32*dt; }
        if (moving && hGround(p.x,p.z) > p.y && hAt(p.x,p.z)-hAt(ox,oz) > Math.hypot(p.x-ox,p.z-oz)*CLIMB) {
          p.x = ox; p.z = oz; steep = clock;
        }
        const ground = hGround(p.x,p.z);
        if (velocity === null || p.y <= ground) { p.y = ground; velocity = null; }
        if (moving) walk += dt;
      }
      const r = Math.hypot(p.x, p.z);
      const airborne = !!flight || velocity !== null;
      if (!top && !airborne && r < 7) {
        top = viewing = true; sound.music.stop(2);
        const back = Math.atan2(p.x-MID.x, p.z-MID.z);
        lookBack = Math.atan2(Math.sin(back-yaw), Math.cos(back-yaw));
        lookDown = .16-pitch;
      }
      if (viewing && (Math.abs(turn) + Math.abs(tilt) > .0001)) lookBack = lookDown = 0;
      if (viewing) {
        const k = 1-Math.exp(-3*dt);
        yaw += lookBack*k; pitch = THREE.MathUtils.clamp(pitch+lookDown*k,-.6,1.1);
        lookBack *= 1-k; lookDown *= 1-k;
      }
      panorama += ((viewing ? 1 : 0)-panorama) * (1-Math.exp(-4*dt));
      if (panorama < .001 && !viewing) panorama = 0;
      if (out) {
        const lx = p.x - BO.x, lz = p.z - BO.z;
        if (!airborne && lx > -28 && Math.abs(lz) < 16) { play = null; return battleAct(0, new THREE.Vector3(lx, 0, lz)); }   // into the battle, no cut
        to.set(BO.x - 24, 0, BO.z);
      } else if (back) {
        moveFoes(dt, null, true);
        if (!airborne && Math.hypot(p.x - GATE.x, p.z - (GATE.z - 4)) < 12) { play = null; return homecoming(); }   // at the gate: the village comes out
        to.set(GATE.x, 0, GATE.z - 4);
      } else {
        moveFoes(dt, null, true);
        while (wi < WAY.length && (Math.hypot(WAY[wi].x - p.x, WAY[wi].z - p.z) < 8 || r < WAY[wi].rc - 5)) wi++;   // reached, or already above that band
        to.copy(WAY[wi] ?? PINE).setY(0);
        for (const [gx, gz, gi] of summit.groves) {
          const d = Math.hypot(gx - p.x, gz - p.z);
          if (d < 26 && !seen.has(gi) && (!flock || clock - flock.t > 3)) { seen.add(gi); flock = { x: gx, y: hGround(gx, gz), z: gz, t: clock, dx: (gx - p.x) / (d || 1), dz: (gz - p.z) / (d || 1) }; break; }
        }
      }
      // Follow the dike around the bamboo ring before joining the road north.
      if ((home || ride) && p.z > origin.z-9 && Math.abs(p.x-origin.x)<45) {
        const side = PRINT.x >= 0 ? 1 : -1;
        to.set(origin.x+side*7, PY, p.z > origin.z+12 ? origin.z+10 : origin.z-18);
      }
      birds.userData.update(clock);
      sound.landscape(p.x, p.z);
      if (wind) { const lv = THREE.MathUtils.clamp(1 - p.y / PY, 0, 1), gust = .6 + .4 * Math.sin(clock * .7) * Math.sin(clock * .23 + 1); wind.g.gain.setTargetAtTime((.015 + .12 * lv) * gust, AC.currentTime, .4); wind.f.frequency.setTargetAtTime(350 + 700 * lv * gust, AC.currentTime, .4); }
      hint(flight ? 'Jetpack unlocked! Flying to Sóc Sơn' : out ? 'Ride out to meet the invaders' : back ? 'Ride home to Phù Đổng' : viewing ? 'Mouse to look around · E or WASD to resume riding' : top ? 'Lay down your armour by the old pine' : clock - steep < 1.5 ? 'Too steep for the horse. Find the break in the cliffs.' : home && clock - t0 < 5 ? 'Gióng set out for Sóc Sơn' : 'Ride up Sóc Sơn');
      const close = !airborne && !ride && !viewing && p.distanceTo(PINE) < 4.5;
      const li = airborne || close || ride ? -1 : summit.landmarks.findIndex(g => Math.hypot(g.position.x - p.x, g.position.z - p.z) < 6);
      const atStatue = !airborne && statue && !ride && !busy && Math.hypot(p.x - STATUE.x, p.z - STATUE.z) < 16;
      if (reading != null && reading !== li) { reading = null; say(null); }
      $('talk').textContent = close ? 'E — hang up your armour' : atStatue ? 'E — look at the statue' : li >= 0 && reading == null ? `E — ${STONES[li].verb}` : '';
      attack = li === 1 ? k => { if (k === 'fire') { say({ name: STONES[1].name, lines: ['You paid your respects. The stone seems pleased.'] }, 0); reading = 1; } } : null;   // the gravestone: F
      interact = viewing ? () => { viewing = false; } : close ? () => {
        interact = null; play = null; attack = null; $('talk').textContent = ''; hint('');
        toCut(bar(30) - .1, DUR, templeScene);   // the film: the armour on the pine, he rises as a light; then the temple
      } : atStatue ? async () => {
        busy = true; interact = null; $('talk').textContent = '';
        await line('STATUE', 'A stone warrior with wild, spiky hair and a fighter’s stance. The plaque reads: “Wake me if you want a real fight.”');
        const c = await choose(['Summon him to fight', 'Leave him be']); say(null);
        if (c === 0 && fighter) { play = null; gokuFight(p); } else busy = false;
      } : li >= 0 ? () => { if (reading == null) { reading = li; say(STONES[li], 0); } else { reading = null; say(null); } } : null;
      WORLD.riderPosition = p;
      frame(WORLD, CHARGE.a + clock % (BAM.a - CHARGE.a - .1), CHARGE, () => {
        footView += ((landed ? 1 : 0) - footView) * (1 - Math.exp(-4*dt));
        chase(p, 17 + 14*footView, 4 + 2*footView, p.y, [], dt, hGround);
        summit.scene.fog.density = .0012;
        if (panorama) {
          // Raise the viewpoint while leaving yaw and pitch entirely under mouse control.
          // Keep the dismounted hero at the left of the vista after jetpack touchdown.
          camera.position.y += 16*Math.max(0, panorama-footView);
          camera.translateX(4*footView);
          camera.fov = 40 - 10*panorama;
          camera.far = 2000; camera.updateProjectionMatrix();
          summit.scene.fog.density -= .00085*panorama;
        }
        worldLight();
        if (!ride) {
          renderer.toneMappingExposure = 1.16;
          V.sat.value = .96; V.warm.value = 0;
          summit.scene.fog.density *= .78;
        }
        const R = battle.rider; R.root.position.copy(p).sub(BO); R.root.scale.setScalar(battle.S);
        if (flight) {
          R.frame('jet' + (Math.floor(clock*12) % 2));
          exhaust.visible = true; exhaust.userData.update(clock - flight.start);
        } else if (landed) R.frame('landed');
        else if (airborne) R.frame(out ? 'run3' : 'gb3');
        else R.frame(moving ? (out ? 'run' : 'gb') + (Math.floor(walk * 9) % 4) : out ? 'stand' : 'gb0');
        R.face(camera, o.flip);
        R.blob.position.y += (hGround(p.x,p.z) - p.y) / battle.S;
        battle.breath.intensity = 0; battle.bHalo.material.opacity = 0;
        drawFoes();
        if (!flight && !close && !viewing) drawGuide(summit.scene, p, to, hGround, 1.6, clock, 4.5); else guide.visible = false;
        const subj = new THREE.Vector3(p.x, p.y + 3, p.z);
        if (panorama) subj.lerp(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(1000).add(camera.position), panorama);
        post.dof.focus = camera.position.distanceTo(subj);
        return { subj };
      }, true);
    };
    play.rideKey = code => {
      if (busy || viewing || flight || reading != null) return;
      if (code === 'Space' && velocity === null) velocity = 34;
      if (code === 'KeyJ' && !ride && !top && ++presses === 10) {
        const delta = Math.atan2(p.x - landing.x, p.z - landing.z) - yaw;
        flight = { from: p.clone(), start: clock, yaw: Math.atan2(Math.sin(delta), Math.cos(delta)), pitch: .32-pitch, turn: 0 };
        sound.effect(T.rise, 2.5);
        velocity = null; interact = attack = null;
        turn = tilt = 0; o.flip = false; keysLine('');
      }
    };
  };
  if (from) go(); else fade(1, 600).then(() => { go(); fade(0, 800); });
}

// cutscene: the film from a to b, then the next act
const ALL_BLOCKERS = () => [...HUT_BLOCK, ...WALL_BLOCK].flatMap(b => b.objs);
async function toCut(a, b, next, before) {
  await fade(1, 500); guide.visible = false; ov.clearRect(0, 0, W, H); interact = null; say(null); $('talk').textContent = '';
  fadeTo(ALL_BLOCKERS(), 1, 1); filmWalls(); toFilm(); windOff(); before?.();
  attack = null; battle.setX(null); guide.visible = false; $('hud').style.display = 'none';
  cut = { a, b, t0: AC.currentTime, skip: false }; sound.film(a, b);
  sound.music.play(a >= SHOTS[7].a ? 'ripples' : a >= BAM.a ? 'five-armies' : 'eastern-thought');
  keysLine('Enter — skip'); $('keys').style.textAlign = 'right';
  fade(0, 500);
  cut.done = async () => { cut = null; sound.stopFilm(); await fade(1, 500); ov.clearRect(0, 0, W, H); keysLine(''); $('keys').style.textAlign = ''; clock = 0; next(); fade(0, 700); };
}
async function theEnd() { hint(''); sound.stop(1); $('end').style.display = 'flex'; await fade(0, 800); setTimeout(menu, 5000); }

function menu() {
  if (AC.state === 'running') sound.music.play('ripples');
  sound.bed('field');
  play = null; interact = null; attack = null; $('hud').style.display = 'none'; document.exitPointerLock(); $('end').style.display = 'none'; $('menu').style.display = 'flex'; hint(''); keysLine(''); fade(0, 800);
  const Wm = field.W;
  placePrint(new THREE.Vector3(START[0],0,START[1]));
  play = () => frame(field, clock, SHOTS[0], () => {
    guide.visible = false;
    Wm.root.position.set(START[0], 0, START[1]); Wm.frame(Math.floor(clock * 1.2) % 2 ? 'idle' : 'idle1');
    const a = clock * .05; camera.position.set(Math.sin(a) * 34, 16, Math.cos(a) * 34 - 12); camera.fov = 34; camera.updateProjectionMatrix(); camera.lookAt(0, 0, -14);
    Wm.face(camera); drawNpcs(FAR_AWAY); return { tiltC: .5 };
  }, true);
}
// debug: ` opens a list of every part of the game; pick one to go straight there
// shortcut: a scene that was mid-fade when you jump may still run its next step; jump again if one looks off
const PARTS = [   // [name, start, link: game.html?part=<link>]
  ['Stage 1: the village', act1, 'village'],
  ['Cutscene: the footprint', () => toCut(T.step - .8, SHOTS[1].b, act2), 'footprint'],
  ['Stage 2: the baby', act2, 'baby'],
  ['The envoy at night', envoyNight, 'envoy'],
  ['The mother asks the village', motherAsks, 'mother'],
  ['Cutscene: the feeding, the iron horse', () => toCut(SHOTS[3].a, SHOTS[5].a, rideOut), 'feeding'],
  ['Ride out from the village', rideOut, 'ride'],
  ['Battle: the iron staff', () => { foes = []; battleAct(0); }, 'battle'],
  ['Cutscene: the staff breaks', () => { foes = []; toCut(BAM.a, T.rip + 1.2, () => battleAct(1)); }, 'staff-breaks'],
  ['Battle: the bamboo', () => { foes = []; battleAct(1); }, 'bamboo'],
  ['The village welcomes him home', () => { foes = []; homecoming(); }, 'home'],
  ['Sóc Sơn: the climb', () => summitAct(false, null, false, true), 'climb'],
  ['Sóc Sơn: the summit', () => summitAct(true), 'summit'],
  ['Secret: the statue', () => summitAct(false, new THREE.Vector3(STATUE.x, PY, STATUE.z - 14)), 'statue'],
  ['Ending', () => toCut(bar(30) - .1, DUR, templeScene), 'ending'],
  ['The temple', templeScene, 'temple'],
];
function debug(open) {
  paused = open; $('debug').style.display = open ? 'flex' : 'none';
  if (open) { document.exitPointerLock(); $('dbgList').firstChild.focus(); }
}
function jump(fn) {
  debug(false); cut = null; sound.stop(); play = null; interact = attack = advance = picker = null; scripted = false; waits.length = 0;
  for (const id of ['menu', 'end', 'choices', 'settings', 'hud']) $(id).style.display = 'none';
  say(null); hint(''); keysLine(''); $('talk').textContent = ''; $('keys').style.textAlign = ''; guide.visible = false; battle.setX(null); ov.clearRect(0, 0, W, H);
  [momW, ...folk, vMom, ...vFolk].forEach(c => c.root.visible = false); house.mom.root.visible = true;   // every scripted cast off stage
  for (const a of [A.env, A.mom, ...A.folk, VA.mom, ...VA.folk]) { a.on = false; a.to = null; }
  Object.assign(stage, { boy: 'lieOpen', kneel: 'kneel', talker: null });
  windOff(); endCast(); temple.visible = false; reading = null; if (goku) goku.visible = false; aura.visible = false; auraL.intensity = 0; kiPool.forEach(k => k.visible = false); AC.resume(); clock = 0; fade(0, 300); fn();
}
for (const [name, fn, link] of PARTS) { const b = document.createElement('button'); b.textContent = name; b.title = '?part=' + link; b.onclick = e => { e.stopPropagation(); jump(fn); }; $('dbgList').appendChild(b); }

// settings page: from the menu, or P during play (the game pauses behind it)
function segRow(id, opts, get, set) {
  const box = $(id), sync = () => [...box.children].forEach(b => b.setAttribute('aria-pressed', b.textContent === get()));
  for (const k of opts) { const b = document.createElement('button'); b.textContent = k; b.onclick = () => { set(k); sync(); }; box.appendChild(b); }
  sync();
}
segRow('dist', Object.keys(DIST), () => dist, k => { dist = k; try { localStorage.setItem('tg.dist', k); } catch {} });
segRow('aa', Object.keys(AA), () => aa, k => { if (k === aa) return; aa = k; try { localStorage.setItem('tg.aa', k); } catch {} buildPost(); });
function rangeRow(id, get, set, show) {
  const el = $(id), out = $(id + 'Out'); el.value = get(); out.textContent = show(get());
  el.oninput = () => { set(+el.value); out.textContent = show(+el.value); };
}
for (const [id, bus] of Object.entries(sound.levels)) {
  let value = Number(setting(id, 100));
  if (!Number.isFinite(value) || value < 0 || value > 100) value = 100;
  // Music starts enabled on each visit. Keep the last nonzero volume.
  if (id === 'music' && value === 0) value = 100;
  bus.gain.value = value / 100;
  if (id === 'music') $('unmute').hidden = value > 0;
  rangeRow(id, () => value, v => {
    if (id === 'music') $('unmute').hidden = v > 0;
    value = v; bus.gain.setTargetAtTime(v / 100, AC.currentTime, .05);
    if (id !== 'music' || v > 0) store(id, v);
  }, v => v + '%');
}
$('unmute').onclick = () => {
  $('music').value = 100;
  $('music').dispatchEvent(new Event('input'));
  sound.music.play('ripples');
};
rangeRow('sens', () => sens, v => { sens = v; store('sens', v); }, v => v.toFixed(2) + '×');
segRow('fps', ['30', '60', '120', 'Unlimited'], () => fps, k => { fps = k; store('fps', k); });
function settings(open) {
  paused = open; $('settings').style.display = open ? 'flex' : 'none';
  if (open) { document.exitPointerLock(); for (const k in keys) keys[k] = false; $('closeSettings').focus(); }
  else if ($('menu').style.display === 'none') lock(); else $('openSettings').focus();
}
$('openSettings').onclick = () => { AC.resume(); settings(true); };
$('closeSettings').onclick = () => settings(false);
addEventListener('keydown', e => { if (e.code === 'Escape' && paused) settings(false); });
$('start').onclick = async () => {
  AC.resume(); lock(); await fade(1, 500); $('menu').style.display = 'none'; clock = 0; act1(); fade(0, 800);
};

let last = performance.now();
function tick(dt) {
  clock += dt;
  for (let i = waits.length; i--;) if (clock >= waits[i].t) waits.splice(i, 1)[0].r();
  if (cut) {
    const t = cut.a + (AC.currentTime - cut.t0);
    if (cut.skip || t >= cut.b) { const d = cut.done; cut.done = null; d?.(); }
    else filmFrame(t);
  } else if (play) { updateLook(dt); play(dt); }
}
// performance: every set's look-alike billboards drawn in batches, and the Shift+5 overlay
// the open world's ponds: skip their reflection while the mountain's ground stands between the camera and every point
// of every one of them (only the ground is counted, so a pond that shows is never skipped)
const _pc = new THREE.Vector3();
function behindHill(p) {
  if (!p.geometry.boundingSphere) p.geometry.computeBoundingSphere();
  const r = p.geometry.boundingSphere.radius * p.getWorldScale(_pc).x, c = camera.position, P = p.getWorldPosition(_pc);
  for (let k = 0; k < 9; k++) {
    const a = k * Math.PI / 4, tx = P.x + (k < 8 ? Math.cos(a) * r : 0), tz = P.z + (k < 8 ? Math.sin(a) * r : 0);
    let blocked = false;
    for (let i = 1; i < 48 && !blocked; i++) { const u = i / 48; blocked = hGround(c.x + (tx - c.x) * u, c.z + (tz - c.z) * u) > c.y + (P.y - c.y) * u + 1; }
    if (!blocked) return false;
  }
  return true;
}
ALL_BLOCKERS().forEach(o => o.userData.noBatch = true);   // what fades out of the camera's way stays drawn on its own
const SCENES = [...new Set(Object.values(SETS).map(s => s.scene))], BATCHES = SCENES.map(sc => batchBillboards(sc, SCENES)), perf = perfOverlay(renderer);
let shown = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (fps !== 'Unlimited') {   // frame limit: skip the display's frames that come too soon; the remainder carries over so 144 Hz still averages the limit
    const iv = 1000 / +fps, el = now - shown;
    if (el < iv - 1) return;
    shown = el > 250 ? now : shown + Math.floor((el + 1) / iv) * iv;   // count the same 1 ms tolerance when advancing
  }
  perf.begin();
  tick(paused ? 0 : Math.min(.05, Math.max(0, now - last) / 1000)); last = now;
  perf.end(now);
}
menu(); requestAnimationFrame(loop);
// debug links: ?debug opens the jump list; ?part=<link> (see PARTS) starts there once you click or press a key,
// since the browser holds back sound, and the cutscenes' clock, until then
{
  const q = new URLSearchParams(location.search), part = PARTS.find(p => p[2] === q.get('part'));
  if (part) {
    $('menu').style.display = 'none'; hint(`Click or press a key to start: ${part[0]}`);
    let started = false; const go = () => { if (started) return; started = true; jump(part[1]); };
    addEventListener('pointerdown', go); addEventListener('keydown', go);
  } else if (q.has('debug')) debug(true);
}
// for automated checks: jump to a state
window.GAME = { batching: on => { BATCHES.forEach(b => b.set(on)); VILMERGE.set(on); }, VILMERGE, BATCHES, AC, camera, renderer, get fighter() { return fighter; }, get post() { return post; }, summit, battle, act1, act2, toCut, theEnd, NPCS, envoyNight, motherAsks, battleAct, summitAct, get foes() { return foes; }, step(n, dt = 1 / 30) { for (let i = 0; i < n; i++) tick(dt); }, hit: k => attack?.(k), look(y, pt) { yaw = y; pitch = pt; turn = tilt = 0; }, jump: i => jump(PARTS[i][1]), get hp() { return hp; }, WAY, get footprint() { return PRINT.clone(); }, get state() { return cut ? 'cut' : play ? 'play' : 'idle'; } };
