'use strict';

const Physics = (() => {
  const { Engine, World, Bodies, Constraint, Body, Vector, Events } = Matter;

  let engine, world;

  function init() {
    engine = Engine.create({ gravity: { x: 0, y: 0 } });
    world = engine.world;
    // Slight global air friction — ground drag
    engine.positionIterations = 10;
    engine.velocityIterations = 8;
  }

  function step(dt) {
    Engine.update(engine, dt);
  }

  // ── Body factories ──────────────────────────────────────────────────────────

  function makeChassis(part) {
    const def = part.def;
    const body = Bodies.rectangle(part._initX, part._initY, def.width, def.height, {
      frictionAir: def.frictionAir,
      friction: 0.5,
      restitution: 0.1,
      density: def.density,
      angle: part._initAngle,
      angularDamping: CONFIG.ANGULAR_DAMPING,
      label: 'chassis',
    });
    World.add(world, body);
    part.body = body;
  }

  function makeWheel(part) {
    const def = part.def;
    const body = Bodies.circle(part._initX, part._initY, def.radius, {
      frictionAir: def.frictionAir,
      friction: 0.8,
      restitution: 0.0,
      density: def.density,
      angularDamping: 0.05,
      label: 'wheel',
    });
    World.add(world, body);
    part.body = body;
  }

  function makeObstacle(part) {
    const def = part.def;
    const body = Bodies.rectangle(part._initX, part._initY, def.width, def.height, {
      isStatic: true,
      friction: 0.8,
      restitution: 0.3,
      angle: part._initAngle,
      label: 'obstacle',
    });
    World.add(world, body);
    part.body = body;
  }

  function createBodyForPart(part) {
    if (part.def.category === 'chassis') makeChassis(part);
    else if (part.def.category === 'wheel') makeWheel(part);
    else if (part.def.category === 'obstacle') makeObstacle(part);
  }

  function removeBodyForPart(part) {
    if (part.body) {
      World.remove(world, part.body);
      part.body = null;
    }
  }

  // ── Connection constraints ──────────────────────────────────────────────────

  // Pin joint: wheel centre pinned to a point on chassis.
  // Two constraints at offset positions prevent rotation (weld-like).
  // One constraint at centre = pure pin (allows rotation).
  function createPinConstraint(partA, localA, partB, localB) {
    // Point on body in world space → local offset relative to body centre
    const c = Constraint.create({
      bodyA: partA.body,
      pointA: localA,
      bodyB: partB.body,
      pointB: localB,
      length: 0,
      stiffness: 1.0,
      damping: 0,
    });
    World.add(world, c);
    return c;
  }

  // Weld: two constraints to prevent both translation and rotation
  function createWeldConstraints(partA, contactWorldX, contactWorldY, partB) {
    function toLocal(body, wx, wy) {
      const cos = Math.cos(-body.angle);
      const sin = Math.sin(-body.angle);
      const dx = wx - body.position.x;
      const dy = wy - body.position.y;
      return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
    }

    const laC = toLocal(partA.body, contactWorldX, contactWorldY);
    const lbC = toLocal(partB.body, contactWorldX, contactWorldY);

    // Perpendicular offset for second constraint to lock rotation
    const perpOffset = 18;
    const perpAngle = partA.body.angle + Math.PI / 2;
    const ox = Math.cos(perpAngle) * perpOffset;
    const oy = Math.sin(perpAngle) * perpOffset;
    const laP = toLocal(partA.body, contactWorldX + ox, contactWorldY + oy);
    const lbP = toLocal(partB.body, contactWorldX + ox, contactWorldY + oy);

    const c1 = Constraint.create({ bodyA: partA.body, pointA: laC, bodyB: partB.body, pointB: lbC, length: 0, stiffness: 1.0 });
    const c2 = Constraint.create({ bodyA: partA.body, pointA: laP, bodyB: partB.body, pointB: lbP, length: 0, stiffness: 1.0 });
    World.add(world, [c1, c2]);
    return [c1, c2];
  }

  function removeConstraint(c) {
    if (c) World.remove(world, c);
  }

  // ── Wheel physics (called every frame for each wheel on a piloted vehicle) ──

  function applyWheelForces(wheelPart, chassisBody, currentSteerAngle, throttle) {
    const wb = wheelPart.body;
    if (!wb) return;

    const def = wheelPart.def;
    const steer = def.isSteering ? currentSteerAngle : 0;

    // Roll direction = chassis angle rotated by steer angle
    const rollAngle = chassisBody.angle + steer;
    const fwdX = Math.cos(rollAngle);
    const fwdY = Math.sin(rollAngle);
    const latX = -Math.sin(rollAngle);
    const latY =  Math.cos(rollAngle);

    const vx = wb.velocity.x;
    const vy = wb.velocity.y;

    // Lateral slip speed
    const latSpeed = vx * latX + vy * latY;

    // Lateral friction: apply force proportional to lateral slip.
    // LATERAL_FRICTION ≈ 1/(delta_ms^2) for full cancellation per step.
    const lateralForce = -latSpeed * CONFIG.LATERAL_FRICTION * wb.mass;
    Body.applyForce(wb, wb.position, {
      x: latX * lateralForce,
      y: latY * lateralForce,
    });

    // Drive force along roll direction
    if (def.isDrive && throttle !== 0) {
      Body.applyForce(wb, wb.position, {
        x: fwdX * throttle * CONFIG.DRIVE_FORCE,
        y: fwdY * throttle * CONFIG.DRIVE_FORCE,
      });
    }
  }

  // ── Queries ─────────────────────────────────────────────────────────────────

  function bodiesAtPoint(wx, wy) {
    return Matter.Query.point(world.bodies, { x: wx, y: wy });
  }

  return {
    init,
    step,
    createBodyForPart,
    removeBodyForPart,
    createPinConstraint,
    createWeldConstraints,
    removeConstraint,
    applyWheelForces,
    bodiesAtPoint,
    get engine() { return engine; },
    get world() { return world; },
  };
})();
