// Small building blocks shared by the world, the characters and the diagrams.
import * as THREE from 'three';

let seed = 7;
export const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
export const small = Math.min(window.innerWidth, window.innerHeight) < 600;

function drawn(size, paint, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4;
  return t;
}
export const weave = drawn(64, (g, s) => {
  g.fillStyle = '#888'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < s; i += 4) for (let j = 0; j < s; j += 4) { g.fillStyle = (i + j) % 8 ? '#a4a4a4' : '#6c6c6c'; g.fillRect(i, j, 3, 3); }
}, 5);
export const grain = drawn(256, (g, s) => {
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 5000; i++) { const v = 150 + rnd(105) | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(rnd(s), rnd(s), rnd(1, 4), rnd(1, 4)); }
}, 3);
// A faded printed cloth for Grace.
export const print = drawn(128, (g, s) => {
  g.fillStyle = '#b9603f'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x = i * 32 + (j % 2) * 16 + 8, y = j * 32 + 16;
    g.fillStyle = '#e0a955'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
    g.fillStyle = '#3d5a55'; g.beginPath(); g.arc(x, y, 3.4, 0, 7); g.fill();
  }
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(255,235,210,${rnd(0.16)})`; g.fillRect(rnd(s), rnd(s), rnd(1, 6), 1); }
}, 3);
print.colorSpace = THREE.SRGBColorSpace;

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, bumpMap: grain, bumpScale: 0.7, ...o });
// Cheaper lighting for the big, plain areas.
export const flat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
export const cloth = (color, o = {}) => mat(color, { roughness: 0.95, bumpMap: weave, bumpScale: 0.45, ...o });

export function mesh(geo, m, parent, p = [0, 0, 0], s, r) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(...p); if (s) o.scale.set(...(s.length ? s : [s, s, s])); if (r) o.rotation.set(...r);
  o.castShadow = o.receiveShadow = true;
  parent.add(o); return o;
}
export const ball = new THREE.SphereGeometry(1, 20, 14);
export const lathe = (pts, from = 0, len = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 40, from, len);
export const tube = (pts, r, n = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 8);

// Things that move in the wind share one clock.
export const wind = { value: 0 };
export function sways(material, strength) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uT = wind;
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 ip = instanceMatrix[3].xyz; transformed.x += sin(uT*1.6 + ip.x*.7 + ip.z*.5) * ${strength.toFixed(3)} * max(position.y, 0.0);
      #endif`);
  };
  return material;
}

const leafGeo = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0.42, -0.1, 0.16, 0, 1, 0, -0.42, -0.1, 0.16, 0, 0, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0.5, 0, 0.86, 0, 0, 1, -0.5, 0, 0.86, 0, 0, 1], 3));
  g.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]);
  return g;
})();
const leafMat = sways(new THREE.MeshLambertMaterial({ color: new THREE.Color(1.3, 1.3, 1.3), side: THREE.DoubleSide }), 0.05);

/** Hundreds of small leaves around a few balls: [x, y, z, radius]. */
export function foliage(parent, clumps, each, size, colors) {
  const count = Math.round(each * (small ? 0.55 : 1)), all = new THREE.InstancedMesh(leafGeo, leafMat, clumps.length * count);
  const o = new THREE.Object3D(), c = new THREE.Color(), dir = new THREE.Vector3();
  let i = 0;
  clumps.forEach(([x, y, z, r]) => {
    mesh(ball, mat(new THREE.Color(colors[0]).multiplyScalar(0.55)), parent, [x, y, z], r * 0.8);
    for (let k = 0; k < count; k++) {
      dir.set(rnd(-1, 1), rnd(-0.85, 1), rnd(-1, 1)).normalize();
      o.position.set(x, y, z).addScaledVector(dir, r * rnd(0.78, 1.04));
      o.lookAt(o.position.x + dir.x + rnd(-0.6, 0.6), o.position.y + dir.y + rnd(-0.3, 0.8), o.position.z + dir.z + rnd(-0.6, 0.6));
      o.rotateZ(rnd(6.28)); o.scale.setScalar(size * rnd(0.7, 1.25)); o.updateMatrix();
      all.setMatrixAt(i, o.matrix);
      c.set(colors[Math.floor(rnd(colors.length))]).multiplyScalar(0.78 + 0.32 * (dir.y * 0.5 + 0.5)); all.setColorAt(i++, c);
    }
  });
  all.castShadow = all.receiveShadow = true; all.frustumCulled = false;
  parent.add(all); return all;
}
export const GREENS = ['#4f8f3a', '#6aa843', '#3f7a35', '#86b84c'];

/** Moulded clay hair: thick strands that follow the head from a parting. */
export function strands(parent, m, n, { from = 0, to = Math.PI * 2, low = -0.05, r = 0.05, curl = 0.03 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = from + (to - from) * (i / (n - 1)), end = low + rnd(-0.05, 0.05), pts = [];
    for (let j = 0; j <= 6; j++) { const u = j / 6, y = 0.47 + (end - 0.47) * u, q = Math.sqrt(Math.max(0, 1 - (y / 0.5) ** 2)), b = a + Math.sin(u * 5 + i) * curl; pts.push([Math.sin(b) * (0.445 * q + 0.02), y, Math.cos(b) * (0.425 * q + 0.02) - 0.02]); }
    mesh(tube(pts, r * rnd(0.85, 1.15), 16), Array.isArray(m) ? m[i % 5 === 2 ? 1 : 0] : m, parent);
  }
}
export function cloud(parent, m, s = 1) {
  const g = new THREE.Group(); parent.add(g);
  [[0, 0, 0, 1], [-0.95, -0.15, 0.1, 0.7], [0.95, -0.12, 0, 0.75], [0.35, 0.35, -0.1, 0.72], [-0.45, 0.25, -0.15, 0.62], [-1.6, -0.28, 0, 0.42], [1.65, -0.28, 0.1, 0.45]].forEach(([x, y, z, r]) => mesh(ball, m, g, [x * s, y * s, z * s], [r * s, r * s * 0.78, r * s * 0.8]).castShadow = false);
  return g;
}
export function sun(parent, r) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#ffb52e', emissive: '#ff9a1a', emissiveIntensity: 0.75, roughness: 0.5 });
  parent.add(g); mesh(ball, m, g, [0, 0, 0], r);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; mesh(new THREE.CapsuleGeometry(r * 0.1, r * 0.3, 4, 8), m, g, [Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5, 0], null, [0, 0, a + Math.PI / 2]); }
  g.children.forEach((c) => { c.castShadow = false; });
  return g;
}

/** Speed: join still shapes that share a material and a parent into one. `live` shapes are left alone. */
export function bake(group, live = new Set(), deep = false) {
  const sets = new Map(), found = [], inv = new THREE.Matrix4();
  group.updateWorldMatrix(true, true); inv.copy(group.matrixWorld).invert();
  const look = (o) => { if (live.has(o)) return; if (o.isMesh && !o.isInstancedMesh && o.material.isMeshStandardMaterial && !o.children.length) found.push(o); if (deep) o.children.forEach(look); };
  group.children.forEach(look);
  for (const o of found) {
    const m = o.material, id = [m.color.getHex(), m.roughness, m.metalness, m.map?.uuid, m.bumpMap?.uuid, m.bumpScale, m.side, m.emissive.getHex(), m.emissiveIntensity, o.castShadow].join();
    if (!sets.has(id)) sets.set(id, []); sets.get(id).push(o);
  }
  for (const list of sets.values()) {
    if (list.length < 2) continue;
    let nv = 0, ni = 0; list.forEach(({ geometry: g }) => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni), at = new THREE.Matrix4();
    let v = 0, i = 0;
    for (const o of list) {
      const g = o.geometry.clone().applyMatrix4(at.multiplyMatrices(inv, o.matrixWorld)), n = g.attributes.position.count;
      pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, v * 2);
      if (g.index) for (let k = 0; k < g.index.count; k++) idx[i++] = g.index.getX(k) + v; else for (let k = 0; k < n; k++) idx[i++] = k + v;
      v += n; g.dispose(); o.removeFromParent();
    }
    const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.BufferAttribute(pos, 3)); all.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); all.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); all.setIndex(new THREE.BufferAttribute(idx, 1));
    mesh(all, list[0].material, group).castShadow = list[0].castShadow;
  }
}
