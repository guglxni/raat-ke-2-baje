import * as THREE from 'three';
import { std, flat, add, lathe, damp } from './util.js';

// The grown-ups you can talk to: sitting, round and simple, like the kid. +z is forward, y=0 is the seat.
export function createPerson(parent, look) {
  const root = new THREE.Group();
  parent.add(root);
  const skin = std(look.skin, { roughness: 0.6, emissive: look.skin, emissiveIntensity: 0.12 }),
    cloth = std(look.cloth, { roughness: 0.9 }),
    trim = std(look.trim, { roughness: 0.85 }),
    hair = std(look.hair, { roughness: 0.7 }),
    dark = flat('#1a0f0a');

  const body = new THREE.Group();
  root.add(body);
  const torso = lathe(
    [
      [0.34, 0],
      [0.35, 0.1],
      [0.31, 0.28],
      [0.26, 0.44],
      [0.2, 0.55],
      [0.09, 0.61],
      [0, 0.62],
    ],
    40,
  );
  add(body, torso, cloth).scale.z = 0.8;
  const arms = look.bust
    ? []
    : [-1, 1].map((s) => {
        const arm = new THREE.Group();
        arm.position.set(s * 0.25, 0.44, 0.04);
        body.add(arm);
        const sleeve = add(arm, new THREE.CapsuleGeometry(0.066, 0.2, 6, 14), cloth, 0, -0.13, 0.05);
        sleeve.rotation.x = -0.35;
        add(arm, new THREE.CapsuleGeometry(0.045, 0.16, 6, 12), skin, -s * 0.04, -0.27, 0.19).rotation.set(
          1.25,
          0,
          s * 0.3,
        );
        add(arm, new THREE.SphereGeometry(0.055, 14, 12), skin, -s * 0.07, -0.29, 0.3);
        return arm;
      });
  if (look.sari) {
    // the end of the sari, from one shoulder across to the other side
    const pallu = add(body, new THREE.TorusGeometry(0.3, 0.05, 10, 40, 3.6), trim, 0.01, 0.31, 0.02);
    pallu.rotation.set(0.12, 0, -0.95);
    pallu.scale.set(0.9, 1, 1.5);
  }
  if (look.muffler) {
    const wrap = add(body, new THREE.TorusGeometry(0.125, 0.052, 12, 30), trim, 0, 0.6, 0.01);
    wrap.rotation.x = Math.PI / 2;
    add(body, new THREE.CapsuleGeometry(0.045, 0.2, 5, 10), trim, 0.09, 0.44, 0.22).rotation.x = -0.25;
  }

  const head = new THREE.Group();
  head.position.set(0, 0.64, 0.02);
  body.add(head);
  const face = new THREE.Group();
  face.position.y = 0.16;
  head.add(face);
  add(face, new THREE.SphereGeometry(0.2, 32, 24), skin).scale.set(1, 1.04, 0.9);
  for (const s of [-1, 1]) add(face, new THREE.SphereGeometry(0.045, 12, 10), skin, s * 0.2, -0.01, -0.01);
  add(face, new THREE.SphereGeometry(0.033, 14, 12), skin, 0, -0.025, 0.19).scale.set(1, 0.95, 1);
  if (look.bun) {
    // hair parted in the middle, and a bun
    const top = add(
      face,
      new THREE.SphereGeometry(0.213, 32, 20, 0, Math.PI * 2, 0, 1.45),
      hair,
      0,
      0.012,
      -0.02,
    );
    top.rotation.x = -0.42;
    add(face, new THREE.SphereGeometry(0.09, 18, 14), hair, 0, 0.13, -0.2);
  }
  if (look.cap) {
    const top = add(
      face,
      new THREE.SphereGeometry(0.217, 32, 20, 0, Math.PI * 2, 0, 1.3),
      trim,
      0,
      0.03,
      -0.01,
    );
    top.rotation.x = -0.2;
    add(face, new THREE.SphereGeometry(0.04, 12, 10), std('#f2e4c6'), 0, 0.26, -0.06);
  }
  if (look.moustache)
    for (const s of [-1, 1]) {
      const m = add(
        face,
        new THREE.CapsuleGeometry(0.02, 0.06, 5, 10),
        hair,
        s * 0.045,
        -0.066,
        0.185,
        false,
      );
      m.rotation.z = Math.PI / 2 - s * 0.35;
    }
  if (look.bindi) add(face, new THREE.SphereGeometry(0.014, 10, 8), flat('#b0261b'), 0, 0.075, 0.176, false);
  const eyes = [-1, 1].map((s) => {
    const e = new THREE.Group();
    e.position.set(s * 0.073, 0.025, 0.158);
    face.add(e);
    add(e, new THREE.SphereGeometry(0.04, 18, 14), flat('#fffaf0'), 0, 0, 0, false).scale.z = 0.5;
    add(e, new THREE.SphereGeometry(0.021, 14, 10), dark, 0, 0, 0.016, false).scale.z = 0.5;
    return e;
  });
  // closed lids, for when the eyes are nearly shut
  const lids = [-1, 1].map((s) => {
    const l = add(
      face,
      new THREE.TorusGeometry(0.034, 0.006, 6, 14, Math.PI),
      dark,
      s * 0.073,
      0.03,
      0.18,
      false,
    );
    l.rotation.z = Math.PI;
    return l;
  });
  const brows = [-1, 1].map((s) => {
    const b = add(face, new THREE.CapsuleGeometry(0.009, 0.05, 4, 8), hair, s * 0.075, 0.09, 0.172, false);
    b.rotation.z = Math.PI / 2;
    return b;
  });
  if (look.glasses) {
    const wire = std('#caa24c', { metalness: 1, roughness: 0.3 });
    for (const s of [-1, 1]) {
      add(face, new THREE.TorusGeometry(0.057, 0.007, 8, 28), wire, s * 0.075, 0.022, 0.196, false);
      add(
        face,
        new THREE.CylinderGeometry(0.005, 0.005, 0.2, 6),
        wire,
        s * 0.15,
        0.03,
        0.1,
        false,
      ).rotation.set(Math.PI / 2, 0, s * 0.42);
    }
    add(face, new THREE.CylinderGeometry(0.006, 0.006, 0.04, 6), wire, 0, 0.03, 0.2, false).rotation.z =
      Math.PI / 2;
  }
  const mouth = add(face, new THREE.SphereGeometry(0.036, 18, 12), flat('#5a1712'), 0, -0.105, 0.158, false);

  const S = { talk: 0, sleepy: 0, cross: 0 }; // talk: seconds left; the others go from 0 to 1
  let sleepy = 0,
    cross = 0,
    open = 0;
  return {
    root,
    S,
    step(dt, t) {
      S.talk = Math.max(0, S.talk - dt);
      sleepy = damp(sleepy, S.sleepy, 2.5, dt);
      cross = damp(cross, S.cross, 6, dt);
      open = damp(open, S.talk ? 0.35 + 0.65 * Math.abs(Math.sin(t * 13) * Math.sin(t * 5.7)) : 0.12, 22, dt);
      mouth.scale.set(0.95 - open * 0.25, open, 0.35);
      const blink = t % 4.1 < 0.12 ? 0.05 : 1,
        lid = Math.max(0.05, 1 - sleepy * 1.05) * blink;
      eyes.forEach((e) => {
        e.scale.y = lid;
        e.visible = lid > 0.12;
      });
      lids.forEach((l) => (l.visible = lid <= 0.12));
      brows.forEach((b, i) => {
        const s = i ? 1 : -1;
        b.position.y = 0.09 + (S.talk ? Math.sin(t * 4) * 0.008 : 0) - cross * 0.012 - sleepy * 0.01;
        b.rotation.z = Math.PI / 2 + s * cross * 0.45;
      });
      head.rotation.x = sleepy * 0.42 + Math.sin(t * 1.4) * 0.02 + (S.talk ? Math.sin(t * 6.3) * 0.035 : 0);
      head.rotation.z = Math.sin(t * 0.8) * 0.04 + (S.talk ? Math.sin(t * 3.7) * 0.06 : 0) + sleepy * 0.12;
      const breath = 1 + Math.sin(t * (1.9 - sleepy * 0.7)) * (0.008 + sleepy * 0.02);
      body.scale.set(1, breath, 1);
      arms.forEach((a, i) => (a.rotation.x = S.talk && i ? -0.25 - Math.abs(Math.sin(t * 3.1)) * 0.5 : 0));
    },
  };
}
