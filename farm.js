import * as THREE from 'three';
import { PX, texOf, h2, billboard, blob } from './px.js?v=1797476192';
import { earth, thatch } from './common.js?v=1797476192';
import { mesh } from './kit.js?v=1797476192';

// A two-metre strip of ripe grain. Cross the rows so the ears stay visible along the furrows.
let grain;
export function wheat(parent, x, z, width, depth) {
  if (!grain) {
    const p = new PX(64, 32);
    for (let i = 0; i < 26; i++) {
      const u = 2 + i * 59 / 26 | 0, v = 2 + h2(i, 8) * 9 | 0, lean = i % 5 - 2;
      const gold = ['#c18232','#e5ae49','#ffe080'][i % 3];
      p.line(u,31,u+lean,v+5,gold);
      p.line(u,27,u-4,18+i%6,'#ad8932'); p.line(u,29,u+5,20-i%4,'#deaf46');
      for (let k=0;k<5;k++) p.rect(u+lean-1+k%2,v+k,2,2,k%2 ? gold : '#ffe995');
      p.set(u+lean,v-1,gold);
    }
    grain = new THREE.MeshLambertMaterial({ map: texOf(p.done(), {mip:true}), side: THREE.DoubleSide, alphaTest: .34 });
  }
  const nx = Math.floor(width/2), nz = Math.floor(depth/2);
  const rows = new THREE.InstancedMesh(new THREE.PlaneGeometry(2,1).translate(0,.5,0), grain, nx*nz*6);
  rows.name = 'Wheat';
  const q = new THREE.Object3D();
  let n = 0;
  for (let i=0;i<nx;i++) for (let j=0;j<nz;j++) {
    for (let k=0;k<6;k++) {
      const d = (k%3-1)*.64;
      q.position.set(x+1+2*i+(k<3?0:d),.035,z+1+2*j+(k<3?d:0));
      q.rotation.y = k<3 ? 0 : Math.PI/2;
      q.scale.y = .79 + h2(i,j,k)*.32;
      q.updateMatrix(); rows.setMatrixAt(n++,q.matrix);
    }
  }
  parent.add(rows);
}

export function pasture(parent, x, z) {
  const boxes = [], wood = new THREE.MeshLambertMaterial({color:'#98603b'});
  parent.add(mesh(new THREE.PlaneGeometry(20,16).rotateX(-Math.PI/2).translate(x,.04,z),earth('grass')));
  function fence(a,b,dx,dz) {
    const len = dx+dz, cx=a+dx/2, cz=b+dz/2;
    boxes.push([a-.1,a+dx+.1,b-.1,b+dz+.1]);
    for (const h of [.42,.9]) parent.add(mesh(new THREE.BoxGeometry(dx+.13,.13,dz+.13).translate(cx,h,cz),wood));
    for (let i=dx?0:2;i<=(dx?len:len-2);i+=2) parent.add(mesh(new THREE.BoxGeometry(.2,1.2,.2).translate(a+i*dx/len,.6,b+i*dz/len),wood));
  }
  for (const s of [-1,1]) { fence(x-10,z+s*8,20,0); fence(x+s*10,z-8,0,16); }
  for (const dx of [-8,8]) parent.add(mesh(new THREE.ConeGeometry(1.35,2.2,8).translate(x+dx,1.1,z-6),thatch(0)));
  return boxes;
}

// Right-facing walk cycle. Small animals use the same canvas at a smaller world scale.
function animalFrame(kind, step) {
  const p = new PX(40,26), ink='#291e29', ox=kind==='ox', cow=kind==='cow', cat=kind==='cat', pig=kind==='pig';
  const coat = {cow:'#fff0ce',ox:'#99533a',cat:'#e68a38',pig:'#ffb2a2',mossling:'#6aab55'}[kind];
  const shade = {cow:'#a87957',ox:'#61332c',cat:'#a54629',pig:'#c3646c',mossling:'#315352'}[kind];
  const leg = pig ? 19 : 16;
  for (const [x,s] of [[10,1],[14,-1],[23,-1],[27,1]]) {
    const foot = x+s*step;
    p.rect(foot,leg,3,24-leg,s>0?coat:shade); p.rect(foot,23,3,2,ink);
  }
  if (cat) {
    p.rect(4,4,3,11,coat); p.rect(5,13,7,3,coat); p.rect(3,3,4,3,'#fff1d0');
  } else if (pig) {
    p.rect(3,10,6,2,shade); p.rect(2,7,2,4,shade); p.rect(3,7,3,2,shade);
  } else if (cow || ox) {
    p.line(9,8,4,18,shade); p.rect(3,16,3,5,ink);
  }
  p.ellipse(19,14,12,cat?5:7,shade);
  p.ellipse(19,13,12,cat?5:6,coat);
  if (cow) { p.ellipse(12,11,4,4,ink); p.ellipse(22,14,3,4,ink); p.rect(15,19,6,2,'#ef9e87'); }
  if (cat) for (let x=12;x<24;x+=4) p.rect(x,9,2,4,shade);
  if (ox) {
    p.ellipse(24,9,6,5,coat);
    for (const x of [25,35]) { p.rect(x,2,2,6,'#ffe4b0'); p.rect(x-1,6,4,2,'#e9bb87'); }
  }
  if (kind==='mossling') {
    p.ellipse(17,11,10,9,shade);
    for (const [x,y] of [[11,7],[18,5],[23,9],[14,12]]) {
      p.ellipse(x,y,5,4,coat); p.rect(x-2,y-3,4,2,'#c2de5a');
    }
    p.rect(16,2,3,4,'#ffe29a'); p.rect(14,1,7,2,'#ff7543');
  } else {
    for (const x of [26,32]) p.poly([[x,9],[x-2,cat?1:4],[x+4,8]],shade);
  }
  p.ellipse(30,11,6,6,coat);
  p.rect(31,9,2,3,ink); p.set(32,9,'#ffffff');
  p.rect(31,13,7,4,cat?'#ffefce':ox?'#583733':pig||cow?'#e98587':'#d3ed88');
  p.set(36,14,ink); if (pig) p.set(33,14,ink);
  p.outline(.45);
  return texOf(p.done(),{mip:true});
}

export function animals(scene, ground, [fx,fz]) {
  const herd = [], frames = {};
  function add(kind,x,z,r,size) {
    const cycle = frames[kind] ??= [-1,0,1,0].map(step=>animalFrame(kind,step));
    const body = billboard(cycle[0],size*40/26,size), shadow = blob(size*.68);
    const root = new THREE.Group(); root.visible=false; root.name=kind; root.add(body,shadow); scene.add(root);
    shadow.position.y=.06;
    const phase=herd.length*2.4;
    herd.push({root,body,cycle,x,z,r,phase});
  }
  for (const dx of [-5,5]) {
    add('cow',fx+dx,fz+3,2.5,1.75);
    add('ox',fx+dx,fz-3,2.5,2);
  }
  // Fixed home ranges on the plains, among the dunes, in the taiga and in the delta.
  for (const [x,z] of [[-31,915],[-193,808],[78,708],[165,485],[-402,345],
    [-570,48],[-705,-168],[-825,390],[-1030,600],[-920,-336],[-619,635],
    [519,108],[700,188],[823,-55],[595,-205],[982,318],[1140,-235],
    [425,730],[660,899],[880,725],[80,1210],[-220,1300],[453,1050]]) {
    add('pig',x,z,9,1.12); add('cat',x+18,z-7,7,.78); add('mossling',x-16,z+12,6,1.12);
  }
  return (time,cam) => {
    const right = cam.matrixWorld.elements;
    for (const {root,body,cycle,x,z,r,phase} of herd) {
      root.visible = Math.hypot(cam.position.x-x,cam.position.z-z)<155;

      const a = phase+time*.95/r, b = 2*a+phase;
      const u=x+r*Math.sin(a), v=z+r*.58*Math.sin(b);
      root.position.set(u,ground(u,v),v);
      if (!root.visible) continue;
      body.rotation.y=Math.atan2(cam.position.x-u,cam.position.z-v);
      body.scale.x=Math.cos(a)*right[0]+1.16*Math.cos(b)*right[2]<0?-1:1;
      const tex=cycle[Math.floor(time*6+phase)%4];
      body.material.map=body.customDepthMaterial.map=body.customDistanceMaterial.map=tex;
    }
  };
}
