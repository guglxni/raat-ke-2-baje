import * as THREE from 'three';
import { std, flat, add, paint, damp } from './util.js';

// Asleep on the fridge. Blame her and she wakes up to stare at you.
export function createCat(scene, at) {
  const g = new THREE.Group();
  g.position.copy(at);
  g.rotation.y = 0.55;
  scene.add(g);
  const fur = std('#fff', {
      roughness: 0.95,
      map: paint(256, 128, (c) => {
        c.fillStyle = '#f0913a';
        c.fillRect(0, 0, 256, 128);
        c.strokeStyle = '#b8551c';
        c.lineWidth = 9;
        for (let x = 6; x < 256; x += 32) {
          c.beginPath();
          c.moveTo(x, 0);
          c.quadraticCurveTo(x + 14, 34, x, 74);
          c.stroke();
        }
      }),
    }),
    plain = std('#f0913a', { roughness: 0.95 }),
    cream = std('#ffe9cc', { roughness: 0.95 });
  const loaf = add(g, new THREE.SphereGeometry(0.2, 28, 20), fur, 0, 0.13, 0);
  loaf.scale.set(1.45, 0.72, 0.95);
  const head = new THREE.Group();
  head.position.set(0.26, 0.15, 0.06);
  g.add(head);
  add(head, new THREE.SphereGeometry(0.12, 24, 18), plain).scale.set(1.08, 0.92, 0.95);
  add(head, new THREE.SphereGeometry(0.055, 14, 10), cream, 0, -0.035, 0.085).scale.set(1.2, 0.75, 0.8);
  add(head, new THREE.SphereGeometry(0.014, 10, 8), std('#c25a4a'), 0, -0.012, 0.128);
  for (const s of [-1, 1]) {
    const e = add(head, new THREE.ConeGeometry(0.045, 0.085, 4), plain, s * 0.072, 0.11, 0);
    e.rotation.set(0, 0.78, -s * 0.25);
  }
  const eyes = [-1, 1].map((s) => {
    const e = add(
      head,
      new THREE.SphereGeometry(0.027, 14, 12),
      flat(new THREE.Color('#d8ff5a').multiplyScalar(1.6)),
      s * 0.05,
      0.022,
      0.094,
      false,
    );
    add(e, new THREE.SphereGeometry(0.014, 10, 8), flat('#0c0c08'), 0, 0, 0.017, false).scale.set(
      0.45,
      1.4,
      0.8,
    );
    return e;
  });
  const tail = Array.from({ length: 13 }, (_, i) =>
    add(g, new THREE.SphereGeometry(0.034 - i * 0.0009, 10, 8), i > 10 ? cream : plain),
  );
  const S = { wake: 0, awake: 0 };
  return {
    g,
    S,
    head,
    blame() {
      S.wake = 4.5;
    },
    step(dt, t) {
      S.wake = Math.max(0, S.wake - dt);
      S.awake = damp(S.awake, S.wake > 0 ? 1 : 0, 9, dt);
      const a = S.awake;
      head.position.y = 0.15 + a * 0.17;
      head.rotation.set(0.35 * (1 - a), a * -0.1, Math.sin(t * 2.4) * 0.06 * a - 0.22 * (1 - a));
      eyes.forEach((e) => (e.scale.y = Math.max(0.07, a * (t % 2.7 < 0.1 ? 0.1 : 1))));
      loaf.scale.y = 0.72 + Math.sin(t * 1.5) * 0.02 + a * 0.05;
      tail.forEach((b, i) => {
        const k = i / 12,
          sw = Math.sin(t * (1.2 + a * 5) - k * 2.6) * k * (0.09 + a * 0.12);
        b.position.set(
          -0.26 - k * 0.07 + sw,
          0.1 - Math.max(0, k - 0.18) * 0.52,
          0.1 + Math.min(k, 0.3) * 0.52 + sw * 0.2,
        );
      });
    },
  };
}
