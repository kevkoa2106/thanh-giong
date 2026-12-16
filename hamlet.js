// The open world's Phù Đổng, grown from a seed instead of drawn: winding dirt lanes, thatched houses facing them,
// bamboo and palms behind the houses, a banyan at the crossroads, ponds, and diked rice paddies round the edge. A lane
// runs to the temple's square (with its pond, as a đình has); the main lane leaves the village where the game's ride
// out begins. Everything is placed in world x/z on the plain; the group passed in sets the height.
import * as THREE from 'three';
import { pasture, wheat } from './farm.js?v=1797402964';
import { pond } from './ponds.js?v=1797402964';
import { mesh } from './kit.js?v=1797402964';
import { hut, tree, bamboo, earth, paddyMat, thatch } from './common.js?v=1797402964';
import { fbm } from './px.js?v=1797402964';
import { mulberry } from './vendor/lib.js?v=1797402964';

export function buildHamlet(G, o) {   // o: { exit: [x, z] where the main lane leaves, centre: [x, z], temple: [x, z], seed }
  const R = mulberry(o.seed ?? 7), r = (a, b) => a + (b - a) * R(), circles = [], huts = [];
  const [ex, ez] = o.exit, [cx, cz] = o.centre, [tx, tz] = o.temple;
  const V = (x, z) => new THREE.Vector3(x, 0, z), jig = (x, z, j = 4) => V(x + r(-j, j), z + r(-j, j));
  // lanes: the main one from the exit through the village and out the far side, a branch to the temple's square,
  // and a loop to the back houses
  const main = [V(ex, ez), jig(ex - 16, ez + 3), jig(cx + 6, cz - 4), jig(cx - 14, cz + 5), jig(cx - 34, cz - 2), jig(cx - 56, cz + 6)];
  const lanes = [main, [main[2], jig(cx + 2, (cz + tz + 14) / 2, 3), V(tx, tz + 26)], [main[3], jig(cx - 20, cz + 22), jig(cx - 4, cz + 34), jig(cx + 14, cz + 26)], [main[4], jig(cx - 44, cz + 22), jig(cx - 30, cz + 44)], [main[1], jig(ex - 14, ez + 22), jig(cx + 20, cz + 40)]]
    .map(p => new THREE.CatmullRomCurve3(p, false, 'centripetal'));
  const pts = lanes.flatMap(c => c.getSpacedPoints(80)), laneD = (x, z) => Math.min(...pts.map(p => Math.hypot(p.x - x, p.z - z)));
  const dirt = earth('dirt');
  for (const c of lanes) {   // a ribbon of packed earth along each lane
    const n = 120, pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, p = c.getPointAt(u), t = c.getTangentAt(u);
      for (const side of [1, -1]) {
        const w = side * (.92 + fbm(p.x * .44, p.z * .44, 5 + side));
        pos.push(p.x - t.z * w, .03, p.z + t.x * w);
      }
      const k = i * 2;
      if (i < n) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); G.add(mesh(g, dirt, { cast: false }));
  }
  // the temple's square: open earth in front of its gate, a banyan for shade, its pond
  const yard = new THREE.Shape([[-12, 13], [11, 13], [12, 7], [6, 3], [4, -4], [6, -9], [-2, -11], [-11, -8], [-14, 1]]
    .map(([x, y]) => new THREE.Vector2(x, y)));
  const sq = mesh(new THREE.ShapeGeometry(yard).rotateX(-Math.PI / 2), dirt, { cast: false }); sq.position.set(tx, .025, tz + 26); G.add(sq);
  const farm = [cx - 49, cz - 28], boxes = pasture(G, ...farm);
  const keepOut = (x, z, m = 0) => Math.abs(x-farm[0]) < 16+m && Math.abs(z-farm[1]) < 14+m
    || Math.abs(x - tx) < 16 + m && z > tz - 14 - m && z < tz + 40 + m   // the temple, its square, the camera's view of it
    || Math.hypot(x - ex, z - ez) < 12 + m || x > ex - 6;                                                // the exit, where the homecoming happens, and the battlefield side
  G.add(tree('banyan', tx - 10, tz + 30, 1.3, 4)); circles.push([tx - 10, tz + 30, 1.8]);
  const pd = pond(6, 3); pd.position.set(tx + 10, .04, tz + 30); G.add(pd);
  // houses along the lanes, facing them, each with something growing behind
  for (const c of lanes) for (const row of [7.2, 16.5]) {   // a row along the lane, and a second row behind it
    const len = c.getLength();
    for (let s = 5 + row * .4, side = 1; s < len - 4; s += r(6.5, 10), side = -side) {
      const u = s / len, p = c.getPointAt(u), t = c.getTangentAt(u), off = row + r(-1, 1.3), x = p.x - t.z * off * side, z = p.z + t.x * off * side;
      if (keepOut(x, z) || laneD(x, z) < 5 || huts.some(h => Math.hypot(h[0] - x, h[1] - z) < 8)) continue;
      const w = r(4, 5.6), d = r(3.2, 4.2), ry = Math.atan2(p.x - x, p.z - z);   // the door side (+z) turned to the lane
      G.add(hut({ x, z, ry, v: R() < .5 ? 0 : 1, w, d })); huts.push([x, z]); circles.push([x, z, Math.max(w, d) / 2 + .2]);
      const bx = x - Math.sin(ry) * (d / 2 + 2.2), bz = z - Math.cos(ry) * (d / 2 + 2.2);   // behind the house
      if (R() < .55) for (let i = 0, n = 3 + (R() * 5 | 0); i < n; i++) { const b = bamboo(bx + r(-2.5, 2.5), bz + r(-1, 1), r(.8, 1.1), false, i + huts.length); G.add(b); circles.push([b.position.x, b.position.z, .4]); }
      else { const k = R() < .5 ? 'areca' : 'banana'; G.add(tree(k, bx, bz, r(.9, 1.2), huts.length)); circles.push([bx, bz, .35]); }
      if (R() < .25) {   // a haystack in the yard
        const hx = x + Math.cos(ry) * (w / 2 + 2), hz = z - Math.sin(ry) * (w / 2 + 2);
        if (laneD(hx, hz) > 2.5) { const hay = new THREE.Mesh(new THREE.ConeGeometry(1, 1.8, 10), thatch(0)); hay.position.set(hx, .9, hz); hay.castShadow = true; G.add(hay); circles.push([hx, hz, 1.05]); }
      }
    }
  }
  G.add(tree('banyan', main[3].x + 3, main[3].z - 4, 1.4, 2)); circles.push([main[3].x + 3, main[3].z - 4, 1.8]);   // the village banyan at the crossroads
  const p2 = pond(7, 5); p2.position.set(cx - 22, .04, cz - 14); G.add(p2);
  // trees scattered along the lanes and round the edges
  for (let i = 0; i < 160; i++) {
    const a = R() * Math.PI * 2, d = r(10, 52), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d * .8;
    if (keepOut(x, z, 2) || laneD(x, z) < 3 || huts.some(h => Math.hypot(h[0] - x, h[1] - z) < 4.5)) continue;
    const k = R() < .15 ? 'banyan' : R() < .55 ? 'areca' : 'banana'; G.add(tree(k, x, z, r(.85, 1.25), i)); circles.push([x, z, k === 'banyan' ? 1.6 : .35]);
  }
  // Strips share dikes and drain into a narrow channel on the village side.
  const pm = paddyMat(), dike = earth('grass'), water = new THREE.MeshStandardMaterial({ color: '#54716a', roughness: .45 });
  for (const [x, z, angle, rows] of [[cx - 67, cz - 86, 0, 5], [cx - 54, cz + 67, Math.PI/2, 4], [cx + 48, cz - 71, -Math.PI/2, 4]]) {
    const fields = new THREE.Group();
    fields.position.set(x, 0, z); fields.rotation.y = angle; G.add(fields);
    const bank = (w, l, bx, bz) => fields.add(mesh(new THREE.BoxGeometry(w, .26, l).translate(bx, .13, bz), dike, { cast: false }));
    const length = rows * 28;
    fields.add(mesh(new THREE.PlaneGeometry(2, length).rotateX(-Math.PI / 2).translate(1, .035, length / 2), water, { cast: false }));
    bank(.6, length, 0, length / 2); bank(.6, length, 2, length / 2);
    let previous = 0;
    for (let j = 0; j < rows; j++) {
      const w = Math.floor(r(30, 40))*2, split = 24 + j%3*4, mid = j * 28 + 14;
      fields.add(mesh(new THREE.PlaneGeometry(w, 28).rotateX(-Math.PI / 2).translate(-w / 2, .03, mid), pm, { cast: false }));
      bank(.6, 28, -w, mid); bank(.5, 28, -split, mid);
      wheat(fields, j%2 ? -w+1 : -split+1, mid-13, (j%2 ? w-split : split)-2, 26);
      const shared = Math.max(previous, w); previous = w;
      bank(shared, .6, -shared / 2, mid - 14);
      if (j === rows - 1) bank(w, .6, -w / 2, mid + 14);
      for (let k = 0; k < 4; k++) fields.add(bamboo(2 + r(.5, 2), mid + r(-2, 2), r(.55, .95), false, k));
    }
  }
  return { circles, boxes, farm, huts, ponds: [pd, p2] };
}
