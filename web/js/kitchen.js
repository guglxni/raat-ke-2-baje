import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  BloomEffect,
  VignetteEffect,
  NoiseEffect,
  ToneMappingEffect,
  ToneMappingMode,
  BlendFunction,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { V, std, flat, add, paint, lerp, clamp, damp, Spring } from './util.js';
import {
  floorTile,
  plaster,
  brick,
  splashTiles,
  paperTrim,
  calendar,
  stripes,
  curtain,
  skyline,
  nightView,
  clockFace,
} from './textures.js';
import { createParticles, createMoonbeam } from './fx.js';
import { createKid } from './kid.js';
import { createMummy } from './mummy.js';
import { createCat } from './cat.js';
import { ROOMS } from './rooms.js';
import { createPerson } from './people.js';

// dabba, matka, stove, window, fridge, then the phone, the watchman and Dadi's bed in their own rooms
export const STATIONS = [
  V(-1.55, 0, -1.6),
  V(-1.75, 0, -0.5),
  V(0.05, 0, -1.6),
  V(0.95, 0, -1.6),
  V(1.55, 0, -1.7),
  V(-1.2, 0, -1.65),
  V(0.5, 0, -1.05),
  V(-0.75, 0, -1.3),
];
const START = V(1.75, 0, 1.95),
  WIN = { x0: 0.25, x1: 1.65, y0: 1.35, y1: 2.45, z: -3 };
const KITCHEN_BLOCKS = [
  [-2.45, -0.62, 0.42],
  [1.35, 0.35, 0.42],
  [2.35, -1.42, 0.5],
]; // x, z, radius
const MODELS = [
  'dabba',
  'cooker',
  'kadhai',
  'stove',
  'fridge',
  'cylinder',
  'matka',
  'glass',
  'rack',
  'ladles',
  'mixer',
  'masala',
  'counter',
  'door',
  'filter',
  'bowl',
];
const R = (a) => (Math.random() - 0.5) * a;

export async function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMappingExposure = 1.35;
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(28, 1, 0.5, 70);

  // Reflections for the steel: a tiny lit box, baked once.
  const env = new THREE.Scene();
  env.background = new THREE.Color('#28302f');
  const panel = (c, i, x, y, z, w, h) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      flat(new THREE.Color(c).multiplyScalar(i), { side: 2 }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel('#b8dcff', 6, 1, 3, -4, 2, 1.6);
  panel('#ffab4d', 5, -4, 0.3, 1, 0.6, 2);
  panel('#e8f0ee', 3, 3, 4, 4, 3, 1);
  panel('#fff0d8', 2.6, -2, 1, 4, 0.4, 3);
  panel('#d8e6ea', 1.6, 4, 1, 2, 0.8, 2.4);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.02).texture;
  scene.environmentIntensity = 0.34;

  // ---------- Sculta models, dressed in shared materials ----------
  const metal = (c, r, i = 1.9) => std(c, { metalness: 1, roughness: r, envMapIntensity: i });
  const PAINT = {
    steel: metal('#e6e4dc', 0.2),
    chrome: metal('#e4ebee', 0.1),
    iron: metal('#565e61', 0.42, 2),
    brass: metal('#d6a050', 0.3),
    bakelite: std('#17181a', { roughness: 0.35 }),
    rubber2: std('#101214'),
    blackglass: std('#0b0d10', { roughness: 0.06, envMapIntensity: 3 }),
    granite: std('#262c31', { roughness: 0.13, envMapIntensity: 2.4 }),
    enamel: std('#d23c2a', { roughness: 0.2, envMapIntensity: 2 }),
    lpgred: std('#d8372a', { roughness: 0.34, envMapIntensity: 1.6 }),
    clay: std('#c0602f', { roughness: 0.95 }),
    wooddoor: std('#94502b', { roughness: 0.5 }),
    wood2: std('#a75f35', { roughness: 0.5 }),
    tealpaint: std('#2f7f78', { roughness: 0.55 }),
    chalk: std('#f2e4c6', { roughness: 0.95 }),
  };
  const loader = new GLTFLoader();
  const lib = Object.fromEntries(
    await Promise.all(
      MODELS.map(async (n) => {
        const g = (await loader.loadAsync(`models/${n}.glb`)).scene;
        g.traverse((m) => {
          if (m.isMesh) {
            m.material = PAINT[m.material.name] ?? m.material;
            m.castShadow = m.receiveShadow = true;
          }
        });
        return [n, g];
      }),
    ),
  );
  // Everything is built into one of these, so another room can take the kitchen's place.
  const group = () => {
      const g = new THREE.Group();
      scene.add(g);
      return g;
    },
    shell = group(), // the floor and the wall with Mummy's door: always there
    indoors = group(), // the wall with the window
    kitchen = group();
  let part = shell;
  const put = (n, x, y, z, ry = 0, s = 1) => {
    const g = lib[n].clone();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    g.scale.setScalar(s);
    part.add(g);
    return g;
  };
  const box = (w, h, d, r = 0.012) => new RoundedBoxGeometry(w, h, d, 2, r),
    cyl = (a, b, h, s = 28) => new THREE.CylinderGeometry(a, b, h, s);
  const mesh = (geo, mat, x, y, z, cast) => add(part, geo, mat, x, y, z, cast);

  // ---------- room ----------
  const tiles = floorTile(),
    ground = mesh(
      new THREE.PlaneGeometry(6, 6),
      std('#c9d2cc', { map: tiles, roughness: 0.58 }),
      0,
      0,
      0,
      false,
    );
  ground.rotation.x = -Math.PI / 2;
  mesh(new THREE.BoxGeometry(6.3, 0.34, 6.3), std('#fff', { map: brick() }), -0.15, -0.18, -0.15, false);
  const wallMat = std('#fff', { map: plaster('#d3d3a4'), roughness: 0.9 }),
    dado = std('#fff', { map: plaster('#3a9188'), roughness: 0.42 }),
    cap = std('#efe8cf'),
    wood = std('#7d3f24', { roughness: 0.55 }),
    stripe = std('#b8442c');
  const wall = (w, h, d, x, y, z, m = wallMat) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
  part = indoors;
  wall(3.25, 3, 0.15, -1.375, 1.5, -3.07);
  wall(1.35, 3, 0.15, 2.325, 1.5, -3.07);
  wall(1.4, 1.35, 0.15, 0.95, 0.675, -3.07);
  wall(1.4, 0.55, 0.15, 0.95, 2.725, -3.07); // round the window
  part = shell;
  wall(0.15, 3, 3.75, -3.07, 1.5, -1.275);
  wall(0.15, 3, 1.1, -3.07, 1.5, 2.45);
  wall(0.15, 0.85, 1.3, -3.07, 2.575, 1.25); // round the door
  wall(0.2, 0.07, 6.1, -3.07, 3.03, 0, cap);
  for (const [d, z] of [
    [3.6, -1.2],
    [1.02, 2.49],
  ]) {
    wall(0.03, 1.05, d, -2.985, 0.525, z, dado);
    wall(0.035, 0.05, d, -2.982, 1.07, z, stripe);
  }
  for (const z of [0.54, 1.96]) mesh(box(0.26, 2.28, 0.11), wood, -3.03, 1.13, z);
  mesh(box(0.28, 0.13, 1.6), wood, -3.03, 2.27, 1.25);

  // window, curtains, a pot on the sill
  part = indoors;
  wall(6.2, 0.07, 0.2, -0.07, 3.03, -3.07, cap);
  for (const x of [0.2, 1.7]) mesh(box(0.09, 1.24, 0.22), wood, x, 1.9, -3.02);
  for (const y of [1.31, 2.49]) mesh(box(1.62, 0.09, 0.24), wood, 0.95, y, -3.01);
  mesh(box(1.74, 0.05, 0.3), wood, 0.95, 1.27, -2.94);
  const iron = std('#2a474a', { roughness: 0.5 });
  for (let i = 1; i < 6; i++) mesh(cyl(0.013, 0.013, 1.12, 8), iron, 0.2 + i * 0.25, 1.9, -3.05);
  for (const y of [1.62, 2.18]) mesh(new THREE.BoxGeometry(1.42, 0.03, 0.03), iron, 0.95, y, -3.05);
  mesh(new THREE.PlaneGeometry(1.42, 1.14), flat('#fff', { map: nightView() }), 0.95, 1.9, -3.142, false);
  mesh(
    new THREE.CircleGeometry(0.12, 40),
    flat(new THREE.Color('#fff3cf').multiplyScalar(2.6)),
    1.3,
    2.2,
    -3.13,
    false,
  );
  // The neighbours: flat enough to stand between the night and the iron bars. They rise from behind the sill.
  const aunties = [
    { skin: '#b97a4c', cloth: '#a63a63', trim: '#e0a63a', hair: '#2a1c18', bindi: true },
    { skin: '#c08a5e', cloth: '#2c6b57', trim: '#e8743b', hair: '#8f8f90', glasses: true },
    { skin: '#9c6238', cloth: '#d08a2e', trim: '#7c2f5a', hair: '#1c1512', bindi: true },
  ].map((look) => {
    const her = createPerson(indoors, { ...look, bun: true, sari: true, bust: true });
    her.root.position.set(0.85, 0.2, -3.09);
    her.root.scale.set(1.15, 1.15, 0.2);
    her.root.visible = false;
    her.up = 0;
    return her;
  });
  mesh(cyl(0.014, 0.014, 2.1, 10), PAINT.brass, 0.95, 2.6, -2.88).rotation.z = Math.PI / 2;
  const cloth = std('#fff', { map: curtain(), side: 2, roughness: 0.95 }),
    drapes = [0.12, 1.78].map((x) => mesh(new THREE.PlaneGeometry(0.42, 1.42, 18, 8), cloth, x, 1.89, -2.87)),
    drapeBase = drapes[0].geometry.attributes.position.clone();
  mesh(cyl(0.09, 0.065, 0.13), PAINT.clay, 1.42, 1.36, -2.9);
  const leaves = Array.from({ length: 9 }, (_, i) => {
    const l = mesh(
      new THREE.SphereGeometry(0.07, 10, 8),
      std(i % 2 ? '#4f9b4c' : '#3c7f43'),
      1.42 + Math.cos(i * 2.4) * 0.07,
      1.47 + i * 0.018,
      -2.9 + Math.sin(i * 2.4) * 0.06,
    );
    l.scale.set(0.5, 1.5, 0.28);
    l.rotation.set(Math.sin(i * 2.4) * 0.6, i * 2.4, Math.cos(i * 2.4) * -0.6);
    return l;
  });

  // ---------- counter, shelves and everything on them ----------
  part = kitchen;
  put('counter', -0.66, 0, -2.66);
  mesh(
    new THREE.PlaneGeometry(4.66, 0.5),
    std('#fff', { map: splashTiles(), roughness: 0.2, envMapIntensity: 1.6 }),
    -0.66,
    1.11,
    -2.988,
    false,
  );
  const trim = std('#fff', { map: paperTrim(), alphaTest: 0.4, side: 2 });
  for (const y of [1.78, 2.35]) {
    mesh(box(2.25, 0.05, 0.34), wood, -1.75, y, -2.83);
    mesh(new THREE.PlaneGeometry(2.25, 0.15), trim, -1.75, y - 0.06, -2.655, false);
    for (const x of [-2.72, -0.8]) mesh(box(0.035, 0.16, 0.24), iron, x, y - 0.1, -2.88);
  }
  [
    [-2.68, 1.15],
    [-2.35, 1],
    [-2.05, 0.9],
    [-1.79, 0.78],
    [-0.92, 1.05],
  ].forEach(([x, s]) => put('dabba', x, 1.805, -2.84, x * 9, s));
  ['#e39a24', '#c03a22', '#7c9434', '#96602f', '#f0cb3f', '#6b3520', '#d8b488'].forEach((c, i) => {
    const x = -2.7 + i * 0.315;
    mesh(cyl(0.092, 0.092, 0.2), std(c, { roughness: 0.22, envMapIntensity: 2 }), x, 2.475, -2.83);
    mesh(cyl(0.098, 0.098, 0.055), std(i % 2 ? '#247b76' : '#d8432f', { roughness: 0.5 }), x, 2.6, -2.83);
  });
  const falling = {};
  for (const k of ['tin', 'lid']) {
    falling[k] = new THREE.Group();
    falling[k].add(lib.dabba.getObjectByName(k).clone());
    kitchen.add(falling[k]);
  }
  const packs = Array.from({ length: 4 }, (_, i) => {
    const m = add(
      kitchen,
      box(0.13, 0.035, 0.13, 0.014),
      std(i % 2 ? '#f4b52c' : '#e8622a', { roughness: 0.4 }),
    );
    add(m, box(0.08, 0.037, 0.05, 0.01), std('#fff3d6'), 0, 0.002, 0, false);
    return m;
  });
  put('ladles', -1.75, 1.29, -2.95);
  put('rack', -0.24, 1.86, -2.95);
  put('stove', -0.2, 0.86, -2.62);
  put('kadhai', -0.46, 1.02, -2.62, 0.4, 0.82);
  const cooker = put('cooker', 0.06, 1.02, -2.62, -0.5, 0.95),
    weight = cooker.getObjectByName('weight'),
    weightY = weight.position.y;
  put('mixer', -2.62, 0.86, -2.72, 0.25);
  put('masala', -1.42, 0.86, -2.55);
  put('filter', -2.1, 0.86, -2.74);
  put('fridge', 2.28, 0, -2.6);
  put('cylinder', 2.42, 0, -1.4, 1.1);
  put('matka', -2.55, 0, -0.62);
  const glass = new THREE.Group();
  glass.add(lib.glass.clone());
  kitchen.add(glass);
  mesh(box(0.98, 0.03, 0.76), std('#f6e8c8'), 2.28, 1.87, -2.6);
  mesh(new THREE.PlaneGeometry(0.98, 0.15), trim, 2.28, 1.81, -2.215, false);
  const flames = [],
    flameMat = flat(new THREE.Color('#58aaff').multiplyScalar(2.4), { transparent: true, opacity: 0.9 });
  for (const x of [-0.46, 0.06])
    for (let i = 0; i < 12; i++)
      flames.push(
        mesh(
          new THREE.ConeGeometry(0.013, 0.055, 6),
          flameMat,
          x + Math.cos(i * 0.524) * 0.078,
          1.012,
          -2.62 + Math.sin(i * 0.524) * 0.078,
          false,
        ),
      );

  // moda, rug, slippers, lemon-and-chillies over the door
  const cane = std('#cf9550', { roughness: 0.7 });
  mesh(cyl(0.33, 0.3, 0.07), std('#e0559a', { roughness: 0.95 }), 1.35, 0.49, 0.35);
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      s = mesh(cyl(0.014, 0.014, 0.5, 6), cane, 1.35 + Math.cos(a) * 0.23, 0.23, 0.35 + Math.sin(a) * 0.23);
    s.rotation.set(Math.sin(a) * 0.34, 0, -Math.cos(a) * 0.34 * (i % 2 ? 1 : -1));
  }
  for (const y of [0.035, 0.44])
    mesh(new THREE.TorusGeometry(0.31, 0.028, 10, 36), cane, 1.35, y, 0.35).rotation.x = Math.PI / 2;
  part = shell;
  mesh(
    box(0.62, 0.02, 1.05, 0.008),
    std('#fff', { map: stripes(), roughness: 1 }),
    -2.52,
    0.012,
    1.25,
    false,
  );
  for (const [z, r] of [
    [2.14, 0.25],
    [2.36, -0.1],
  ]) {
    const g = new THREE.Group();
    g.position.set(-2.6, 0.02, z);
    g.rotation.y = r;
    scene.add(g);
    const s = add(g, new THREE.CapsuleGeometry(0.055, 0.15, 6, 16), std('#3f6bc4', { roughness: 0.6 }));
    s.rotation.z = Math.PI / 2;
    s.scale.x = 0.32;
    for (const q of [-1, 1])
      add(
        g,
        new THREE.CapsuleGeometry(0.007, 0.075, 3, 8),
        std('#f6e8c8'),
        0.035,
        0.032,
        q * 0.027,
      ).rotation.set(0, q * 0.55, Math.PI / 2 - 0.35);
  }
  const charm = new THREE.Group();
  charm.position.set(-2.88, 2.2, 1.25);
  scene.add(charm);
  add(charm, cyl(0.004, 0.004, 0.3, 5), iron, 0, -0.12, 0);
  for (let i = 0; i < 6; i++)
    add(
      charm,
      new THREE.ConeGeometry(0.016, 0.11, 8),
      std('#4f9b4c'),
      0,
      -0.08 - i * 0.022,
      (i % 2 ? 1 : -1) * 0.045,
    ).rotation.x = (i % 2 ? 1 : -1) * 1.9;
  add(charm, new THREE.SphereGeometry(0.042, 14, 12), std('#ffd84a'), 0, -0.28, 0);

  // calendar, clock, switchboard, tube light
  part = indoors;
  const cal = mesh(
    new THREE.PlaneGeometry(0.5, 0.7, 1, 8),
    std('#fff', { map: calendar(), side: 2 }),
    -2.975,
    1.78,
    -1.42,
    false,
  );
  cal.rotation.y = Math.PI / 2;
  const calBase = cal.geometry.attributes.position.clone();
  const dial = mesh(
    new THREE.CircleGeometry(0.2, 48),
    std('#fff', { map: clockFace() }),
    -2.935,
    2.38,
    -0.38,
    false,
  );
  dial.rotation.y = Math.PI / 2;
  mesh(cyl(0.2, 0.2, 0.05, 48), std('#d8432f'), -2.963, 2.38, -0.38).rotation.z = Math.PI / 2;
  mesh(
    new THREE.TorusGeometry(0.205, 0.026, 12, 48),
    std('#d8432f', { roughness: 0.3 }),
    -2.935,
    2.38,
    -0.38,
  ).rotation.y = Math.PI / 2;
  const hand = (len, w, c) => {
      const g = new THREE.Group();
      g.position.set(-2.925, 2.38, -0.38);
      indoors.add(g);
      add(g, new THREE.BoxGeometry(0.008, len, w), flat(c), 0, len / 2, 0, false);
      return g;
    },
    hour = hand(0.1, 0.02, '#33180a'),
    minute = hand(0.155, 0.014, '#33180a'),
    second = hand(0.16, 0.006, '#d8432f');
  mesh(box(0.03, 0.17, 0.28), std('#f3ead4', { roughness: 0.4 }), -2.98, 1.38, 0.3);
  for (const z of [0.22, 0.3, 0.38]) mesh(box(0.02, 0.05, 0.035), std('#fff'), -2.96, 1.38, z);
  const tubeMat = flat('#5a7075');
  mesh(box(1.3, 0.08, 0.07), std('#e6dfc6'), -1.75, 2.8, -2.96);
  mesh(cyl(0.022, 0.022, 1.2, 12), tubeMat, -1.75, 2.735, -2.92, false).rotation.z = Math.PI / 2;

  // Mummy's door and the room behind it
  part = shell;
  const door = new THREE.Group(),
    leaf = lib.door.clone();
  door.position.set(-3.02, 0.055, 0.62);
  scene.add(door);
  leaf.rotation.y = Math.PI / 2;
  leaf.position.z = 1.26;
  door.add(leaf);
  const glowMat = flat('#ffb052');
  mesh(new THREE.PlaneGeometry(1.6, 2.2), glowMat, -3.95, 1.1, 1.2, false).rotation.y = Math.PI / 2;

  const CAT = V(2.2, 1.885, -2.55),
    mummy = createMummy(scene),
    kid = createKid(scene),
    cat = createCat(scene, CAT),
    fx = createParticles(scene);
  kid.bowl.add(lib.bowl.clone());
  kid.bowl.scale.setScalar(1.25);
  const ring = new THREE.Group(),
    ringMat = flat(new THREE.Color('#ffc861').multiplyScalar(1.5), { transparent: true, depthWrite: false });
  scene.add(ring);
  ring.visible = false;
  const rings = [
      [0.3, 0.345],
      [0.4, 0.415],
    ].map(([a, b]) => {
      const r = add(ring, new THREE.RingGeometry(a, b, 56), ringMat, 0, 0.014, 0, false);
      r.rotation.x = -Math.PI / 2;
      return r;
    }),
    arrow = add(ring, new THREE.ConeGeometry(0.1, 0.17, 4), ringMat, 0, 1.1, 0, false);
  arrow.rotation.x = Math.PI;
  const tapMark = add(
    scene,
    new THREE.RingGeometry(0.1, 0.135, 32),
    flat('#fff', { transparent: true, opacity: 0, depthWrite: false }),
    0,
    0.016,
    0,
    false,
  );
  tapMark.rotation.x = -Math.PI / 2;

  // ---------- light ----------
  const hemi = new THREE.HemisphereLight('#7fb4cc', '#1f3a3c', 1.05),
    fill = new THREE.DirectionalLight('#a9cfe0', 1);
  fill.position.set(4, 5, 6);
  scene.add(hemi, fill);
  const beamDir = V(-0.5, -1.95, 3.6).normalize(),
    moonlight = new THREE.DirectionalLight('#c3e2ff', 6);
  moonlight.position.set(0.95, 1.9, -3).addScaledVector(beamDir, -8);
  moonlight.target.position.set(0.95, 1.9, -3).addScaledVector(beamDir, 3);
  moonlight.castShadow = true;
  moonlight.shadow.mapSize.set(2048, 2048);
  moonlight.shadow.bias = -0.0005;
  moonlight.shadow.normalBias = 0.02;
  Object.assign(moonlight.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 3, far: 18 });
  scene.add(moonlight, moonlight.target);
  const ghost = flat('#000', { colorWrite: false, depthWrite: false, side: 2 }); // unseen roof and side, so the moon only enters by the window
  part = indoors;
  mesh(new THREE.PlaneGeometry(10, 8), ghost, 0, 3.08, 0.4).rotation.x = Math.PI / 2;
  mesh(new THREE.PlaneGeometry(8, 3.4), ghost, 2.99, 1.5, 0.4).rotation.y = Math.PI / 2;
  const warm = new THREE.SpotLight('#ffa040', 120, 15, 0.75, 0.3, 1.7);
  warm.position.set(-6.4, 1.5, 1.35);
  warm.target.position.set(0, 0.2, 1.1);
  warm.castShadow = true;
  warm.shadow.mapSize.set(1024, 1024);
  warm.shadow.bias = -0.002;
  scene.add(warm, warm.target);
  const lamp = (c, i, d, x, y, z) => {
    const l = new THREE.PointLight(c, i, d, 1.4);
    l.position.set(x, y, z);
    scene.add(l);
    return l;
  };
  const crack = lamp('#ff9a3c', 1.8, 3, -2.72, 0.13, 1.25),
    tube = lamp('#f3fbff', 0, 14, -1, 2.55, -1.5),
    gas = lamp('#6bb8ff', 0, 2.6, -0.2, 1.2, -2.15),
    key = lamp('#ffe9d0', 1.1, 2.4, 0, 1, 0);
  const beam = createMoonbeam(indoors, WIN, beamDir);

  // ---------- picture quality: 2 full, 1 phone, 0 plain; steps down by itself if frames are slow ----------
  const asked = new URLSearchParams(location.search).get('q');
  let composer,
    tier = asked ? +asked : matchMedia('(pointer:coarse)').matches ? 1 : 2,
    slow = 0,
    seen = 0;
  function quality(t) {
    tier = t;
    composer?.dispose();
    composer = null;
    renderer.setPixelRatio(Math.min(devicePixelRatio, [1.25, 1.75, 2][t]));
    renderer.toneMapping = t ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
    if (t) {
      composer = new EffectComposer(renderer, {
        frameBufferType: THREE.HalfFloatType,
        multisampling: t > 1 ? 4 : 2,
      });
      composer.addPass(new RenderPass(scene, camera));
      if (t > 1) {
        const ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight);
        Object.assign(ao.configuration, {
          aoRadius: 0.55,
          distanceFalloff: 0.6,
          intensity: 2.6,
          halfRes: true,
          gammaCorrection: false,
        });
        composer.addPass(ao);
      }
      const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY });
      grain.blendMode.opacity.value = 0.06;
      composer.addPass(
        new EffectPass(
          camera,
          new BloomEffect({
            intensity: 0.8,
            luminanceThreshold: 0.92,
            luminanceSmoothing: 0.25,
            mipmapBlur: true,
            radius: 0.68,
          }),
          new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
          grain,
          new VignetteEffect({ offset: 0.28, darkness: 0.52 }),
        ),
      );
    }
    resize();
  }
  function watch(raw) {
    if (asked || !tier || document.hidden || ++seen < 40) return;
    slow = lerp(slow || raw, raw, 0.04);
    if (seen > 130 && slow > 0.027) {
      seen = slow = 0;
      quality(tier - 1);
    }
  }

  // ---------- camera: fits the room, then leans in for the drama ----------
  const dir = V(0.62, 0.6, 0.86).normalize(),
    look = V(-0.15, 0.95, -0.2),
    eye = V(0, 0, 0),
    view = { top: 0.12, bottom: 0.13, side: 0.02, right: 0 };
  const corners = [
    V(-3.3, -0.3, 3),
    V(3, -0.3, 3),
    V(3, -0.3, -3),
    V(-3.15, 3.05, 3),
    V(3, 3.05, -3.1),
    V(-3.15, 3.05, -3.1),
  ];
  const cam = { focus: V(0, 0, 0), pull: new Spring(0, 26, 9), zoom: 1.35, trauma: 0 },
    still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let sky = '';
  function resize(w = innerWidth, h = innerHeight) {
    renderer.setSize(w, h, false);
    composer?.setSize(w, h, false);
    camera.aspect = w / h;
    camera.zoom = 1;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    const maxX = 1 - view.side * 2 - view.right,
      maxY = 1 - view.top - view.bottom;
    for (let d = 8; d < 90; d *= 1.015) {
      camera.position.copy(look).addScaledVector(dir, d);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      let x0 = 9,
        x1 = -9,
        y0 = 9,
        y1 = -9;
      for (const c of corners) {
        const q = c.clone().project(camera);
        x0 = Math.min(x0, q.x);
        x1 = Math.max(x1, q.x);
        y0 = Math.min(y0, q.y);
        y1 = Math.max(y1, q.y);
      }
      if ((x1 - x0) / 2 < maxX && (y1 - y0) / 2 < maxY) {
        camera.setViewOffset(
          w,
          h,
          (((x0 + x1) / 2 + view.right) * w) / 2,
          (-((y0 + y1) / 2 - (view.bottom - view.top)) * h) / 2,
          w,
          h,
        );
        break;
      }
    }
    eye.copy(camera.position);
    if (sky !== w + 'x' + h) {
      sky = w + 'x' + h;
      scene.background?.dispose();
      scene.background = skyline(Math.round(w / 1.5), Math.round(h / 1.5));
    }
  }
  let resizing;
  addEventListener('resize', () => {
    clearTimeout(resizing);
    resizing = setTimeout(() => resize(), 80);
  });

  // ---------- state ----------
  const S = { minute: 0 },
    pos = kid.root.position,
    open = new Spring(0, 60, 9),
    hooks = {};
  let here = null, // the room, when it is not the kitchen
    physics = null,
    drop = null;
  function reset() {
    pos.copy(START);
    S.aunty = null;
    if (here) {
      Object.assign(here.who.S, { talk: 0, sleepy: 0, cross: 0 });
      here.ring?.(false);
      here.open?.(false);
    }
    kid.S.yaw = kid.S.faceTo = 0.62;
    kid.S.mood = 'calm';
    kid.bowl.visible = false;
    Object.assign(S, {
      target: null,
      want: 0,
      caught: 0,
      truth: false,
      steam: 0,
      near: 0,
      face: false,
      wag: 0,
      whistle: 0,
    });
    tube.intensity = gas.intensity = 0;
    tubeMat.color.set('#5a7075');
    flames.forEach((f) => (f.visible = false));
    cam.pull.to = 0;
    physics?.clear();
    drop = null;
    falling.tin.position.set(-1.35, 1.805, -2.8);
    falling.lid.position.copy(falling.tin.position);
    glass.position.set(-2.55, 0.918, -0.62);
    for (const o of [falling.tin, falling.lid, glass]) o.rotation.set(0, 0, 0);
    packs.forEach((p) => (p.visible = false));
  }
  reset();
  const shake = (a) => {
    cam.trauma = Math.min(1, cam.trauma + (still ? 0 : a));
  };
  const hit = (p, v) => {
    hooks.hit?.(v);
    if (v > 0.25) {
      fx.spark(V(p.x, p.y, p.z), 5 + v * 8);
      shake(v * 0.35);
    }
  };

  const clock = new THREE.Timer(),
    tmp = V(0, 0, 0),
    doorEye = V(-3, 1.4, 1.25);
  let side = 0, // which way round the furniture he is going, kept so he can't dither behind it
    clear = 0; // seconds since he last touched any
  function walk(dt) {
    if ((clear += dt) > 0.4) side = 0;
    // straight there, sliding round the furniture
    if (!S.target) {
      // to Mummy's door, or to whoever is in this room
      if (S.face)
        kid.S.faceTo =
          here && !S.caught ? Math.atan2(here.head.x - pos.x, here.head.z - pos.z) * 0.55 : -0.15;
      return false;
    }
    const dx = S.target.x - pos.x,
      dz = S.target.z - pos.z,
      d = Math.hypot(dx, dz);
    if (d < 0.06) {
      S.target = null;
      return false;
    }
    const st = Math.min(d, 1.85 * dt);
    pos.x += (dx / d) * st;
    pos.z += (dz / d) * st;
    for (const [bx, bz, r] of here?.blocks ?? KITCHEN_BLOCKS) {
      const ox = pos.x - bx,
        oz = pos.z - bz,
        o = Math.hypot(ox, oz) || 0.01,
        need = r + 0.24;
      if (o >= need) continue;
      const s = (side ||= Math.sign(ox * dz - oz * dx) || 1);
      clear = 0;
      pos.x = bx + (ox / o) * need + (oz / o) * s * st * 0.7;
      pos.z = bz + (oz / o) * need - (ox / o) * s * st * 0.7;
      if (Math.hypot(S.target.x - bx, S.target.z - bz) < need) {
        S.target = null;
        break;
      }
    }
    pos.x = clamp(pos.x, -2.55, 2.6);
    pos.z = clamp(pos.z, -1.7, 2.6);
    kid.S.faceTo = Math.atan2(dx, dz);
    return true;
  }
  function frame(ms) {
    clock.update(ms);
    const raw = clock.getDelta(),
      dt = clamp(raw, 0.001, 0.05),
      t = clock.getElapsed();
    watch(raw);
    const moving = walk(dt);
    if (moving && kid.S.mood === 'calm') kid.S.mood = 'sneak';
    else if (!moving && kid.S.mood === 'sneak') kid.S.mood = 'calm';
    kid.S.look.copy(S.face ? (here && !S.caught ? here.head : doorEye) : (S.target ?? camera.position));
    kid.step(dt, t, moving, () => {
      fx.puff(tmp.set(pos.x, 0, pos.z), 4);
      hooks.hop?.();
    });
    key.position.set(pos.x + 0.7, 1.25, pos.z + 1);

    // door, Mummy, warmth
    const shown = S.caught || S.truth;
    open.to = shown ? 1.45 : S.want * 0.5;
    door.rotation.y = -Math.max(0, open.step(dt));
    mummy.S.x = shown ? -3.14 : -3.75 + S.near * 0.42;
    mummy.S.wag = S.caught ? 1 : S.wag;
    mummy.step(dt, t);
    crack.intensity =
      1.8 + S.want * 4.5 + (S.want > 0.75 ? Math.sin(t * 7) * 0.8 : 0) + Math.sin(t * 9) * 0.08;
    glowMat.color.setRGB(1.5 + S.want * 0.7, 0.72 + S.want * 0.22, 0.22 + S.want * 0.08);
    let night = 1;
    if (S.caught) {
      S.caught += dt;
      const on = S.caught > 1.55 || (S.caught > 1.1 && Math.floor(S.caught * 21) % 3 === 0);
      night = on ? 0.25 : 1;
      tube.intensity = on ? 13 : 0;
      tubeMat.color.setScalar(on ? 5 : 0.4);
    }
    hemi.intensity = damp(hemi.intensity, night < 1 ? 1.65 : 1.05, 14, dt);
    beam.step(t, night);
    cat.step(dt, t);

    // small life in the room
    drapes.forEach((d, j) => {
      const a = d.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = drapeBase.getX(i),
          y = drapeBase.getY(i),
          h = (0.71 - y) / 1.42;
        a.setZ(i, Math.sin(x * 46) * 0.028 + Math.sin(t * 1.1 + j + y * 2) * 0.05 * h);
        a.setX(i, x + Math.sin(t * 0.8 + j * 2) * 0.02 * h);
      }
      a.needsUpdate = true;
      d.geometry.computeVertexNormals();
    });
    {
      const a = cal.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const h = Math.max(0, 0.1 - calBase.getY(i));
        a.setZ(i, h * h * (0.35 + 0.3 * Math.sin(t * 1.3)));
      }
      a.needsUpdate = true;
    }
    leaves.forEach((l, i) => (l.rotation.z += Math.cos(t * 1.4 + i) * 0.0009));
    charm.rotation.x = Math.sin(t * 1.5) * 0.07;
    hour.rotation.x = Math.PI / 3 + S.minute * 0.0087;
    minute.rotation.x = (S.minute * Math.PI) / 30;
    second.rotation.x = (Math.floor(t) * Math.PI) / 30;
    // stove
    const lit = flames[0].visible;
    if (lit) flames.forEach((f, i) => (f.scale.y = 1 + Math.sin(t * 24 + i * 2) * 0.3));
    gas.intensity = here ? here.lamp.power : lit ? 3 + Math.sin(t * 20) * 0.3 : 0;
    here?.who.step(dt, t);
    for (const her of aunties) {
      her.up = damp(her.up, her === S.aunty ? 1 : 0, 9, dt);
      her.root.visible = her.up > 0.02;
      if (!her.root.visible) continue;
      her.root.position.y = 0.2 + her.up;
      her.step(dt, t);
    }
    here?.step(dt, t);
    S.whistle = Math.max(0, S.whistle - dt);
    weight.position.y = weightY + (S.whistle ? Math.abs(Math.sin(t * 38)) * 0.03 : 0);
    cooker.rotation.z = S.whistle ? Math.sin(t * 50) * 0.012 : 0;
    if (S.whistle && Math.random() < dt * 60) fx.jet(tmp.set(0.06, 1.38, -2.62));
    if (S.steam && Math.random() < dt * 7) fx.steam(tmp.set(0.06, 1.36, -2.62));
    if (kid.bowl.visible && Math.random() < dt * 9)
      fx.steam(tmp.set(pos.x + Math.sin(kid.S.yaw) * 0.42, 0.62, pos.z + Math.cos(kid.S.yaw) * 0.42));

    physics?.step(dt, pos, hit);
    if (drop) {
      const k = drop;
      k.t += dt;
      const T = Math.sqrt((2 * (k.a.y - k.b.y)) / 9.8),
        m = Math.min(1, k.t / (T + 0.6)),
        b = k.t - T;
      k.o.position.set(
        lerp(k.a.x, k.b.x, m),
        k.t < T ? k.a.y - 4.9 * k.t * k.t : k.b.y + Math.abs(Math.sin(b * 11)) * 0.3 * Math.exp(-b * 5),
        lerp(k.a.z, k.b.z, m),
      );
      k.o.rotation.set(m * 1.57, 0, m * 5);
      if (!k.hit && b > 0) {
        k.hit = 1;
        hit(k.o.position, 1);
      }
      if (b > 1) drop = null;
    }
    if (ring.visible) {
      rings[0].scale.setScalar(1 + Math.sin(t * 4) * 0.06);
      rings[1].scale.setScalar(1 + ((t * 0.8) % 1) * 0.35);
      arrow.position.y = 1.02 + Math.abs(Math.sin(t * 3)) * 0.16;
      arrow.rotation.y = t * 1.6;
      ringMat.opacity = 0.62 + Math.sin(t * 4) * 0.25;
    }
    tapMark.material.opacity = Math.max(0, tapMark.material.opacity - dt * 2.2);
    tapMark.scale.setScalar(1.9 - tapMark.material.opacity);

    const a = cam.pull.step(dt);
    cam.trauma = Math.max(0, cam.trauma - dt * 1.5);
    const q = cam.trauma ** 2,
      pan = tmp
        .copy(cam.focus)
        .sub(look)
        .multiplyScalar(a * 0.62);
    camera.position.copy(eye).add(pan);
    if (!still) {
      camera.position.x += Math.sin(t * 0.31) * 0.13 + R(0.42) * q;
      camera.position.y += Math.sin(t * 0.23) * 0.09 + R(0.42) * q;
    }
    camera.lookAt(pan.add(look));
    camera.rotation.z += R(0.05) * q;
    camera.zoom = 1 + (cam.zoom - 1) * a;
    camera.updateProjectionMatrix();
    fx.step(dt, (renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360))) * camera.zoom);
    composer ? composer.render(dt) : renderer.render(scene, camera);
  }

  // steel, tiles and enamel get their own, stronger reflections
  const shine = (thing) =>
    thing.traverse((m) => {
      const a = m.material;
      if (a?.envMapIntensity > 1) a.envMap = scene.environment;
    });
  shine(scene);

  // ---------- the other rooms, built the first time somebody goes there ----------
  const rooms = {},
    paints = { wall: wallMat.map, dado: dado.map };
  function room(name) {
    if (here) here.g.visible = false;
    here = null;
    if (name !== 'kitchen') {
      here = rooms[name];
      if (!here) {
        here = rooms[name] = ROOMS[name]();
        shine(here.g);
        scene.add(here.g);
      }
      here.g.visible = true;
      gas.position.copy(here.lamp.at);
    } else gas.position.set(-0.2, 1.2, -2.15);
    gas.color.set(here?.lamp.color ?? '#6bb8ff');
    gas.distance = here?.lamp.reach ?? 2.6;
    kitchen.visible = !here;
    indoors.visible = !here?.outside;
    moonlight.intensity = here?.outside ? 2.2 : 6; // in the open it falls on everything
    ground.material.map = here?.floor ?? tiles;
    wallMat.map = here?.wall ?? paints.wall;
    dado.map = here?.dado ?? paints.dado;
    cat.g.position.copy(here?.cat ?? CAT);
  }
  quality(tier);
  const ray = new THREE.Raycaster(),
    level = new THREE.Plane(V(0, 1, 0), 0);
  return {
    S,
    kid,
    cat,
    resize,
    reset,
    view,
    shake,
    fx,
    hooks,
    room,
    // One still of the whole room in any size. use(canvas) has to copy it at once, before the next frame.
    photo(w, h, margins, use) {
      const before = { ...view },
        ratio = renderer.getPixelRatio();
      Object.assign(view, { side: 0.02, right: 0, ...margins });
      renderer.setPixelRatio(1);
      try {
        resize(w, h);
        composer ? composer.render(0) : renderer.render(scene, camera);
        use(renderer.domElement);
      } finally {
        Object.assign(view, before);
        renderer.setPixelRatio(ratio);
        resize();
      }
    },
    // The person in this room, if there is one: { who, head, focus, ring(), open() }.
    get here() {
      return here;
    },
    get tier() {
      return tier;
    },
    start(tick) {
      renderer.setAnimationLoop((ms) => {
        tick?.(ms);
        frame(ms);
      });
    },
    usePhysics(p) {
      physics = p;
    },
    focus(p, zoom = 1.35) {
      if (p) {
        cam.focus.copy(p);
        cam.zoom = zoom;
        cam.pull.to = still ? 0 : 1;
      } else cam.pull.to = 0;
    },
    // Turns to something Mummy is looking at.
    lookAt(thing) {
      const place = { dabba: 0, matka: 1, stove: 2, window: 3 }[thing];
      const to =
        thing === 'cat'
          ? this.fridgeFocus
          : thing === 'child'
            ? this.kidFocus()
            : place === 3
              ? this.windowFocus
              : null;
      this.focus(to ?? STATIONS[place].clone().setY(0.9), 1.55);
      if (thing === 'cat') cat.blame();
    },
    floorPoint(x, y) {
      ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), camera);
      return ray.ray.intersectPlane(level, V(0, 0, 0));
    },
    moveTo(x, z, tapped) {
      S.target = V(clamp(x, -2.55, 2.6), 0, clamp(z, -1.7, 2.6));
      if (tapped) {
        tapMark.position.set(S.target.x, 0.016, S.target.z);
        tapMark.material.opacity = 0.9;
      }
    },
    // Which neighbour is at the window (null for nobody), for how long she talks, and how cross she is.
    aunty(i, talk = 0, cross = 0) {
      S.aunty = aunties[i];
      if (S.aunty) Object.assign(S.aunty.S, { talk, cross });
    },
    mark(i) {
      ring.visible = i != null;
      if (i != null) ring.position.copy(STATIONS[i]);
    },
    distanceTo(i) {
      return Math.hypot(pos.x - STATIONS[i].x, pos.z - STATIONS[i].z);
    },
    lightsOn() {
      S.caught = 0.01;
      kid.S.mood = 'caught';
    },
    dropDabba() {
      if (!physics) {
        drop = { o: falling.tin, a: falling.tin.position.clone(), b: V(-1, 0.14, -1.2), t: 0 };
        falling.lid.position.y = -2;
        return;
      }
      const p = falling.tin.position.clone();
      physics.drop(
        falling.tin,
        { r: 0.14, h: 0.235 },
        V(p.x, p.y + 0.12, p.z),
        V(0.75, 0.5, 1.75),
        { x: 3, y: 1, z: -2.5 },
        0.117,
      );
      physics.drop(
        falling.lid,
        { r: 0.147, h: 0.05, bounce: 0.5 },
        V(p.x, p.y + 0.28, p.z + 0.02),
        V(1.15, 1.3, 2.1),
        { x: 6, y: 2, z: -5 },
        0.245,
      );
      packs.forEach((m, i) => {
        m.visible = true;
        physics.drop(
          m,
          { box: [0.065, 0.018, 0.065], bounce: 0.1, loud: 0, density: 0.4 },
          V(p.x, p.y + 0.36 + i * 0.045, p.z + 0.04),
          V(0.5 + R(1.1), 0.9 + i * 0.25, 1.7 + R(0.7)),
          { x: R(12), y: R(12), z: R(12) },
        );
      });
    },
    dropGlass() {
      const p = glass.position.clone();
      if (physics)
        physics.drop(
          glass,
          { r: 0.066, h: 0.168, bounce: 0.5 },
          V(p.x, p.y + 0.084, p.z),
          V(1.35, 0.9, 1),
          { x: 4, y: 3, z: -7 },
          0.084,
        );
      else drop = { o: glass, a: p, b: V(-2, 0.07, 0.05), t: 0 };
    },
    cook() {
      flames.forEach((f) => (f.visible = true));
      S.steam = 1;
      S.whistle = 1.7;
    },
    serve() {
      kid.bowl.visible = true;
      kid.S.mood = 'happy';
      fx.confetti(V(pos.x, 1.3, pos.z));
    },
    screen(v) {
      const q = v.clone().project(camera);
      return [((q.x + 1) / 2) * innerWidth, ((1 - q.y) / 2) * innerHeight];
    },
    doorPoint: V(-3, 2.3, 1.25),
    headPoint: () => V(pos.x, 1.3, pos.z),
    kidFocus: () => V(pos.x, 0.8, pos.z),
    doorFocus: V(-2.7, 1.2, 1.1),
    windowPoint: V(0.95, 2.6, -3),
    windowFocus: V(0.95, 2.9, -2.6),
    fridgeFocus: V(2.1, 1.2, -2.4),
  };
}
