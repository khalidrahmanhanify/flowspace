// Procedural, high-detail desk setup: desk, studio monitor, keyboard, mouse, phone on a stand,
// mug, plant, notebook and cable. Everything is generated in code (no model downloads), so the
// presentation stays a single offline HTML file.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const MONITOR = { screenW: 1.64, screenH: 1.025 }; // 16:10 like the captures
export const PHONE = { screenW: 0.35, screenH: 0.757 }; // 390×844

/** Rounded rectangle in the XY plane with 0..1 UVs (for screens and glass). */
export function roundedRect(w, h, r, segments = 10) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  const g = new THREE.ShapeGeometry(s, segments);
  const uv = g.attributes.uv;
  const pos = g.attributes.position;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  return g;
}

function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 1024;
  const g = c.getContext('2d');
  const base = g.createLinearGradient(0, 0, 0, c.height);
  base.addColorStop(0, '#4a3122');
  base.addColorStop(0.5, '#56392a');
  base.addColorStop(1, '#45301f');
  g.fillStyle = base;
  g.fillRect(0, 0, c.width, c.height);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1100; i++) {
    const y0 = rnd() * c.height;
    const a = 0.03 + rnd() * 0.09;
    g.strokeStyle = rnd() < 0.55 ? `rgba(22,12,6,${a})` : `rgba(170,120,80,${a * 0.7})`;
    g.lineWidth = 0.5 + rnd() * 2.4;
    g.beginPath();
    let y = y0;
    g.moveTo(0, y);
    for (let x = 0; x <= c.width; x += 48) {
      y += (rnd() - 0.5) * 3;
      g.lineTo(x, y + Math.sin(x * 0.003 + i * 0.7) * 6);
    }
    g.stroke();
  }
  for (let k = 0; k < 5; k++) {
    const cx = rnd() * c.width;
    const cy = rnd() * c.height;
    for (let r = 4; r < 60; r += 5) {
      g.strokeStyle = `rgba(25,14,8,${0.12 - r * 0.0015})`;
      g.lineWidth = 1.2;
      g.beginPath();
      g.ellipse(cx, cy, r * 2.4, r * 0.7, 0, 0, Math.PI * 2);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function shadowed(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

export function buildDesk(scene, renderer) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const mat = {
    alu: new THREE.MeshStandardMaterial({ color: '#b9bec1', metalness: 0.92, roughness: 0.34 }),
    aluDark: new THREE.MeshStandardMaterial({ color: '#8d9396', metalness: 1, roughness: 0.32 }),
    // Satin finish for the stand so it doesn't catch hot specular highlights under the screen.
    aluSatin: new THREE.MeshStandardMaterial({
      color: '#9da3a6',
      metalness: 0.85,
      roughness: 0.55,
      envMapIntensity: 0.45,
    }),
    blackMetal: new THREE.MeshStandardMaterial({
      color: '#15191b',
      metalness: 0.7,
      roughness: 0.38,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#040505',
      roughness: 0.07,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
    }),
    key: new THREE.MeshStandardMaterial({ color: '#eceeed', roughness: 0.52 }),
    felt: new THREE.MeshStandardMaterial({ color: '#18211e', roughness: 0.95 }),
    white: new THREE.MeshPhysicalMaterial({
      color: '#f4f5f4',
      roughness: 0.25,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2,
    }),
    lime: new THREE.MeshPhysicalMaterial({
      color: '#d9f83f',
      roughness: 0.3,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    }),
    lavender: new THREE.MeshStandardMaterial({ color: '#a184f2', roughness: 0.6 }),
    paper: new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.9 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: '#ebe8e1', roughness: 0.55, clearcoat: 0.3 }),
    soil: new THREE.MeshStandardMaterial({ color: '#2a1c13', roughness: 1 }),
    coffee: new THREE.MeshPhysicalMaterial({ color: '#2b160c', roughness: 0.15, clearcoat: 1 }),
  };

  const root = new THREE.Group();
  scene.add(root);

  // ---- desk ----------------------------------------------------------------------------
  const wood = woodTexture();
  wood.anisotropy = maxAniso;
  const deskTop = shadowed(
    new THREE.Mesh(
      new RoundedBoxGeometry(4.6, 0.09, 1.9, 6, 0.035),
      new THREE.MeshStandardMaterial({ map: wood, roughness: 0.48, metalness: 0 }),
    ),
  );
  deskTop.position.set(0, -0.045, -0.05);
  root.add(deskTop);
  for (const sx of [-1, 1]) {
    const leg = shadowed(
      new THREE.Mesh(new RoundedBoxGeometry(0.07, 2.0, 1.5, 4, 0.025), mat.blackMetal),
    );
    leg.position.set(sx * 2.1, -1.09, -0.05);
    root.add(leg);
  }
  const bar = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.12, 0.05, 3, 0.02), mat.blackMetal),
  );
  bar.position.set(0, -0.32, -0.72);
  root.add(bar);

  const mat2 = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(2.3, 0.008, 0.78, 4, 0.004), mat.felt),
    false,
    true,
  );
  mat2.position.set(0.18, 0.004, 0.3);
  root.add(mat2);

  // ---- monitor ---------------------------------------------------------------------------
  const monitor = new THREE.Group();
  monitor.position.set(0, 0, -0.5);
  root.add(monitor);
  const panelY = 1.0;
  const panel = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(1.74, 1.1, 0.05, 6, 0.024), mat.alu),
  );
  panel.position.set(0, panelY, 0);
  monitor.add(panel);
  const back = shadowed(new THREE.Mesh(new RoundedBoxGeometry(1.1, 0.7, 0.07, 6, 0.05), mat.alu));
  back.position.set(0, panelY - 0.02, -0.045);
  monitor.add(back);
  const glass = new THREE.Mesh(roundedRect(1.735, 1.095, 0.022), mat.glass);
  glass.position.set(0, panelY, 0.0255);
  monitor.add(glass);
  // Rear logo: a small FlowSpace-like mark etched into the aluminium.
  const logo = new THREE.Mesh(new THREE.CircleGeometry(0.075, 48), mat.aluDark);
  logo.position.set(0, panelY + 0.08, -0.081);
  logo.rotation.y = Math.PI;
  monitor.add(logo);

  const screenGeom = new THREE.PlaneGeometry(MONITOR.screenW, MONITOR.screenH);
  const screen = new THREE.Mesh(screenGeom, new THREE.MeshBasicMaterial({ color: '#000' }));
  screen.position.set(0, panelY + 0.012, 0.0262);
  monitor.add(screen);
  // Fresnel sheen over the screen (adds reflections without dimming the image).
  const sheen = new THREE.Mesh(
    screenGeom,
    new THREE.MeshStandardMaterial({
      color: '#000000',
      roughness: 0.06,
      metalness: 0,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      envMapIntensity: 0.55,
    }),
  );
  sheen.position.copy(screen.position).z += 0.0006;
  monitor.add(sheen);

  const arm = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(0.4, 0.86, 0.036, 4, 0.014), mat.aluSatin),
  );
  arm.rotation.x = -0.24;
  arm.position.set(0, 0.45, -0.06);
  monitor.add(arm);
  const hinge = shadowed(
    new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.4, 32), mat.aluDark),
  );
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, 0.86, -0.15);
  monitor.add(hinge);
  const base = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(0.64, 0.028, 0.44, 5, 0.013), mat.aluSatin),
  );
  base.position.set(0, 0.014, 0.02);
  monitor.add(base);

  // Cable from the back of the monitor to the rear edge of the desk.
  const cable = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.18, 0.78, -0.09),
        new THREE.Vector3(0.24, 0.45, -0.22),
        new THREE.Vector3(0.32, 0.02, -0.32),
        new THREE.Vector3(0.75, 0.012, -0.42),
        new THREE.Vector3(1.4, 0.012, -0.44),
      ]),
      80,
      0.009,
      10,
    ),
    mat.blackMetal,
  );
  shadowed(cable);
  monitor.add(cable);

  // ---- keyboard ---------------------------------------------------------------------------
  const kb = new THREE.Group();
  kb.position.set(-0.1, 0.008, 0.32);
  root.add(kb);
  const pitch = 0.07;
  const kbW = 15 * pitch;
  const kbD = 5 * pitch;
  const kbBase = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(kbW + 0.06, 0.03, kbD + 0.05, 4, 0.012), mat.alu),
  );
  kbBase.position.y = 0.015;
  kbBase.rotation.x = 0.035;
  kb.add(kbBase);
  const ones = (n) => Array(n).fill(1);
  const rows = [
    [...ones(13), 2],
    [1.5, ...ones(12), 1.5],
    [1.75, ...ones(11), 2.25],
    [2.25, ...ones(10), 2.75],
    [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25],
  ];
  const keyCount = rows.reduce((n, r) => n + r.length, 0);
  const keys = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.2), mat.key, keyCount);
  shadowed(keys);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.035, 0, 0));
  let k = 0;
  rows.forEach((row, ri) => {
    let acc = 0;
    row.forEach((u, ci) => {
      const x = -kbW / 2 + (acc + u / 2) * pitch;
      const z = -kbD / 2 + (ri + 0.5) * pitch;
      m4.compose(
        new THREE.Vector3(x, 0.042 - z * 0.035, z),
        q,
        new THREE.Vector3(u * pitch - 0.012, 0.022, pitch - 0.012),
      );
      keys.setMatrixAt(k, m4);
      const accent = (ri === 2 && ci === row.length - 1) || (ri === 0 && ci === 0);
      keys.setColorAt(
        k,
        new THREE.Color(accent ? '#d9f83f' : ri === 4 && u > 5 ? '#e2e5e4' : '#eceeed'),
      );
      k++;
      acc += u;
    });
  });
  kb.add(keys);

  // ---- mouse ------------------------------------------------------------------------------
  const mouse = shadowed(
    new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32, 0, Math.PI * 2, 0, Math.PI / 2), mat.white),
  );
  mouse.scale.set(0.11, 0.055, 0.18);
  mouse.position.set(0.84, 0.008, 0.33);
  mouse.rotation.y = -0.12;
  root.add(mouse);
  const mouseBase = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48), mat.white));
  mouseBase.scale.set(0.11, 0.008, 0.18);
  mouseBase.position.set(0.84, 0.006, 0.33);
  mouseBase.rotation.y = -0.12;
  root.add(mouseBase);

  // ---- phone on a stand -------------------------------------------------------------------
  const phoneStand = new THREE.Group();
  phoneStand.position.set(-1.42, 0, 0.12);
  phoneStand.rotation.y = 0.42;
  root.add(phoneStand);
  const standBase = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.022, 0.3, 4, 0.01), mat.aluDark),
  );
  standBase.position.set(0, 0.011, 0);
  phoneStand.add(standBase);
  const standBack = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.5, 0.02, 4, 0.009), mat.aluDark),
  );
  standBack.rotation.x = -0.32;
  standBack.position.set(0, 0.25, -0.1);
  phoneStand.add(standBack);
  const lip = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.04, 0.03, 3, 0.012), mat.aluDark),
  );
  lip.position.set(0, 0.035, 0.1);
  phoneStand.add(lip);

  const phone = new THREE.Group();
  phone.position.set(0, 0.43, 0.035);
  phone.rotation.x = -0.32;
  phoneStand.add(phone);
  const pBody = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.8, 0.032, 8, 0.05), mat.blackMetal),
  );
  phone.add(pBody);
  const pGlass = new THREE.Mesh(roundedRect(0.374, 0.794, 0.047), mat.glass);
  pGlass.position.z = 0.0162;
  phone.add(pGlass);
  const phoneScreen = new THREE.Mesh(
    roundedRect(PHONE.screenW, PHONE.screenH, 0.038),
    new THREE.MeshBasicMaterial({ color: '#000' }),
  );
  phoneScreen.position.z = 0.0166;
  phone.add(phoneScreen);
  const island = new THREE.Mesh(
    roundedRect(0.085, 0.022, 0.011),
    new THREE.MeshBasicMaterial({ color: '#000' }),
  );
  island.position.set(0, PHONE.screenH / 2 - 0.028, 0.0172);
  phone.add(island);

  // ---- mug -----------------------------------------------------------------------------
  const mug = new THREE.Group();
  mug.position.set(1.56, 0, -0.08);
  root.add(mug);
  const mugBody = shadowed(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0.004),
          new THREE.Vector2(0.105, 0.004),
          new THREE.Vector2(0.116, 0.02),
          new THREE.Vector2(0.122, 0.27),
          new THREE.Vector2(0.108, 0.272),
          new THREE.Vector2(0.104, 0.04),
          new THREE.Vector2(0, 0.04),
        ],
        64,
      ),
      mat.lime,
    ),
  );
  mug.add(mugBody);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.106, 48), mat.coffee);
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.225;
  mug.add(coffee);
  const handle = shadowed(
    new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.017, 20, 48, Math.PI), mat.lime),
  );
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.118, 0.14, 0);
  mug.add(handle);

  // ---- notebook + pen -------------------------------------------------------------------
  const book = new THREE.Group();
  book.position.set(1.45, 0.008, 0.45);
  book.rotation.y = -0.28;
  root.add(book);
  const pages = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(0.44, 0.03, 0.6, 3, 0.008), mat.paper),
  );
  pages.position.y = 0.017;
  book.add(pages);
  const cover = shadowed(
    new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.01, 0.62, 3, 0.005), mat.lavender),
  );
  cover.position.y = 0.037;
  book.add(cover);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.625), mat.blackMetal);
  band.position.set(0.17, 0.038, 0);
  book.add(band);
  const pen = shadowed(
    new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.42, 24), mat.blackMetal),
  );
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.5;
  pen.position.set(-0.05, 0.055, 0.05);
  book.add(pen);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.09, 24), mat.lime);
  cap.position.set(0.17, 0, 0);
  cap.rotation.z = Math.PI / 2;
  pen.add(cap);
  cap.rotation.set(0, 0, 0);
  cap.position.set(0, 0.17, 0);

  // ---- plant ----------------------------------------------------------------------------
  const plant = new THREE.Group();
  plant.position.set(-1.85, 0, -0.58);
  root.add(plant);
  const pot = shadowed(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.15, 0),
          new THREE.Vector2(0.16, 0.01),
          new THREE.Vector2(0.2, 0.36),
          new THREE.Vector2(0.215, 0.37),
          new THREE.Vector2(0.2, 0.375),
          new THREE.Vector2(0.185, 0.36),
        ],
        64,
      ),
      mat.ceramic,
    ),
  );
  plant.add(pot);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.188, 40), mat.soil);
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.34;
  plant.add(soil);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.09, 0.12, 0.08, 0.34, 0, 0.5);
  leafShape.bezierCurveTo(-0.08, 0.34, -0.09, 0.12, 0, 0);
  const leafGeom = new THREE.ShapeGeometry(leafShape, 14);
  const lp = leafGeom.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const y = lp.getY(i);
    const x = lp.getX(i);
    lp.setZ(i, y * y * 0.9 + Math.abs(x) * 0.25);
  }
  leafGeom.computeVertexNormals();
  const leafMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  const leaves = new THREE.InstancedMesh(leafGeom, leafMat, 18);
  shadowed(leaves);
  const greens = ['#2f7a4c', '#3c8f5a', '#24623d', '#4aa268', '#2c7046'];
  for (let i = 0; i < 18; i++) {
    const yaw = i * 2.39996;
    const tilt = 0.25 + (i % 5) * 0.13;
    const s = 0.75 + ((i * 37) % 10) / 14;
    const qq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-tilt, yaw, 0, 'YXZ'));
    m4.compose(new THREE.Vector3(0, 0.34, 0), qq, new THREE.Vector3(s, s * 1.15, s));
    leaves.setMatrixAt(i, m4);
    leaves.setColorAt(i, new THREE.Color(greens[i % greens.length]));
  }
  plant.add(leaves);

  return { root, monitor, screen, phone, phoneScreen, mat };
}
