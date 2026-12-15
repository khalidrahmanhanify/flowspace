// Slide-specific 3D set pieces that fade in and out around the desk.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { roundedRect } from './models.js';

const FONT = '"FS Inter", Inter, "Segoe UI", system-ui, sans-serif';
const INK = '#0b1512';
const LIME = '#d9f83f';
const LAVENDER = '#a184f2';

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}

/** A group whose materials fade together. */
class FadeGroup {
  constructor(name) {
    this.name = name;
    this.group = new THREE.Group();
    this.group.name = name;
    this.materials = [];
    this.opacity = 0;
    this.target = 0;
    this.time = 0;
    this.group.visible = false;
  }
  track(mesh, baseOpacity = 1) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      m.transparent = true;
      m.userData.base = baseOpacity;
      m.opacity = 0;
      this.materials.push(m);
    }
    return mesh;
  }
  update(dt) {
    this.time += dt;
    this.opacity += (this.target - this.opacity) * Math.min(1, dt * 3.2);
    if (Math.abs(this.target - this.opacity) < 0.002) this.opacity = this.target;
    this.group.visible = this.opacity > 0.003;
    for (const m of this.materials)
      m.opacity = (m.userData.base ?? 1) * this.opacity * (m.userData.local ?? 1);
  }
}

// ---------------------------------------------------------------------------------------
export function createExtras(scene, { screenCenter, camera }) {
  const groups = {};
  const add = (g) => {
    groups[g.name] = g;
    scene.add(g.group);
    return g;
  };

  // ---- team cards ----------------------------------------------------------------------
  {
    const g = add(new FadeGroup('team'));
    const people = [
      {
        name: ['Mohammad Sameer', 'Azamy'],
        initials: 'MS',
        tone: LAVENDER,
        tag: 'Team member',
        x: -1.3,
        z: 0.55,
        ry: 0.22,
      },
      {
        name: ['Khalid Rahman', 'Hanify'],
        initials: 'KR',
        tone: LIME,
        tag: 'Presenter',
        x: 0,
        z: 0.8,
        ry: 0,
      },
      {
        name: ['Lemar Ahmad', 'Noori'],
        initials: 'LA',
        tone: '#7cc4f8',
        tag: 'Team member',
        x: 1.3,
        z: 0.55,
        ry: -0.22,
      },
    ];
    g.cards = people.map((p, i) => {
      const tex = canvasTexture(720, 900, (c, w, h) => {
        rr(c, 6, 6, w - 12, h - 12, 64);
        c.fillStyle = 'rgba(14,24,21,0.92)';
        c.fill();
        c.lineWidth = 4;
        c.strokeStyle = i === 1 ? LIME : 'rgba(255,255,255,0.14)';
        c.stroke();
        c.beginPath();
        c.arc(w / 2, 280, 150, 0, Math.PI * 2);
        c.fillStyle = p.tone;
        c.fill();
        c.fillStyle = INK;
        c.font = `600 120px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(p.initials, w / 2, 288);
        c.fillStyle = '#ffffff';
        c.font = `500 60px ${FONT}`;
        c.fillText(p.name[0], w / 2, 530);
        c.fillText(p.name[1], w / 2, 605);
        const tagW = c.measureText(p.tag).width;
        c.font = `500 40px ${FONT}`;
        const tw = c.measureText(p.tag).width + 70;
        void tagW;
        rr(c, w / 2 - tw / 2, 700, tw, 76, 38);
        c.fillStyle = i === 1 ? LIME : 'rgba(255,255,255,0.1)';
        c.fill();
        c.fillStyle = i === 1 ? INK : 'rgba(255,255,255,0.8)';
        c.fillText(p.tag, w / 2, 740);
      });
      const mesh = g.track(
        new THREE.Mesh(
          roundedRect(1.0, 1.25, 0.09),
          new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
        ),
      );
      mesh.position.set(p.x, 1.78, p.z);
      mesh.rotation.y = p.ry;
      g.group.add(mesh);
      return { mesh, baseY: 1.78, phase: i * 1.7 };
    });
    g.tick = (dt) => {
      for (const c of g.cards)
        c.mesh.position.y = c.baseY + Math.sin(g.time * 1.1 + c.phase) * 0.035;
    };
  }

  // ---- scattered tools (problem) → converge into the screen (solution) ------------------
  {
    const g = add(new FadeGroup('tools'));
    const icons = {
      tasks(c) {
        for (let i = 0; i < 3; i++) {
          c.strokeStyle = INK;
          c.lineWidth = 16;
          c.beginPath();
          c.moveTo(70, 90 + i * 70);
          c.lineTo(95, 115 + i * 70);
          c.lineTo(135, 70 + i * 70);
          c.stroke();
          rr(c, 160, 82 + i * 70, 110, 18, 9);
          c.fillStyle = INK;
          c.fill();
        }
      },
      calendar(c) {
        c.lineWidth = 14;
        c.strokeStyle = INK;
        rr(c, 60, 70, 200, 190, 26);
        c.stroke();
        c.fillStyle = INK;
        c.fillRect(60, 70, 200, 46);
        for (let r = 0; r < 3; r++)
          for (let k = 0; k < 4; k++) c.fillRect(82 + k * 44, 140 + r * 38, 22, 20);
      },
      chat(c) {
        c.fillStyle = INK;
        rr(c, 55, 70, 210, 140, 40);
        c.fill();
        c.beginPath();
        c.moveTo(100, 200);
        c.lineTo(85, 255);
        c.lineTo(150, 205);
        c.fill();
        c.fillStyle = '#fff';
        for (let i = 0; i < 3; i++) {
          c.beginPath();
          c.arc(115 + i * 45, 140, 13, 0, Math.PI * 2);
          c.fill();
        }
      },
      sheet(c) {
        c.strokeStyle = INK;
        c.lineWidth = 12;
        rr(c, 60, 65, 200, 200, 18);
        c.stroke();
        for (let i = 1; i < 4; i++) {
          c.beginPath();
          c.moveTo(60, 65 + i * 50);
          c.lineTo(260, 65 + i * 50);
          c.stroke();
        }
        c.beginPath();
        c.moveTo(125, 65);
        c.lineTo(125, 265);
        c.stroke();
      },
      mail(c) {
        c.strokeStyle = INK;
        c.lineWidth = 14;
        rr(c, 55, 85, 210, 150, 22);
        c.stroke();
        c.beginPath();
        c.moveTo(62, 95);
        c.lineTo(160, 170);
        c.lineTo(258, 95);
        c.stroke();
      },
      docs(c) {
        c.strokeStyle = INK;
        c.lineWidth = 12;
        c.beginPath();
        c.moveTo(80, 55);
        c.lineTo(195, 55);
        c.lineTo(245, 105);
        c.lineTo(245, 270);
        c.lineTo(80, 270);
        c.closePath();
        c.stroke();
        c.fillStyle = INK;
        for (let i = 0; i < 4; i++) (rr(c, 110, 130 + i * 32, 105 - (i % 2) * 30, 12, 6), c.fill());
      },
    };
    const names = [
      ['tasks', 'Task app', LIME],
      ['calendar', 'Calendar', '#ffffff'],
      ['chat', 'Chat', LAVENDER],
      ['sheet', 'Spreadsheets', '#7cc4f8'],
      ['mail', 'Email', '#f7b955'],
      ['docs', 'Docs', '#ffffff'],
    ];
    const homes = [
      [-0.95, 1.85, 0.45, 0.3],
      [-0.15, 2.25, 0.15, -0.2],
      [0.85, 2.05, 0.5, 0.25],
      [1.65, 1.55, 0.2, -0.3],
      [-0.55, 1.15, 0.95, -0.15],
      [1.25, 1.0, 0.9, 0.2],
    ];
    g.converge = 0;
    g.convergeTarget = 0;
    g.tiles = names.map(([icon, label, color], i) => {
      const tex = canvasTexture(320, 380, (c, w, h) => {
        c.fillStyle = color;
        rr(c, 0, 0, w, h, 48);
        c.fill();
        icons[icon](c);
        c.fillStyle = INK;
        c.font = `600 34px ${FONT}`;
        c.textAlign = 'center';
        c.fillText(label, w / 2, 335);
      });
      const tile = new THREE.Group();
      const body = g.track(
        new THREE.Mesh(
          new RoundedBoxGeometry(0.42, 0.5, 0.05, 4, 0.03),
          new THREE.MeshStandardMaterial({ color, roughness: 0.4 }),
        ),
      );
      const face = g.track(
        new THREE.Mesh(
          roundedRect(0.4, 0.48, 0.05),
          new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
        ),
      );
      face.position.z = 0.026;
      tile.add(body, face);
      const [x, y, z, r] = homes[i];
      tile.userData = { home: new THREE.Vector3(x, y, z), rot: r, phase: i * 0.9 };
      g.group.add(tile);
      return tile;
    });
    const target = screenCenter.clone().add(new THREE.Vector3(0, 0, 0.05));
    g.tick = (dt) => {
      g.converge += (g.convergeTarget - g.converge) * Math.min(1, dt * 1.6);
      g.tiles.forEach((tile, i) => {
        const local = THREE.MathUtils.clamp((g.converge - i * 0.07) / 0.6, 0, 1);
        const e = local * local * (3 - 2 * local);
        const { home, rot, phase } = tile.userData;
        const bob = Math.sin(g.time * 1.3 + phase) * 0.05 * (1 - e);
        tile.position.lerpVectors(home, target, e).y += bob;
        tile.rotation.set(
          Math.sin(g.time * 0.7 + phase) * 0.12 * (1 - e),
          rot * (1 - e),
          Math.sin(g.time * 0.9 + phase) * 0.18 * (1 - e),
        );
        tile.scale.setScalar(1 - 0.85 * e);
        for (const child of tile.children) child.material.userData.local = 1 - e;
      });
    };
  }

  // ---- architecture diagram ------------------------------------------------------------
  {
    const g = add(new FadeGroup('architecture'));
    g.group.position.set(0, 0, 0.45);
    const nodes = {
      users: { title: 'Browser', sub: 'React + TypeScript SPA', x: -2.25, y: 2.45, color: LIME },
      host: { title: 'Netlify', sub: 'Static hosting + CDN', x: -2.25, y: 1.45, color: '#ffffff' },
      auth: {
        title: 'Supabase Auth',
        sub: 'Email · verification · PKCE',
        x: 0.1,
        y: 3.15,
        color: LAVENDER,
      },
      api: { title: 'Data API', sub: 'PostgREST + RPC functions', x: 0.1, y: 2.3, color: LAVENDER },
      rt: { title: 'Realtime', sub: 'Live workspace changes', x: 0.1, y: 1.45, color: LAVENDER },
      db: {
        title: 'PostgreSQL',
        sub: 'Row Level Security on every table',
        x: 2.45,
        y: 2.3,
        color: LIME,
      },
      fn: {
        title: 'Edge Function',
        sub: 'Secure account deletion',
        x: 2.45,
        y: 3.15,
        color: '#7cc4f8',
      },
    };
    for (const n of Object.values(nodes)) {
      const tex = canvasTexture(760, 300, (c, w, h) => {
        rr(c, 4, 4, w - 8, h - 8, 48);
        c.fillStyle = 'rgba(16,28,24,0.96)';
        c.fill();
        c.lineWidth = 5;
        c.strokeStyle = n.color;
        c.stroke();
        c.fillStyle = n.color;
        c.beginPath();
        c.arc(70, 110, 20, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#fff';
        c.font = `600 66px ${FONT}`;
        c.textBaseline = 'middle';
        c.fillText(n.title, 115, 112);
        c.fillStyle = 'rgba(255,255,255,0.62)';
        c.font = `400 40px ${FONT}`;
        c.fillText(n.sub, 54, 205);
      });
      const mesh = g.track(
        new THREE.Mesh(
          roundedRect(1.52, 0.6, 0.09),
          new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
        ),
      );
      mesh.position.set(n.x, n.y, 0);
      g.group.add(mesh);
      n.pos = mesh.position;
    }
    const links = [
      ['host', 'users', 'serves the app'],
      ['users', 'auth'],
      ['users', 'api'],
      ['users', 'rt'],
      ['api', 'db'],
      ['rt', 'db'],
      ['users', 'fn'],
      ['fn', 'auth'],
    ];
    g.pulses = [];
    const linkMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(LIME).multiplyScalar(1.15),
      toneMapped: false,
    });
    links.forEach(([a, b], i) => {
      const A = nodes[a].pos;
      const B = nodes[b].pos;
      const horizontal = Math.abs(A.y - B.y) < 0.01 || a === 'users' || a === 'fn';
      const from = new THREE.Vector3(
        A.x + (B.x > A.x ? 0.76 : B.x < A.x ? -0.76 : 0),
        A.y + (B.x === A.x ? (B.y > A.y ? 0.3 : -0.3) : 0),
        0,
      );
      const to = new THREE.Vector3(
        B.x + (B.x > A.x ? -0.76 : B.x < A.x ? 0.76 : 0),
        B.y + (B.x === A.x ? (B.y > A.y ? -0.3 : 0.3) : 0),
        0,
      );
      const mid = from.clone().lerp(to, 0.5);
      mid.z = horizontal ? 0.35 : 0.2;
      // The browser → Edge Function link arcs over the Auth card instead of crossing it.
      if (a === 'users' && b === 'fn') mid.y += 1.45;
      const curve = new THREE.QuadraticBezierCurve3(from, mid, to);
      const tube = g.track(
        new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.012, 8), linkMat.clone()),
        0.45,
      );
      g.group.add(tube);
      for (let k = 0; k < 2; k++) {
        const dot = g.track(
          new THREE.Mesh(
            new THREE.SphereGeometry(0.035, 16, 12),
            new THREE.MeshBasicMaterial({
              color: new THREE.Color('#f4ffc0').multiplyScalar(4),
              toneMapped: false,
            }),
          ),
        );
        g.group.add(dot);
        g.pulses.push({ dot, curve, offset: k * 0.5 + i * 0.13, speed: 0.32 + (i % 3) * 0.05 });
      }
    });
    g.tick = () => {
      for (const p of g.pulses) p.curve.getPoint((g.time * p.speed + p.offset) % 1, p.dot.position);
    };
  }

  // ---- security lock -------------------------------------------------------------------
  {
    const g = add(new FadeGroup('lock'));
    g.group.position.set(1.62, 1.28, 0.35);
    const metal = new THREE.MeshPhysicalMaterial({
      color: LIME,
      metalness: 0.35,
      roughness: 0.25,
      clearcoat: 1,
    });
    const body = g.track(new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.46, 0.2, 6, 0.06), metal));
    const shackle = g.track(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.17, 0.045, 24, 64, Math.PI),
        new THREE.MeshPhysicalMaterial({ color: '#d7dcde', metalness: 1, roughness: 0.2 }),
      ),
    );
    shackle.position.y = 0.26;
    const legL = g.track(
      new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 24), shackle.material),
    );
    legL.position.set(-0.17, 0.22, 0);
    const legR = legL.clone();
    legR.position.x = 0.17;
    const hole = g.track(
      new THREE.Mesh(
        new THREE.CircleGeometry(0.05, 32),
        new THREE.MeshBasicMaterial({ color: INK }),
      ),
    );
    hole.position.set(0, 0.03, 0.101);
    const slot = g.track(
      new THREE.Mesh(
        new THREE.PlaneGeometry(0.04, 0.12),
        new THREE.MeshBasicMaterial({ color: INK }),
      ),
    );
    slot.position.set(0, -0.05, 0.101);
    const lock = new THREE.Group();
    lock.add(body, shackle, legL, legR, hole, slot);
    g.group.add(lock);
    g.rings = [0.62, 0.82, 1.02].map((r, i) => {
      const ring = g.track(
        new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.006, 8, 160),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color(i === 1 ? LAVENDER : LIME).multiplyScalar(2.4),
            toneMapped: false,
          }),
        ),
        0.55,
      );
      ring.rotation.x = Math.PI / 2 + (i - 1) * 0.35;
      g.group.add(ring);
      return ring;
    });
    g.tick = () => {
      lock.rotation.y = Math.sin(g.time * 0.6) * 0.5;
      lock.position.y = Math.sin(g.time * 1.2) * 0.04;
      g.rings.forEach((r, i) => (r.rotation.z = g.time * (0.25 + i * 0.12) * (i % 2 ? -1 : 1)));
    };
  }

  // ---- tech stack ring -----------------------------------------------------------------
  {
    const g = add(new FadeGroup('stack'));
    g.group.position.set(0, 1.3, -0.45);
    const items = [
      ['React 19', 'UI'],
      ['TypeScript', 'Language'],
      ['Vite', 'Build tool'],
      ['Tailwind CSS', 'Styling'],
      ['TanStack Query', 'Server state'],
      ['React Router', 'Routing'],
      ['Supabase', 'Backend'],
      ['PostgreSQL', 'Database + RLS'],
      ['Recharts', 'Charts'],
      ['dnd-kit', 'Drag & drop'],
      ['Zod', 'Validation'],
      ['Vitest', 'Unit tests'],
      ['Playwright', 'Browser tests'],
      ['Netlify', 'Hosting'],
    ];
    const radius = 2.15;
    g.ring = new THREE.Group();
    g.ring.rotation.x = 0.1;
    g.group.add(g.ring);
    items.forEach(([name, role], i) => {
      const accent = [LIME, LAVENDER, '#7cc4f8', '#f7b955'][i % 4];
      const tex = canvasTexture(560, 300, (c, w, h) => {
        rr(c, 4, 4, w - 8, h - 8, 56);
        c.fillStyle = 'rgba(16,28,24,0.95)';
        c.fill();
        c.lineWidth = 4;
        c.strokeStyle = accent;
        c.stroke();
        c.fillStyle = accent;
        c.fillRect(48, 70, 52, 10);
        c.fillStyle = '#fff';
        c.font = `600 64px ${FONT}`;
        c.fillText(name, 46, 160);
        c.fillStyle = 'rgba(255,255,255,0.6)';
        c.font = `400 38px ${FONT}`;
        c.fillText(role, 48, 230);
      });
      const mesh = g.track(
        new THREE.Mesh(
          roundedRect(0.74, 0.4, 0.06),
          new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
        ),
      );
      const a = (i / items.length) * Math.PI * 2;
      mesh.position.set(Math.sin(a) * radius, Math.sin(a * 2) * 0.22, Math.cos(a) * radius);
      g.ring.add(mesh);
    });
    // Tiles always turn to face the camera so every label stays readable as the ring spins.
    const q = new THREE.Quaternion();
    g.tick = (dt) => {
      g.ring.rotation.y += dt * 0.16;
      g.ring.getWorldQuaternion(q).invert().multiply(camera.quaternion);
      for (const tile of g.ring.children) tile.quaternion.copy(q);
    };
  }

  return {
    groups,
    /** Fade groups in or out for the slide; `converge` drives the tools animation. */
    set(active = [], { converge = false } = {}) {
      for (const g of Object.values(groups)) g.target = active.includes(g.name) ? 1 : 0;
      groups.tools.convergeTarget = converge ? 1 : 0;
    },
    update(dt) {
      for (const g of Object.values(groups)) {
        g.update(dt);
        if (g.group.visible) g.tick?.(dt);
      }
    },
  };
}
