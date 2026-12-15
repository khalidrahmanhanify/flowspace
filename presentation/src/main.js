import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { buildDesk, MONITOR, PHONE } from './models.js';
import { ScreenSurface, loadScreens } from './screen.js';
import { createExtras } from './extras.js';
import { slides, tour, PRESENTER, TEAM, DEFAULT_LIVE_URL } from './slides.js';
import './style.css';

const $ = (id) => document.getElementById(id);
const LIVE_URL = new URLSearchParams(location.search).get('live') || DEFAULT_LIVE_URL;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Captures are inlined as data URLs at build time.
const screenUrls = Object.fromEntries(
  Object.entries(import.meta.glob('./screens/*.jpg', { eager: true, import: 'default' })).map(
    ([path, url]) => [path.split('/').pop().replace('.jpg', ''), url],
  ),
);

// ---- renderer ------------------------------------------------------------------------
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
RectAreaLightUniformsLib.init();

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.05, 80);
camera.position.set(4.6, 2.8, 6.2);

const composer = new EffectComposer(
  renderer,
  new THREE.WebGLRenderTarget(innerWidth, innerHeight, { samples: 4, type: THREE.HalfFloatType }),
);
composer.setPixelRatio(Math.min(devicePixelRatio, 2));
composer.addPass(new RenderPass(scene, camera));
// Threshold above 1: only deliberately over-bright (HDR) accents glow, never lit white objects.
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.4, 0.6, 1.7);
composer.addPass(bloom);
composer.addPass(new OutputPass());

// ---- lights ---------------------------------------------------------------------------
scene.add(new THREE.HemisphereLight('#dfe9e4', '#0b1512', 0.55));
const key = new THREE.DirectionalLight('#fff6ea', 2.3);
key.position.set(3.2, 6.5, 4.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -4;
key.shadow.camera.right = 4;
key.shadow.camera.top = 4;
key.shadow.camera.bottom = -4;
key.shadow.camera.near = 1;
key.shadow.camera.far = 18;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 4;
scene.add(key);
const rim = new THREE.SpotLight('#d9f83f', 60, 12, 0.7, 0.6, 2);
rim.position.set(-1.2, 3.2, -3.4);
rim.target.position.set(0, 0.8, -0.4);
scene.add(rim, rim.target);
const fill = new THREE.PointLight('#a184f2', 14, 9, 2);
fill.position.set(-3.6, 1.6, 1.6);
scene.add(fill);
const screenGlow = new THREE.RectAreaLight('#e8f1ff', 1.1, MONITOR.screenW, MONITOR.screenH);
scene.add(screenGlow);

// ---- studio floor, grid, particles -----------------------------------------------------
function radial(size, stops) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
const FLOOR_Y = -2.09;
const floor = new THREE.Mesh(
  new THREE.CircleGeometry(13, 96),
  new THREE.MeshStandardMaterial({
    color: '#0d1613',
    roughness: 0.38,
    metalness: 0.2,
    transparent: true,
    alphaMap: radial(512, [
      [0, '#fff'],
      [0.55, '#bbb'],
      [1, '#000'],
    ]),
  }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = FLOOR_Y;
floor.receiveShadow = true;
scene.add(floor);

const gridCanvas = document.createElement('canvas');
gridCanvas.width = gridCanvas.height = 2048;
{
  const g = gridCanvas.getContext('2d');
  g.strokeStyle = 'rgba(217,248,63,0.9)';
  g.lineWidth = 2;
  for (let i = 0; i <= 2048; i += 64) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i, 2048);
    g.moveTo(0, i);
    g.lineTo(2048, i);
    g.stroke();
  }
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createRadialGradient(1024, 1024, 0, 1024, 1024, 1024);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.7, 'rgba(0,0,0,0.25)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 2048, 2048);
}
const grid = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 24),
  new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(gridCanvas),
    transparent: true,
    opacity: 0.07,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }),
);
grid.rotation.x = -Math.PI / 2;
grid.position.y = FLOOR_Y + 0.002;
scene.add(grid);

const halo = new THREE.Mesh(
  new THREE.RingGeometry(3.05, 3.09, 160),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color('#d9f83f').multiplyScalar(2.6),
    transparent: true,
    opacity: 0.55,
    toneMapped: false,
  }),
);
halo.rotation.x = -Math.PI / 2;
halo.position.y = FLOOR_Y + 0.004;
scene.add(halo);

const dust = (() => {
  const n = 650;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 18;
    pos[i * 3 + 1] = Math.random() * 7 - 1.5;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 16 - 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sprite = radial(64, [
    [0, 'rgba(255,255,255,1)'],
    [0.4, 'rgba(255,255,255,0.35)'],
    [1, 'rgba(255,255,255,0)'],
  ]);
  const pts = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 0.045,
      map: sprite,
      color: new THREE.Color('#d9f83f').multiplyScalar(2.2),
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  scene.add(pts);
  return pts;
})();

// ---- desk & screens --------------------------------------------------------------------
const desk = buildDesk(scene, renderer);
scene.updateMatrixWorld(true);
const screenCenter = new THREE.Vector3();
desk.screen.getWorldPosition(screenCenter);
screenGlow.position.copy(screenCenter).add(new THREE.Vector3(0, 0, 0.02));
screenGlow.lookAt(screenCenter.clone().add(new THREE.Vector3(0, -0.15, 2)));

// Replaced in boot() once the font is ready (canvas labels are drawn with it).
let extras = { set() {}, update() {} };
let monitorScreen;
let phoneScreen;

// ---- camera rig --------------------------------------------------------------------------
const rig = {
  pos: camera.position.clone(),
  target: new THREE.Vector3(0, 0.8, -0.3),
  fromPos: new THREE.Vector3(),
  fromTarget: new THREE.Vector3(),
  toPos: new THREE.Vector3(),
  toTarget: new THREE.Vector3(),
  t: 1,
  duration: 1.9,
  orbit: false,
  settled: 0,
};
const pointer = new THREE.Vector2();
const pointerSmooth = new THREE.Vector2();
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function moveCamera(shot, instant = false) {
  rig.fromPos.copy(rig.pos);
  rig.fromTarget.copy(rig.target);
  rig.toPos.copy(shot.pos);
  rig.toTarget.copy(shot.target);
  const dist = rig.fromPos.distanceTo(rig.toPos);
  rig.duration = reducedMotion ? 0.01 : THREE.MathUtils.clamp(1.2 + dist * 0.12, 1.3, 2.3);
  rig.t = instant ? 1 : 0;
  rig.orbit = !!shot.orbit;
  rig.settled = 0;
  if (instant) {
    rig.pos.copy(shot.pos);
    rig.target.copy(shot.target);
  }
}

function updateCamera(dt, time) {
  if (rig.t < 1) {
    rig.t = Math.min(1, rig.t + dt / rig.duration);
    const e = easeInOut(rig.t);
    rig.pos.lerpVectors(rig.fromPos, rig.toPos, e);
    rig.target.lerpVectors(rig.fromTarget, rig.toTarget, e);
    rig.pos.y +=
      Math.sin(Math.PI * rig.t) * Math.min(0.5, rig.fromPos.distanceTo(rig.toPos) * 0.08);
  } else {
    rig.settled += dt;
    if (rig.orbit && !reducedMotion) {
      // Slow, bounded sway around the target so the desk always stays in view.
      const a = Math.sin(rig.settled * 0.11) * 0.32;
      const off = rig.toPos.clone().sub(rig.toTarget);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      rig.pos.copy(rig.toTarget).add(off);
    }
  }
  pointerSmooth.lerp(pointer, Math.min(1, dt * 2.5));
  const fwd = rig.target.clone().sub(rig.pos);
  const dist = fwd.length();
  const right = fwd.clone().cross(camera.up).normalize();
  const up = right.clone().cross(fwd).normalize();
  const sway = demoActive ? 0.004 : 0.022;
  camera.position
    .copy(rig.pos)
    .addScaledVector(right, pointerSmooth.x * dist * sway)
    .addScaledVector(up, pointerSmooth.y * dist * sway * 0.6 + Math.sin(time * 0.6) * 0.006);
  camera.lookAt(rig.target);
}

// ---- framing helpers -------------------------------------------------------------------
function cardFraction(side) {
  if (innerWidth <= 900 || (side !== 'left' && side !== 'right')) return 0;
  const r = $('card').getBoundingClientRect();
  if (!r.width) return 0;
  return side === 'left' ? (r.right + 24) / innerWidth : (innerWidth - r.left + 24) / innerWidth;
}

function frameSurface(
  mesh,
  dims,
  { side = 'center', fill = 0.85, region = null, vfill = 0.84, lift = 0 },
) {
  mesh.updateWorldMatrix(true, false);
  const center = new THREE.Vector3();
  mesh.getWorldPosition(center);
  const m = mesh.matrixWorld.elements;
  const right = new THREE.Vector3(m[0], m[1], m[2]).normalize();
  const up = new THREE.Vector3(m[4], m[5], m[6]).normalize();
  const normal = new THREE.Vector3(m[8], m[9], m[10]).normalize();
  let w = dims.screenW;
  let h = dims.screenH;
  if (region) {
    const [x0, y0, x1, y1] = region;
    center
      .addScaledVector(right, ((x0 + x1) / 2 - 0.5) * w)
      .addScaledVector(up, ((y0 + y1) / 2 - 0.5) * h);
    w *= x1 - x0;
    h *= y1 - y0;
  }
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const tanH = tanV * camera.aspect;
  const frac = cardFraction(side);
  const free = 1 - frac;
  const d = Math.max(w / (2 * tanH * free * fill), h / (2 * tanV * vfill));
  const W = 2 * d * tanH;
  const shift = side === 'left' ? (frac / 2) * W : side === 'right' ? -(frac / 2) * W : 0;
  const target = center
    .clone()
    .addScaledVector(right, -shift)
    .addScaledVector(up, -lift * 2 * d * tanV);
  const dir = normal.clone().addScaledVector(right, 0.07).addScaledVector(up, 0.06).normalize();
  return { pos: target.clone().addScaledVector(dir, d), target };
}

function shotFor(shot) {
  if (shot.type === 'screen') return frameSurface(desk.screen, MONITOR, shot);
  if (shot.type === 'phone') return frameSurface(desk.phoneScreen, PHONE, { ...shot, vfill: 0.7 });
  const pos = new THREE.Vector3(...shot.pos);
  const target = new THREE.Vector3(...shot.target);
  // Wider screens see more; on narrow/tall screens back the camera off a little.
  const k = THREE.MathUtils.clamp(1.6 / camera.aspect, 1, 1.45);
  pos.sub(target).multiplyScalar(k).add(target);
  return { pos, target, orbit: shot.orbit };
}

// ---- slide rendering ----------------------------------------------------------------------
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
  );

function cardHTML(s) {
  if (s.layout === 'title') {
    return `
      <div class="brand big"><svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="22" fill="#0B1512"/><path d="M11 16.5c5-4 10-4 15 0s8.5 3.8 10.5-.4M8.5 23.5c5-4 10.5-4 15.5 0s9.5 4 12.5 0M12 30.5c3.8-3 7.6-3 11.4 0" fill="none" stroke="#D9F83F" stroke-width="3" stroke-linecap="round"/></svg>FlowSpace</div>
      <h1 class="hero-title">Where your team’s work <em>finds its flow.</em></h1>
      <p class="hero-lead">A multi-workspace project and team collaboration web app.</p>
      <div class="byline">
        <div class="presenter"><small>Presented by</small><strong>${esc(PRESENTER)}</strong></div>
        <div><small>Team members</small><strong>${TEAM.map(esc).join(' · ')}</strong></div>
      </div>
      <p class="meta">Web Technologies · Semester 4 · Kardan University · December 2026</p>
`;
  }
  if (s.layout === 'thanks') {
    return `
      <div class="kicker">Thank you</div>
      <h1 class="hero-title">Thank you.<br/><em>Questions?</em></h1>
      <div class="byline">
        <div class="presenter"><small>Presented by</small><strong>${esc(PRESENTER)}</strong></div>
        <div><small>Team members</small><strong>${TEAM.map(esc).join(' · ')}</strong></div>
      </div>
      <div class="cta" style="margin-top:22px"><button class="pill lg lime" data-live>Open live site ↗</button><button class="pill lg" data-demo>Screen tour (D)</button></div>`;
  }
  const parts = [];
  if (s.kicker) parts.push(`<div class="kicker">${esc(s.kicker)}</div>`);
  if (s.title) parts.push(`<h2>${esc(s.title)}</h2>`);
  if (s.lead) parts.push(`<p class="lead">${esc(s.lead)}</p>`);
  if (s.bullets)
    parts.push(`<ul class="bullets">${s.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`);
  if (s.stats)
    parts.push(
      `<div class="stats">${s.stats
        .map(
          (x) =>
            `<div class="stat"><b data-count="${x.value}">0</b><span>${esc(x.label)}</span><small>${esc(x.sub)}</small></div>`,
        )
        .join('')}</div>`,
    );
  if (s.next)
    parts.push(
      `<p class="next-label">Next steps</p><div class="chips">${s.next.map((n) => `<span>${esc(n)}</span>`).join('')}</div>`,
    );
  if (s.demoCta)
    parts.push(
      `<div class="cta"><button class="pill lg lime" data-demo>Start screen tour (D)</button><button class="pill lg" data-live>Open live site ↗</button></div>`,
    );
  return parts.join('');
}

function countUp(card) {
  for (const el of card.querySelectorAll('[data-count]')) {
    const to = Number(el.dataset.count);
    const start = performance.now() + 350;
    const step = (now) => {
      const t = THREE.MathUtils.clamp((now - start) / 1300, 0, 1);
      el.textContent = String(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}

// ---- state ---------------------------------------------------------------------------
let index = 0;
let demoActive = false;
let tourIndex = 0;
let startedAt = null;

function renderCard(s) {
  const card = $('card');
  card.className = 'card';
  card.innerHTML = cardHTML(s);
  card.classList.add(
    s.layout === 'title' || s.layout === 'thanks'
      ? s.layout
      : s.layout === 'bottom'
        ? 'bottom'
        : 'panel',
  );
  card.classList.add(s.side === 'right' ? 'right' : 'left');
  [...card.children].forEach((el, i) => el.style.setProperty('--i', i));
  void card.offsetWidth;
  card.classList.add('in');
  countUp(card);
}

function go(i, { instant = false } = {}) {
  index = THREE.MathUtils.clamp(i, 0, slides.length - 1);
  const s = slides[index];
  if (startedAt === null && index > 0) startedAt = performance.now();
  renderCard(s);
  moveCamera(shotFor(s.shot), instant);
  monitorScreen?.show(s.screen, { fixedScroll: s.shot.region ? 0 : null });
  phoneScreen?.show(s.phone || 'mobile');
  extras.set(s.extras || [], { converge: s.converge });
  $('section').textContent = s.section;
  $('counter').textContent = `${String(index + 1).padStart(2, '0')} / ${slides.length}`;
  $('progress').style.width = `${((index + 1) / slides.length) * 100}%`;
  $('notes-text').textContent = s.notes || '';
  const nx = slides[index + 1];
  $('notes-next').textContent = nx ? `Next: ${nx.title || nx.kicker || 'Thank you'}` : 'Last slide';
  document
    .querySelectorAll('#menu-list button')
    .forEach((b, k) => b.setAttribute('aria-current', String(k === index)));
  history.replaceState(null, '', `#${index + 1}`);
}

function next() {
  if (demoActive) return showTour(tourIndex + 1);
  go(index + 1);
}
function prev() {
  if (demoActive) return showTour(tourIndex - 1);
  go(index - 1);
}

// ---- demo tour -------------------------------------------------------------------------
function demoShot() {
  return frameSurface(desk.screen, MONITOR, {
    side: 'center',
    fill: 0.97,
    vfill: 0.79,
    lift: -0.005,
  });
}
function enterDemo(start = 0) {
  demoActive = true;
  document.body.classList.add('demo');
  extras.set([]);
  moveCamera(demoShot());
  showTour(start);
}
function exitDemo() {
  if (!demoActive) return;
  demoActive = false;
  document.body.classList.remove('demo');
  go(index);
}
function showTour(i) {
  tourIndex = (i + tour.length) % tour.length;
  const t = tour[tourIndex];
  monitorScreen.show(t.key);
  $('demo-count').textContent = `${tourIndex + 1} / ${tour.length}`;
  $('demo-title').textContent = t.title;
  $('demo-desc').textContent = t.text;
}

// ---- input --------------------------------------------------------------------------------
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}
const toggle = (cls) => document.body.classList.toggle(cls);

addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (document.body.classList.contains('menu-open') && k !== 'Escape' && k.toLowerCase() !== 'm')
    return;
  switch (k) {
    case 'ArrowRight':
    case 'PageDown':
    case ' ':
    case 'Enter':
      if (k === 'Enter' && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      next();
      break;
    case 'ArrowLeft':
    case 'PageUp':
    case 'Backspace':
      e.preventDefault();
      prev();
      break;
    case 'Home':
      demoActive ? showTour(0) : go(0);
      break;
    case 'End':
      demoActive ? showTour(tour.length - 1) : go(slides.length - 1);
      break;
    case 'Escape':
      document.body.classList.remove('menu-open', 'blackout');
      exitDemo();
      break;
    default:
      switch (k.toLowerCase()) {
        case 'd':
          demoActive ? exitDemo() : enterDemo(0);
          break;
        case 'n':
          toggle('notes-open');
          break;
        case 'f':
          toggleFullscreen();
          break;
        case 'm':
          toggle('menu-open');
          break;
        case 'h':
          toggle('hide-chrome');
          break;
        case 'b':
          toggle('blackout');
          break;
        case 'l':
          window.open(LIVE_URL, '_blank', 'noopener');
          break;
      }
  }
});

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-live],[data-demo]');
  if (!t) return;
  if (t.hasAttribute('data-live')) window.open(LIVE_URL, '_blank', 'noopener');
  else enterDemo(0);
});
$('btn-next').onclick = next;
$('btn-prev').onclick = prev;
$('btn-demo').onclick = () => (demoActive ? exitDemo() : enterDemo(0));
$('btn-notes').onclick = () => toggle('notes-open');
$('btn-fs').onclick = toggleFullscreen;
$('btn-menu').onclick = () => toggle('menu-open');
$('menu-close').onclick = () => toggle('menu-open');
$('demo-prev').onclick = () => showTour(tourIndex - 1);
$('demo-next').onclick = () => showTour(tourIndex + 1);
$('demo-exit').onclick = exitDemo;
$('menu').addEventListener('click', (e) => {
  if (e.target.id === 'menu') toggle('menu-open');
});

$('menu-list').innerHTML = slides
  .map(
    (s, i) =>
      `<li><button data-go="${i}"><b>${String(i + 1).padStart(2, '0')}</b><span>${esc(
        s.title || (s.layout === 'thanks' ? 'Thank you' : 'FlowSpace — title'),
      )}<small>${esc(s.section)}</small></span></button></li>`,
  )
  .join('');
$('menu-list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  document.body.classList.remove('menu-open');
  if (demoActive) exitDemo();
  go(Number(b.dataset.go));
});

// Typing #7 in the address bar jumps to slide 7.
addEventListener('hashchange', () => {
  const n = Number(location.hash.slice(1)) - 1;
  if (Number.isFinite(n) && n !== index) {
    if (demoActive) exitDemo();
    go(n);
  }
});

addEventListener('pointermove', (e) => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
});

// Click the monitor during the tour to advance.
const raycaster = new THREE.Raycaster();
canvas.addEventListener('click', (e) => {
  if (!demoActive) return;
  const p = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(p, camera);
  if (raycaster.intersectObject(desk.screen).length) showTour(tourIndex + 1);
});

let touchX = null;
addEventListener('touchstart', (e) => (touchX = e.touches[0].clientX), { passive: true });
addEventListener(
  'touchend',
  (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50) (dx < 0 ? next : prev)();
    touchX = null;
  },
  { passive: true },
);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  bloom.setSize(innerWidth, innerHeight);
  const shot = demoActive ? demoShot() : shotFor(slides[index].shot);
  moveCamera(shot, true);
});

// ---- loop ---------------------------------------------------------------------------------
const clock = new THREE.Clock();
let simTime = 0;
function frame() {
  tick(Math.min(clock.getDelta(), 0.05));
  requestAnimationFrame(frame);
}

function tick(dt) {
  simTime += dt;
  const time = simTime;
  updateCamera(dt, time);
  extras.update(dt);
  monitorScreen?.update(dt);
  phoneScreen?.update(dt);
  const targetBloom = demoActive ? 0 : (slides[index].bloom ?? 0.3);
  bloom.strength += (targetBloom - bloom.strength) * Math.min(1, dt * 2.5);
  dust.rotation.y += dt * 0.012;
  dust.position.y = Math.sin(time * 0.2) * 0.15;
  halo.material.opacity = 0.4 + Math.sin(time * 0.9) * 0.12;
  if (startedAt !== null) {
    const s = Math.floor((performance.now() - startedAt) / 1000);
    $('timer').textContent =
      `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }
  composer.render();
}

// Development hook: advance the animation deterministically (used when testing in a background
// tab, where the browser pauses requestAnimationFrame). Not included in the built file.
if (import.meta.env.DEV) {
  window.__fs = {
    camera,
    rig,
    advance(seconds) {
      for (let t = 0; t < seconds; t += 1 / 30) tick(1 / 30);
      return camera.position.toArray().map((v) => +v.toFixed(2));
    },
  };
}

// ---- boot ---------------------------------------------------------------------------------
(async function boot() {
  const setLoad = (p, text) => {
    $('load-bar').style.width = `${Math.round(p * 100)}%`;
    if (text) $('load-text').textContent = text;
  };
  setLoad(0.08, 'Building the 3D studio…');
  await document.fonts.load('500 40px "FS Inter"').catch(() => {});
  await document.fonts.load('600 40px "FS Inter"').catch(() => {});
  // Canvas labels need the font, so the 3D set pieces are drawn after it loads.
  extras = createExtras(scene, { screenCenter, camera });
  const textures = await loadScreens(screenUrls, renderer, (p) =>
    setLoad(0.1 + p * 0.8, 'Loading FlowSpace screens…'),
  );
  monitorScreen = new ScreenSurface(desk.screen, MONITOR.screenH / MONITOR.screenW, textures);
  phoneScreen = new ScreenSurface(desk.phoneScreen, PHONE.screenH / PHONE.screenW, textures);
  const startAt = Number(location.hash.slice(1)) - 1;
  go(Number.isFinite(startAt) && startAt > 0 ? startAt : 0, { instant: false });
  // Start the very first shot from further away for an establishing fly-in.
  rig.pos.set(7.5, 4.2, 9.5);
  rig.fromPos.copy(rig.pos);
  rig.duration = reducedMotion ? 0.01 : 3.2;
  renderer.compile(scene, camera);
  setLoad(1, 'Ready');
  requestAnimationFrame(frame);
  setTimeout(() => $('loader').classList.add('done'), 250);
})();
