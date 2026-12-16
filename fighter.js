// The summoned fighter: a skinned glTF (models/goku.glb: T-pose, 66 generic bones), posed in code.
// A pose is a target direction per limb segment, in the model's own frame (front +z, up +y, his right is -x),
// plus a fist amount and a whole-body lean. Poses blend over time; every segment bone is aimed absolutely,
// and bones without a target follow their parent, so the hands, fingers and head go with the limbs they hang from.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const SEG = {   // segment: [bone, the bone at its far end] (numbers from the rig's names, bone_NNN_x)
  torso: ['016', '046'], uArmR: ['019', '020'], fArmR: ['020', '021'], uArmL: ['033', '034'], fArmL: ['034', '035'],
  thighR: ['009', '010'], shinR: ['010', '011'], thighL: ['013', '014'], shinL: ['014', '015'],
};
const CURL = { R: ['023', '024', '025', '026', '027', '028', '029', '030'], L: ['037', '038', '039', '040', '041', '042', '043', '044'] };
const V = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const legs = { thighR: V(-.15, -.9, .4), shinR: V(-.05, -.95, -.3), thighL: V(.15, -.95, -.1), shinL: V(.05, -.9, -.4) };
const guard = { uArmR: V(-.35, -.75, .55), fArmR: V(-.1, .6, .8), uArmL: V(.35, -.75, .45), fArmL: V(.1, .65, .75) };
export const POSES = {
  stance: { torso: V(0, 1, .1), ...guard, ...legs, fist: 1, lean: 0 },
  punchR: { torso: V(0, 1, .35), ...guard, ...legs, uArmR: V(-.12, .05, 1), fArmR: V(-.08, .06, 1), uArmL: V(.4, -.7, .1), fArmL: V(.1, .7, .6), fist: 1, lean: .15 },
  punchL: { torso: V(0, 1, .35), ...guard, ...legs, uArmL: V(.12, .05, 1), fArmL: V(.08, .06, 1), uArmR: V(-.4, -.7, .1), fArmR: V(-.1, .7, .6), fist: 1, lean: .15 },
  kick: { torso: V(0, 1, -.35), ...guard, thighR: V(-.05, .25, 1), shinR: V(-.05, .3, 1), thighL: V(.1, -1, -.05), shinL: V(.05, -1, -.05), fist: 1, lean: -.1 },
  kiCharge: { torso: V(-.15, 1, -.1), ...legs, uArmR: V(-.5, -.6, -.4), fArmR: V(.3, -.2, .6), uArmL: V(-.3, -.8, .3), fArmL: V(-.8, -.1, .3), fist: .3, lean: 0 },
  ki: { torso: V(0, 1, .25), ...legs, uArmR: V(-.12, 0, 1), fArmR: V(.05, 0, 1), uArmL: V(.12, 0, 1), fArmL: V(-.05, 0, 1), fist: 0, lean: .1 },
  hit: { torso: V(0, .9, -.5), thighR: V(-.1, -.95, .3), shinR: V(0, -1, 0), thighL: V(.1, -.95, .3), shinL: V(0, -1, 0), uArmR: V(-.8, -.2, -.4), fArmR: V(-.9, .2, -.2), uArmL: V(.8, -.2, -.4), fArmL: V(.9, .2, -.2), fist: .5, lean: -.25 },
  fly: { torso: V(0, 1, .1), ...guard, thighR: V(-.1, -.9, -.3), shinR: V(-.05, -.9, -.4), thighL: V(.1, -.9, -.3), shinL: V(.05, -.9, -.4), fist: 1, lean: .9 },
  win: { torso: V(0, 1, 0), ...legs, uArmR: V(-.3, .9, .1), fArmR: V(-.1, 1, 0), uArmL: V(.3, -1, 0), fArmL: V(.2, -1, .1), fist: 1, lean: 0 },
};

export async function loadFighter(url, height) {
  const g = await new GLTFLoader().loadAsync(url), model = g.scene, root = new THREE.Group();
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), s = height / (box.max.y - box.min.y);
  let skel; model.traverse(o => { if (o.isSkinnedMesh) { skel = o.skeleton; o.frustumCulled = false; o.castShadow = true; } });
  const bones = skel.bones, byNum = n => bones.find(b => b.name.startsWith('bone_' + n + '_'));
  // rest pose, in the model's frame
  const restW = new Map(bones.map(b => [b, b.getWorldQuaternion(new THREE.Quaternion())]));
  const P0 = bones[0].parent.getWorldQuaternion(new THREE.Quaternion());
  const pos = b => b.getWorldPosition(new THREE.Vector3());
  const segBone = new Map(), restDir = {};
  for (const [k, [a, b]] of Object.entries(SEG)) { const A = byNum(a); segBone.set(A, k); restDir[k] = pos(byNum(b)).sub(pos(A)).normalize(); }
  const curl = new Map();   // fingers fold toward the palm: about +z on his right hand (pointing -x), -z on his left
  for (const [side, list] of Object.entries(CURL)) for (const n of list) { const b = byNum(n); if (b) curl.set(b, side === 'R' ? 1 : -1); }
  model.scale.setScalar(s); const baseY = -box.min.y * s, hipY = pos(byNum('002')).y * s + baseY; model.position.y = baseY; root.add(model);

  const cur = Object.fromEntries(Object.entries(POSES.stance).map(([k, v]) => [k, v.clone ? v.clone() : v]));
  let target = POSES.stance, until = 0, back = POSES.stance, t = 0;   // t: the fighter's own clock (game time)
  const I = new THREE.Quaternion(), qc = new THREE.Quaternion(), ax = new THREE.Vector3(0, 0, 1), delta = new Map(), curW = new Map();
  function apply() {
    for (const b of bones) {   // parents come before children in this rig's list
      const k = segBone.get(b);
      let d;
      if (k) d = new THREE.Quaternion().setFromUnitVectors(restDir[k], cur[k]);
      else if (curl.has(b)) d = delta.get(b.parent).clone().multiply(qc.setFromAxisAngle(ax, curl.get(b) * 1.25 * cur.fist));
      else d = delta.get(b.parent) ?? I;
      delta.set(b, d);
      const w = d.clone().multiply(restW.get(b)), pw = b.parent.isBone ? curW.get(b.parent) : P0;
      b.quaternion.copy(pw.clone().invert().multiply(w)); curW.set(b, w);
    }
  }
  apply();
  return {
    root, height,
    act(name, hold, then = 'stance') { target = POSES[name]; until = t + hold; back = POSES[then]; },   // hold a pose, then go back
    set(name) { target = back = POSES[name]; until = 0; },
    update(dt, rate = 16) {
      t += dt; if (until && t > until) { target = back; until = 0; }
      const k = 1 - Math.exp(-dt * rate);
      for (const key of Object.keys(SEG)) cur[key].lerp(target[key], k).normalize();
      cur.fist += (target.fist - cur.fist) * k; cur.lean += (target.lean - cur.lean) * k;
      model.rotation.x = cur.lean; model.position.set(0, baseY + hipY * (1 - Math.cos(cur.lean)), -hipY * Math.sin(cur.lean)); apply();   // lean about the hips, not the feet
    },
  };
}
