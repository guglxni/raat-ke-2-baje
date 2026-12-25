import * as THREE from 'three';
import { V, lerp } from './util.js';

// One pool of soft points for dust, steam, sparks and confetti.
export function createParticles(scene, max = 260) {
  const P = Array.from({ length: max }, () => ({ life: 0 })),
    geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3),
    col = new Float32Array(max * 4),
    size = new Float32Array(max);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aCol', new THREE.BufferAttribute(col, 4));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uScale: { value: 1 } },
    vertexShader:
      'attribute vec4 aCol;attribute float aSize;uniform float uScale;varying vec4 vC;void main(){vC=aCol;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=max(1.,abs(aSize)*uScale/-p.z);if(aSize<0.)vC.a=-vC.a;}',
    fragmentShader:
      'varying vec4 vC;void main(){vec2 q=gl_PointCoord-.5;float d=length(q);float a=vC.a<0.?step(max(abs(q.x)*2.,abs(q.y)*3.4),1.):1.-smoothstep(.05,.5,d);gl_FragColor=vec4(vC.rgb,abs(vC.a)*a);}',
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 5;
  scene.add(pts);
  let next = 0;
  const C = new THREE.Color();
  function emit(p, v, o) {
    const q = P[(next = (next + 1) % max)];
    q.p = p.clone();
    q.v = v;
    q.t = 0;
    q.life = o.life;
    q.s0 = o.size;
    q.s1 = o.grow ?? o.size;
    q.c = C.set(o.color).clone();
    q.a = o.alpha ?? 0.5;
    q.g = o.gravity ?? 0;
    q.d = o.drag ?? 1.5;
    q.paper = o.paper;
  }
  const R = (a) => (Math.random() - 0.5) * a;
  return {
    mat,
    puff(p, n = 5) {
      for (let i = 0; i < n; i++)
        emit(p.clone().add(V(R(0.3), 0.03, R(0.3))), V(R(0.9), 0.25 + Math.random() * 0.2, R(0.9)), {
          life: 0.55,
          size: 0.07,
          grow: 0.24,
          color: '#d7e4e2',
          alpha: 0.2,
          drag: 4,
        });
    },
    steam(p) {
      emit(p.clone().add(V(R(0.05), 0, R(0.05))), V(R(0.12), 0.55 + Math.random() * 0.2, R(0.12)), {
        life: 1.7,
        size: 0.1,
        grow: 0.46,
        color: '#e8f1f2',
        alpha: 0.24,
        drag: 0.4,
      });
    },
    jet(p) {
      emit(p, V(R(0.35), 2 + Math.random(), R(0.35)), {
        life: 0.5,
        size: 0.05,
        grow: 0.3,
        color: '#ffffff',
        alpha: 0.4,
        drag: 2,
      });
    },
    spark(p, n = 9) {
      for (let i = 0; i < n; i++)
        emit(p, V(R(3), 1 + Math.random() * 1.6, R(3)), {
          life: 0.35,
          size: 0.045,
          grow: 0.01,
          color: '#ffe2a0',
          alpha: 0.95,
          gravity: 7,
        });
    },
    confetti(p) {
      const c = ['#f6c453', '#d8432f', '#2f9c95', '#fbe9d0', '#e0559a'];
      for (let i = 0; i < 70; i++)
        emit(p, V(R(4), 2.6 + Math.random() * 2.6, R(4)), {
          life: 2.6,
          size: 0.085,
          color: c[i % 5],
          alpha: 1,
          gravity: 4.2,
          drag: 1.4,
          paper: true,
        });
    },
    step(dt, scale) {
      mat.uniforms.uScale.value = scale;
      P.forEach((q, i) => {
        if (!(q.life > 0)) {
          size[i] = 0;
          col[i * 4 + 3] = 0;
          return;
        }
        q.t += dt;
        if (q.t >= q.life) {
          q.life = 0;
          return;
        }
        q.v.multiplyScalar(Math.exp(-q.d * dt));
        q.v.y -= q.g * dt;
        q.p.addScaledVector(q.v, dt);
        if (q.g && q.p.y < 0.03) {
          q.p.y = 0.03;
          q.v.set(0, 0, 0);
        }
        const k = q.t / q.life;
        pos.set([q.p.x, q.p.y, q.p.z], i * 3);
        col.set(
          [
            q.c.r,
            q.c.g,
            q.c.b,
            q.a * (q.paper ? Math.min(1, (1 - k) * 4) : (1 - k) * Math.min(1, k * 9 + 0.3)),
          ],
          i * 4,
        );
        size[i] = lerp(q.s0, q.s1, k) * (q.paper ? -(0.35 + Math.abs(Math.sin(q.t * 9 + i))) : 1);
      });
      for (const a of ['position', 'aCol', 'aSize']) geo.attributes[a].needsUpdate = true;
    },
  };
}

// Moonlight you can see: a soft shaft from the window to the floor, with drifting dust.
export function createMoonbeam(scene, win, dir) {
  const { x0, x1, y0, y1, z } = win,
    top = [V(x0, y0, z), V(x1, y0, z), V(x1, y1, z), V(x0, y1, z)],
    bot = top.map((p) => p.clone().addScaledVector(dir, p.y / -dir.y));
  const v = [],
    k = [],
    idx = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4,
      b = v.length / 3;
    for (const [p, f] of [
      [top[i], 0],
      [top[j], 0],
      [bot[j], 1],
      [bot[i], 1],
    ]) {
      v.push(p.x, p.y, p.z);
      k.push(f);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('k', new THREE.Float32BufferAttribute(k, 1));
  g.setIndex(idx);
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: THREE.AdditiveBlending,
    uniforms: { a: { value: 0.075 } },
    vertexShader:
      'attribute float k;varying float vk;void main(){vk=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'uniform float a;varying float vk;void main(){gl_FragColor=vec4(.55,.8,1.,a*pow(clamp(1.-vk,0.,1.),1.4));}',
  });
  const beam = new THREE.Mesh(g, m);
  beam.renderOrder = 3;
  scene.add(beam);
  const n = 90,
    mp = new Float32Array(n * 3),
    seed = Array.from({ length: n }, () => [
      Math.random(),
      Math.random(),
      Math.random(),
      Math.random() * 6.3,
    ]);
  const mg = new THREE.BufferGeometry();
  mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const mm = new THREE.PointsMaterial({
    color: '#cfe8ff',
    size: 0.02,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(mg, mm);
  motes.frustumCulled = false;
  scene.add(motes);
  return {
    step(t, night) {
      m.uniforms.a.value = 0.075 * night;
      mm.opacity = 0.75 * night;
      seed.forEach(([a, b, c, d], i) => {
        const f = (c + t * 0.012) % 1,
          x = lerp(x0, x1, a),
          y = lerp(y0, y1, b),
          len = (y / -dir.y) * f;
        mp.set(
          [
            x + dir.x * len + Math.sin(t * 0.4 + d) * 0.06,
            y + dir.y * len + Math.sin(t * 0.3 + d * 2) * 0.05,
            z + dir.z * len + Math.cos(t * 0.35 + d) * 0.06,
          ],
          i * 3,
        );
      });
      mg.attributes.position.needsUpdate = true;
    },
  };
}
