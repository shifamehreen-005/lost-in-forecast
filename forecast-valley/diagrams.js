// The lesson pictures: rain towers and small season plots that move into place.
import * as THREE from 'three';
import { RAIN, towerHeight } from './picture.js';
import { bake, mat, mesh, ball, cloud, sun, foliage } from './parts.js';

export const LAWN = 40;

export function makeDiagrams(scene) {
  const root = new THREE.Group(); root.position.set(LAWN, 0, 0); scene.add(root);
  mesh(new THREE.CylinderGeometry(1, 1.03, 0.08, 64), mat('#a9c873', { roughness: 1 }), root, [0, 0.02, 0.2], [8.2, 1, 3.9]);

  // One unit-high block per tower, stretched to its exact height.
  const towers = RAIN.map(() => {
    const g = new THREE.Group(); root.add(g); g.scale.setScalar(0.001);
    const body = mesh(new THREE.CylinderGeometry(0.21, 0.21, 1, 28), mat('#2f7fc1'), g, [0, 0.5, 0]), lid = mesh(ball, body.material, g, [0, 1, 0], [0.21, 0.06, 0.21]);
    g.userData = { body, lid, s: 0, h: 1 }; return g;
  });

  const white = mat('#fbfaf5', { emissive: '#ffffff', emissiveIntensity: 0.1 }), rain = mat('#3f93d4', { roughness: 0.3 });
  const plots = Array.from({ length: 20 }, () => {
    const g = new THREE.Group(); root.add(g); g.scale.setScalar(0.001);
    const base = mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.16, 36), mat('#d9b167'), g, [0, 0.1, 0]);
    mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.3, 8), mat('#6d4a2f'), g, [0, 0.3, 0]);
    foliage(g, [[0, 0.55, 0, 0.21]], 60, 0.11, ['#3f8440', '#579a48', '#7ab551']);
    const dry = sun(g, 0.17), wet = new THREE.Group(); dry.position.set(0, 1.22, 0); g.add(wet); wet.position.y = 1.25; cloud(wet, white, 0.24);
    const drops = [-0.2, 0, 0.2].map((x, i) => mesh(ball, rain, wet, [x, -0.25, 0.04], [0.026, 0.05, 0.026]));
    g.userData = { base: base.material, dry, wet, drops, w: 0, s: 0 }; return g;
  });
  plots.forEach((g) => { bake(g.userData.dry); bake(g.userData.wet, new Set(g.userData.drops), true); });
  const SOIL = [new THREE.Color('#dcae58'), new THREE.Color('#6aa9d8'), new THREE.Color('#7fb35c')], tmp = new THREE.Color();

  const TONE = { blue: new THREE.Color('#2f7fc1'), gold: new THREE.Color('#aebbd6'), pale: new THREE.Color('#ffb81f') };
  let want = { towers: null, plots: [], pick: null, labels: {} };
  const v = new THREE.Vector3();
  return {
    show(d) { want = d; },
    label(name) {
      const l = want.labels[name]; if (!l) return null;
      if (l.tower !== undefined) return towers[l.tower].localToWorld(v.set(0, towers[l.tower].userData.h + 0.25, 0));
      if (l.plot !== undefined) return plots[l.plot].localToWorld(v.set(0, 1.75, 0));
      return root.localToWorld(v.set(l.x, l.y, l.z ?? 0.3));
    },
    update(t, k, still) {
      towers.forEach((g, i) => {
        const u = g.userData, w = want.towers?.[i];
        u.s += ((w ? 1 : 0) - u.s) * k; g.visible = u.s > 0.01; g.scale.setScalar(Math.max(0.001, u.s)); if (!w) return;
        if (u.s < 0.1) g.position.x = w.x;
        const gap = Math.abs(w.x - g.position.x); g.position.x += (w.x - g.position.x) * k; g.position.y = still ? 0 : gap * 0.1;
        u.h += (towerHeight(w) - u.h) * k; u.body.scale.y = u.h; u.body.position.y = u.h / 2 + 0.06; u.lid.position.y = u.h + 0.06; u.body.material.color.lerp(TONE[w.tone], k);
      });
      plots.forEach((g, i) => {
        const u = g.userData, p = want.plots[i], picked = want.pick === i, size = p ? p.size * (picked ? 1.22 : 1) : 0;
        if (p) { if (u.s < 0.05) g.position.set(p.x, 0, p.z); g.position.x += (p.x - g.position.x) * k; g.position.z += (p.z - g.position.z) * k; u.kind = p.kind; }
        u.s += (size - u.s) * k; g.visible = u.s > 0.01; g.scale.setScalar(Math.max(0.001, u.s));
        g.position.y += ((picked ? 0.28 : 0) - g.position.y) * k; u.base.color.lerp(SOIL[u.kind || 0], k);
        const w = u.wet.scale.x + ((u.kind === 1 ? 1 : 0.001) - u.wet.scale.x) * k, d = u.dry.scale.x + ((u.kind === 0 ? 1 : 0.001) - u.dry.scale.x) * k;
        u.wet.scale.setScalar(w); u.dry.scale.setScalar(d); u.dry.rotation.z = still ? 0 : t * 0.3;
        u.drops.forEach((o, j) => { o.position.y = -0.22 - (still ? j * 0.08 : (t * 0.8 + j * 0.33) % 1 * 0.36); });
      });
    }
  };
}
