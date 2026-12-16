// Đền Phù Đổng for the game's last scene: the three-arched brick gate (tam quan) with its upper pavilion, the
// red festival banner and flags, corner pillars and side wings, the hall behind it, and inside the hall a small
// bronze Gióng rearing on his horse above a twisting flame. Every part carries userData.at (0…1): when it
// appears in the scene's timelapse.
import * as THREE from 'three';
import { PX, ramp, texOf, glow, h2 } from './px.js?v=1797390287';
import { mat, mesh } from './kit.js?v=1797390287';
import { makeChar } from './chars.js?v=1797390287';

const brickM = (() => {   // weathered red-brown brick, darker mortar
  const P = new PX(48, 48), B = ramp(['#3e1e16', '#5a2c1e', '#74402a', '#8a5236', '#9c6644'], .4), M = ramp(['#3a3430', '#544c44']);
  P.fill((x, y) => { const row = y >> 3, off = row % 2 ? 6 : 0; return (y % 8 === 7 || (x + off) % 12 === 11) ? M(.5, x, y) : B(.35 + h2(((x + off) / 12) | 0, row, 3) * .45 + (h2(x, y, 9) > .9 ? -.2 : 0), x, y); });
  return mat(P.done());
})();
const plasterM = (() => {   // old yellow-grey plaster, stained
  const P = new PX(48, 48), R = ramp(['#8a7e5e', '#a8996e', '#c2b384', '#d6c898']);
  P.fill((x, y) => R(.45 + (h2(x >> 2, y >> 2, 5) - .5) * .3 - (y > 40 ? .15 : 0), x, y)); return mat(P.done());
})();
const tileM = (() => {   // dark grey roof tiles in rows
  const P = new PX(24, 24), R = ramp(['#1e1c1c', '#2e2a2a', '#433c3a', '#5a524e']);
  P.fill((x, y) => R(y % 6 < 2 ? .2 : .45 + ((x + (y / 6 | 0) * 2) % 4 === 0 ? -.2 : 0), x, y)); return mat(P.done());
})();
const woodM = new THREE.MeshStandardMaterial({ color: '#4a3020', roughness: .9, flatShading: true });
const redM = new THREE.MeshStandardMaterial({ color: '#8a2a1c', roughness: .85, flatShading: true });
const bronzeM = new THREE.MeshStandardMaterial({ color: '#7a5028', metalness: .65, roughness: .38, flatShading: true });
const stoneM = new THREE.MeshStandardMaterial({ color: '#8a8478', roughness: 1, flatShading: true });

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
function roof(w, d) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(w, .3, d), tileM));
  const top = mesh(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4), tileM); top.scale.set(w * .85, 1.1, d * .85); top.position.y = .7; g.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const h = mesh(new THREE.ConeGeometry(.16, .9, 4), tileM); h.position.set(sx * w / 2, .35, sz * d / 2); h.rotation.set(sz * .7, 0, -sx * .7); g.add(h); }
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

export function buildTemple() {
  const T = new THREE.Group(), parts = [];
  const part = (o, at) => { o.userData.at = at; T.add(o); parts.push(o); return o; };
  const D = 2.6, W = 16, H = 6.4;
  part(mesh(new THREE.BoxGeometry(W + 9, .35, D + 3).translate(0, .17, 0), stoneM), .02);                       // the stone step it stands on
  for (const s of [-1, 1]) {
    const wing = archWall(4.4, 4.2, D - .4, [[0, 2, 3]], brickM); wing.position.x = s * (W / 2 + 2.2); part(wing, .12);   // side wings, a small arch each
    const cap = mesh(new THREE.BoxGeometry(4.8, .4, D).translate(0, 4.4, 0), plasterM); cap.position.x = s * (W / 2 + 2.2); part(cap, .3);
    const pil = new THREE.Group();   // the tall corner pillars (trụ biểu) with a lantern head
    pil.add(mesh(new THREE.BoxGeometry(1, 7.6, 1).translate(0, 3.8, 0), brickM), mesh(new THREE.BoxGeometry(1.3, .9, 1.3).translate(0, 8, 0), plasterM), mesh(new THREE.ConeGeometry(.75, .9, 4).rotateY(Math.PI / 4).translate(0, 8.9, 0), tileM));
    pil.position.set(s * (W / 2 + 4.9), 0, .4); part(pil, .2);
  }
  part(archWall(W, H, D, [[0, 3.2, 4.4], [-4.8, 2.6, 3.7], [4.8, 2.6, 3.7]], brickM), .18);   // the gate: three arches, the middle one tallest
  const doors = new THREE.Group();   // old wooden doors in the middle arch, folded open
  for (const s of [-1, 1]) { const d = mesh(new THREE.BoxGeometry(1.5, 3.4, .12).translate(s * .75, 1.7, 0), woodM); d.position.set(s * 1.6, 0, -.4); d.rotation.y = s * -1.3; doors.add(d); }
  part(doors, .34);
  // plaster panels with their characters over the arches, and the couplet boards either side of the middle arch
  const panel = (txt, x, w) => { const p = plaque(w, .9, textTex(w * 12, 11, (c, cw, ch) => { c.fillStyle = '#d8cca0'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#ffffff'; c.fillRect(2, 1, cw - 4, ch - 2); c.fillStyle = '#1a2a5a'; c.font = 'bold 9px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, cw / 2, ch / 2 + 1); })); p.position.set(x, 4.95, D / 2 + .02); return p; };
  part(panel('之 有', -4.8, 2.6), .42); part(panel('神 上 天', 0, 3.6), .42); part(panel('之 宜', 4.8, 2.6), .42);
  for (const s of [-1, 1]) { const p = plaque(.45, 3, textTex(6, 40, (c, cw, ch) => { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#1a1a1a'; for (let i = 0; i < 8; i++) c.fillRect(2, 3 + i * 4.6, 2, 3); })); p.position.set(s * 2.25, 2.2, D / 2 + .02); part(p, .46); }
  // the festival banner across the top
  const banner = plaque(9.4, 1, textTex(188, 20, (c, cw, ch) => {
    c.fillStyle = '#c4141a'; c.fillRect(0, 0, cw, ch); c.strokeStyle = '#f0c040'; c.strokeRect(1.5, 1.5, cw - 3, ch - 3);
    c.fillStyle = '#ffe680'; c.font = 'bold 10px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HỘI GIÓNG – ĐỀN PHÙ ĐỔNG', cw / 2, ch / 2 + 1);
  }));
  banner.position.set(0, H - .45, D / 2 + .06); part(banner, .78);   // on the brick, just under the cornice
  part(mesh(new THREE.BoxGeometry(W + .6, .5, D + .5).translate(0, H + .25, 0), plasterM), .5);   // the cornice
  // the upper pavilion: lattice windows either side of an arch, under two tiers of roof
  const pav = new THREE.Group();
  pav.add(archWall(7.2, 2.8, D - .6, [[0, 1.4, 2.1]], plasterM));
  for (const s of [-1, 1]) { const w = plaque(1.4, 1.1, textTex(14, 11, (c, cw, ch) => { c.fillStyle = '#3a1810'; c.fillRect(0, 0, cw, ch); c.fillStyle = '#b4502c'; for (let y = 1; y < ch; y += 3) for (let x = 1; x < cw; x += 3) c.fillRect(x, y, 2, 2); })); w.position.set(s * 2.4, 1.5, (D - .6) / 2 + .02); pav.add(w); }
  pav.position.y = H + .5; part(pav, .56);
  const r1 = roof(9.4, D + 1.6); r1.position.y = H + 3.3; part(r1, .64);
  const r2 = roof(6.2, D + .6); r2.scale.setScalar(.8); r2.position.y = H + 4.7; part(r2, .7);
  part(mesh(new THREE.BoxGeometry(5.6, 1.4, D - .8).translate(0, H + 3.9, 0), plasterM), .67);   // the drum between the two roofs
  // flags: the national flag on top, festival five-colour flags at the corners
  const five = ['#d42020', '#f0c020', '#2a60c0', '#2a9a40', '#f0f0f0'], flags = [flag(['#da251d'], true), flag(five), flag(five), flag(five), flag(five)];
  flags[0].position.set(0, H + 5.9, 0); flags[1].position.set(-3.2, H + .5, D / 2 - .2); flags[2].position.set(3.2, H + .5, D / 2 - .2); flags[3].position.set(-W / 2 + .4, H + .5, 0); flags[4].position.set(W / 2 - .4, H + .5, 0);
  flags.forEach(f => part(f, .86));
  // brick walls round the courtyard: back from the side wings, and across behind the hall, with a plaster coping
  const XW = W / 2 + 4.3, ZB = -16.5, walls = new THREE.Group();
  for (const [w, d, x, z] of [[.6, -ZB - D / 2, -XW, (ZB - D / 2) / 2], [.6, -ZB - D / 2, XW, (ZB - D / 2) / 2], [XW * 2 + .6, .6, 0, ZB]]) {
    walls.add(mesh(new THREE.BoxGeometry(w, 3.2, d).translate(x, 1.6, z), brickM), mesh(new THREE.BoxGeometry(w + .3, .3, d + .3).translate(x, 3.35, z), plasterM));
  }
  part(walls, .25);
  // the hall behind the gate, open at the front so its statue shows through the middle arch
  const hall = new THREE.Group(), HZ = -11;
  hall.add(mesh(new THREE.BoxGeometry(12, .5, 8).translate(0, .25, 0), stoneM));
  for (const [w, x, z, d] of [[12, 0, -3.9, .3], [.3, -5.85, 0, 8], [.3, 5.85, 0, 8]]) hall.add(mesh(new THREE.BoxGeometry(w, 4, d).translate(x, 2.5, z), redM));
  for (const x of [-5.85, -2, 2, 5.85]) hall.add(mesh(new THREE.CylinderGeometry(.22, .22, 4, 8).translate(x, 2.5, 3.85), redM));   // red columns along the open front
  const hr = roof(13.4, 9.6); hr.position.y = 4.6; hall.add(hr);
  for (const x of [-3, 3]) { const l = glow('#ffb060', 1.1, 1.3); l.position.set(x, 3.2, 3.6); hall.add(l); }
  const lamp = new THREE.PointLight('#ffb070', 0, 16, 1.5); lamp.position.set(0, 3.4, 1); hall.add(lamp);
  hall.position.z = HZ; part(hall, .35);
  // the statue: a stone base, a bronze flame twisting up, and Gióng rearing on his horse in bronze
  const st = new THREE.Group();
  st.add(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.7, .7, 8).translate(0, .85, 0), stoneM));
  const fl = new THREE.CylinderGeometry(1, 1, 2.6, 12, 16), fp = fl.attributes.position;
  for (let i = 0; i < fp.count; i++) {   // a six-tongued flame: narrow at the waist, flaring at the top, twisted as it rises
    const x = fp.getX(i), y = fp.getY(i), z = fp.getZ(i), u = (y + 1.3) / 2.6, a = Math.atan2(z, x) + u * 2.4;
    const r = (1.05 - .7 * Math.sin(u * Math.PI * .85) + u * u * .55) * (1 + .22 * Math.cos(Math.atan2(z, x) * 6)) * .6;
    fp.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
  }
  fl.computeVertexNormals(); const flame = new THREE.Mesh(fl, bronzeM); flame.position.y = 2.5; flame.castShadow = true; st.add(flame);
  const rider = makeChar('rider', { blob: false }); rider.frame('rear'); rider.mesh.material.color.set('#c08850');   // the pixel rider, cast in bronze
  rider.root.scale.setScalar(.95); rider.root.position.y = 3.75; st.add(rider.root);
  st.position.set(0, .5, HZ + .5); st.scale.setScalar(.6); part(st, .92);   // small enough to stand under the hall's roof
  T.userData = { parts, flags, statue: st, rider, hallLamp: lamp };
  return T;
}
