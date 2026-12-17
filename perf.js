// Speed without changing a pixel: draw many identical billboards in one call, split a huge grid mesh into tiles the
// camera can cull, and a performance overlay (Shift+5).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// A row-ordered grid (seg×seg quads, 6 vertices each, non-indexed) → tiles over one reordered copy of its buffers.
// The vertices are the same; only their order changes, so each tile is a contiguous draw range with its own bounds.
export function tileGrid(mesh, edges) {
  const g = mesh.geometry, seg = edges.at(-1), n = edges.length - 1, names = Object.keys(g.attributes), out = {};
  for (const k of names) { const a = g.attributes[k]; out[k] = new THREE.BufferAttribute(new a.array.constructor(a.array.length), a.itemSize, a.normalized); }
  const ranges = []; let o = 0;
  for (let cy = 0; cy < n; cy++) for (let cx = 0; cx < n; cx++) {
    const start = o;
    const count = (edges[cx + 1] - edges[cx]) * 6;
    for (let y = edges[cy]; y < edges[cy + 1]; y++, o += count) {
      const q = (y * seg + edges[cx]) * 6;
      for (const k of names) { const s = g.attributes[k].itemSize; out[k].array.set(g.attributes[k].array.subarray(q * s, (q + count) * s), o * s); }
    }
    ranges.push([start, o - start]);
  }
  console.assert(o === g.attributes.position.count, 'tileGrid: every vertex placed once');
  const box = new THREE.Box3(), v = new THREE.Vector3(), P = out.position;
  return ranges.map(([start, count]) => {
    const t = new THREE.BufferGeometry(); for (const k of names) t.setAttribute(k, out[k]);
    t.setDrawRange(start, count); box.makeEmpty();
    for (let i = start; i < start + count; i++) box.expandByPoint(v.fromBufferAttribute(P, i));
    t.boundingBox = box.clone(); t.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(t, mesh.material); m.castShadow = mesh.castShadow; m.receiveShadow = mesh.receiveShadow; m.renderOrder = mesh.renderOrder;
    m.position.copy(mesh.position); m.quaternion.copy(mesh.quaternion); m.scale.copy(mesh.scale); return m;
  });
}

// Billboards (userData.face) that share a look become one InstancedMesh. Each original stays in the scene, so game
// logic, visibility switches and camera-facing keep working on it; its own material is hidden, and the batch copies its
// transform every render. A batch lives in the top-level group its billboards belong to, so it goes wherever that group
// is moved (the game moves the village between scenes). Characters (userData.char) are left alone: every copy shows its
// own animation frame.
export const ALL = [], hooked = new WeakSet(), inv = new THREE.Matrix4(), m = new THREE.Matrix4(), s = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
const topOf = o => { while (o.parent && !o.parent.isScene) o = o.parent; return o; };
const rootOf = o => { while (o.parent) o = o.parent; return o; };
const shown = (o, top) => { for (let p = o; p && p !== top; p = p.parent) if (!p.visible) return false; return true; };
function hook(scene) {   // runs at the start of every render of this scene, after the renderer has updated world matrices
  if (hooked.has(scene)) return; hooked.add(scene);
  const prev = scene.onBeforeRender; let lights = [], seen = 0;
  scene.onBeforeRender = function (...a) {
    prev.apply(this, a);
    // a shadow-casting light that is off lights nothing, so its shadow map needn't be redrawn (a point light's is six
    // renders of every caster in reach); it is redrawn the moment the light comes on
    if (seen++ % 60 === 0) { lights = []; scene.traverse(o => { if (o.isLight && o.castShadow) lights.push(o); }); }
    for (const l of lights) { const on = l.intensity > 0 && l.visible; if (on && !l.shadow.autoUpdate) l.shadow.needsUpdate = true; l.shadow.autoUpdate = on; }
    for (const b of ALL) {
      if (!b.on || rootOf(b.im) !== scene) continue;
      inv.copy(b.top.matrixWorld).invert();
      for (let i = 0; i < b.list.length; i++) { const [o, sx, sy] = b.list[i]; b.im.setMatrixAt(i, shown(o, b.top) ? m.multiplyMatrices(inv, o.matrixWorld).multiply(s.makeScale(sx, sy, 1)) : zero); }
      b.im.instanceMatrix.needsUpdate = true;
    }
  };
}
// Billboard pictures that sample alike (pixel canvases, no mipmaps, clamped) packed into one texture, so trees with
// different pictures can share a draw. Each picture is copied texel for texel with its edge texels repeated around it
// (what clamping would read), and each instance reads its own rectangle.
const atlasable = o => { const t = o.material.map;
  return t?.image instanceof HTMLCanvasElement && !o.material.emissiveMap && t.magFilter === THREE.NearestFilter && t.minFilter === THREE.LinearFilter && !t.generateMipmaps && t.flipY
    && t.wrapS === THREE.ClampToEdgeWrapping && t.wrapT === THREE.ClampToEdgeWrapping && !t.rotation && !t.offset.x && !t.offset.y && t.repeat.x === 1 && t.repeat.y === 1
    && [o.customDepthMaterial, o.customDistanceMaterial].every(d => !d || d.map === t); };
function buildAtlas(maps) {
  if (!maps.size) return null;
  const W = 2048, PAD = 4, rect = new Map(); let X = PAD, Y = PAD, row = 0;
  const list = [...maps].sort((a, b) => b.image.height - a.image.height), at = [];
  for (const t of list) { const { width: w, height: h } = t.image;
    if (X + w + PAD > W) { X = PAD; Y += row + 2 * PAD; row = 0; }
    at.push([t, X, Y]); X += w + 2 * PAD; row = Math.max(row, h); }
  const H = THREE.MathUtils.ceilPowerOfTwo(Y + row + PAD); if (H > 4096) return null;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  for (const [t, X, Y] of at) { const im = t.image, w = im.width, h = im.height;
    for (const [sx, sy, sw, sh, dx, dy, dw, dh] of [[0, 0, w, 1, X, Y - PAD, w, PAD], [0, h - 1, w, 1, X, Y + h, w, PAD], [0, 0, 1, h, X - PAD, Y, PAD, h], [w - 1, 0, 1, h, X + w, Y, PAD, h],
      [0, 0, 1, 1, X - PAD, Y - PAD, PAD, PAD], [w - 1, 0, 1, 1, X + w, Y - PAD, PAD, PAD], [0, h - 1, 1, 1, X - PAD, Y + h, PAD, PAD], [w - 1, h - 1, 1, 1, X + w, Y + h, PAD, PAD]])
      x.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh);
    x.drawImage(im, X, Y); rect.set(t, [X / W, 1 - (Y + h) / H, w / W, h / H]); }
  const t0 = list[0], tex = new THREE.CanvasTexture(c);
  for (const k of ['magFilter', 'minFilter', 'generateMipmaps', 'colorSpace', 'anisotropy', 'premultiplyAlpha', 'flipY']) tex[k] = t0[k];
  return { tex, rect };
}
const atlasUV = mt => { mt.customProgramCacheKey = () => 'atlasUV';   // the instance's rectangle: vMapUv = corner + uv × size
  mt.onBeforeCompile = sh => { sh.vertexShader = 'attribute vec4 uvRect;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv = uvRect.xy + vMapUv * uvRect.zw;\n#endif'); }; return mt; };

export function batchBillboards(scene, scenes = [scene]) {   // scenes: every scene its groups may be moved into
  scenes.forEach(hook);
  const groups = new Map();
  scene.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.userData.face || o.geometry.type !== 'PlaneGeometry' || Array.isArray(o.material) || o.material.visible === false) return;
    if (Object.keys(o.userData).some(k => k !== 'face')) return;   // the code keeps something on it (the thicket swaps its material): leave it whole
    for (let p = o; p; p = p.parent) if (p.userData.char || p.userData.noBatch) return;   // noBatch: things the game fades (a batch can't)
    const mt = o.material, top = topOf(o), wp = top.worldToLocal(o.getWorldPosition(new THREE.Vector3())); o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y, at = atlasable(o);
    const key = [top.uuid, Math.floor(wp.x / 48), Math.floor(wp.z / 48), mt.type, at ? 'atlas:' + [mt.map.colorSpace, mt.map.anisotropy, mt.map.premultiplyAlpha] : mt.map?.uuid, mt.emissiveMap?.uuid, mt.color?.getHex(), mt.emissive?.getHex(), mt.emissiveIntensity, mt.alphaTest, mt.side, mt.transparent, mt.opacity, mt.fog,   // one batch per texture, look and 48 m cell (so the camera can skip the cells it can't see)
      o.castShadow, o.receiveShadow, o.renderOrder, (b.min.x / w).toFixed(4), (b.min.y / h).toFixed(4), b.min.z, b.max.z].join('|');
    let gr = groups.get(key); if (!gr) groups.set(key, gr = { list: [], w, h, top, at });
    gr.list.push([o, w / gr.w, h / gr.h, wp, Math.hypot(w, h) * o.getWorldScale(new THREE.Vector3()).x]);   // its size relative to the batch's geometry; where it stands, how far it reaches
  });
  const mine = [], used = [...groups.values()].filter(g => g.list.length > 1 && g.top !== g.list[0][0]);
  const AT = buildAtlas(new Set(used.filter(g => g.at).flatMap(g => g.list.map(([o]) => o.material.map))));
  for (const { list, top, at } of used) {
    if (at && !AT) continue;   // shortcut: atlas over 4096 px tall → those billboards draw alone; split the atlas if a scene ever gets there
    const [o0] = list[0], geo = at ? o0.geometry.clone() : o0.geometry, mat = o0.material.clone();
    let depth = o0.customDepthMaterial, dist = o0.customDistanceMaterial;
    if (at) {
      geo.setAttribute('uvRect', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(([o]) => AT.rect.get(o.material.map))), 4));
      mat.map = AT.tex; atlasUV(mat);
      if (depth) { depth = depth.clone(); depth.map = AT.tex; atlasUV(depth); }
      if (dist) { dist = dist.clone(); dist.map = AT.tex; atlasUV(dist); }
    }
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const sphere = new THREE.Box3().setFromPoints(list.map(e => e[3])).getBoundingSphere(new THREE.Sphere()); sphere.radius += Math.max(...list.map(e => e[4]));
    im.boundingSphere = sphere;   // billboards only turn in place, so where the batch is never changes
    Object.assign(im, { castShadow: o0.castShadow, receiveShadow: o0.receiveShadow, renderOrder: o0.renderOrder,
      customDepthMaterial: depth, customDistanceMaterial: dist });
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.name = 'billboard batch';
    for (const [o] of list) { o.material = o.material.clone(); o.material.visible = false; }   // its own copy: a material shared with something unbatched must stay visible there
    top.add(im); const b = { im, list, top, on: true }; ALL.push(b); mine.push(b);
  }
  return {
    count: mine.reduce((n, b) => n + b.list.length, 0), draws: mine.length,
    set(on) { for (const b of mine) { b.on = on; b.im.visible = on; for (const [o] of b.list) o.material.visible = !on; } },   // for side-by-side checks
  };
}

// Static meshes under `group` that share a material (and shadow flags) merged into one mesh each, their transforms
// baked into the vertices (texture coordinates are kept as they are, so they look the same). Left alone: billboards,
// characters, instanced or skinned meshes, and anything named or carrying userData (the code may still reach for it).
export function mergeStatic(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), bins = new Map(), m = new THREE.Matrix4();
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.face || o.name || Object.keys(o.userData).length || Array.isArray(o.material) || o.material.transparent) return;
    for (let p = o; p && p !== group; p = p.parent) if (p.userData.char || p.name || !p.visible) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld));
    const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, Object.keys(g.attributes).sort().join()].join('|');
    let b = bins.get(key); if (!b) bins.set(key, b = { mat: o.material, o, geos: [], src: [] });
    b.geos.push(g); b.src.push(o);
  });
  let before = 0, after = 0;
  for (const b of bins.values()) {
    if (b.geos.length < 2) continue;
    for (const k of Object.keys(b.geos[0].morphAttributes)) delete b.geos[0].morphAttributes[k];
    const merged = mergeGeometries(b.geos); if (!merged) continue;
    const me = new THREE.Mesh(merged, b.mat); Object.assign(me, { castShadow: b.o.castShadow, receiveShadow: b.o.receiveShadow, renderOrder: b.o.renderOrder });
    me.name = 'merged static'; group.add(me);
    for (const o of b.src) o.visible = false;   // hidden rather than removed: never drawn, never uploaded
    b.me = me; before += b.src.length; after++;
  }
  const done = [...bins.values()].filter(b => b.me);
  return { before, after, set(on) { for (const b of done) { b.me.visible = on; for (const o of b.src) o.visible = !on; } } };   // set: for side-by-side checks
}

// Shift+5: frames per second, 1% lows, frame time, draw calls and triangles per frame, and the round trip to the
// site the game is served from (ping) with the share of those requests lost. It is a single-player game, so that is
// the only network there is.
export function perfOverlay(renderer) {
  const el = document.createElement('div');
  Object.assign(el.style, { position: 'fixed', left: '8px', top: '8px', zIndex: 99999, padding: '8px 10px', font: '12px/1.45 ui-monospace, Menlo, monospace',
    color: '#e8f0e0', background: 'rgba(8,10,12,.78)', border: '1px solid rgba(255,255,255,.15)', borderRadius: '6px', whiteSpace: 'pre', pointerEvents: 'none', display: 'none', alignItems: 'flex-start' });
  const txt = document.createElement('div'), G = document.createElement('canvas'), gx = G.getContext('2d');
  G.width = 240; G.height = 120; Object.assign(G.style, { width: '120px', height: '60px', alignSelf: 'center' });   // frame time graph: the last 120 frames, 2× for sharp lines
  el.style.gap = '10px'; el.append(txt, G); document.body.appendChild(el);
  const graph = () => {   // bars up to 50 ms; lines at 16.7 ms (60 fps) and 33.3 ms (30 fps)
    const n = 120, w = G.width / n, y = ms => G.height - Math.min(ms, 50) / 50 * G.height, t = times.slice(-n);
    gx.clearRect(0, 0, G.width, G.height); gx.fillStyle = 'rgba(255,255,255,.06)'; gx.fillRect(0, 0, G.width, G.height);
    t.forEach((ms, i) => { gx.fillStyle = ms > 33.4 ? '#e8684a' : ms > 16.8 ? '#e8c34a' : '#7fd17a'; const top = y(ms); gx.fillRect((n - t.length + i) * w, top, Math.max(1, w - .5), G.height - top); });
    gx.strokeStyle = 'rgba(255,255,255,.35)'; gx.lineWidth = 1; gx.setLineDash([4, 4]);
    for (const ms of [16.7, 33.3]) { gx.beginPath(); gx.moveTo(0, y(ms) + .5); gx.lineTo(G.width, y(ms) + .5); gx.stroke(); }
    gx.setLineDash([]); gx.fillStyle = 'rgba(232,240,224,.7)'; gx.font = '18px ui-monospace, Menlo, monospace'; gx.fillText('16.7', 4, y(16.7) - 4); gx.fillText('33.3', 4, y(33.3) - 4);
  };
  const times = [], pings = []; let on = false, last = 0, shown = 0, calls = 0, tris = 0, pingT = 0;
  renderer.info.autoReset = false;   // count every pass of a frame (shadows, reflection, post) together
  addEventListener('keydown', e => { if (e.code === 'Digit5' && e.shiftKey) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { on = !on; el.style.display = on ? 'flex' : 'none'; } } }, true);   // never reloads the page
  async function ping() {
    const t0 = performance.now();
    try { const r = await fetch(location.href.split('#')[0], { method: 'HEAD', cache: 'no-store' }); pings.push(r.ok ? performance.now() - t0 : -1); }
    catch { pings.push(-1); }
    if (pings.length > 30) pings.shift();
  }
  return {
    get on() { return on; },
    begin() { renderer.info.reset(); },
    end(now) {
      if (last) { times.push(now - last); if (times.length > 600) times.shift(); }
      last = now; calls = renderer.info.render.calls; tris = renderer.info.render.triangles;
      if (!on) return;
      if (now - pingT > 2000) { pingT = now; ping(); }
      graph();
      if (now - shown < 250) return; shown = now;
      const recent = times.slice(-60), avg = recent.reduce((a, b) => a + b, 0) / Math.max(1, recent.length);
      const sorted = [...times].sort((a, b) => b - a), worst = sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 100)));
      const low = 1000 / (worst.reduce((a, b) => a + b, 0) / worst.length);
      const ok = pings.filter(p => p >= 0), loss = pings.length ? 100 * (pings.length - ok.length) / pings.length : 0;
      txt.textContent = `FPS          ${(1000 / avg).toFixed(0)}\n1% low       ${low.toFixed(0)} fps\nFrame time   ${avg.toFixed(1)} ms\nDraw calls   ${calls}\nTriangles    ${(tris / 1000).toFixed(0)}k\n` +
        `Ping (site)  ${ok.length ? ok.at(-1).toFixed(0) + ' ms' : '…'}\nPacket loss  ${loss.toFixed(0)}% (${pings.length - ok.length}/${pings.length})\nShift+5 to close`;
    },
  };
}
