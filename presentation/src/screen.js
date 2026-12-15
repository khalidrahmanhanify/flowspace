// Screen surfaces: a shader that shows a window onto a (possibly tall) page capture, scrolls it
// gently like someone browsing, and switches pages with a diagonal lime wipe.
import * as THREE from 'three';

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D mapA;
  uniform sampler2D mapB;
  uniform float ratioA;
  uniform float ratioB;
  uniform float scrollA;
  uniform float scrollB;
  uniform float progress;
  uniform float screenRatio;
  uniform float power;
  varying vec2 vUv;

  vec3 page(sampler2D m, float ratio, float scroll) {
    float f = clamp(screenRatio / ratio, 0.0, 1.0);
    float t = scroll * (1.0 - f) + (1.0 - vUv.y) * f;
    return texture2D(m, vec2(vUv.x, 1.0 - t)).rgb;
  }

  void main() {
    vec3 a = page(mapA, ratioA, scrollA);
    vec3 b = page(mapB, ratioB, scrollB);
    float edge = vUv.x * 0.72 + (1.0 - vUv.y) * 0.28;
    float p = progress * 1.2;
    float keepA = smoothstep(p - 0.12, p - 0.02, edge);
    vec3 col = mix(b, a, keepA);
    float seam = 1.0 - abs(keepA - 0.5) * 2.0;
    col += vec3(0.78, 0.95, 0.12) * seam * 0.55;
    gl_FragColor = vec4(col * power, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class ScreenSurface {
  constructor(mesh, screenRatio, textures) {
    this.textures = textures; // key -> { texture, ratio }
    const blank = textures.__blank;
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        mapA: { value: blank.texture },
        mapB: { value: blank.texture },
        ratioA: { value: blank.ratio },
        ratioB: { value: blank.ratio },
        scrollA: { value: 0 },
        scrollB: { value: 0 },
        progress: { value: 0 },
        screenRatio: { value: screenRatio },
        power: { value: 0 },
      },
      vertexShader: vertex,
      fragmentShader: fragment,
      toneMapped: false,
    });
    mesh.material = this.material;
    this.mesh = mesh;
    this.current = '__blank';
    this.transition = null;
    this.scrollTime = 0;
    this.fixedScroll = null;
    this.power = 0;
  }

  /** Switch to another capture. fixedScroll pins the scroll position (0 top … 1 bottom). */
  show(key, { fixedScroll = null, instant = false } = {}) {
    this.fixedScroll = fixedScroll;
    if (!this.textures[key] || key === this.current) return;
    const u = this.material.uniforms;
    const next = this.textures[key];
    if (instant) {
      u.mapA.value = next.texture;
      u.ratioA.value = next.ratio;
      u.progress.value = 0;
      this.current = key;
      this.scrollTime = 0;
      return;
    }
    if (this.transition) this._finish();
    u.mapB.value = next.texture;
    u.ratioB.value = next.ratio;
    u.scrollB.value = fixedScroll ?? 0;
    u.progress.value = 0;
    this.transition = { key, t: 0 };
  }

  _finish() {
    const u = this.material.uniforms;
    u.mapA.value = u.mapB.value;
    u.ratioA.value = u.ratioB.value;
    u.scrollA.value = u.scrollB.value;
    u.progress.value = 0;
    this.current = this.transition.key;
    this.transition = null;
    this.scrollTime = 0;
  }

  update(dt) {
    const u = this.material.uniforms;
    this.power += (1 - this.power) * Math.min(1, dt * 2.2);
    u.power.value = this.power;
    if (this.transition) {
      this.transition.t += dt / 0.9;
      const t = Math.min(1, this.transition.t);
      u.progress.value = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      if (t >= 1) this._finish();
      return;
    }
    // Browsing motion for tall pages: hold, scroll down, hold, scroll back up.
    this.scrollTime += dt;
    if (this.fixedScroll !== null) {
      u.scrollA.value += (this.fixedScroll - u.scrollA.value) * Math.min(1, dt * 3);
      return;
    }
    const cycle = 18;
    const t = this.scrollTime % cycle;
    let s;
    if (t < 4) s = 0;
    else if (t < 9) s = ease((t - 4) / 5);
    else if (t < 13) s = 1;
    else s = 1 - ease((t - 13) / 5);
    u.scrollA.value = s;
  }
}

function ease(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** Loads every capture (data URLs at build time) as sRGB textures with their aspect ratios. */
export async function loadScreens(urls, renderer, onProgress) {
  const out = {};
  const loader = new THREE.TextureLoader();
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const entries = Object.entries(urls);
  let done = 0;
  await Promise.all(
    entries.map(async ([key, url]) => {
      const texture = await loader.loadAsync(url);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = aniso;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      out[key] = { texture, ratio: texture.image.height / texture.image.width };
      done++;
      onProgress?.(done / entries.length);
    }),
  );
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 10;
  const g = c.getContext('2d');
  g.fillStyle = '#0b1512';
  g.fillRect(0, 0, 16, 10);
  const blank = new THREE.CanvasTexture(c);
  blank.colorSpace = THREE.SRGBColorSpace;
  out.__blank = { texture: blank, ratio: 0.625 };
  return out;
}
