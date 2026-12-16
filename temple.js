// Gióng's temple for the game's last scene, a village đình: a stone platform with steps, dark wooden columns round a
// veranda, a panelled wooden front with its middle doors open, brick side and back walls with barred windows, and a
// two-tier terracotta roof whose eaves sweep up at the corners under grey ridges that curl at their ends. It stands in
// a paved courtyard behind a brick wall with a gate. Inside, a small bronze Gióng rears on his horse above a twisting
// flame. Every part carries userData.at (0…1): when it appears in the scene's timelapse. The front faces +z.
import * as THREE from 'three';
import { PX, ramp, glow, h2 } from './px.js?v=1797391720';
import { mat, mesh } from './kit.js?v=1797391720';
import { makeChar } from './chars.js?v=1797391720';

const pxMat = (n, f, o = {}) => { const P = new PX(n, n); P.fill(f); const m = mat(P.done()); if (o.side) m.side = o.side; return m; };
// brick as in the reference: small red bricks in running bond, each its own shade (reds, oranges, browns, the odd dark
// or greyish one), thin light-grey mortar
const BRICKS = ['#8e3b2a', '#a04632', '#b0553a', '#9a4a36', '#7a3426', '#6e4a40', '#b8664a', '#8a5a4a', '#a85a40', '#5e3a30'].map(c => new THREE.Color(c));
const brickM = pxMat(48, (x, y) => {
  const row = (y / 3) | 0, off = row % 2 ? 4 : 0, bx = ((x + off) / 8) | 0;
  if (y % 3 === 2 || (x + off) % 8 === 7) return [176 + h2(x, y, 3) * 16 | 0, 168 + h2(x, y, 3) * 16 | 0, 156 + h2(x, y, 3) * 16 | 0];   // mortar
  const c = BRICKS[(h2(bx, row, 11) * BRICKS.length) | 0], n = .9 + h2(x, y, 7) * .2;
  return [c.r * 255 * n | 0, c.g * 255 * n | 0, c.b * 255 * n | 0];
});
const St = ramp(['#4e483c', '#605848', '#726a56', '#827a64', '#928a72'], .35);   // warm grey-beige, so the pink evening light doesn't turn it mauve   // pale grey stone blocks, uneven courses
const stoneM = pxMat(48, (x, y) => { const row = (y / 8) | 0, off = (row * 7) % 16, bw = 12 + (row % 3) * 2; return (y % 8 === 7 || (x + off) % bw === bw - 1) ? St(.15, x, y) : St(.45 + (h2(((x + off) / bw) | 0, row, 5) - .5) * .4 + (h2(x, y, 2) - .5) * .15, x, y); });
const Tl = ramp(['#4a2418', '#6a3220', '#844028', '#9a5034', '#a85e40'], .35);   // terracotta, as in the reference   // terracotta tiles: overlapping rows, each tile rounded
const tileM = pxMat(24, (x, y) => { const r = (y / 4) | 0, tx = (x + (r % 2) * 2) % 4; return Tl(y % 4 === 3 ? .1 : .5 + (tx === 0 ? -.2 : tx === 2 ? .15 : 0) + (h2(((x + (r % 2) * 2) / 4) | 0, r, 8) - .5) * .35, x, y); }, { side: THREE.DoubleSide });
const Wd = ramp(['#24140c', '#3a2214', '#52321e', '#6a4228'], .35);
const panelM = pxMat(24, (x, y) => Wd((x % 12 === 0 || y % 24 === 0 || y % 24 === 12) ? .1 : x % 12 === 1 || y % 12 === 1 ? .75 : .45 + (h2(x, y >> 2, 4) - .5) * .2, x, y));   // framed door panels
const woodM = new THREE.MeshStandardMaterial({ color: '#3e2618', roughness: .85 });
const ridgeM = new THREE.MeshStandardMaterial({ color: '#7e7a72', roughness: .95, flatShading: true });
const bronzeM = new THREE.MeshStandardMaterial({ color: '#7a5028', metalness: .65, roughness: .38, flatShading: true });

// a curved roof over a w×d footprint, h tall: hipped (a ridge 2·rh long, slopes on all four sides) or gabled (two
// slopes). Concave like the real thing: steep near the ridge, flattening to the eaves, and lifted at the corners
function roofY(x, z, w, d, h, rh, hip, lift) {
  const ax = Math.abs(x) / (w / 2), az = Math.abs(z) / (d / 2);
  const t = Math.min(1, Math.max(az, hip ? (Math.abs(x) - rh) / (w / 2 - rh) : 0));
  return h * Math.pow(1 - t, 1.45) + lift * (hip ? Math.pow(ax * az, 3) : Math.pow(ax, 8) * .4) + lift * .18 * Math.pow(Math.max(ax, az), 10);
}
function roof(w, d, h, rh, hip, lift) {
  const g = new THREE.Group(), nx = 40, nz = 24, pos = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = (i / nx - .5) * w, z = (j / nz - .5) * d; pos.push(x, roofY(x, z, w, d, h, rh, hip, lift), z); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  g.add(mesh(geo, tileM));
  // grey ridges: along the top, down each hip (or along each gable's edge), curling up and back at the ends
  const tube = pts => { const m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .13, 5), ridgeM); g.add(m); };
  const curl = (p, out, up = 1) => [p, p.clone().add(out.clone().multiplyScalar(.5)).setY(p.y + .35 * up), p.clone().add(out.clone().multiplyScalar(.45)).setY(p.y + .75 * up), p.clone().add(out.clone().multiplyScalar(.15)).setY(p.y + .7 * up)];
  const on = (x, z) => new THREE.Vector3(x, roofY(x, z, w, d, h, rh, hip, lift) + .12, z);
  const top = [-rh, -rh / 2, 0, rh / 2, rh].map(x => on(x, 0));
  tube([...curl(on(-rh, 0), new THREE.Vector3(-1, 0, 0)).reverse(), ...top.slice(1, -1), ...curl(on(rh, 0), new THREE.Vector3(1, 0, 0))]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const pts = []; for (let u = 0; u <= 1.0001; u += .125) pts.push(hip ? on(sx * (rh + u * (w / 2 - rh)), sz * u * d / 2) : on(sx * w / 2, sz * u * d / 2));
    const end = pts.at(-1), out = new THREE.Vector3(hip ? sx : 0, 0, sz).normalize();
    tube([...pts.slice(0, -1), ...curl(end, out)]);
  }
  return g;
}

export function buildTemple() {
  const T = new THREE.Group(), parts = [];
  const part = (o, at) => { o.userData.at = at; T.add(o); parts.push(o); return o; };
  const W = 14, D = 9, PH = 1.1, WH = 3.4;   // the hall's footprint, platform height, wall height
  // the courtyard: paving, and a brick wall with a gate in the front (z +12) and flags on its posts
  part(mesh(new THREE.BoxGeometry(28, .12, 26).translate(0, .06, 1), stoneM, { cast: false }), .03);
  const cw = new THREE.Group(), seg = (w, d, x, z) => cw.add(mesh(new THREE.BoxGeometry(w, 2.2, d).translate(x, 1.1, z), brickM), mesh(new THREE.BoxGeometry(w + .35, .3, d + .35).translate(x, 2.35, z), tileM));
  seg(.5, 26, -14, 1); seg(.5, 26, 14, 1); seg(28.5, .5, 0, -12); seg(11.5, .5, -8.5, 14); seg(11.5, .5, 8.5, 14);
  part(cw, .14);
  const gate = new THREE.Group(), flags = [];
  for (const s of [-1, 1]) {
    gate.add(mesh(new THREE.BoxGeometry(.9, 3.4, .9).translate(s * 2.85, 1.7, 14), brickM), mesh(new THREE.ConeGeometry(.75, .7, 4).rotateY(Math.PI / 4).translate(s * 2.85, 3.75, 14), tileM));
    const f = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 3, 5), woodM); pole.position.y = 1.5; f.add(pole);
    const c = document.createElement('canvas'); c.width = 30; c.height = 20; const x = c.getContext('2d');
    ['#d42020', '#f0c020', '#2a60c0', '#2a9a40', '#f0f0f0'].forEach((col, i) => { x.fillStyle = col; x.fillRect(0, i * 4, 30, 4); });   // the festival's five colours
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .95), new THREE.MeshStandardMaterial({ map: t, side: THREE.DoubleSide })); cloth.position.set(.7, 2.5, 0); f.add(cloth); f.userData.cloth = cloth;
    f.position.set(s * 2.85, 3.4, 14); gate.add(f); flags.push(f);
  }
  part(gate, .86);
  // the platform and its front steps
  part(mesh(new THREE.BoxGeometry(W + 3, PH, D + 3).translate(0, PH / 2, 0), stoneM), .06);
  const steps = new THREE.Group();
  for (let i = 0; i < 3; i++) steps.add(mesh(new THREE.BoxGeometry(4, PH * (3 - i) / 3, .55).translate(0, PH * (3 - i) / 6, (D + 3) / 2 + .27 + i * .55), stoneM));
  part(steps, .1);
  // columns round the veranda on stone bases, and the walls behind them
  const cols = new THREE.Group();
  for (const [x, z] of [...[-6, -3.6, -1.2, 1.2, 3.6, 6].map(x => [x, D / 2]), [-6, -D / 2 + .3], [6, -D / 2 + .3], [-6, .5], [6, .5]]) {
    cols.add(mesh(new THREE.CylinderGeometry(.24, .26, WH, 8).translate(x, PH + WH / 2, z), woodM), mesh(new THREE.CylinderGeometry(.36, .4, .22, 8).translate(x, PH + .11, z), stoneM));
  }
  part(cols, .26);
  const walls = new THREE.Group(), FZ = D / 2 - 1.7;   // the wooden front stands back under the eaves
  for (const s of [-1, 1]) walls.add(mesh(new THREE.BoxGeometry(.4, WH, D - 1.6).translate(s * (W / 2 - .9), PH + WH / 2, -.6), brickM));
  walls.add(mesh(new THREE.BoxGeometry(W - 1.4, WH, .4).translate(0, PH + WH / 2, -D / 2 + .3), brickM));
  for (const s of [-1, 1]) {   // barred windows in the side walls
    const win = new THREE.Group(); win.add(new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.1), new THREE.MeshBasicMaterial({ color: '#120a06' })));
    for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.07, 1.1, .07), woodM); b.position.x = -.48 + i * .24; win.add(b); }
    win.position.set(s * (W / 2 - .68), PH + 1.9, -1.2); win.rotation.y = s * Math.PI / 2; walls.add(win);
  }
  part(walls, .36);
  const front = new THREE.Group();   // wooden panels, the middle bay's doors swung open
  for (const x of [-4.6, -2.4, 2.4, 4.6]) front.add(mesh(new THREE.BoxGeometry(2.2, WH - .2, .15).translate(x, PH + (WH - .2) / 2, FZ), panelM));
  for (const s of [-1, 1]) { const d = mesh(new THREE.BoxGeometry(1.1, WH - .2, .1).translate(s * .55, (WH - .2) / 2, 0), panelM); d.position.set(s * 1.2, PH, FZ); d.rotation.y = s * -1.4; front.add(d); }
  part(front, .46);
  // the roofs: a hipped lower roof over everything, a wooden clerestory, and a gabled upper roof
  const r1 = roof(W + 3.4, D + 3.4, 2.6, 3.6, true, 1.1); r1.position.y = PH + WH; part(r1, .56);
  part(mesh(new THREE.BoxGeometry(9.2, 1.1, 4.6).translate(0, PH + WH + 2.2, 0), panelM), .64);
  const r2 = roof(10.6, 6, 2.4, 5.3, false, .9); r2.position.y = PH + WH + 2.7; part(r2, .7);
  const orn = new THREE.Group();   // the flaming pearl at the middle of the top ridge
  orn.add(new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), ridgeM), ...[0, 1, 2, 3, 4].map(i => { const f = new THREE.Mesh(new THREE.ConeGeometry(.1, .5, 4), ridgeM); f.position.set(Math.cos(i * 1.26) * .32, .22 + Math.sin(i * 1.26) * .32, 0); f.rotation.z = -i * 1.26 + Math.PI / 2; return f; }));
  orn.position.y = PH + WH + 2.7 + 2.85; part(orn, .78);
  // inside: two lanterns, a warm lamp, and the statue on the altar — a stone base, a twisting bronze flame, the bronze rider
  const inner = new THREE.Group();
  for (const x of [-2.6, 2.6]) { const l = glow('#ffb060', 1, 1.3); l.position.set(x, PH + 2.8, FZ - .4); inner.add(l); }
  const lamp = new THREE.PointLight('#ffb070', 0, 14, 1.5); lamp.position.set(0, PH + 2.6, FZ - .8); inner.add(lamp);
  part(inner, .5);
  const st = new THREE.Group();
  st.add(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, .7, 8).translate(0, .35, 0), stoneM));
  const fl = new THREE.CylinderGeometry(1, 1, 2.6, 12, 16), fp = fl.attributes.position;
  for (let i = 0; i < fp.count; i++) {   // a six-tongued flame: narrow at the waist, flaring at the top, twisted as it rises
    const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i), u = (y + 1.3) / 2.6, a = Math.atan2(z, x) + u * 2.4;
    const r = (1.05 - .7 * Math.sin(u * Math.PI * .85) + u * u * .55) * (1 + .22 * Math.cos(Math.atan2(z, x) * 6)) * .6;
    fp.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
  }
  fl.computeVertexNormals(); const flame = new THREE.Mesh(fl, bronzeM); flame.position.y = 2; flame.castShadow = true; st.add(flame);
  const rider = makeChar('rider', { blob: false }); rider.frame('rear'); rider.mesh.material.color.set('#c08850'); rider.mesh.material.emissiveIntensity = 0;   // the pixel rider, cast in bronze
  rider.root.scale.setScalar(.95); rider.root.position.y = 3.25; st.add(rider.root);
  st.position.set(0, PH, -1.2); st.scale.setScalar(.6); part(st, .92);
  T.userData = { parts, flags, statue: st, rider, hallLamp: lamp };
  return T;
}
