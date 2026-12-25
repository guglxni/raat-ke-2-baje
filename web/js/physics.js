// Real tumbling for the things that fall. Loads in the background; the game plays without it.
export async function createPhysics() {
  const R = (await import('../vendor/rapier.js')).default;
  await R.init();
  const w = new R.World({ x: 0, y: -9.81, z: 0 }),
    solid = (d, x, y, z) =>
      w.createCollider(d.setTranslation(x, y, z).setRestitution(0.32).setFriction(0.55));
  solid(R.ColliderDesc.cuboid(3.4, 0.1, 3.4), 0, -0.1, 0);
  solid(R.ColliderDesc.cuboid(3.4, 2, 0.1), 0, 2, -3.1);
  solid(R.ColliderDesc.cuboid(0.1, 2, 3.4), -3.1, 2, 0);
  solid(R.ColliderDesc.cuboid(0.1, 1, 3.4), 3.1, 1, 0);
  solid(R.ColliderDesc.cuboid(3.4, 1, 0.1), 0, 1, 3.1);
  solid(R.ColliderDesc.cuboid(2.34, 0.43, 0.38), -0.66, 0.43, -2.63);
  solid(R.ColliderDesc.cylinder(0.46, 0.27), -2.55, 0.46, -0.62);
  solid(R.ColliderDesc.cylinder(0.24, 0.32), 1.35, 0.24, 0.35);
  solid(R.ColliderDesc.cylinder(0.35, 0.28), 2.42, 0.35, -1.4);
  const kid = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -5, 0));
  w.createCollider(R.ColliderDesc.capsule(0.26, 0.3).setFriction(0.2), kid);
  const items = [];
  let acc = 0;
  return {
    drop(obj, shape, pos, vel, spin, offsetY = 0) {
      const b = w.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(pos.x, pos.y, pos.z)
          .setLinvel(vel.x, vel.y, vel.z)
          .setAngvel(spin)
          .setLinearDamping(0.25)
          .setAngularDamping(1.1)
          .setCcdEnabled(true),
      );
      w.createCollider(
        (shape.r ? R.ColliderDesc.cylinder(shape.h / 2, shape.r) : R.ColliderDesc.cuboid(...shape.box))
          .setRestitution(shape.bounce ?? 0.4)
          .setFriction(0.5)
          .setDensity(shape.density ?? 1.2),
        b,
      );
      items.push({ obj, b, offsetY, v: 0, loud: shape.loud ?? 1 });
    },
    clear() {
      items.splice(0).forEach((i) => w.removeRigidBody(i.b));
    },
    step(dt, kidPos, onHit) {
      kid.setNextKinematicTranslation({ x: kidPos.x, y: kidPos.y + 0.56, z: kidPos.z });
      acc = Math.min(acc + dt, 0.1);
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        w.step();
        for (const i of items) {
          const v = i.b.linvel(),
            s = Math.hypot(v.x, v.y, v.z),
            hit = i.v - s;
          if (hit > 0.7 && i.loud) onHit(i.b.translation(), Math.min(1, hit / 4) * i.loud);
          i.v = s;
        }
      }
      for (const i of items) {
        const p = i.b.translation(),
          q = i.b.rotation();
        i.obj.quaternion.set(q.x, q.y, q.z, q.w);
        i.obj.position.set(0, -i.offsetY, 0).applyQuaternion(i.obj.quaternion).add(p);
      }
    },
  };
}
