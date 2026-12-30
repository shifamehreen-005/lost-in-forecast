// The farm: sky, light, hills, trees, grass, field, house, rain. setWeather() changes the mood.
import * as THREE from 'three';
import { bake, flat, rnd, small, grain, mat, mesh, ball, sways, wind, foliage, GREENS, cloud, sun } from './parts.js';

const WEATHER = {
  calm: { top: '#79b7d8', low: '#ffd9a3', light: '#ffdca6', power: 2.9, fill: 1.1, grass: '#ffffff', rain: 0, cloud: '#fffaf2' },
  wet: { top: '#5d7f92', low: '#c3d3cf', light: '#dbe9ee', power: 1.7, fill: 1.55, grass: '#cfeecb', rain: 1, cloud: '#aebcc4' },
  dry: { top: '#7fb6d0', low: '#ffd08a', light: '#ffcf87', power: 3.5, fill: 1.1, grass: '#ffe39a', rain: 0, cloud: '#fff3dc' }
};
export const FIELD = { x: 1.3, z: 0.2 };

export function makeWorld(scene) {
  const now = Object.fromEntries(Object.entries(WEATHER.calm).map(([k, v]) => [k, typeof v === 'string' ? new THREE.Color(v) : v]));
  const sky = mesh(new THREE.SphereGeometry(120, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: now.top }, low: { value: now.low } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 p; uniform vec3 top, low; void main(){ gl_FragColor = vec4(mix(low, top, smoothstep(0.02, 0.36, p.y)), 1.0);\n#include <colorspace_fragment>\n}'
  }), scene);
  sky.castShadow = sky.receiveShadow = false;
  scene.fog = new THREE.Fog(now.low, 24, 95);

  const key = new THREE.DirectionalLight(now.light, now.power);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -9, near: 1, far: 45 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 5;
  const fill = new THREE.HemisphereLight('#dceeff', '#8a9a55', now.fill), back = new THREE.DirectionalLight('#ffc98a', 1.1);
  scene.add(key, key.target, fill, back, back.target);

  const turf = grain.clone(); turf.repeat.set(60, 60);
  const gm = flat('#86b04f', { map: turf });
  const ground = mesh(new THREE.CircleGeometry(130, 48), gm, scene, [15, 0, 0], null, [-Math.PI / 2, 0, 0]); ground.castShadow = false;
  [['#7da562', -30, -44, 24, 5.5], ['#8db26c', 4, -52, 28, 6], ['#749c5e', 34, -46, 24, 5], ['#8db26c', 64, -48, 26, 6], ['#9dbb8c', -16, -74, 32, 11], ['#a9c09a', 22, -80, 34, 13], ['#9dbb8c', 58, -76, 36, 11]].forEach(([c, x, z, r, h]) => { mesh(ball, flat(c), scene, [x, -1, z], [r, h, r * 0.6]).castShadow = false; });

  // Grass blades, kept off the field and the lesson lawn.
  const n = small ? 5000 : 12000, blade = new THREE.ConeGeometry(0.032, 0.5, 3, 2); blade.translate(0, 0.25, 0);
  const grassMat = sways(flat('#ffffff'), 0.16), grass = new THREE.InstancedMesh(blade, grassMat, n), o = new THREE.Object3D(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    let x, z, ok = false;
    while (!ok) {
      const lesson = i % 5 === 0; x = lesson ? rnd(24, 56) : rnd(-13, 13); z = rnd(-13, 4.4);
      ok = lesson ? Math.hypot((x - 40) / 8.6, (z - 0.2) / 4.3) > 1 : z < -2.6 && Math.abs(x - 1.5 - Math.sin(z * 0.9) * 0.7) < 0.9 ? false : !(Math.abs(x) < 4.6 && z > -2.2 && z < 2.6) || (rnd() < 0.05 && Math.abs(z - 2.4) < 0.7);
    }
    o.position.set(x, 0, z); o.rotation.set(rnd(-0.35, 0.35), rnd(6), rnd(-0.35, 0.35)); o.scale.set(1, rnd(0.5, 1.45), 1); o.updateMatrix(); grass.setMatrixAt(i, o.matrix);
    grass.setColorAt(i, c.set(['#7fb045', '#9cc854', '#689a38', '#b7d267'][i % 4]));
  }
  grass.receiveShadow = true; grass.frustumCulled = false; scene.add(grass);

  // Bare earth where people stand, with planting rows on the right.
  const soil = mat('#94683f', { map: grain, roughness: 1 }), dark = mat('#7a5230', { roughness: 1, bumpMap: grain, bumpScale: 3 });
  mesh(new THREE.CylinderGeometry(1, 1.02, 0.05, 48), soil, scene, [0, 0.015, 0.2], [4.9, 1, 2.6]);
  for (let i = 0; i < 4; i++) mesh(new THREE.CapsuleGeometry(0.17, 3.2, 6, 14), dark, scene, [4.7, 0.03, -2.4 + i * 1.15], [1, 1, 0.75], [0, 0, Math.PI / 2]);

  const bush = (x, z, s = 1) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
    mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.6, 8), mat('#6d4a2f'), g, [0, 0.3, 0]);
    foliage(g, [[0, 0.75, 0, 0.42], [0.12, 1.12, 0, 0.3]], 90, 0.17, ['#2f6e36', '#3f8440', '#579a48']);
    for (let i = 0; i < 12; i++) { const a = rnd(6.28), y = rnd(0.5, 1.2), r = y > 1 ? 0.28 : 0.42; mesh(ball, mat('#c4332b', { roughness: 0.3 }), g, [Math.cos(a) * r, y, Math.sin(a) * r], 0.045); }
  };
  [[3.9, -2.4], [5.1, -2.4], [6.3, -2.4], [4.4, -1.25], [5.6, -1.25], [6.7, -1.25], [5.6, -0.1], [6.8, -0.1]].forEach(([x, z]) => bush(x, z, rnd(0.85, 1.05)));

  const tree = (x, z, s) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = rnd(6); scene.add(g);
    const bark = mat('#7b5a3e', { roughness: 1, bumpMap: grain, bumpScale: 4 });
    mesh(new THREE.CylinderGeometry(0.16, 0.34, 2.6, 12), bark, g, [0, 1.3, 0]);
    mesh(new THREE.CylinderGeometry(0.07, 0.13, 1.5, 8), bark, g, [0.5, 2.5, 0], null, [0, 0, -0.8]); mesh(new THREE.CylinderGeometry(0.07, 0.13, 1.5, 8), bark, g, [-0.45, 2.5, 0.1], null, [0, 0, 0.75]);
    foliage(g, [[0, 3.7, 0, 1.25], [1.15, 3.1, 0.2, 0.95], [-1.1, 3.05, 0.1, 0.95], [0.3, 3, 1, 0.85], [-0.2, 3.2, -0.95, 0.9]], 230, 0.2, GREENS);
  };
  [[-6.6, -4.6, 1.25], [8.4, -6.4, 1.35], [-11, -8.5, 1.5], [6.2, -9, 1.2], [-6.8, -13, 1.05], [13, -10, 1.5], [32, -6.5, 1.2], [48.5, -6, 1.3], [41, -12, 1.3], [55, -9, 1.4]].forEach((t) => tree(...t));

  // Banana plants: long bent leaves.
  const long = new THREE.PlaneGeometry(0.62, 2.3, 4, 12); long.translate(0, 1.15, 0);
  { const p = long.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 2.3, w = Math.sin(Math.pow(t, 0.7) * Math.PI) * 0.95 + 0.05, x = p.getX(i) * w; p.setXYZ(i, x, Math.sin(t * 1.75) * 1.35, t * t * 1.35 + Math.abs(x) * 0.35); } long.computeVertexNormals(); }
  const lm = ['#5f9e3e', '#78b34a', '#4b8a38'].map((q) => mat(q, { side: THREE.DoubleSide, roughness: 0.5 })), bananas = [];
  [[-5.2, -2.9, 1.05], [-8.6, -1.5, 1.2], [7.9, 1.2, 0.95], [31.5, -2, 1], [49.5, -1.5, 1.1]].forEach(([x, z, s]) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g); bananas.push(g);
    mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.5, 12), mat('#9aa85a'), g, [0, 0.75, 0]);
    for (let i = 0; i < 8; i++) mesh(long, lm[i % 3], g, [0, 1.4, 0], rnd(0.8, 1.1), [rnd(-0.25, 0.15), i * 0.785 + rnd(0.3), 0]);
  });

  // Grace's house and fence.
  const h = new THREE.Group(); h.position.set(-3.4, 0, -7.4); h.rotation.y = 0.25; scene.add(h);
  const wall = mat('#c98f5c', { map: grain, roughness: 1 }), wood = mat('#7c5636', { roughness: 0.9, bumpMap: grain, bumpScale: 3 }), tin = mat('#a05a43', { roughness: 0.6, metalness: 0.15 });
  mesh(new THREE.BoxGeometry(3.2, 1.9, 2.2), wall, h, [0, 0.95, 0]); mesh(new THREE.BoxGeometry(3.24, 0.4, 2.24), mat('#6f8f8a'), h, [0, 0.2, 0]);
  [-1, 1].forEach((d) => { mesh(new THREE.BoxGeometry(3.8, 0.07, 1.65), tin, h, [0, 2.3, d * 0.68], null, [d * 0.55, 0, 0]); for (let i = 0; i < 13; i++) mesh(new THREE.CapsuleGeometry(0.03, 1.55, 3, 6), tin, h, [-1.8 + i * 0.3, 2.34, d * 0.68], null, [d * 0.55 + Math.PI / 2, 0, 0]); });
  const gable = new THREE.Shape([new THREE.Vector2(-1.1, 0), new THREE.Vector2(1.1, 0), new THREE.Vector2(0, 0.68)]);
  mesh(new THREE.ExtrudeGeometry(gable, { depth: 3.1, bevelEnabled: false }), wall, h, [-1.55, 1.88, 0], null, [0, Math.PI / 2, 0]);
  mesh(new THREE.BoxGeometry(0.72, 1.35, 0.08), mat('#3f6f73'), h, [0.75, 0.68, 1.12]); mesh(new THREE.BoxGeometry(0.75, 0.65, 0.08), wood, h, [-0.7, 1.15, 1.12]); mesh(new THREE.BoxGeometry(0.6, 0.5, 0.09), mat('#46352a'), h, [-0.7, 1.15, 1.13]);
  for (let i = 0; i < 9; i++) mesh(new THREE.CylinderGeometry(0.06, 0.075, 1, 8), wood, scene, [-12 + i * 1.05, 0.48, -4 - i * 0.12], null, [0, 0, rnd(-0.06, 0.06)]);
  [0.42, 0.75].forEach((y) => mesh(new THREE.BoxGeometry(8.6, 0.09, 0.05), wood, scene, [-7.8, y, -4.42], null, [0, 0.114, 0]));

  // The village from the reference picture: painted houses, a winding path, palms and water.
  [[5.2, -15, '#3f8f8c', 0.95, -0.3], [9.8, -17.5, '#e0a23c', 1, -0.5], [-8.6, -17, '#d9744a', 1, 0.4], [14.5, -15.5, '#c9614a', 0.9, -0.6], [34, -16, '#e0a23c', 1, 0.2], [45, -17, '#3f8f8c', 1, -0.2], [39.5, -19, '#d9744a', 1, 0]].forEach(([x, z, c2, s, ry]) => {
    const v = new THREE.Group(); v.position.set(x, 0, z); v.scale.setScalar(s); v.rotation.y = ry; scene.add(v);
    mesh(new THREE.BoxGeometry(2.8, 1.7, 2), mat(c2, { map: grain }), v, [0, 0.85, 0]); [-1, 1].forEach((d) => mesh(new THREE.BoxGeometry(3.3, 0.1, 1.5), tin, v, [0, 2.05, d * 0.6], null, [d * 0.5, 0, 0]));
    mesh(new THREE.BoxGeometry(0.6, 1.15, 0.06), wood, v, [0.6, 0.58, 1.01]); mesh(new THREE.BoxGeometry(0.65, 0.55, 0.06), mat('#fff0cf'), v, [-0.6, 1, 1.01]);
  });
  const trail = [[-1, 2.6], [1.9, -3.4], [0.6, -6.5], [2.6, -9.5], [1.2, -13], [3.4, -18], [2, -26]], strip = new THREE.CatmullRomCurve3(trail.map(([x, z]) => new THREE.Vector3(x, 0.03, z)));
  { const n = 80, pos = [], idx = []; for (let i = 0; i <= n; i++) { const q = strip.getPoint(i / n), d = strip.getTangent(i / n), w = 0.62 + Math.sin(i * 0.7) * 0.06; pos.push(q.x - d.z * w, 0.03, q.z + d.x * w, q.x + d.z * w, 0.03, q.z - d.x * w); if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, mat('#a87a4d', { roughness: 1, bumpMap: null, side: THREE.DoubleSide }), scene).castShadow = false; }
  const water = mat('#8fb9c4', { roughness: 0.08, metalness: 0.65, bumpMap: null });
  [[-5.4, -9.2, 3.4, 1.5], [7.2, -10.6, 3.2, 1.3]].forEach(([x, z, a, b2]) => { mesh(new THREE.CylinderGeometry(1, 1, 0.03, 48), mat('#8a7448'), scene, [x, 0.02, z], [a + 0.25, 1, b2 + 0.2]).castShadow = false; mesh(new THREE.CylinderGeometry(1, 1, 0.03, 48), water, scene, [x, 0.035, z], [a, 1, b2]).castShadow = false; });
  const frond = new THREE.PlaneGeometry(0.34, 2, 2, 10); frond.translate(0, 1, 0);
  { const p = frond.attributes.position; for (let i = 0; i < p.count; i++) { const t2 = p.getY(i) / 2; p.setXYZ(i, p.getX(i) * (1.05 - t2), Math.sin(t2 * 2.3) * 0.7, t2 * 1.75 + Math.abs(p.getX(i)) * -0.3); } frond.computeVertexNormals(); }
  [[-4.6, -12.5, 1.25], [6.9, -13, 1.35], [12, -12.5, 1.1], [36.5, -11, 1.2], [46.5, -11.5, 1.3]].forEach(([x, z, s]) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g); bananas.push(g);
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.15, 1.8, 0], [0.5, 3.8, 0]].map((q) => new THREE.Vector3(...q))), 12, 0.12, 8), mat('#94714c', { bumpScale: 3 }), g);
    for (let i = 0; i < 11; i++) mesh(frond, lm[i % 3], g, [0.5, 3.8, 0], null, [rnd(-0.35, 0.2), i * 0.571, 0]);
  });

  // The log Grace rests on, her basket and her hoe.
  mesh(new THREE.CylinderGeometry(0.27, 0.29, 1.7, 20), wood, scene, [FIELD.x + 0.1, 0.27, -0.62], null, [0, 0, Math.PI / 2]);
  const b = new THREE.Group(); b.position.set(2.75, 0.03, 0.55); scene.add(b);
  const cane = mat('#b98549', { bumpMap: grain, bumpScale: 4, side: THREE.DoubleSide });
  mesh(new THREE.CylinderGeometry(0.33, 0.24, 0.32, 24, 1, true), cane, b, [0, 0.16, 0]); mesh(new THREE.TorusGeometry(0.33, 0.03, 8, 28), cane, b, [0, 0.32, 0], null, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 46; i++) { const a = rnd(6.28), r = Math.sqrt(rnd()) * 0.27; mesh(ball, mat(i % 6 ? '#b92e2a' : '#d9812f', { roughness: 0.3 }), b, [Math.cos(a) * r, 0.31 + rnd(0.06) - r * 0.1, Math.sin(a) * r], 0.05); }
  const hoe = new THREE.Group(); hoe.position.set(2.45, 0, -0.75); hoe.rotation.set(-0.12, 0.3, 0.16); scene.add(hoe);
  mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.1, 10), wood, hoe, [0, 1.05, 0]); mesh(new THREE.BoxGeometry(0.26, 0.05, 0.32), mat('#6d6a66', { metalness: 0.5, roughness: 0.5 }), hoe, [0, 2.05, 0.16], null, [0.3, 0, 0]);

  const cm = mat('#fffaf2', { roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.16 });
  const clouds = [[-9, 9.5, -22, 1.7], [5, 11.5, -27, 2.1], [17, 9, -22, 1.5], [34, 10.5, -24, 1.8], [50, 9.4, -22, 1.6]].map(([x, y, z, s]) => { const g = cloud(scene, cm, s); g.position.set(x, y, z); g.userData.x = x; return g; });
  const disc = sun(scene, 0.95); disc.position.set(-1.2, 7.2, -30); disc.scale.setScalar(1.6);

  // Rain is drawn as short falling lines.
  const drops = small ? 500 : 1100, rp = new Float32Array(drops * 6), rain = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#e3f1f8', transparent: true, opacity: 0 }));
  const at = Array.from({ length: drops }, () => [rnd(-9, 9), rnd(8), rnd(-8, 4.5)]);
  rain.geometry.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rain.frustumCulled = false; scene.add(rain);

  [...bananas, ...clouds, disc].forEach((g) => bake(g));
  bake(scene, new Set([sky, ground, grass, rain, disc, ...bananas, ...clouds]), true);

  let goal = WEATHER.calm;
  const tmp = new THREE.Color();
  return {
    sky,
    setWeather(name) { goal = WEATHER[name]; },
    update(t, k, focus) {
      wind.value = t;
      for (const q in now) { if (now[q].isColor) now[q].lerp(tmp.set(goal[q]), k); else now[q] += (goal[q] - now[q]) * k; }
      scene.fog.color.copy(now.low); key.color.copy(now.light); key.intensity = now.power; fill.intensity = now.fill;
      grassMat.color.copy(now.grass).multiplyScalar(1.3); gm.color.set('#86b04f').multiply(now.grass).multiplyScalar(1.3); cm.color.copy(now.cloud);
      key.position.set(focus.x - 6, 12, 8.5); key.target.position.set(focus.x, 0, 0); back.position.set(focus.x + 6, 5, -9); back.target.position.copy(key.target.position); sky.position.x = focus.x;
      clouds.forEach((g, i) => { g.position.x = g.userData.x + Math.sin(t * 0.06 + i * 2) * 2; });
      disc.rotation.z = t * 0.08; disc.scale.setScalar(Math.max(0.001, 1.15 * (1 - now.rain))); disc.position.x = focus.x + 3.4;
      bananas.forEach((g, i) => { g.rotation.z = Math.sin(t * 0.9 + i) * 0.02; });
      rain.visible = now.rain > 0.02; rain.material.opacity = now.rain * 0.55;
      if (rain.visible) { at.forEach(([x, y, z], i) => { const h2 = 8 - ((t * 9 + y) % 8); rp.set([x, h2, z, x + 0.03, h2 + 0.34, z], i * 6); }); rain.geometry.attributes.position.needsUpdate = true; }
    }
  };
}
