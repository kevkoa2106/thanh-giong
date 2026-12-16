// Fixed regions in world metres. Each ridge, grove and pass has a permanent location.
import * as THREE from 'three';
import { PX, texOf } from './px.js?v=1797425832';

const fade = (d, width = 100) => THREE.MathUtils.smoothstep(d, 0, width);
export function climate(x, z) {
  const north = fade(-z - 485 + .32 * x - .00055 * x * x, 165);
  const west = fade(-x - 380 - .23 * z + .00012 * z * z, 128) * (1 - north);
  const east = fade(x - 365 + .18 * z, 136) * (1 - north);
  const marsh = fade(z - 520 + .14 * x, 135);
  const delta = fade(z - 1110, 120) * Math.max(fade(Math.abs(x-32)-70, 60), fade(z-1215, 45)) * fade(465 - Math.abs(x), 150);
  return [north, west, east * (1 - marsh), Math.max(delta, east * marsh)];
}

export function outerHeight(x, z) {
  const [snow, sand, woods] = climate(x, z);
  // Diamond ridgelines with a lower saddle between the two northern summits.
  const rise = (cx, cz, w, d, cap = 0) => 1 - THREE.MathUtils.smoothstep(
    Math.abs(x - cx) / w + Math.abs(z - cz) / d, cap, 1);
  const ice = snow * (28 + 155 * rise(-245, -1050, 490, 400) + 115 * rise(225, -960, 340, 410)
    + 65 * rise(580, -780, 295, 230) + 44 * rise(-75, -730, 270, 150));
  const dunes = sand * (12 + 76 * rise(-995, 165, 244, 335, .52) + 54 * rise(-790, -305, 145, 220, .45)
    + 38 * rise(-815, 628, 290, 178, .26) + 8 * Math.sin(.013 * x + .035 * z + Math.sin(x * .025)));
  return ice + dunes + woods * (15 + 62 * rise(875, -225, 385, 405) + 35 * rise(985, 355, 360, 270) + 27 * rise(601, 145, 230, 240));
}

// Tree groups share a hand-drawn arrangement and a single draw call per species.
const stands = {
  fir: [[548,174],[810,115],[696,-88],[545,-68],[584,-319],[690,339],[909,184],[1045,-128],[935,-460],[1170,189],[464,68],[525,-175],[495,322],[653,432],[758,255],[752,10],[697,-240],[825,-415],[960,-315],[937,43],[1030,218],[1095,475],[1230,12],[1265,-302],[1215,338],[1064,-570],[536,-426],[330,-515],[-290,-580],[-454,-608]],
  frost: [[-510,-890],[-392,-765],[-154,-680],[78,-674],[255,-805],[488,-676],[678,-932],[65,-1140],[-317,-1210],[452,-1050],[-604,-1060]],
  cactus: [[-505,36],[-536,-310],[-720,-90],[-826,302],[-744,732],[-1010,562],[-1115,-372],[-1180,135],[-933,-610],[-600,421],[-1155,708]],
  reed: [[54,1280],[-194,1240],[252,1310],[-345,1200],[395,683],[440,845],[583,785],[667,631],[791,881],[864,648],[618,1080],[370,1160],[973,773],[1100,573],[800,1060]],
};
const clump = [[0,0,1],[-12,-7,.73],[12,6,.84],[-26,15,.9],[5,24,.65],[33,-15,1.2],[48,-3,.78],[-47,-25,1.1],[-32,-38,.6],[21,-44,.87],[51,24,1],[-18,45,.92]];

function sprite(kind) {
  const p = new PX(40, 72);
  if (kind === 'cactus') {
    p.rect(16, 8, 8, 64, '#347452'); p.rect(16, 10, 2, 61, '#a6b950');
    for (const [x,y] of [[5,27],[29,19]]) {
      p.rect(x,y,6,20,'#467e48'); p.rect(x,y,2,18,'#b4bf64');
      p.rect(Math.min(x,20),y+16,15,6,'#467e48'); p.rect(x+1,y-2,4,3,'#db6038');
    }
  } else if (kind === 'reed') {
    for (let i=0;i<12;i++) {
      const x=2+i*3, y=16+(i*23)%35;
      p.rect(x,y,2,72-y,i%2?'#62883c':'#9fac41'); p.rect(x,y-6,2,8,'#c68d46');
    }
  } else {
    p.rect(17, 47, 6, 25, '#513931');
    for (let tier=4;tier>=0;tier--) {
      const top=2+tier*9, w=7+tier*3;
      for (let y=0;y<22;y++) {
        const r=Math.floor(w*(y+1)/22), snow=kind==='frost' && y<18;
        p.rect(20-r,top+y,r+1,1,snow?'#bbd7e4':'#39715d');
        p.rect(21,top+y,r,1,snow?'#97bed7':'#205150');
        for (let j=-r;j<=r;j+=3) {
          if ((j*7+y*3+tier*11+300)%13<4) p.rect(20+j,top+y,2,1,snow?'#b0cbd9':'#245341');
        }
        if (y>17) p.rect(20-r,top+y,r*2+1,1,'#173943');
      }
    }
  }
  p.outline(.52);
  return texOf(p.done(), { mip: true });
}

export function plantRegions(scene, ground, solids) {
  const q = new THREE.Object3D();
  for (const [kind, groups] of Object.entries(stands)) {
    const h = { fir: 21, frost: 17, cactus: 7, reed: 3 }[kind];
    const mat = new THREE.MeshBasicMaterial({ map: sprite(kind), alphaTest: .45, side: THREE.DoubleSide });
    // Fade nearby branches out of the rider's sightline with a pixel cutout.
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `
        #include <alphatest_fragment>
        float screenDoor = mod(floor(gl_FragCoord.x) + 2. * floor(gl_FragCoord.y), 4.);
        if (1. / gl_FragCoord.w < 15. + screenDoor * 1.5) discard;`);
    };
    const geo = new THREE.PlaneGeometry(h * 40 / 72, h).translate(0, h / 2, 0);
    const plants = new THREE.InstancedMesh(geo, mat, groups.length * clump.length * 2);
    let count = 0;
    for (const [cx, cz] of groups) {
      const a = (cx + cz) * .1;
      for (const [dx, dz, scale] of clump) {
        const x = cx + dx * Math.cos(a) - dz * Math.sin(a), z = cz + dx * Math.sin(a) + dz * Math.cos(a);
        q.position.set(x, ground(x, z) - .15, z); q.scale.setScalar(scale);
        for (const angle of [a, a + Math.PI / 2]) {
          q.rotation.y = angle; q.updateMatrix(); plants.setMatrixAt(count++, q.matrix);
        }
        if (kind !== 'reed') solids.push([x,z,1.15 * scale]);
      }
    }
    scene.add(plants);
  }
}
