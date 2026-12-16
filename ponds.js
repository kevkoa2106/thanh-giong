// All ponds in a scene share one water level and one reflected view.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { fbm } from './px.js?v=1797420197';

const mirror = new Reflector(new THREE.PlaneGeometry(), { textureWidth: 512, textureHeight: 288, multisample: 0 });
mirror.rotation.x = -Math.PI / 2;
const reflection = new THREE.Matrix4(), projection = new THREE.Matrix4(), frustum = new THREE.Frustum();
const N = 96, dt = 1 / 60;

export function pond(radius, seed = 1) {
  const pixels = new Uint8Array(N * N * 4);
  const field = new THREE.DataTexture(pixels, N, N);
  field.needsUpdate = true;
  field.magFilter = field.minFilter = THREE.LinearFilter;
  const local = new THREE.Vector3(), hoof = new THREE.Vector2(Infinity, Infinity);
  const cells = [], dx = 2 * radius / N;
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const k = j * N + i;
    const d = Math.hypot(i + .5 - N / 2, j + .5 - N / 2) * 2 / N + (fbm(i * .1, j * .1, seed) - .5) * .12;
    if (d > 1) continue;
    pixels[k * 4] = Math.round(255 * THREE.MathUtils.smoothstep(1 - d, 0, .42));
    pixels[k * 4 + 3] = 255;
    pixels[k*4+1] = pixels[k*4+2] = 128;
    if (pixels[k*4] > 12) cells.push(k);
  }
  const material = new THREE.ShaderMaterial({
    uniforms: { surface: { value: field }, reflected: mirror.material.uniforms.tDiffuse, projection: { value: reflection }, time: { value: 0 } },
    vertexShader: `
      varying vec2 st; varying vec3 world;
      void main() {
        st = uv;
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      uniform float time; uniform sampler2D surface, reflected; uniform mat4 projection;
      varying vec2 st; varying vec3 world;
      void main() {
        vec4 f = texture2D(surface, st);
        if (f.a < .5) discard;
        float depth = f.r;
        vec2 p = floor(world.xz * 24.) / 24.;
        float gust = sin(dot(p,vec2(1.4,2.7)) - time*.9) + .48*cos(dot(p,vec2(4.1,-1.8)) + time*.65);
        vec2 wind = .019 * vec2(sin(dot(p,vec2(3.,8.)) + time*2.2 + gust*2.),
                                cos(dot(p,vec2(-4.,13.)) - time*3.1 + gust));
        vec2 wake = (f.gb * 255. - 128.) / 255.;
        vec2 slope = wake + wind;
        vec3 n = normalize(vec3(slope.x, 1., slope.y));
        vec3 eye = normalize(cameraPosition - world);
        vec4 clip = projection * vec4(world, 1.);
        vec2 uv = clamp(clip.xy / clip.w + slope * vec2(.12,.23), .001, .999);
        vec3 sky = texture2D(reflected, uv).rgb;
        float fresnel = .43 + .55 * pow(1. - clamp(dot(n, eye), 0., 1.), 4.);
        vec3 bed = mix(vec3(.076,.089,.044), vec3(.011,.056,.051), sqrt(depth));
        vec3 water = mix(bed, sky, fresnel);
        float glint = pow(max(0., dot(reflect(-eye,n),normalize(vec3(-.68,.34,.65)))), 220.);
        float ripple = smoothstep(.014,.12,length(wake));
        float fleck = smoothstep(.029,.038,wind.x + wind.y) * smoothstep(-.3,1.,gust);
        water += vec3(1.,.78,.5) * (glint + .065 * fleck + .17 * ripple);
        vec3 bank = vec3(.052,.073,.026) * (.8 + .17*sin(dot(p,vec2(7.,4.))));
        gl_FragColor = vec4(mix(bank,water,smoothstep(.045,.14,depth)),1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2 * radius, 2 * radius), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.name = 'Pond';
  // Damped wave equation. Limit the Courant number for the smallest hoofprint pools.
  let h = new Float32Array(N * N), prev = h.slice(), last, elapsed = 0, stride = 0;
  const c2 = Math.min(.44, (2.8 * dt / dx) ** 2);
  const wet = k => pixels[k * 4] > 12;
  const sample = (k, fallback) => wet(k) ? h[k] : fallback;
  mesh.userData.advance = (time, rider) => {
    const delta = time - last;
    if (!(delta >= 0 && delta < .25)) {
      h.fill(0); prev.fill(0); elapsed = 0; stride = 0;
    } else elapsed += delta;
    last = material.uniforms.time.value = time;
    if (rider) {
      mesh.worldToLocal(local.copy(rider));
      const x = local.x / dx + N / 2, y = local.y / dx + N / 2;
      const travel = Math.hypot(x - hoof.x, y - hoof.y) * dx;
      if (delta > 0 && delta < .25 && travel < 3 && x > 3 && x < N-3 && y > 3 && y < N-3) {
        stride += travel;
        if (stride >= .65) {
          stride %= .65;
          const k = Math.floor(y) * N + Math.floor(x);
          if (wet(k)) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
            const q = k + a + b * N;
            if (!wet(q)) continue;
            // Displace water outwards without adding net volume.
            const impulse = .009 * Math.exp(-.42 * (a*a + b*b));
            prev[q] -= impulse; prev[k] += impulse;
          }
        }
      }
      hoof.set(x, y);
    }
    if (!rider && !Number.isFinite(hoof.x)) return;
    for (; elapsed >= dt; elapsed -= dt) {
      for (const k of cells) {
        const v = h[k], lap = sample(k-1,v) + sample(k+1,v) + sample(k-N,v) + sample(k+N,v) - 4*v;
        prev[k] = v + (v - prev[k]) * .972 + c2 * lap;
      }
      [h, prev] = [prev, h];
    }
    const normal = (k, d) => Math.round(128 + THREE.MathUtils.clamp((sample(k-d,h[k]) - sample(k+d,h[k])) * 128 / dx, -127, 127));
    for (const k of cells) {
      pixels[k*4+1] = normal(k, 1);
      pixels[k*4+2] = normal(k, -N);
    }
    field.needsUpdate = true;
  };
  return mesh;
}

export function drawPonds(ponds, scene, camera, renderer, time, rider, hidden) {   // hidden(p): true when something solid is known to block every view of p
  if (!ponds?.[0].visible) return;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  let visible = false;
  for (const p of ponds) {
    p.updateWorldMatrix(true, false);
    if (!frustum.intersectsObject(p) || hidden?.(p)) continue;
    p.userData.advance(time, rider);
    visible = true;
  }
  if (!visible) return;
  mirror.position.y = ponds[0].matrixWorld.elements[13];
  mirror.updateMatrixWorld();
  for (const p of ponds) p.visible = false;
  try {
    mirror.onBeforeRender(renderer, scene, camera);
    reflection.copy(mirror.material.uniforms.textureMatrix.value).multiply(projection.copy(mirror.matrixWorld).invert());
  } finally {
    for (const p of ponds) p.visible = true;
  }
}
