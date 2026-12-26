import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, std, flat, add, paint, lathe, damp } from './util.js';
import { plaster, stripes } from './textures.js';
import { createPerson } from './people.js';

// The places behind the later levels. Each one keeps the wall with Mummy's door and changes the rest.
// Every room gives: g, what is in it; floor, wall and dado, the paint; blocks [x, z, radius]; lamp, its own light;
// who, the person in it; head, where their words come out; focus, where the camera looks; cat, where she sits.
const box = (w, h, d, r = 0.015) => new RoundedBoxGeometry(w, h, d, 2, r),
  cyl = (a, b, h, s = 24) => new THREE.CylinderGeometry(a, b, h, s);
const wood = std('#7d3f24', { roughness: 0.55 }),
  pale = std('#a9683c', { roughness: 0.55 }),
  cream = std('#f2e4c6', { roughness: 0.9 }),
  brass = std('#d6a050', { metalness: 1, roughness: 0.3, envMapIntensity: 1.9 }),
  iron = std('#2a474a', { roughness: 0.5 });

// The landline, and Nani in her frame above it.
function hall() {
  const g = new THREE.Group(),
    put = (geo, mat, x, y, z, cast) => add(g, geo, mat, x, y, z, cast);
  const X = -1.5;
  put(box(0.95, 0.05, 0.5), wood, X, 0.8, -2.68);
  put(box(0.85, 0.14, 0.42), pale, X, 0.71, -2.68);
  for (const x of [-0.4, 0.4])
    for (const z of [-2.87, -2.49]) put(cyl(0.028, 0.02, 0.66, 10), wood, X + x, 0.33, z);
  put(cyl(0.3, 0.3, 0.008, 40), cream, X, 0.83, -2.66, false).scale.z = 0.7;

  const phone = new THREE.Group();
  phone.position.set(X, 0.835, -2.64);
  phone.rotation.y = 0.25;
  g.add(phone);
  const red = std('#c22f22', { roughness: 0.25, envMapIntensity: 1.8 });
  const base = add(phone, box(0.36, 0.13, 0.3, 0.05), red, 0, 0.065, 0);
  base.rotation.x = 0.12;
  const dial = add(phone, cyl(0.095, 0.095, 0.014, 36), cream, 0, 0.142, 0.05);
  dial.rotation.x = 0.12;
  for (let i = 0; i < 10; i++) {
    const a = 0.6 + i * 0.53;
    add(
      dial,
      cyl(0.014, 0.014, 0.004, 10),
      flat('#33180a'),
      Math.cos(a) * 0.067,
      0.008,
      Math.sin(a) * 0.067,
      false,
    );
  }
  add(dial, cyl(0.032, 0.032, 0.01, 20), red, 0, 0.007, 0);
  const handset = new THREE.Group();
  handset.position.set(0, 0.2, -0.07);
  phone.add(handset);
  add(handset, new THREE.CapsuleGeometry(0.026, 0.28, 6, 14), red).rotation.z = Math.PI / 2;
  for (const x of [-0.17, 0.17]) add(handset, cyl(0.052, 0.045, 0.06), red, x, -0.025, 0);

  // Nani, on the wall
  const frame = new THREE.Group();
  frame.position.set(X, 1.78, -2.965);
  g.add(frame);
  add(
    frame,
    new THREE.CircleGeometry(0.42, 48),
    std('#7fb0a4', { roughness: 0.95 }),
    0,
    0,
    0.005,
    false,
  ).scale.y = 1.22;
  const oval = add(frame, new THREE.TorusGeometry(0.43, 0.045, 14, 56), brass, 0, 0, 0.02);
  oval.scale.y = 1.22;
  const glow = flat(new THREE.Color('#ffd98a').multiplyScalar(1.6), { transparent: true, opacity: 0 });
  add(frame, new THREE.RingGeometry(0.46, 0.56, 56), glow, 0, 0, 0.004, false).scale.y = 1.2;
  const nani = createPerson(frame, {
    skin: '#b97a4c',
    cloth: '#8a2f5a',
    trim: '#e0a63a',
    hair: '#8f8f90',
    bun: true,
    glasses: true,
    bindi: true,
    sari: true,
    bust: true,
  });
  nani.root.position.set(0, -0.46, 0.09);
  nani.root.scale.set(0.8, 0.8, 0.5);

  // sofa under the window
  const sofa = std('#b5562f', { roughness: 0.95 });
  put(box(1.8, 0.26, 0.72, 0.07), sofa, 1.05, 0.33, -2.5);
  put(box(1.8, 0.6, 0.2, 0.08), sofa, 1.05, 0.68, -2.82);
  for (const x of [0.12, 1.98]) put(box(0.2, 0.52, 0.76, 0.08), sofa, x, 0.42, -2.5);
  for (const [x, c, r] of [
    [0.45, '#247b76', 0.25],
    [1.62, '#e0a63a', -0.2],
  ]) {
    const p = put(box(0.4, 0.36, 0.13, 0.06), std(c, { roughness: 0.95 }), x, 0.65, -2.62);
    p.rotation.set(-0.3, r, 0);
  }
  for (const x of [0.2, 1.9]) for (const z of [-2.8, -2.2]) put(cyl(0.03, 0.02, 0.2, 8), wood, x, 0.1, z);

  // the television, asleep under its cloth
  put(box(0.52, 0.5, 1.05), pale, -2.66, 0.25, -1.45);
  for (const z of [-1.7, -1.2])
    put(cyl(0.02, 0.02, 0.03, 10), brass, -2.39, 0.28, z).rotation.z = Math.PI / 2;
  put(box(0.46, 0.52, 0.72, 0.05), std('#3a2a20', { roughness: 0.5 }), -2.68, 0.77, -1.45);
  put(
    box(0.02, 0.38, 0.5, 0.008),
    std('#0c1512', { roughness: 0.08, envMapIntensity: 2.6 }),
    -2.445,
    0.78,
    -1.5,
  );
  put(box(0.54, 0.012, 0.56), cream, -2.68, 1.04, -1.45);
  const lace = put(new THREE.PlaneGeometry(0.56, 0.17), cream, -2.41, 0.965, -1.45, false);
  lace.rotation.y = Math.PI / 2;
  lace.material = std('#f2e4c6', { side: 2, roughness: 0.95 });

  // rug, low table with yesterday's paper, a plant
  put(box(2.2, 0.016, 1.5, 0.006), std('#fff', { map: stripes(), roughness: 1 }), 0.95, 0.01, -0.75, false);
  put(box(0.95, 0.05, 0.55), wood, 1.0, 0.4, -0.85);
  for (const x of [-0.4, 0.4])
    for (const z of [-0.2, 0.2]) put(cyl(0.022, 0.018, 0.38, 8), wood, 1.0 + x, 0.2, -0.85 + z);
  const paper = put(box(0.42, 0.012, 0.3, 0.004), std('#e6e0cf', { map: newspaper() }), 0.88, 0.432, -0.82);
  paper.rotation.y = 0.3;
  put(
    cyl(0.05, 0.036, 0.1),
    std('#e4ebee', { metalness: 1, roughness: 0.2, envMapIntensity: 1.9 }),
    1.32,
    0.475,
    -0.95,
  );
  plant(g, 2.6, -2.55, 1.15);

  let ringing = false;
  return {
    g,
    floor: null,
    wall: plaster('#dcb27c'),
    dado: plaster('#8c4a3a'),
    blocks: [
      [X, -2.65, 0.42],
      [-2.6, -1.45, 0.5],
      [1.0, -0.85, 0.5],
      [1.05, -2.5, 0.75],
    ],
    lamp: { color: '#ffb765', at: V(-1.1, 1.75, -2.2), power: 3.2, reach: 4 },
    who: nani,
    head: V(X + 0.1, 2.25, -2.9),
    focus: V(X, 1.35, -2.6),
    cat: V(1.1, 0.985, -2.84),
    ring(on) {
      ringing = on;
    },
    step(dt, t) {
      const burst = ringing && t % 1.6 < 0.9;
      handset.position.y = 0.2 + (burst ? Math.abs(Math.sin(t * 40)) * 0.035 : 0);
      phone.rotation.z = burst ? Math.sin(t * 52) * 0.03 : 0;
      glow.opacity = damp(glow.opacity, nani.S.talk ? 0.55 + Math.sin(t * 7) * 0.2 : 0, 8, dt);
      frame.rotation.z = nani.S.talk ? Math.sin(t * 5) * 0.03 : 0;
    },
  };
}

// Dadi in her bed, under the window.
function bedroom() {
  const g = new THREE.Group(),
    put = (geo, mat, x, y, z, cast) => add(g, geo, mat, x, y, z, cast);
  const X = 0.75;
  put(box(1.75, 0.16, 2.15, 0.03), wood, X, 0.32, -1.85);
  put(box(1.75, 0.85, 0.08, 0.04), wood, X, 0.62, -2.92);
  put(box(1.75, 0.5, 0.07, 0.03), wood, X, 0.36, -0.77);
  put(box(1.66, 0.18, 2.05, 0.06), cream, X, 0.48, -1.86);
  // tall posts at her head with the mosquito net tied to them, short ones at her feet
  const net = std('#dfeef0', { transparent: true, opacity: 0.24, side: 2, depthWrite: false, roughness: 1 });
  for (const x of [X - 0.84, X + 0.84])
    for (const [z, h] of [
      [-2.9, 2.05],
      [-0.78, 0.74],
    ]) {
      put(cyl(0.03, 0.035, h, 12), wood, x, h / 2, z);
      put(new THREE.SphereGeometry(0.045, 14, 12), brass, x, h + 0.03, z);
      if (h < 1) continue;
      const fold = lathe(
        [
          [0.17, 0],
          [0.1, 0.45],
          [0.035, 0.8],
          [0.09, 1.2],
          [0.16, 1.55],
        ],
        18,
      );
      put(fold, net, x, 0.45, z + 0.16, false).scale.x = 0.45;
    }
  put(cyl(0.012, 0.012, 1.7, 8), wood, X, 2.02, -2.9).rotation.z = Math.PI / 2;

  // pillow, Dadi, and the quilt over her knees
  const pillow = put(box(0.85, 0.42, 0.2, 0.09), std('#e9d9ec', { roughness: 0.95 }), X, 0.78, -2.7);
  pillow.rotation.x = -0.22;
  const dadi = createPerson(g, {
    skin: '#c08a5e',
    cloth: '#2c6b57',
    trim: '#e0a63a',
    hair: '#eceae4',
    bun: true,
    glasses: true,
    sari: true,
  });
  dadi.root.position.set(X, 0.56, -2.32);
  dadi.root.rotation.y = 0.32;
  const quilt = std('#fff', { map: patches(), roughness: 0.95 });
  put(box(1.5, 0.13, 1.2, 0.06), quilt, X, 0.6, -1.42);
  for (const s of [-1, 1]) {
    const leg = put(new THREE.CapsuleGeometry(0.12, 0.72, 8, 18), quilt, X + s * 0.14, 0.63, -1.65);
    leg.rotation.x = Math.PI / 2;
  }

  // a trunk, a small table with water, her medicine and a lamp
  const tin = std('#3c6f8a', { roughness: 0.4, metalness: 0.3 });
  put(box(0.55, 0.42, 0.95, 0.03), tin, -2.66, 0.23, -2.2);
  for (const z of [-2.5, -1.9]) put(box(0.57, 0.44, 0.05, 0.01), brass, -2.66, 0.23, z);
  put(box(0.5, 0.07, 0.8, 0.03), std('#d8432f', { roughness: 1 }), -2.66, 0.475, -2.2);
  put(box(0.46, 0.05, 0.42), wood, -0.55, 0.62, -2.66);
  put(box(0.4, 0.5, 0.36), pale, -0.55, 0.36, -2.66);
  put(
    cyl(0.05, 0.05, 0.14),
    std('#b9dbe4', { transparent: true, opacity: 0.55, roughness: 0.1 }),
    -0.68,
    0.715,
    -2.6,
  );
  put(cyl(0.035, 0.035, 0.1), std('#b5562f', { roughness: 0.3 }), -0.45, 0.695, -2.54);
  put(cyl(0.07, 0.09, 0.05), brass, -0.52, 0.67, -2.74);
  put(cyl(0.012, 0.012, 0.2, 8), brass, -0.52, 0.78, -2.74);
  put(
    cyl(0.07, 0.13, 0.17, 24),
    flat(new THREE.Color('#ffc977').multiplyScalar(1.5)),
    -0.52,
    0.93,
    -2.74,
    false,
  );
  // her walking stick
  put(cyl(0.017, 0.013, 0.95, 8), wood, -0.24, 0.48, -2.35).rotation.z = 0.14;
  put(new THREE.TorusGeometry(0.06, 0.017, 8, 18, Math.PI), wood, -0.367, 0.945, -2.35);
  put(box(1.0, 0.016, 1.5, 0.006), std('#fff', { map: stripes(), roughness: 1 }), -1.1, 0.01, -1.1, false);
  // photographs of everybody she has told stories to
  for (const [x, y, c] of [
    [-1.35, 1.75, '#7fb0a4'],
    [-1.85, 1.95, '#d9a05b'],
    [-1.8, 1.5, '#b98aa8'],
  ]) {
    put(box(0.36, 0.44, 0.03, 0.01), wood, x, y, -2.97);
    put(new THREE.PlaneGeometry(0.29, 0.37), flat(c), x, y, -2.952, false).material = std(c);
    put(new THREE.CircleGeometry(0.06, 20), std('#a56b42'), x, y + 0.04, -2.948, false);
    put(new THREE.CircleGeometry(0.1, 20, 0, Math.PI), std('#33475a'), x, y - 0.14, -2.947, false);
  }
  plant(g, 2.5, -0.9, 0.8);
  return {
    g,
    floor: plaster('#a04a35'),
    wall: plaster('#93b3b5'),
    dado: plaster('#5b6f92'),
    blocks: [
      [X, -1.4, 0.98],
      [X, -2.3, 0.98],
      [-0.55, -2.66, 0.32],
      [-2.66, -2.2, 0.45],
      [2.5, -0.9, 0.2],
    ],
    lamp: { color: '#ffb765', at: V(-0.4, 1.15, -2.35), power: 3.4, reach: 4 },
    who: dadi,
    head: V(X, 1.62, -2.3),
    focus: V(0.2, 1.0, -2),
    cat: V(1.15, 0.67, -1.15),
    step() {},
  };
}

// The building's gate: a watchman, a register, and noodles on the wrong side.
function gate() {
  const g = new THREE.Group(),
    put = (geo, mat, x, y, z, cast) => add(g, geo, mat, x, y, z, cast);
  const lime = std('#fff', { map: plaster('#cdbb92'), roughness: 0.95 }),
    cap = std('#b8442c', { roughness: 0.8 }),
    steel = std('#1f5f63', { roughness: 0.45, metalness: 0.4 });
  // the lane outside
  put(new THREE.BoxGeometry(6.3, 0.1, 1.9), std('#4a4f52', { roughness: 0.95 }), -0.15, -0.09, -4.05);
  for (const x of [-2.4, -0.9, 0.6, 2.1]) put(box(0.7, 0.012, 0.07, 0.004), cream, x, -0.035, -4.35, false);
  // the wall round the building
  for (const [x, w] of [
    [-1.5, 3.1],
    [2.5, 1],
  ]) {
    put(new THREE.BoxGeometry(w, 1.05, 0.15), lime, x, 0.525, -3.05);
    put(box(w, 0.07, 0.22), cap, x, 1.08, -3.05);
  }
  const bulb = flat(new THREE.Color('#ffd58f').multiplyScalar(2.2));
  for (const x of [0.12, 1.92]) {
    put(box(0.26, 1.5, 0.26), lime, x, 0.75, -3.05);
    put(box(0.33, 0.08, 0.33), cap, x, 1.53, -3.05);
    put(new THREE.SphereGeometry(0.1, 20, 16), bulb, x, 1.67, -3.05, false);
  }
  const leaves = [
    [0.26, 1],
    [1.78, -1],
  ].map(([x, s]) => {
    const leaf = new THREE.Group();
    leaf.position.set(x, 0, -3.05);
    g.add(leaf);
    for (let i = 0; i <= 6; i++) add(leaf, cyl(0.014, 0.014, 1.2, 8), steel, s * (0.02 + i * 0.118), 0.68, 0);
    for (const y of [0.12, 0.7, 1.26]) add(leaf, box(0.74, 0.045, 0.035), steel, s * 0.375, y, 0);
    for (let i = 0; i <= 6; i++)
      add(leaf, new THREE.ConeGeometry(0.024, 0.08, 8), brass, s * (0.02 + i * 0.118), 1.32, 0);
    return { leaf, s };
  });

  // his cabin
  const board = std('#2f7f78', { roughness: 0.7 });
  put(box(1.05, 2.0, 0.08), board, -2.05, 1.0, -2.88);
  for (const x of [-2.54, -1.56]) put(box(0.08, 2.0, 0.85), board, x, 1.0, -2.45);
  put(box(1.05, 0.95, 0.07), std('#e4d6b2', { roughness: 0.8 }), -2.05, 0.475, -2.05);
  put(box(1.16, 0.06, 0.32), wood, -2.05, 0.97, -2.02);
  put(box(1.3, 0.09, 1.2), cap, -2.05, 2.05, -2.42).rotation.x = 0.09;
  put(new THREE.SphereGeometry(0.055, 16, 12), bulb, -2.05, 1.9, -2.4, false);
  const book = put(box(0.36, 0.03, 0.24, 0.006), cream, -2.2, 1.015, -2.0);
  book.rotation.y = 0.15;
  put(
    cyl(0.05, 0.036, 0.1),
    std('#c98a55', { transparent: true, opacity: 0.8, roughness: 0.1 }),
    -1.75,
    1.05,
    -2.0,
  );

  // the plastic chair every watchman has
  const plastic = std('#c9443a', { roughness: 0.4 }),
    seat = new THREE.Group();
  seat.position.set(-0.75, 0, -1.95);
  seat.rotation.y = 0.5;
  g.add(seat);
  add(seat, box(0.58, 0.05, 0.54, 0.02), plastic, 0, 0.45, 0);
  add(seat, box(0.56, 0.55, 0.05, 0.02), plastic, 0, 0.75, -0.27).rotation.x = -0.14;
  for (const x of [-0.29, 0.29]) {
    add(seat, box(0.06, 0.035, 0.5, 0.012), plastic, x, 0.67, 0);
    for (const z of [-0.23, 0.23]) add(seat, cyl(0.022, 0.028, 0.46, 8), plastic, x * 0.9, 0.22, z);
  }
  const man = createPerson(seat, {
    skin: '#9c6238',
    cloth: '#a58a56',
    trim: '#5c6b3a',
    hair: '#241a15',
    cap: true,
    muffler: true,
    moustache: true,
  });
  man.root.position.set(0, 0.46, 0);
  const khaki = std('#8c7446', { roughness: 0.9 }),
    boot = std('#1c1512', { roughness: 0.5 });
  for (const s of [-1, 1]) {
    add(seat, new THREE.CapsuleGeometry(0.09, 0.26, 6, 14), khaki, s * 0.12, 0.52, 0.27).rotation.x =
      Math.PI / 2;
    add(seat, new THREE.CapsuleGeometry(0.075, 0.28, 6, 14), khaki, s * 0.12, 0.28, 0.42);
    add(seat, box(0.13, 0.1, 0.26, 0.04), boot, s * 0.12, 0.06, 0.48);
  }
  const stick = add(seat, cyl(0.018, 0.018, 1.35, 10), pale, 0.42, 0.66, 0.12);
  stick.rotation.z = -0.12;

  // the rider and the scooter
  const rider = new THREE.Group();
  rider.position.set(1.0, 0, -3.85);
  rider.rotation.y = -0.35;
  g.add(rider);
  const paintwork = std('#e8a22a', { roughness: 0.3, envMapIntensity: 1.8 }),
    tyre = std('#101214');
  for (const x of [-0.5, 0.5]) {
    const w = add(rider, new THREE.TorusGeometry(0.15, 0.055, 12, 28), tyre, x, 0.17, 0);
    add(w, cyl(0.07, 0.07, 0.05, 16), brass).rotation.x = Math.PI / 2;
  }
  add(rider, box(0.66, 0.2, 0.26, 0.08), paintwork, 0.2, 0.42, 0);
  add(rider, box(0.5, 0.06, 0.24, 0.03), paintwork, -0.2, 0.22, 0);
  add(rider, box(0.08, 0.6, 0.3, 0.04), paintwork, -0.42, 0.5, 0).rotation.z = -0.22;
  add(rider, cyl(0.016, 0.016, 0.5, 8), iron, -0.36, 0.9, 0).rotation.x = Math.PI / 2;
  add(rider, new THREE.SphereGeometry(0.06, 14, 12), bulb, -0.47, 0.8, 0, false);
  const parcel = add(rider, box(0.46, 0.44, 0.42, 0.03), std('#c22f22', { roughness: 0.6 }), 0.44, 0.78, 0);
  add(parcel, box(0.47, 0.1, 0.43, 0.02), cream, 0, 0.02, 0);
  const shirt = std('#c22f22', { roughness: 0.8 });
  add(rider, new THREE.CapsuleGeometry(0.16, 0.3, 8, 18), shirt, 0.04, 0.82, 0);
  add(rider, new THREE.CapsuleGeometry(0.05, 0.34, 6, 12), shirt, -0.18, 0.9, 0.17).rotation.z = 1.25;
  add(rider, new THREE.CapsuleGeometry(0.05, 0.34, 6, 12), shirt, -0.18, 0.9, -0.17).rotation.z = 1.25;
  add(rider, new THREE.CapsuleGeometry(0.075, 0.3, 6, 12), std('#2b3a55'), -0.06, 0.48, 0.17).rotation.z =
    0.9;
  add(rider, new THREE.SphereGeometry(0.17, 24, 18), std('#f2e4c6', { roughness: 0.25 }), 0, 1.24, 0);
  add(
    rider,
    new THREE.SphereGeometry(0.155, 24, 18),
    std('#0b0d10', { roughness: 0.08, envMapIntensity: 2.6 }),
    -0.045,
    1.22,
    0,
  );

  // the street light, and pots that somebody waters
  put(cyl(0.035, 0.05, 3.1, 12), iron, 2.65, 1.55, -3.35);
  put(cyl(0.025, 0.025, 0.7, 8), iron, 2.33, 3.05, -3.35).rotation.z = Math.PI / 2;
  put(box(0.34, 0.07, 0.16, 0.03), iron, 2.05, 3.03, -3.35);
  put(box(0.28, 0.02, 0.12, 0.006), bulb, 2.05, 2.985, -3.35, false);
  for (const [x, z, s] of [
    [2.55, -2.55, 0.85],
    [2.6, -1.95, 0.65],
    [2.5, -1.45, 0.75],
    [-0.35, -2.72, 0.6],
  ])
    plant(g, x, z, s);

  let open = false;
  return {
    g,
    outside: true,
    floor: plaster('#8d918b'),
    wall: plaster('#d3a878'),
    dado: plaster('#7c5a46'),
    blocks: [
      [-0.72, -1.88, 0.45],
      [-2.05, -2.35, 0.8],
      [2.55, -1.95, 0.5],
    ],
    lamp: { color: '#ffc37d', at: V(1.7, 2.5, -2.4), power: 10, reach: 9 },
    who: man,
    head: V(-0.72, 1.62, -1.9),
    focus: V(-0.4, 1.0, -1.9),
    cat: V(-1.1, 1.13, -3.05),
    open(yes) {
      open = yes;
    },
    step(dt) {
      for (const { leaf, s } of leaves) leaf.rotation.y = damp(leaf.rotation.y, open ? -s * 1.25 : 0, 3, dt);
    },
  };
}

function plant(g, x, z, size) {
  const pot = new THREE.Group();
  pot.position.set(x, 0, z);
  pot.scale.setScalar(size);
  g.add(pot);
  add(pot, cyl(0.17, 0.12, 0.28), std('#b9603a', { roughness: 0.9 }), 0, 0.14, 0);
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4,
      l = add(
        pot,
        new THREE.SphereGeometry(0.13, 10, 8),
        i % 2 ? GREEN[0] : GREEN[1],
        Math.cos(a) * (0.08 + i * 0.008),
        0.4 + i * 0.045,
        Math.sin(a) * (0.08 + i * 0.008),
      );
    l.scale.set(0.42, 1.35, 0.24);
    l.rotation.set(Math.sin(a) * 0.75, a, Math.cos(a) * -0.75);
  }
}
const GREEN = [std('#4f9b4c'), std('#3c7f43')];

const patches = () =>
  paint(512, 512, (c) => {
    const C = ['#e0559a', '#247b76', '#e0a63a', '#3f6bc4', '#b8442c', '#f2e4c6'];
    for (let y = 0; y < 6; y++)
      for (let x = 0; x < 6; x++) {
        c.fillStyle = C[(x * 2 + y * 3 + ((x * y) % 3)) % 6];
        c.fillRect(x * 86, y * 86, 86, 86);
        c.fillStyle = '#fff2d8aa';
        for (let i = 0; i < 4; i++)
          c.fillRect(x * 86 + 16 + (i % 2) * 40, y * 86 + 16 + (i >> 1) * 40, 12, 12);
      }
  });
const newspaper = () =>
  paint(256, 180, (c) => {
    c.fillStyle = '#e6e0cf';
    c.fillRect(0, 0, 256, 180);
    c.fillStyle = '#3a352c';
    c.fillRect(20, 14, 216, 22);
    for (let i = 0; i < 13; i++) for (const x of [20, 96, 172]) c.fillRect(x, 50 + i * 9, 62, 3);
    c.fillStyle = '#8b8674';
    c.fillRect(96, 50, 62, 52);
  });

export const ROOMS = { hall, bedroom, gate };
