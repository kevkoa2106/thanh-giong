// Phù Đổng village — one plan, used by every set that shows the village (field.js by day, house.js by night).
// Plan coordinates: Gióng's house at the origin, front facing +z; the village gate in the west hedge at (-24, 4.6),
// opening west onto the paddy. A set places the plan with `at` (plan → world) and `rot` (the same turn, for meshes).
import * as THREE from 'three';
import { glow } from './px.js?v=1797400646';
import { mesh, box } from './kit.js?v=1797400646';
import { thatch, earth, woodM, tree, bamboo, hut } from './common.js?v=1797400646';

export const PLAN = {
  bounds: [-24, 20, -20, 24],                     // the bamboo hedge around the village (x0, x1, z0, z1)
  gate: [-24, 4.6],
  home: { x: 0, z: 0 },                           // Gióng's house (house.js builds it in detail; other sets as a plain hut)
  lanes: [                                        // dirt lanes: [x0, x1, z0, z1]
    [-28, -10, 3.1, 6.1],                         // main lane: village gate → yard gate
    [-13.2, -11.4, -19.5, 23.5],                  // cross lane
    [-12.3, 19.5, -13.55, -11.95],                // back lane
    [9.4, 11, -13.55, 23.5],                      // east lane
  ],
  huts: [                                         // neighbours: [x, z, ry]
    [-15.5, -1.6, .08], [-21, -2.2, -.1], [-15.8, 11, -.06], [-21.4, 10.6, .12],
    [-16, -9, 0], [-21.5, -9.5, .1], [-16, 17.5, .05], [-21.5, 17.5, -.1], [-18.5, -16, 0],
    [-4, -9, 0], [6.5, -10, .15], [-4, -16, .1], [3.5, -16.5, -.05],
    [15, -6, .1], [15, 3, -.1], [15, 11.5, .05], [2, 14.5, 0], [-5, 15.5, .1], [6, 19, -.1],
  ],
  yardGate: [-9.5, 4.5],
  trees: [['areca', -7, -5, .9, 3], ['areca', 7, -4.5, 1, 4], ['banana', -6.5, 6.5, 1, 5], ['banana', 6.2, 3.5, .9, 6], ['banyan', 16, -16.5, 1.3, 2],
    ['areca', -9, -18, 1, 7], ['areca', 17.5, 21, .9, 8], ['banana', -22.5, 21.5, 1, 9], ['areca', -18.5, 1, .8, 10], ['banana', 12.5, -1.5, .9, 11]],
  hay: [-7.5, -3.5],
};

// build the village into `scene`. o: { at(x, z) → [wx, wz], rot, night, ground, home, win (lit windows) }
// Returns the colliders in world space: boxes [x0, x1, z0, z1], circles [x, z, r], huts {x, z, r, obj}, and the bamboo.
export function buildVillagePlan(scene, o = {}) {
  const at = o.at ?? ((x, z) => [x, z]), rot = o.rot ?? 0, V = PLAN;
  const put = (obj, x, z, y = 0) => { const [wx, wz] = at(x, z); obj.position.set(wx, y, wz); obj.rotation.y += rot; scene.add(obj); return obj; };
  const rectW = (x0, x1, z0, z1) => {          // a plan rectangle → world AABB (rot is a multiple of 90°)
    const a = at(x0, z0), b = at(x1, z1);
    return [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])];
  };
  const boxes = [], circles = [], huts = [], bams = [];
  const wd = woodM(), th = thatch(0), dirt = earth('dirt');

  if (o.ground) {   // the village floor over the paddy
    const [x0, x1, z0, z1] = V.bounds, g = mesh(new THREE.BoxGeometry(x1 - x0 + 4, .04, z1 - z0 + 4), earth('mix'));
    put(g, (x0 + x1) / 2, (z0 + z1) / 2, .005);
  }
  for (const [x0, x1, z0, z1] of V.lanes) { const l = mesh(new THREE.BoxGeometry(x1 - x0, .04, z1 - z0), dirt); put(l, (x0 + x1) / 2, (z0 + z1) / 2, .02); }

  // houses (w along the hut's own x, d along its z)
  const list = V.huts.map(([x, z, ry]) => [x, z, ry, 4.6, 3.6]);
  if (o.home) list.push([V.home.x, V.home.z, 0, 8.2, 5.6]);
  list.forEach(([x, z, ry, w, d], i) => {
    const [wx, wz] = at(x, z);
    const g = hut({ x: wx, z: wz, ry: ry + rot, v: i % 2, win: o.win, ...(w > 5 ? { w, d, h: 3, rh: 2.1 } : {}) }); scene.add(g);
    boxes.push(rectW(x - w / 2, x + w / 2, z - d / 2, z + d / 2)); huts.push({ x: wx, z: wz, r: Math.hypot(w, d) / 2, obj: g });
  });

  // the bamboo hedge round the village, open at the gate
  const [x0, x1, z0, z1] = V.bounds, [gx, gz] = V.gate, edge = [];
  for (let x = x0; x <= x1; x += 1.7) edge.push([x, z0], [x, z1]);
  for (let z = z0 + 1.7; z < z1; z += 1.7) { edge.push([x1, z]); if (Math.abs(z - gz) > 4.4) edge.push([x0, z]); }
  edge.forEach(([x, z], i) => {
    const j = Math.sin(i * 2.3) * .5, b = bamboo(...at(x + (z === z0 || z === z1 ? j : 0), z + (z === z0 || z === z1 ? 0 : j)), 1 + (i % 3) * .12, false, i);
    scene.add(b); bams.push(b); circles.push([b.position.x, b.position.z, .9]);   // .9: overlapping, so nobody slips between stems
  });

  // the village gate (cổng làng): brick pillars and wings, a lintel, a tiled roof; lanterns lit at night
  const brick = new THREE.MeshStandardMaterial({ color: '#7a5a44', roughness: .95 }), tile = new THREE.MeshStandardMaterial({ color: '#5e3024', roughness: .8 });
  const G = new THREE.Group();
  for (const dz of [-2.1, 2.1]) {
    const pil = box(1, 3.6, 1, brick); pil.position.set(0, 0, dz); G.add(pil);
    const wing = box(.5, 1.7, 3, brick); wing.position.set(0, 0, dz < 0 ? dz - 2 : dz + 2); G.add(wing);
    boxes.push(rectW(gx - .5, gx + .5, gz + dz - (dz < 0 ? 3.5 : .5), gz + dz + (dz < 0 ? .5 : 3.5)));
    if (o.night) { const lamp = glow('#ffb060', .5, 1.3); lamp.position.set(.7, 2.7, dz); G.add(lamp); }
  }
  const lin = box(1.2, .7, 5.2, brick); lin.position.set(0, 3, 0); G.add(lin);
  for (const s of [-1, 1]) { const r = box(1.6, .16, 6.4, tile); r.rotation.z = s * .55; r.position.set(s * .55, 3.85, 0); G.add(r); }
  if (o.night) { const gl = new THREE.PointLight('#ffa050', 2.5, 9, 2); gl.position.set(1.2, 2.6, 0); G.add(gl); }
  put(G, gx, gz);

  // Gióng's yard: the bamboo yard gate and hedge, palms, banana, a haystack
  const [ygx, ygz] = V.yardGate;
  for (const dz of [-1.1, 1.1]) { put(box(.18, 2.4, .18, wd), ygx, ygz + dz); circles.push([...at(ygx, ygz + dz), .2]); }
  put(box(.2, .2, 2.6, wd), ygx, ygz, 2.4);
  for (let i = 0; i < 16; i++) { const b = bamboo(...at(-10 - (i % 2) * .6, -9 + i * 1.1 + (i > 11 ? 3 : 0)), .8 + (i % 3) * .1, false, i); scene.add(b); bams.push(b); circles.push([b.position.x, b.position.z, .4]); }
  for (const [k, x, z, s, seed] of V.trees) { scene.add(tree(k, ...at(x, z), s, seed)); circles.push([...at(x, z), k === 'banyan' ? 1.6 : k === 'banana' ? .4 : .25]); }
  const hay = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.8, 10), th); hay.castShadow = true; put(hay, ...V.hay, .9); circles.push([...at(...V.hay), 1.05]);

  return { boxes, circles, huts, bams, at };
}
