// Puts the farm, the three characters and the lesson pictures in one 3D scene, and directs them.
import * as THREE from 'three';
import { small } from './parts.js';
import { makeWorld } from './world.js';
import { makeGrace, makeAdvisor, makeCoach, makeSeedling } from './characters.js';
import { makeDiagrams, LAWN } from './diagrams.js';

// Each shot says what must fit in the picture: centre x and y, width, height, height of the camera.
const SHOTS = {
  meet: [-0.45, 2.35, 7.8, 6.7, 0.9], farm: [-0.35, 2.35, 7.6, 6.5, 0.9], coach: [-0.75, 2.35, 7.8, 6.6, 0.9],
  lesson: [LAWN - 0.7, 1.35, 10.2, 5, 8], reacts: [LAWN + 0.3, 1.35, 12, 5, 8]
};
// On a phone there is only room for the two people who are talking.
const NARROW = { meet: [0.5, 1.5, 3.7, 3.5, 0.5], farm: [0.6, 1.5, 3.7, 3.5, 0.5], coach: [-1.45, 1.9, 3.7, 4.2, 0.5] };
const HOME = { grace: [1.5, 0.3, -0.62], advisor: [-0.55, 0.4, 0.72], coach: [-3.1, -0.5, 0.75] };

export function makeStage(canvas, places) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.16;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 260);
  const world = makeWorld(scene), grace = makeGrace(scene), advisor = makeAdvisor(scene), coach = makeCoach(scene), seedling = makeSeedling(scene), diagrams = makeDiagrams(scene);
  // Soft light from the sky itself, which also gives the water something to reflect.
  { const box = new THREE.Scene(), copy = world.sky.clone(), pm = new THREE.PMREMGenerator(renderer); box.add(copy); scene.environment = pm.fromScene(box, 0.03).texture; scene.environmentIntensity = 0.55; pm.dispose(); }
  const people = { grace, advisor, coach }, calm = matchMedia('(prefers-reduced-motion: reduce)');

  let shot = SHOTS.meet, free = { x: 0, y: 0, w: 1, h: 1 }, spin = 0, spinTo = 0, grown = 0, growTo = 0, run = 0, snap = true;
  const cam = { x: 0.2, y: 2, d: 14, up: 0.7 };
  const wait = (s) => new Promise((r) => setTimeout(r, calm.matches ? 0 : s * 1000));

  let shotName = 'meet';
  const stage = {
    people, diagrams, world,
    shoot(name) { shot = SHOTS[name]; shotName = name; spinTo = 0; },
    turn(by) { spinTo = Math.max(-0.6, Math.min(0.6, spinTo + by)); },
    /** Set everyone in place for a mode. The page fades the picture while this happens. */
    place(mode) {
      run++; growTo = grown = 0; snap = true;
      if (mode === 'practice') { grace.put(...HOME.grace, true); advisor.put(...HOME.advisor, true); coach.put(...HOME.coach, true); seedling.position.set(2.15, 0, 1.1); }
      else { coach.put(LAWN - 4.4, 0.9, 0.42, true); grace.put(LAWN + 4.9, 0.7, -0.5, true); advisor.put(LAWN - 30, -3, 0.5, true); seedling.position.set(LAWN + 5.4, 0, 1.6); }
      coach.boards(false);
    },
    /** The advisor talks to Grace, or turns round to ask the coach, who steps closer. */
    face(who) {
      if (who === 'coach') { advisor.put(-0.45, 0.4, -1.05); coach.put(-2.55, 0.2, 0.75); } else { advisor.put(...HOME.advisor); coach.put(...HOME.coach); }
    },
    /** The short "live photo" moments, about three seconds each. */
    async moment(name) {
      const id = ++run, home = grace.root.position.x > 20 ? [LAWN + 4.9, 0.7, -0.5] : HOME.grace, still = () => id === run, farm = home === HOME.grace;
      growTo = 0; grace.put(...home);
      if (name === 'ready') grace.pose('idle');
      if (name === 'plant') { grace.put(home[0], home[1], 0.25); grace.pose('crouch'); await wait(0.9); if (!still()) return; growTo = 1; await wait(1.5); if (!still()) return; grace.put(...home); grace.pose('hopeful'); }
      if (name === 'settle') { grace.pose('understood'); await wait(2.4); if (!still()) return; grace.put(1.4, -0.42, -0.3); grace.pose('sit'); }
      if (name === 'wait') grace.pose('understood');
      if (name === 'confused' || name === 'worried') grace.pose(name);
    },
    /** Rest while the Simple view is open, so a slow computer isn't drawing two things. */
    play(on) { if (on && !playing) { playing = true; snap = true; clock.last = performance.now(); requestAnimationFrame(frame); } else playing = on; },
    resize(rect) { free = rect; }
  };

  let from = null, playing = false;
  canvas.addEventListener('pointerdown', (e) => { from = [e.clientX, spinTo]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => { if (from) spinTo = Math.max(-0.6, Math.min(0.6, from[1] - (e.clientX - from[0]) * 0.003)); });
  ['pointerup', 'pointercancel'].forEach((n) => canvas.addEventListener(n, () => { from = null; }));

  // Start sharp, then lower the detail if this computer can't keep up.
  let ratio = Math.min(devicePixelRatio, 1.5), slow = 0, frames = 0, odd = false;
  const ease = (ms) => {
    if (++frames < 12 || document.hidden) return;
    slow += ((ms > 45 ? 1 : 0) - slow) * 0.12;
    if (slow > 0.75 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); slow = 0; frames = 0; }
  };
  const v = new THREE.Vector3(), clock = { last: performance.now(), t: 0 };
  function frame(now) {
    if (!playing) return;
    ease(now - clock.last); const dt = Math.min(0.1, (now - clock.last) / 1000), still = calm.matches; clock.last = now; if (!still) clock.t += dt;
    const W = innerWidth, H = innerHeight, k = still || snap ? 1 : 1 - Math.exp(-dt * 3.2);
    if (canvas.width !== Math.floor(W * ratio) || canvas.height !== Math.floor(H * ratio)) { renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); }

    const [x, y, w, h, up] = (W <= 860 && NARROW[shotName]) || shot, tan = Math.tan(Math.PI / 12), dist = Math.max(h * H / free.h, w * H / free.w) / (2 * tan);
    cam.x += (x - cam.x) * k; cam.y += (y - cam.y) * k; cam.d += (dist - cam.d) * k; cam.up += (up - cam.up) * k; spin += (spinTo - spin) * k;
    camera.aspect = W / H; camera.fov = 30;
    camera.position.set(cam.x + Math.sin(spin) * cam.d, Math.max(0.6, cam.y + cam.up), Math.cos(spin) * cam.d); camera.lookAt(cam.x, cam.y, 0);
    // Keep the action centred in the space the panel leaves free.
    camera.setViewOffset(W, H, W / 2 - (free.x + free.w / 2), H / 2 - (free.y + free.h / 2), W, H); camera.updateMatrixWorld();

    world.update(clock.t, still || snap ? 1 : 1 - Math.exp(-dt * 1.6), cam);
    Object.values(people).forEach((p) => p.update(clock.t, dt, still));
    grown += (growTo - grown) * (still ? 1 : 1 - Math.exp(-dt * 2.6)); seedling.grow(grown);
    diagrams.update(clock.t, still ? 1 : 1 - Math.exp(-dt * 5), still);
    renderer.shadowMap.needsUpdate = snap || (odd = !odd); renderer.render(scene, camera); snap = false;

    for (const [name, el] of Object.entries(places)) {
      const p = people[name.split('-')[0]] ? (name.endsWith('-feet') ? people[name.split('-')[0]].root.localToWorld(v.set(0, -0.12, 0.3)) : people[name].headTop()) : diagrams.label(name);
      if (!p || el.hidden) { el.style.visibility = 'hidden'; continue; }
      p.project(camera); const px = (p.x + 1) / 2 * W, py = (1 - p.y) / 2 * H, half = el.offsetWidth / 2 + 8;
      const inside = px > free.x - 40 && px < free.x + free.w + 40;
      el.style.visibility = inside ? 'visible' : 'hidden';
      const cx = Math.max(free.x + half, Math.min(free.x + free.w - half, px));
      const cy = name.endsWith('-feet') ? Math.min(free.y + free.h - 40, py) : Math.max((free.labels ?? free.y) + el.offsetHeight + 8, py);
      el.style.transform = `translate(${Math.round(cx)}px, ${Math.round(cy)}px) translate(-50%, ${name.endsWith('-feet') ? '0' : '-100%'})`; el.style.setProperty('--tail', `${Math.max(-half + 34, Math.min(half - 34, px - cx))}px`);
    }
    requestAnimationFrame(frame);
  }
  return stage;
}
