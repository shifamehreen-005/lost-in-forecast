// Grace, the advisor and the coach. Each is a jointed body plus a face, moved by simple poses.
import * as THREE from 'three';
import { F, inWords, kinds } from './picture.js';
import { bake, strands, rnd, mat, cloth, mesh, ball, lathe, tube, print, weave, grain, foliage } from './parts.js';

const THIGH = 0.46, SHIN = 0.46, FOOT = 0.17;
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 8, 18);
const REST = { arm: [0.05, 0.16, -0.25], arm2: [0.05, 0.16, -0.25], thigh: 0, knee: 0, lean: 0, turn: 0, tilt: 0, nod: 0, look: [0, 0], brow: 0, browIn: 0, uneven: 0, smile: 0.35, open: 0, lid: 0 };
// arm is the right arm, arm2 the left: [forward lift, out to the side, elbow bend]
const POSES = {
  idle: {},
  welcome: { arm: [-0.3, 2.35, -0.5], smile: 0.9, open: 0.35, tilt: 0.06 },
  listen: { lean: 0.07, tilt: 0.13, brow: 0.35, smile: 0.1, arm: [-0.45, 0.05, -1.45], arm2: [-0.45, 0.05, -1.45], nod: 0.04 },
  talk: { arm: [-0.75, 0.3, -1.05], arm2: [-0.35, 0.2, -1.1], smile: 0.55, brow: 0.2 },
  confused: { tilt: -0.24, turn: 0.1, arm: [-1.55, 0.95, -2.05], arm2: [-0.3, 0.15, -1.2], brow: 0.45, uneven: 0.8, browIn: 0.35, smile: -0.4, look: [0.35, 0.4], lid: 0.12 },
  hopeful: { arm: [-0.6, 0.2, -1.75], arm2: [-0.6, 0.2, -1.75], smile: 0.95, open: 0.3, brow: 0.5, nod: -0.08 },
  worried: { arm: [-0.55, 0.02, -1.95], arm2: [-0.55, 0.02, -1.95], smile: -0.55, browIn: 0.85, brow: 0.3, nod: 0.12, lean: 0.05 },
  understood: { arm: [-0.5, -0.12, -1.75], smile: 0.8, brow: 0.2, nod: 0.05, lid: 0.12 },
  think: { arm: [-0.95, -0.05, -2.15], arm2: [-0.4, -0.05, -1.45], tilt: 0.1, brow: 0.25, smile: 0.1, look: [-0.2, 0.25] },
  ask: { arm: [-0.7, 0.45, -1.1], arm2: [-0.5, 0.1, -1.25], tilt: 0.12, brow: 0.45, uneven: 0.4, smile: 0.05, open: 0.1 },
  point: { arm: [-1.15, 0.55, -0.35], arm2: [-0.4, 0.15, -1.2], smile: 0.6, open: 0.15, brow: 0.3 },
  cheer: { arm: [-0.4, 2.5, -0.55], arm2: [-0.4, 2.5, -0.55], smile: 1, open: 0.55, brow: 0.5 },
  crouch: { thigh: -1.95, knee: 2.25, lean: 0.62, nod: 0.22, arm: [-0.75, 0.02, -0.35], arm2: [-0.75, 0.02, -0.35], smile: 0.75, lid: 0.2 },
  sit: { thigh: -1.42, knee: 1.42, lean: 0.06, arm: [-0.72, 0.06, -0.75], arm2: [-0.72, 0.06, -0.75], smile: 0.45, look: [0.15, 0.25], nod: -0.12, browIn: 0.15, brow: 0.15 }
};

function makeBody(skinColor, o) {
  const root = new THREE.Group(), hips = new THREE.Group(), torso = new THREE.Group(), neck = new THREE.Group(), head = new THREE.Group();
  root.add(hips); hips.add(torso); torso.add(neck); neck.position.y = 0.86; neck.add(head); head.position.y = 0.42; head.scale.setScalar(0.8);
  const skin = mat(skinColor, { roughness: 0.72, bumpScale: 0.35 }), deep = mat(new THREE.Color(skinColor).multiplyScalar(0.6), { roughness: 0.6 });
  mesh(cap(0.12, 0.14), skin, neck, [0, 0.03, 0]);

  // Head: a wide, soft shape with a chin.
  const hg = new THREE.SphereGeometry(1, 40, 32), p = hg.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), f = y < 0 ? 1 - 0.07 * y * y : 1; p.setXYZ(i, p.getX(i) * f, y, p.getZ(i) * (y < 0 ? 1 - 0.05 * y * y : 1)); }
  hg.computeVertexNormals(); mesh(hg, skin, head, [0, 0, 0], [0.44, 0.49, 0.42]);
  const face = (x, y) => 0.42 * Math.sqrt(Math.max(0, 1 - (x / 0.44) ** 2 - (y / 0.49) ** 2));
  [-1, 1].forEach((d) => { mesh(ball, skin, head, [d * 0.435, -0.02, -0.01], [0.055, 0.1, 0.075]); mesh(ball, deep, head, [d * 0.46, -0.02, 0.02], [0.03, 0.055, 0.04]); });
  mesh(ball, skin, head, [0, -0.045, 0.425], [0.075, 0.06, 0.06]); mesh(ball, skin, head, [0, 0.02, 0.4], [0.035, 0.09, 0.04]);

  const white = mat('#fbf7ef', { roughness: 0.25 }), iris = mat('#4b2a17', { roughness: 0.2 }), black = mat('#120b08', { roughness: 0.15 }), glint = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const eyes = [], lids = [], brows = [];
  [-1, 1].forEach((d) => {
    const e = new THREE.Group(); e.position.set(d * 0.158, 0.075, 0.335); head.add(e);
    const w = mesh(ball, white, e, [0, 0, 0], [0.098, 0.108, 0.08]); w.castShadow = false;
    const g = new THREE.Group(); e.add(g); eyes.push(g);
    mesh(ball, iris, g, [0, 0, 0.055], [0.055, 0.06, 0.03]); mesh(ball, black, g, [0, 0, 0.071], [0.034, 0.038, 0.018]); mesh(ball, glint, g, [0.02, 0.024, 0.086], 0.011);
    const lid = mesh(new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2), skin, e, [0, 0, 0], [0.107, 0.116, 0.094]); lids.push(lid);
    const b = mesh(tube([[-0.085, -0.012, -0.01], [0, 0.014, 0.008], [0.085, -0.012, -0.01]], 0.02), mat(o.brows || '#1d1410'), head, [d * 0.16, 0.245, 0.385]); brows.push(b);
  });
  const lip = mesh(ball, mat('#5a2a22', { roughness: 0.5 }), head), hole = mesh(ball, mat('#3a1512'), head, [0, -0.225, 0.352]), teeth = mesh(ball, white, head, [0, -0.2, 0.362]);
  let mouthNow = null;
  const mouth = (smile, open) => {
    const id = smile.toFixed(2) + open.toFixed(2); if (id === mouthNow) return; mouthNow = id;
    const w = 0.105 + 0.035 * Math.max(0, smile), y = -0.215, pts = [-1, -0.5, 0, 0.5, 1].map((q) => { const x = q * w, yy = y + smile * 0.05 * (q * q * 1.7 - 0.7); return [x, yy, face(x, yy) + 0.006]; });
    lip.geometry.dispose(); lip.geometry = tube(pts, 0.013, 16);
    hole.scale.set(w * 0.82, 0.012 + open * 0.07, 0.03); hole.visible = open > 0.06; hole.position.y = y - 0.02 - open * 0.03; hole.position.z = face(0, hole.position.y) - 0.012;
    teeth.scale.set(w * 0.6, open * 0.02, 0.022); teeth.visible = open > 0.12; teeth.position.y = y - 0.024; teeth.position.z = face(0, teeth.position.y) + 0.002;
  };

  // Arms and legs.
  const arms = [-1, 1].map((d) => {
    const s = new THREE.Group(), e = new THREE.Group(), h = new THREE.Group(); s.position.set(d * (o.wide || 0.34), 0.7, 0); torso.add(s);
    mesh(cap(0.115, 0.26), o.sleeve, s, [0, -0.16, 0]); e.position.y = -0.35; s.add(e);
    mesh(cap(o.bare ? 0.078 : 0.1, 0.24), o.bare ? skin : o.sleeve, e, [0, -0.14, 0]);
    if (o.bare) mesh(new THREE.TorusGeometry(0.098, 0.028, 8, 20), o.sleeve, e, [0, 0.02, 0], null, [Math.PI / 2, 0, 0]);
    h.position.y = -0.34; e.add(h); mesh(ball, skin, h, [0, -0.03, 0], [0.075, 0.095, 0.05]);
    [-0.045, -0.015, 0.015, 0.045].forEach((x, i) => mesh(cap(0.019, 0.06), skin, h, [x, -0.14 + Math.abs(i - 1.5) * 0.008, 0.012], null, [-0.25, 0, x * 2])); mesh(cap(0.022, 0.05), skin, h, [-d * 0.075, -0.05, 0.03], null, [-0.4, 0, -d * 0.6]);
    return { s, e, h, d };
  });
  const legs = [-1, 1].map((d) => {
    const t = new THREE.Group(), k = new THREE.Group(), f = new THREE.Group(); t.position.set(d * 0.155, 0, 0); hips.add(t);
    mesh(cap(0.15, THIGH - 0.12), o.trousers, t, [0, -THIGH / 2, 0]); k.position.y = -THIGH; t.add(k); mesh(cap(0.128, SHIN - 0.14), o.trousers, k, [0, -SHIN / 2 + 0.02, 0]);
    f.position.y = -SHIN; k.add(f); o.shoe(f, d); return { t, k, f };
  });
  mesh(ball, o.trousers, hips, [0, 0.02, 0], [0.31, 0.2, 0.23]);

  const st = JSON.parse(JSON.stringify(REST));
  let pose = 'idle', target = REST, talking = 0, phase = rnd(6), blinkAt = 2, place = [0, 0, 0], step = 0;
  const me = {
    root, hips, torso, neck, head, arms, skin, deep, face,
    done() { const live = new Set([...lids, ...brows, lip, hole, teeth]), groups = []; root.traverse((o) => { if (o.isGroup) groups.push(o); }); groups.forEach((g) => bake(g, live)); },
    pose(name) { pose = name; target = { ...REST, ...POSES[name] }; },
    talk(seconds) { talking = seconds; },
    put(x, z, ry, jump) { place = [x, z, ry]; if (jump) { root.position.set(x, 0, z); root.rotation.y = ry; } },
    headTop: () => head.localToWorld(new THREE.Vector3(0, 0.62, 0)),
    update(t, dt, still) {
      const k = still ? 1 : 1 - Math.exp(-dt * 6.5);
      for (const q in st) { const a = target[q]; if (Array.isArray(a)) a.forEach((v, i) => { st[q][i] += (v - st[q][i]) * k; }); else st[q] += (a - st[q]) * k; }
      const dx = place[0] - root.position.x, dz = place[1] - root.position.z, dist = Math.hypot(dx, dz), walk = !still && dist > 0.06;
      if (still || !walk) { root.position.x += dx * k; root.position.z += dz * k; root.rotation.y += (place[2] - root.rotation.y) * k; } else {
        const v = Math.min(1, dt * 2.1 / dist); root.position.x += dx * v; root.position.z += dz * v; root.rotation.y += (Math.atan2(dx, dz) - root.rotation.y) * k;
      }
      step += ((walk ? 1 : 0) - step) * k;
      const sw = Math.sin(t * 8.5) * step, breath = still ? 0 : Math.sin(t * 1.7 + phase);
      if (talking > 0) talking -= dt;
      const chat = talking > 0 && !still ? Math.abs(Math.sin(t * 9) * Math.sin(t * 3.7)) : 0;
      legs.forEach((l, i) => { const s = i ? 1 : -1, a = st.thigh + sw * s * 0.55, b = st.knee + Math.max(0, -sw * s) * 0.7; l.t.rotation.x = a; l.k.rotation.x = b; l.f.rotation.x = -(a + b); l.t.rotation.z = (i ? 1 : -1) * Math.min(0.3, Math.abs(st.thigh) * 0.12); });
      hips.position.y = FOOT + SHIN * Math.cos(st.thigh + st.knee) + THIGH * Math.cos(st.thigh) + Math.abs(sw) * 0.03;
      torso.rotation.x = st.lean + breath * 0.008; torso.scale.y = 1 + breath * 0.006;
      arms.forEach(({ s, e, d }, i) => { const a = i ? st.arm2 : st.arm; s.rotation.set(a[0] + sw * (i ? -0.5 : 0.5) + (pose === 'talk' || pose === 'point' ? chat * 0.12 : 0), 0, d * (a[1] + breath * 0.01 + (pose === 'cheer' && !still ? Math.sin(t * 7) * 0.12 : 0) + (pose === 'welcome' && !still ? Math.sin(t * 6) * 0.16 : 0))); e.rotation.x = a[2] - (pose === 'confused' && !i && !still ? Math.sin(t * 7) * 0.07 : 0); });
      neck.rotation.set(st.nod - st.lean * 0.5 + (pose === 'understood' && !still ? Math.sin(t * 3.4) * 0.06 : 0) + chat * 0.03, st.turn, st.tilt + breath * 0.012);
      const wander = still ? 0 : Math.sin(t * 0.5 + phase) * 0.08;
      eyes.forEach((g) => g.rotation.set(-st.look[1], st.look[0] + wander, 0));
      if (t > blinkAt + 0.16) blinkAt = t + 2 + rnd(3);
      const blink = !still && t > blinkAt ? 1 : 0;
      lids.forEach((l) => { l.rotation.x = -0.72 + st.lid * 1.6 + blink * 1.75; });
      brows.forEach((b, i) => { const d = i ? 1 : -1; b.position.y = 0.23 + st.brow * 0.05 + (i ? 0 : st.uneven * 0.045); b.position.z = face(0.16, b.position.y) + 0.018; b.rotation.z = -d * st.browIn * 0.36; });
      mouth(st.smile, Math.max(st.open, chat * 0.6));
    }
  };
  return me;
}

const jacket = (m, parent, gap, pts) => { const g = mesh(lathe(pts, gap, Math.PI * 2 - gap * 2), m, parent, [0, 0, 0], [1, 1, 0.76]); m.side = THREE.DoubleSide; return g; };
const shirt = [[0.0, -0.1], [0.29, -0.08], [0.31, 0.12], [0.33, 0.4], [0.34, 0.62], [0.27, 0.78], [0.13, 0.86], [0, 0.87]];

export function makeGrace(scene) {
  const old = cloth('#7f8a63'), wrap = cloth('#ffffff', { map: print, bumpScale: 0.8 }), boot = mat('#39453f', { roughness: 0.55 }), mud = mat('#8a6340', { roughness: 1 });
  const c = makeBody('#a0633d', { sleeve: old, bare: true, trousers: cloth('#6b5a4a'), brows: '#5b5049', wide: 0.35, shoe: (f) => {
    mesh(cap(0.145, 0.16), boot, f, [0, 0.07, 0]); mesh(new THREE.TorusGeometry(0.142, 0.024, 8, 22), boot, f, [0, 0.2, 0], null, [Math.PI / 2, 0, 0]);
    mesh(ball, boot, f, [0, -0.07, 0.1], [0.14, 0.1, 0.22]); mesh(ball, mud, f, [0, -0.115, 0.1], [0.147, 0.055, 0.23]);
  } });
  scene.add(c.root);
  mesh(lathe(shirt), old, c.torso, [0, 0, 0], [1.04, 1, 0.82]);
  // Printed wrap over the trousers, a worn apron, and two patches.
  mesh(lathe([[0.325, 0.24], [0.35, 0.1], [0.4, -0.1], [0.42, -0.26], [0.4, -0.27]]), wrap, c.torso, [0, 0, 0], [1, 1, 0.86]).material.side = THREE.DoubleSide;
  const apron = cloth('#c9b48c'); apron.side = THREE.DoubleSide;
  mesh(lathe([[0.355, 0.56], [0.352, 0.3], [0.385, 0.02], [0.44, -0.2]], -0.62, 1.24), apron, c.torso, [0, 0, 0], [1.02, 1, 0.9]);
  mesh(lathe([[0.366, 0.3], [0.366, 0.24]]), cloth('#8c6b45', { side: THREE.DoubleSide }), c.torso, [0, 0, 0], [1.02, 1, 0.88]);
  const patch = (color, x, y, z, ry, rz) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(0.12, ry, rz); c.torso.add(g); mesh(new THREE.BoxGeometry(0.13, 0.12, 0.012), cloth(color), g); for (let i = 0; i < 4; i++) { const v = -0.045 + i * 0.03; [[v, 0.056], [v, -0.056]].forEach(([a, b]) => mesh(new THREE.BoxGeometry(0.006, 0.026, 0.006), mat('#f1e4c5'), g, [a, b, 0.009])); } };
  patch('#7d8f9b', 0.15, -0.02, 0.348, 0.35, 0.1); patch('#a9543c', -0.17, 0.42, 0.29, -0.45, -0.14);
  // Head wrap, grey curls and a few lines on her face.
  mesh(new THREE.SphereGeometry(1, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.52), wrap, c.head, [0, 0.14, -0.045], [0.47, 0.44, 0.47], [-0.3, 0, 0]);
  mesh(new THREE.TorusGeometry(0.452, 0.052, 12, 44), wrap, c.head, [0, 0.285, -0.03], [0.93, 0.95, 1], [Math.PI / 2 - 0.3, 0, 0]);
  mesh(ball, wrap, c.head, [0.17, 0.55, 0.12], [0.15, 0.115, 0.13]); mesh(ball, wrap, c.head, [0.33, 0.55, 0.08], [0.15, 0.06, 0.08], [0, 0.3, 0.5]); mesh(ball, wrap, c.head, [0.06, 0.63, 0.1], [0.07, 0.13, 0.07], [0, 0, 0.5]);
  const grey = mat('#a39c93', { roughness: 1 }); [-1, 1].forEach((d) => [[0.405, 0.12, 0.12], [0.425, 0.06, 0.07], [0.385, 0.16, 0.17]].forEach(([x, y, z]) => mesh(ball, grey, c.head, [d * x, y, z], 0.04)));
  const line = (pts, r = 0.005) => mesh(tube(pts.map(([x, y]) => [x, y, c.face(x, y) + 0.001]), r), c.deep, c.head).castShadow = false;
  [-1, 1].forEach((d) => { line([[d * 0.13, -0.09], [d * 0.175, -0.16], [d * 0.185, -0.24]]); line([[d * 0.1, -0.055], [d * 0.16, -0.068], [d * 0.22, -0.045]]); line([[d * 0.285, 0.08], [d * 0.325, 0.1]], 0.004); line([[d * 0.285, 0.055], [d * 0.33, 0.05]], 0.004); });
  [-1, 1].forEach((d) => mesh(new THREE.TorusGeometry(0.03, 0.007, 8, 16), mat('#c99a3c', { metalness: 0.7, roughness: 0.3 }), c.head, [d * 0.445, -0.14, 0.01], null, [0, 1.2, 0]));
  // A long braid over one shoulder, with grey running through it.
  const dark = mat('#2a201c', { roughness: 0.95 });
  for (let i = 0; i < 9; i++) { const y = 0.74 - i * 0.085, r = 0.078 - i * 0.004; [-1, 1].forEach((d) => mesh(ball, (i + (d > 0 ? 1 : 0)) % 4 ? dark : grey, c.torso, [0.27 + d * 0.028, y - (d > 0 ? 0.03 : 0), 0.27 + Math.min(i, 3) * 0.022], [r, r * 0.95, r * 0.8], [0, 0, d * 0.6])); }
  mesh(new THREE.TorusGeometry(0.045, 0.02, 8, 16), wrap, c.torso, [0.27, 0.0, 0.335], null, [Math.PI / 2, 0, 0]); mesh(ball, dark, c.torso, [0.27, -0.06, 0.335], [0.04, 0.07, 0.035]);
  c.done(); return c;
}

export function makeAdvisor(scene) {
  const vest = cloth('#a56a35'), check = cloth('#dfe3d2'), boot = mat('#6a4227', { roughness: 0.6 }), straw = mat('#e0b978', { roughness: 0.95, bumpMap: weave, bumpScale: 4, side: THREE.DoubleSide });
  const c = makeBody('#bb7d50', { sleeve: check, bare: true, trousers: cloth('#4f6074'), shoe: (f) => {
    mesh(cap(0.135, 0.08), boot, f, [0, 0.03, 0]); mesh(ball, boot, f, [0, -0.07, 0.09], [0.13, 0.095, 0.21]); mesh(ball, mat('#3b2618'), f, [0, -0.12, 0.09], [0.137, 0.045, 0.22]);
    mesh(new THREE.TorusGeometry(0.128, 0.04, 8, 22), cloth('#6f8196'), f, [0, 0.13, 0], null, [Math.PI / 2, 0, 0]);
  } });
  scene.add(c.root);
  mesh(lathe(shirt), check, c.torso, [0, 0, 0], [1, 1, 0.78]);
  jacket(vest, c.torso, 0.42, [[0.35, -0.14], [0.36, 0.1], [0.375, 0.4], [0.365, 0.62], [0.27, 0.8], [0.17, 0.84]]);
  [-1, 1].forEach((d) => { mesh(new THREE.BoxGeometry(0.15, 0.14, 0.03), vest, c.torso, [d * 0.23, 0.06, 0.255], null, [0, d * 0.55, 0]); mesh(new THREE.BoxGeometry(0.16, 0.04, 0.035), cloth('#8c572a'), c.torso, [d * 0.23, 0.13, 0.26], null, [0, d * 0.55, 0]); mesh(new THREE.BoxGeometry(0.13, 0.045, 0.05), check, c.torso, [d * 0.085, 0.82, 0.13], null, [0.5, d * 0.4, d * -0.5]); });
  // Name badge: the office half of the job.
  mesh(tube([[-0.1, 0.8, 0.13], [-0.05, 0.6, 0.27], [0, 0.47, 0.275]], 0.008), mat('#2e6f73'), c.torso); mesh(tube([[0.1, 0.8, 0.13], [0.05, 0.6, 0.27], [0, 0.47, 0.275]], 0.008), mat('#2e6f73'), c.torso);
  mesh(new THREE.BoxGeometry(0.12, 0.15, 0.014), mat('#fbf8ee'), c.torso, [0, 0.39, 0.272]); mesh(new THREE.BoxGeometry(0.12, 0.04, 0.016), mat('#2e6f73'), c.torso, [0, 0.445, 0.272]);
  // Straw hat: the farmer half.
  const brim = []; for (let i = 0; i <= 10; i++) { const u = i / 10; brim.push([0.43 + u * 0.36, Math.sin(u * 3) * -0.05 + u * u * 0.07]); }
  mesh(lathe(brim), straw, c.head, [0, 0.235, -0.04], null, [-0.14, 0, 0]); mesh(lathe([[0.445, 0], [0.42, 0.18], [0.36, 0.32], [0.2, 0.37], [0, 0.35]]), straw, c.head, [0, 0.23, -0.04], null, [-0.14, 0, 0]); mesh(lathe([[0.452, 0], [0.442, 0.09]]), cloth('#8a3f2c', { side: THREE.DoubleSide }), c.head, [0, 0.24, -0.04], null, [-0.14, 0, 0]);
  strands(c.head, [mat('#33241c', { roughness: 0.95 }), mat('#7a6e65', { roughness: 0.95 })], 30, { from: 0.98, to: 5.3, low: 0.06, r: 0.052 });
  // A moulded moustache, a little grey.
  [-1, 1].forEach((d) => { for (let i = 0; i < 4; i++) mesh(tube([[d * 0.008, -0.115 - i * 0.012, 0.425], [d * 0.08, -0.125 - i * 0.012, 0.42], [d * (0.16 - i * 0.012), -0.17 - i * 0.008, 0.375]], 0.02), mat(i === 1 ? '#8d857d' : '#3a2c25', { roughness: 1 }), c.head); });
  // Clipboard in the left hand.
  const cb = new THREE.Group(); cb.position.set(-0.04, -0.13, 0.08); cb.rotation.set(1.05, 0, 0.12); c.arms[1].h.add(cb);
  mesh(new THREE.BoxGeometry(0.34, 0.44, 0.02), mat('#8b5e38'), cb); mesh(new THREE.BoxGeometry(0.29, 0.37, 0.01), mat('#fffdf4'), cb, [0, -0.015, 0.014]); mesh(new THREE.BoxGeometry(0.12, 0.04, 0.03), mat('#9aa0a3', { metalness: 0.7, roughness: 0.3 }), cb, [0, 0.2, 0.018]);
  for (let i = 0; i < 10; i++) mesh(ball, mat(i < 7 ? '#e39a25' : '#2f7fc1'), cb, [-0.1 + (i % 5) * 0.05, 0.08 - Math.floor(i / 5) * 0.06, 0.022], [0.019, 0.019, 0.006]);
  c.done(); return c;
}

function chart(paint, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = '#fffdf6'; g.fillRect(0, 0, w, h); g.fillStyle = '#17361f'; g.textAlign = 'center'; paint(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function makeCoach(scene) {
  const teal = cloth('#2f6f70'), tee = cloth('#e3a63a'), leather = mat('#74452b', { roughness: 0.45 }), sole = mat('#f5efe2');
  const c = makeBody('#8f5735', { sleeve: teal, trousers: cloth('#3b4350'), shoe: (f) => { mesh(ball, leather, f, [0, -0.055, 0.075], [0.125, 0.1, 0.21]); mesh(ball, sole, f, [0, -0.125, 0.08], [0.137, 0.045, 0.225]); for (let i = 0; i < 3; i++) mesh(cap(0.01, 0.08), sole, f, [0, 0.02 - i * 0.018, 0.13 + i * 0.045], null, [0, 0, Math.PI / 2]); } });
  scene.add(c.root);
  mesh(lathe(shirt), tee, c.torso, [0, 0, 0], [1, 1, 0.78]);
  jacket(teal, c.torso, 0.36, [[0.4, -0.3], [0.375, -0.1], [0.36, 0.12], [0.375, 0.4], [0.37, 0.62], [0.28, 0.8], [0.17, 0.86]]);
  [-1, 1].forEach((d) => { mesh(tube([[d * 0.15, 0.85, 0.05], [d * 0.17, 0.7, 0.215], [d * 0.13, 0.42, 0.27]], 0.032), teal, c.torso); mesh(new THREE.BoxGeometry(0.14, 0.03, 0.02), teal, c.torso, [d * 0.25, 0.05, 0.245], null, [0, d * 0.6, 0]); });
  const hair = mat('#1a1310', { roughness: 1 }); for (let i = 0; i < 230; i++) { const y = Math.pow(rnd(), 0.8), a = rnd(6.28), q = Math.sqrt(1 - y * y), z = Math.cos(a) * q; if (z > 0.5 && y < 0.62) continue; mesh(ball, hair, c.head, [Math.sin(a) * q * 0.445, 0.06 + y * 0.47, z * 0.43 - 0.035], rnd(0.055, 0.085)); }
  const frame = mat('#2b211b', { roughness: 0.3 }); [-1, 1].forEach((d) => { mesh(new THREE.TorusGeometry(0.118, 0.012, 10, 32), frame, c.head, [d * 0.16, 0.07, 0.435], null, [0, d * 0.18, 0]); mesh(cap(0.009, 0.36), frame, c.head, [d * 0.365, 0.09, 0.22], null, [Math.PI / 2, 0, d * 0.32]); }); mesh(cap(0.01, 0.05), frame, c.head, [0, 0.085, 0.455], null, [0, 0, Math.PI / 2]);
  // A floating board with the whole forecast. repaint() redraws it when another report is chosen.
  const paintBoard = (g) => {
    if (!F.counts) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 460, 310); g.fillStyle = '#1a2340'; g.textAlign = 'center'; g.font = '600 30px "Public Sans", sans-serif'; g.fillText(F.lead || 'Most likely', 230, 130); g.font = '600 44px "Public Sans", sans-serif'; g.fillText({ drier: 'Drier', normal: 'About usual', wetter: 'Wetter' }[F.expects] || 'Not clear', 230, 190); return; }
    const list = kinds(), wide = list.length > 10 ? 10 : 5, step = wide === 10 ? 41 : 80;
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 460, 310); g.fillStyle = '#1a2340'; g.textAlign = 'center'; g.font = '600 30px "Public Sans", sans-serif'; g.fillText(`${F.n} seasons like this one`, 230, 56);
    list.forEach((k, i) => { g.fillStyle = ['#ffb81f', '#1677e6', '#aebbd6'][k]; const s = step * 0.8; g.fillRect(230 + (i % wide - (wide - 1) / 2) * step - s / 2, 122 + Math.floor(i / wide) * step - s / 2, s, s); });
    g.fillStyle = '#1a2340'; g.font = '600 26px "Public Sans", sans-serif'; g.fillText(inWords(), 230, 278);
  };
  const boards = [
[chart(paintBoard, 460, 310), 1.5, 1.01, [0.1, 3.62, 0.1], -0.6]
  ].map(([t, w, h, p, ry]) => { const g = new THREE.Group(); g.position.set(...p); g.rotation.y = ry; c.root.add(g); mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.05), mat('#ffffff', { roughness: 0.4 }), g); const f = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), g, [0, 0, 0.028]); f.castShadow = false; g.userData = { y: p[1], s: 1 }; return g; });
  c.repaint = () => boards.forEach((g) => { const t = g.children[1].material.map; paintBoard(t.image.getContext('2d')); t.needsUpdate = true; });
  c.boards = (on) => boards.forEach((g) => { g.userData.on = on; });
  const base = c.update; c.boards(true);
  c.update = (t, dt, still) => { base(t, dt, still); boards.forEach((g, i) => { g.userData.s += ((g.userData.on ? 1 : 0.001) - g.userData.s) * (still ? 1 : 1 - Math.exp(-dt * 6)); g.scale.setScalar(Math.max(0.001, g.userData.s)); g.position.y = g.userData.y + (still ? 0 : Math.sin(t * 1.2 + i * 2) * 0.035); }); };
  c.done(); return c;
}

/** A coffee seedling that grows from 0 to 1. */
export function makeSeedling(scene) {
  const g = new THREE.Group(); scene.add(g);
  mesh(ball, mat('#6e4829', { roughness: 1, bumpMap: grain, bumpScale: 3 }), g, [0, 0.03, 0], [0.24, 0.09, 0.22]);
  const plant = new THREE.Group(); g.add(plant); mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.5, 8), mat('#5b8f3c'), plant, [0, 0.28, 0]);
  foliage(plant, [[0, 0.5, 0, 0.13]], 34, 0.12, ['#4f9a3e', '#74b84c', '#95cc5a']);
  g.grow = (v) => { g.visible = v > 0.01; plant.scale.setScalar(Math.max(0.001, v)); };
  g.grow(0); return g;
}
