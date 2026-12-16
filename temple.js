// Gióng's temple for the game's last scene, a village đình: a stone platform with steps, dark wooden columns round a
// veranda, a panelled wooden front with its middle doors open, brick side and back walls with barred windows, and a
// two-tier terracotta roof whose eaves sweep up at the corners under grey ridges that curl at their ends. It stands in
// a paved courtyard behind a brick wall with a gate. Inside, a small bronze Gióng rears on his horse above a twisting
// flame. Every part carries userData.at (0…1): when it appears in the scene's timelapse. The front faces +z.
import * as THREE from 'three';
import { PX, ramp, glow, h2, texOf } from './px.js?v=1797392241';
import { mat, mesh } from './kit.js?v=1797392241';
import { makeChar } from './chars.js?v=1797392241';

const pxMat = (n, f, o = {}) => { const P = new PX(n, n); P.fill(f); const m = mat(P.done()); if (o.side) m.side = o.side; return m; };
// brick: one warm red family with a few darker and lighter bricks, warm grey mortar, and each brick shaded as pixel
// art is: a lit top edge, a shadowed bottom edge, a brighter first column
const BRICKS = ['#9c4a33', '#a85338', '#93452f', '#b25d3e', '#a04e36'].map(c => new THREE.Color(c)), DARK = new THREE.Color('#73372a'), LIGHT = new THREE.Color('#c06f4c'), SOOT = new THREE.Color('#6a4a40');
const brickM = pxMat(48, (x, y) => {
  const row = y >> 2, off = row % 2 ? 4 : 0, bx = ((x + off) / 8) | 0, ry = y % 4, rx = (x + off) % 8;
  if (ry === 3 || rx === 7) { const m = 140 + h2(x, y, 3) * 14 | 0; return [m + 9, m, m - 10]; }   // mortar
  const k = h2(bx, row, 11), c = k < .1 ? DARK : k > .92 ? LIGHT : k > .88 ? SOOT : BRICKS[(k * 9973 | 0) % BRICKS.length];
  const sh = (ry === 0 ? 1.12 : ry === 2 ? .82 : 1) * (rx === 0 ? 1.06 : 1) * (.96 + h2(x, y, 7) * .08);
  return [Math.min(255, c.r * 255 * sh) | 0, Math.min(255, c.g * 255 * sh) | 0, Math.min(255, c.b * 255 * sh) | 0];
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

// —— the gate and courtyard walls (Đền Phù Đổng's three-arched gate) ——
const plasterM = (() => {   // old yellow-grey plaster, stained
  const P = new PX(48, 48), R = ramp(['#8a7e5e', '#a8996e', '#c2b384', '#d6c898']);
  P.fill((x, y) => R(.45 + (h2(x >> 2, y >> 2, 5) - .5) * .3 - (y > 40 ? .15 : 0), x, y)); return mat(P.done());
})();
const greyTileM = (() => {   // the gate's dark grey roof tiles in rows
  const P = new PX(24, 24), R = ramp(['#1e1c1c', '#2e2a2a', '#433c3a', '#5a524e']);
  P.fill((x, y) => R(y % 6 < 2 ? .2 : .45 + ((x + (y / 6 | 0) * 2) % 4 === 0 ? -.2 : 0), x, y)); return mat(P.done());
})();
function textTex(w, h, draw) {   // a small canvas drawn at pixel-art resolution
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); return texOf(c);
}
const plaque = (w, h, tex) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .9 }));
// a wall with arched openings: a shape with holes, extruded `d` deep and centred on z = 0
function archWall(w, h, d, arches, m) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  for (const [x, aw, ah] of arches) {
    const r = aw / 2, hole = new THREE.Path(); hole.moveTo(x - r, 0); hole.lineTo(x - r, ah - r); hole.absarc(x, ah - r, r, Math.PI, 0, true); hole.lineTo(x + r, 0); hole.closePath(); s.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -d / 2); return mesh(g, m);
}
// a tiled hip roof with upturned corners: an eave slab, a ridge pyramid, a horn at each corner, dragons on the ridge
function gateRoof(w, d) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, .3, d), greyTileM));
  const top = mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4), greyTileM); top.scale.set(w * .85, 1.1, d * .85); top.position.y = .7; g.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const h = mesh(new THREE.ConeGeometry(.16, .9, 4), greyTileM); h.position.set(sx * w / 2, .35, sz * d / 2); h.rotation.set(sz * .7, 0, -sx * .7); g.add(h); }
  for (const sx of [-1, 1]) { const dr = mesh(new THREE.BoxGeometry(.25, .55, .25), plasterM); dr.position.set(sx * w * .3, 1.1, 0); g.add(dr); }
  return g;
}
function flag(colors, star) {   // a pole and a cloth: horizontal bands, or the red flag with its yellow star
  const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 3.4, 5), woodM); pole.position.y = 1.7; g.add(pole);
  const tex = textTex(30, 20, (c, w, h) => {
    colors.forEach((col, i) => { c.fillStyle = col; c.fillRect(0, i * h / colors.length, w, h / colors.length + 1); });
    if (star) { c.fillStyle = '#ffde00'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.6 : 6.5; c.lineTo(15 + Math.cos(a) * r, 10 + Math.sin(a) * r); } c.fill(); }
  });
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: .9 }));
  cloth.position.set(.75, 2.9, 0); g.add(cloth); g.userData.cloth = cloth; return g;
}

// —— the đình ——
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
  // the courtyard's paving, inside the gate (z 14) and walls (x ±12.3, back to z -13)
  part(mesh(new THREE.BoxGeometry(25, .12, 27).translate(0, .06, .5), stoneM, { cast: false }), .03);
  const S = new THREE.Group(); S.position.z = 14; T.add(S);   // the old gate and walls, in front of the đình
  const sp = (o, at) => { o.userData.at = at; S.add(o); parts.push(o); return o; };
  { const D = 2.6, W = 16, H = 6.4;
  sp(mesh(new THREE.BoxGeometry(W + 9, .35, D + 3).translate(0, .17, 0), stoneM), .02);                       // the stone step it stands on
  for (const s of [-1, 1]) {
    const wing = archWall(4.4, 4.2, D - .4, [[0, 2, 3]], brickM); wing.position.x = s * (W / 2 + 2.2); sp(wing, .12);   // side wings, a small arch each
    const cap = mesh(new THREE.BoxGeometry(4.8, .4, D).translate(0, 4.4, 0), plasterM); cap.position.x = s * (W / 2 + 2.2); sp(cap, .3);
    const pil = new THREE.Group();   // the tall corner pillars (trụ biểu) with a lantern head
    pil.add(mesh(new THREE.BoxGeometry(1, 7.6, 1).translate(0, 3.8, 0), brickM), mesh(new THREE.BoxGeometry(1.3, .9, 1.3).translate(0, 8, 0), plasterM), mesh(new THREE.ConeGeometry(.75, .9, 4).rotateY(Math.PI / 4).translate(0, 8.9, 0), tileM));
    pil.position.set(s * (W / 2 + 4.9), 0, .4); sp(pil, .2);
  }
  sp(archWall(W, H, D, [[0, 3.2, 4.4], [-4.8, 2.6, 3.7], [4.8, 2.6, 3.7]], brickM), .18);   // the gate: three arches, the middle one tallest
  const doors = new THREE.Group();   // old wooden doors in the middle arch, folded open
  for (const s of [-1, 1]) { const d = mesh(new THREE.BoxGeometry(1.5, 3.4, .12).translate(s * .75, 1.7, 0), woodM); d.position.set(s * 1.6, 0, -.4); d.rotation.y = s * -1.3; doors.add(d); }
  sp(doors, .34);
  // plaster panels with their characters over the arches, and the couplet boards either side of the middle arch
  const panel = (txt, x, w) => { const p = plaque(w, .9, textTex(w * 12, 11, (c, cw, ch) => { c.fillStyle = '#d8cca0'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#ffffff'; c.fillRect(2, 1, cw - 4, ch - 2); c.fillStyle = '#1a2a5a'; c.font = 'bold 9px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, cw / 2, ch / 2 + 1); })); p.position.set(x, 4.95, D / 2 + .02); return p; };
  sp(panel('之 有', -4.8, 2.6), .42); sp(panel('神 上 天', 0, 3.6), .42); sp(panel('之 宜', 4.8, 2.6), .42);
  for (const s of [-1, 1]) { const p = plaque(.45, 3, textTex(6, 40, (c, cw, ch) => { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#1a1a1a'; for (let i = 0; i < 8; i++) c.fillRect(2, 3 + i * 4.6, 2, 3); })); p.position.set(s * 2.25, 2.2, D / 2 + .02); sp(p, .46); }
  // the festival banner across the top
  const banner = plaque(9.4, 1, textTex(188, 20, (c, cw, ch) => {
    c.fillStyle = '#c4141a'; c.fillRect(0, 0, cw, ch); c.strokeStyle = '#f0c040'; c.strokeRect(1.5, 1.5, cw - 3, ch - 3);
    c.fillStyle = '#ffe680'; c.font = 'bold 10px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HỘI GIÓNG – ĐỀN PHÙ ĐỔNG', cw / 2, ch / 2 + 1);
  }));
  banner.position.set(0, H - .45, D / 2 + .06); sp(banner, .78);   // on the brick, just under the cornice
  sp(mesh(new THREE.BoxGeometry(W + .6, .5, D + .5).translate(0, H + .25, 0), plasterM), .5);   // the cornice
  // the upper pavilion: lattice windows either side of an arch, under two tiers of roof
  const pav = new THREE.Group();
  pav.add(archWall(7.2, 2.8, D - .6, [[0, 1.4, 2.1]], plasterM));
  for (const s of [-1, 1]) { const w = plaque(1.4, 1.1, textTex(14, 11, (c, cw, ch) => { c.fillStyle = '#3a1810'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#b4502c'; for (let y = 1; y < ch; y += 3) for (let x = 1; x < cw; x += 3) c.fillRect(x, y, 2, 2); })); w.position.set(s * 2.4, 1.5, (D - .6) / 2 + .02); pav.add(w); }
  pav.position.y = H + .5; sp(pav, .56);
  const r1 = gateRoof(9.4, D + 1.6); r1.position.y = H + 3.3; sp(r1, .64);
  const r2 = gateRoof(6.2, D + .6); r2.scale.setScalar(.8); r2.position.y = H + 4.7; sp(r2, .7);
  sp(mesh(new THREE.BoxGeometry(5.6, 1.4, D - .8).translate(0, H + 3.9, 0), plasterM), .67);   // the drum between the two roofs
  // flags: the national flag on top, festival five-colour flags at the corners
  var five = ['#d42020', '#f0c020', '#2a60c0', '#2a9a40', '#f0f0f0'], flags = [flag(['#da251d'], true), flag(five), flag(five), flag(five), flag(five)];
  flags[0].position.set(0, H + 5.9, 0); flags[1].position.set(-3.2, H + .5, D / 2 - .2); flags[2].position.set(3.2, H + .5, D / 2 - .2); flags[3].position.set(-W / 2 + .4, H + .5, 0); flags[4].position.set(W / 2 - .4, H + .5, 0);
  flags.forEach(f => sp(f, .86));
  // brick walls round the courtyard: back from the side wings, and across behind the hall, with a plaster coping
  const XW = W / 2 + 4.3, ZB = -27, walls = new THREE.Group();
  for (const [w, d, x, z] of [[.6, -ZB - D / 2, -XW, (ZB - D / 2) / 2], [.6, -ZB - D / 2, XW, (ZB - D / 2) / 2], [XW * 2 + .6, .6, 0, ZB]]) {
    walls.add(mesh(new THREE.BoxGeometry(w, 3.2, d).translate(x, 1.6, z), brickM), mesh(new THREE.BoxGeometry(w + .3, .3, d + .3).translate(x, 3.35, z), plasterM));
  }
  sp(walls, .25);
  }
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
