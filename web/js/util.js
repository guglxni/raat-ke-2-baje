import * as THREE from 'three';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const { lerp, clamp, damp } = THREE.MathUtils;
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
export const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
export function add(parent, geo, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = !mat.isMeshBasicMaterial;
  parent.add(m);
  return m;
}
export const lathe = (pts, s = 40) =>
  new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    s,
  );
export function paint(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
// A damped spring: s.to is where it wants to be, s.x is where it is.
export class Spring {
  constructor(x = 0, k = 180, c = 14) {
    this.x = this.to = x;
    this.v = 0;
    this.k = k;
    this.c = c;
  }
  step(dt) {
    for (let n = Math.ceil(dt / 0.012), h = dt / n; n--;) {
      this.v += ((this.to - this.x) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}
