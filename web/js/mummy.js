import * as THREE from 'three';
import { flat, damp } from './util.js';

// Mummy is only ever a silhouette: flat shapes standing between a warm bulb and the kitchen.
export function createMummy(scene) {
  const g = new THREE.Group();
  g.position.set(-3.75, 0, 1.25);
  g.rotation.y = Math.PI / 2;
  scene.add(g);
  const ink = flat('#1a0b05', { side: 2 });
  ink.shadowSide = 2;
  const part = (draw, parent = g, x = 0, y = 0) => {
    const s = new THREE.Shape();
    draw(s);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 14), ink);
    m.castShadow = true;
    m.position.set(x, y, 0);
    parent.add(m);
    return m;
  };
  const sway = new THREE.Group();
  g.add(sway);
  part((s) => {
    s.moveTo(-0.38, 0);
    s.quadraticCurveTo(-0.33, 0.45, -0.27, 0.72);
    s.quadraticCurveTo(-0.24, 0.88, -0.17, 0.98);
    s.quadraticCurveTo(-0.2, 1.15, -0.22, 1.3);
    s.quadraticCurveTo(-0.17, 1.41, -0.06, 1.43);
    s.lineTo(0.06, 1.43);
    s.quadraticCurveTo(0.17, 1.41, 0.22, 1.3);
    s.quadraticCurveTo(0.2, 1.15, 0.17, 0.98);
    s.quadraticCurveTo(0.28, 0.85, 0.3, 0.66);
    s.quadraticCurveTo(0.36, 0.35, 0.41, 0);
    s.closePath();
  }, sway);
  const pallu = part(
    (s) => {
      s.moveTo(0, 0);
      s.quadraticCurveTo(0.12, -0.3, 0.1, -0.72);
      s.lineTo(0.2, -0.78);
      s.quadraticCurveTo(0.24, -0.35, 0.1, 0.02);
      s.closePath();
    },
    sway,
    0.15,
    1.36,
  );
  part((s) => {
    s.moveTo(-0.21, 1.33);
    s.lineTo(-0.44, 1.03);
    s.lineTo(-0.2, 0.9);
    s.lineTo(-0.17, 0.97);
    s.lineTo(-0.33, 1.05);
    s.lineTo(-0.18, 1.23);
    s.closePath();
  }, sway); // hand on hip
  const arm = new THREE.Group();
  arm.position.set(0.19, 1.32, 0.01);
  sway.add(arm);
  part((s) => {
    s.moveTo(-0.03, 0.03);
    s.lineTo(0.23, -0.08);
    s.lineTo(0.27, -0.03);
    s.lineTo(0.3, 0.2);
    s.lineTo(0.315, 0.22);
    s.lineTo(0.31, 0.37);
    s.quadraticCurveTo(0.295, 0.39, 0.28, 0.37);
    s.lineTo(0.272, 0.25);
    s.lineTo(0.225, 0.24);
    s.lineTo(0.215, 0.17);
    s.lineTo(0.205, 0.01);
    s.lineTo(0.02, -0.07);
    s.closePath();
  }, arm); // the finger
  const head = new THREE.Group();
  head.position.set(0, 1.42, 0.005);
  sway.add(head);
  part((s) => {
    s.moveTo(-0.05, -0.02);
    s.lineTo(-0.05, 0.07);
    s.quadraticCurveTo(-0.15, 0.14, -0.14, 0.27);
    s.quadraticCurveTo(-0.12, 0.43, 0.01, 0.43);
    s.quadraticCurveTo(0.14, 0.42, 0.14, 0.27);
    s.quadraticCurveTo(0.14, 0.13, 0.05, 0.07);
    s.lineTo(0.05, -0.02);
    s.closePath();
  }, head);
  part((s) => s.absellipse(-0.13, 0.4, 0.095, 0.085, 0, 7), head); // bun
  for (const x of [-0.145, 0.145])
    part((s) => {
      s.moveTo(x - 0.012, 0.17);
      s.lineTo(x + 0.012, 0.17);
      s.lineTo(x + 0.022, 0.1);
      s.lineTo(x - 0.022, 0.1);
      s.closePath();
    }, head);
  const S = { x: -3.75, wag: 0, near: 0 };
  return {
    g,
    S,
    step(dt, t) {
      g.position.x = damp(g.position.x, S.x, 4, dt);
      S.w = damp(S.w ?? 0, S.wag, 7, dt);
      const walking = Math.abs(S.x - g.position.x) > 0.02;
      sway.position.y = Math.abs(Math.sin(t * 6)) * (walking ? 0.035 : 0);
      sway.rotation.z = Math.sin(t * 1.3) * 0.012;
      sway.scale.y = 1 + Math.sin(t * 1.8) * 0.006;
      arm.rotation.z = -1.75 * (1 - S.w) + Math.sin(t * 13) * 0.17 * S.w;
      head.rotation.z = Math.sin(t * 0.9) * 0.05 + S.w * 0.09 + Math.sin(t * 6.5) * 0.05 * S.w;
      pallu.rotation.z = Math.sin(t * 1.7) * 0.05;
    },
  };
}
