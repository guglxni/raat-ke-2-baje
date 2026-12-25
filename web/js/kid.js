import * as THREE from 'three';
import { V, std, flat, add, lathe, paint, Spring, damp } from './util.js';

const razai = () =>
  paint(1024, 512, (g) => {
    g.fillStyle = '#e04a2f';
    g.fillRect(0, 0, 1024, 512);
    for (let y = 0; y < 7; y++)
      for (let x = 0; x < 17; x++) {
        const cx = x * 64 + (y % 2) * 32,
          cy = y * 62 + 24;
        g.fillStyle = '#ffd05e';
        for (let p = 0; p < 6; p++) {
          g.beginPath();
          g.ellipse(cx + Math.cos(p * 1.047) * 12, cy + Math.sin(p * 1.047) * 12, 8, 5, p * 1.047, 0, 7);
          g.fill();
        }
        g.fillStyle = '#fff0d8';
        g.beginPath();
        g.arc(cx, cy, 5, 0, 7);
        g.fill();
        g.fillStyle = '#1f7a6d';
        for (const s of [-1, 1]) {
          g.beginPath();
          g.ellipse(cx + s * 27, cy + 6, 7, 3, s * 0.8, 0, 7);
          g.fill();
        }
      }
    g.fillStyle = '#17606b';
    g.fillRect(0, 440, 1024, 72);
    g.fillStyle = '#ffd05e';
    g.fillRect(0, 440, 1024, 6);
    for (let x = 16; x < 1024; x += 32) {
      g.beginPath();
      g.moveTo(x, 460);
      g.lineTo(x + 11, 480);
      g.lineTo(x, 500);
      g.lineTo(x - 11, 480);
      g.fill();
    }
  });

export function createKid(scene) {
  const root = new THREE.Group(),
    turn = new THREE.Group(),
    body = new THREE.Group();
  scene.add(root);
  root.add(turn);
  turn.add(body);
  root.scale.setScalar(1.16);
  const U = { uT: { value: 0 }, uMove: { value: 0 }, uLean: { value: new THREE.Vector2() } };
  const cloth = std('#fff', {
    map: razai(),
    roughness: 0.92,
    side: 2,
    emissive: '#e04a2f',
    emissiveIntensity: 0.035,
  });
  cloth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.fragmentShader =
      'varying vec3 vP;\n' +
      s.fragmentShader.replace(
        'void main() {',
        'void main() { if(vP.z>0.&&length(vec2(vP.x,vP.y-.7))<.2)discard;',
      ); // the hood is open at the face
    s.vertexShader =
      'uniform float uT,uMove;uniform vec2 uLean;varying vec3 vP;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vP=position;
      float hem=1.-smoothstep(0.,.6,position.y);float an=atan(position.z,position.x);
      transformed.xz*=1.+hem*(.05*sin(an*7.+uT*2.)+uMove*.09*sin(an*5.-uT*13.));transformed.xz+=uLean*hem;`,
      );
  };
  const shell = lathe(
    [
      [0.36, 0],
      [0.355, 0.05],
      [0.32, 0.22],
      [0.275, 0.4],
      [0.245, 0.5],
      [0.262, 0.58],
      [0.285, 0.69],
      [0.275, 0.8],
      [0.225, 0.9],
      [0.13, 0.965],
      [0, 0.985],
    ],
    72,
  );
  const p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i),
      a = Math.atan2(p.getZ(i), p.getX(i)),
      k = 1 + Math.max(0, 0.48 - y) * 0.2 * Math.sin(a * 7);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  shell.computeVertexNormals();
  add(body, shell, cloth);
  // the hood's rim, and the face inside it
  const rim = add(
    body,
    new THREE.TorusGeometry(0.2, 0.042, 14, 44),
    std('#17606b', { roughness: 0.9 }),
    0,
    0.7,
    0.185,
  );
  rim.rotation.x = -0.1;
  const skin = std('#c98958', { roughness: 0.6, emissive: '#a05a30', emissiveIntensity: 0.2 });
  const face = new THREE.Group();
  face.position.set(0, 0.7, 0.145);
  body.add(face);
  add(face, new THREE.SphereGeometry(0.2, 32, 24), skin).scale.set(1, 0.96, 0.72);
  const hair = std('#17110e', { roughness: 0.6 });
  for (const [x, y, z, r] of [
    [-0.09, 0.13, 0.085, 0.07],
    [0, 0.155, 0.095, 0.08],
    [0.09, 0.13, 0.085, 0.07],
    [0.035, 0.115, 0.13, 0.045],
    [-0.04, 0.11, 0.13, 0.04],
  ])
    add(face, new THREE.SphereGeometry(r, 14, 10), hair, x, y, z);
  const eyes = [-1, 1].map((s) => {
    const e = new THREE.Group();
    e.position.set(s * 0.075, 0.005, 0.135);
    face.add(e);
    add(e, new THREE.SphereGeometry(0.05, 20, 16), flat('#fffaf0'), 0, 0, 0, false).scale.z = 0.55;
    const q = add(e, new THREE.SphereGeometry(0.027, 16, 12), flat('#1a0f0a'), 0, 0, 0.022, false);
    q.scale.z = 0.5;
    add(q, new THREE.SphereGeometry(0.009, 8, 6), flat('#fff'), 0.009, 0.011, 0.024, false);
    return { e, q };
  });
  const brows = [-1, 1].map((s) =>
    add(face, new THREE.CapsuleGeometry(0.009, 0.05, 4, 8), hair, s * 0.078, 0.078, 0.155, false),
  );
  const mouth = add(face, new THREE.SphereGeometry(0.03, 18, 12), flat('#4a1410'), 0, -0.078, 0.137, false);
  mouth.scale.set(1, 0.2, 0.3);
  add(face, new THREE.SphereGeometry(0.02, 12, 10), skin, 0, -0.03, 0.155);
  const hands = [-1, 1].map((s) =>
    add(body, new THREE.SphereGeometry(0.048, 14, 12), skin, s * 0.065, 0.46, 0.262),
  );
  const feet = [-1, 1].map((s) => {
    const f = add(turn, new THREE.CapsuleGeometry(0.05, 0.07, 5, 12), skin, s * 0.11, 0.045, 0.2);
    f.rotation.x = Math.PI / 2;
    return f;
  });
  const bowl = new THREE.Group();
  bowl.position.set(0, 0.36, 0.38);
  bowl.visible = false;
  body.add(bowl);
  // "!" that pops over the head
  const bang = new THREE.Sprite(
    new THREE.SpriteMaterial({
      depthTest: false,
      transparent: true,
      map: paint(128, 128, (g) => {
        g.lineJoin = 'round';
        g.font = '700 118px sans-serif';
        g.textAlign = 'center';
        g.lineWidth = 16;
        g.strokeStyle = '#33180a';
        g.strokeText('!', 64, 106);
        g.fillStyle = '#ffd05e';
        g.fillText('!', 64, 106);
      }),
    }),
  );
  bang.position.y = 1.32;
  bang.renderOrder = 9;
  root.add(bang);

  const S = {
    hop: 0,
    phase: 0,
    mood: 'calm',
    yaw: 0.62,
    faceTo: null,
    look: V(0, 0, 1),
    jump: 0,
    vy: 0,
    bang: 0,
    last: V(0, 0, 0),
  };
  const squash = new Spring(1, 260, 13),
    lx = new Spring(0, 90, 9),
    lz = new Spring(0, 90, 9),
    pop = new Spring(0, 320, 14);
  const M = {
      calm: [0.95, 0.18, 0, 1],
      sneak: [0.6, 0.22, 0.06, 0.9],
      scared: [0.55, 1.05, -0.34, 1.25],
      talk: [0.8, 0.6, -0.12, 1.05],
      happy: [1.5, 0.75, 0.12, 1],
      caught: [1.25, 0.35, -0.42, 1.35],
    },
    cur = [...M.calm];
  return {
    root,
    S,
    bowl,
    turn,
    startle() {
      S.vy = 2.7;
      S.mood = 'scared';
      S.bang = 1.1;
      squash.v = -4;
    },
    land() {
      squash.v = -3.4;
    },
    step(dt, t, moving, onLand) {
      U.uT.value = t;
      U.uMove.value = damp(U.uMove.value, moving ? 1 : 0, 8, dt);
      const before = S.phase;
      if (moving) S.phase += dt * 3.1;
      else if (S.phase % 1) S.phase = Math.min(Math.ceil(S.phase), S.phase + dt * 3.1);
      if (Math.floor(before) !== Math.floor(S.phase)) {
        squash.v = -2.9;
        onLand?.();
      }
      const ph = S.phase % 1,
        lift = Math.sin(Math.min(1, ph / 0.82) * Math.PI) * (ph < 0.82 ? 1 : 0);
      if (S.vy || S.jump) {
        S.jump += S.vy * dt;
        S.vy -= 13 * dt;
        if (S.jump <= 0) {
          S.jump = S.vy = 0;
          squash.v = -5;
          onLand?.();
        }
      }
      const y = lift * 0.15 + S.jump;
      root.position.y = y;
      squash.to = 1 + lift * 0.1;
      const q = Math.max(0.72, squash.step(dt)) + Math.sin(t * 2.1) * 0.009;
      body.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
      if (S.faceTo != null)
        S.yaw += Math.atan2(Math.sin(S.faceTo - S.yaw), Math.cos(S.faceTo - S.yaw)) * Math.min(1, dt * 11);
      turn.rotation.y = S.yaw;
      // cloth and body trail behind the movement
      if (root.position.distanceTo(S.last) > 0.4) S.last.copy(root.position); // placed, not walked: no whiplash
      const vx = (root.position.x - S.last.x) / dt,
        vz = (root.position.z - S.last.z) / dt;
      S.last.copy(root.position);
      const c = Math.cos(S.yaw),
        s = Math.sin(S.yaw);
      lx.to = -(vx * c - vz * s) * 0.07;
      lz.to = -(vx * s + vz * c) * 0.07;
      U.uLean.value.set(lx.step(dt), lz.step(dt));
      body.rotation.x = -lz.x * 1.5 + (S.mood === 'sneak' ? 0.09 : 0);
      body.rotation.z = lx.x * 1.2 + (moving ? Math.sin(S.phase * Math.PI) * 0.07 : 0);
      if (S.mood === 'scared' || S.mood === 'caught') body.rotation.z += Math.sin(t * 46) * 0.012;
      feet.forEach((f, i) => {
        f.position.z = 0.2 + (moving ? Math.sin(S.phase * Math.PI * 2 + i * 3.1) * 0.07 : 0);
      });
      M[S.mood].forEach((v, i) => (cur[i] = damp(cur[i], v, 12, dt)));
      const talk = S.mood === 'talk' ? 0.5 + 0.5 * Math.abs(Math.sin(t * 15) * Math.sin(t * 6.3)) : 1;
      mouth.scale.set(cur[0], cur[1] * talk, 0.3);
      brows.forEach((b, i) => {
        const k = i ? 1 : -1;
        b.rotation.z = Math.PI / 2 + k * cur[2] * -1;
        b.position.y = 0.078 + Math.abs(cur[2]) * 0.04 + (cur[3] - 1) * 0.06;
      });
      const blink = t % 3.4 < 0.11 || t % 7.9 < 0.1 ? 0.08 : 1,
        d = S.look
          .clone()
          .sub(root.position)
          .applyAxisAngle(V(0, 1, 0), -S.yaw)
          .normalize();
      eyes.forEach(({ e, q: pupil }) => {
        e.scale.set(cur[3], cur[3] * blink, 1);
        pupil.position.x = damp(pupil.position.x, d.x * 0.021, 10, dt);
        pupil.position.y = damp(pupil.position.y, d.y * 0.015, 10, dt);
      });
      hands.forEach((h, i) =>
        h.position.set(
          (i ? 1 : -1) * (bowl.visible ? 0.12 : 0.065),
          bowl.visible ? 0.37 : 0.46 + Math.sin(t * 2.1 + i) * 0.004,
          bowl.visible ? 0.34 : 0.262,
        ),
      );
      S.bang = Math.max(0, S.bang - dt);
      pop.to = S.bang > 0 ? 1 : 0;
      const b = Math.max(0, pop.step(dt));
      bang.scale.setScalar(0.42 * b + 0.0001);
      bang.material.rotation = Math.sin(t * 24) * 0.08 * b;
      bang.position.y = 1.3 - S.jump * 0.4;
    },
  };
}
