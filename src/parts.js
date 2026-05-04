'use strict';

// ── Part type definitions ─────────────────────────────────────────────────────

const PART_DEFS = {
  chassis_s: {
    label: 'Small Chassis',
    category: 'chassis',
    width: 60, height: 36,
    color: CONFIG.COL.CHASSIS,
    border: CONFIG.COL.CHASSIS_BORDER,
    density: 0.002,
    frictionAir: CONFIG.LINEAR_DAMPING,
    connectionPoints: makeChassisPoints(60, 36),
  },
  chassis_m: {
    label: 'Medium Chassis',
    category: 'chassis',
    width: 90, height: 46,
    color: CONFIG.COL.CHASSIS,
    border: CONFIG.COL.CHASSIS_BORDER,
    density: 0.002,
    frictionAir: CONFIG.LINEAR_DAMPING,
    connectionPoints: makeChassisPoints(90, 46),
  },
  chassis_l: {
    label: 'Large Chassis',
    category: 'chassis',
    width: 120, height: 56,
    color: CONFIG.COL.CHASSIS,
    border: CONFIG.COL.CHASSIS_BORDER,
    density: 0.002,
    frictionAir: CONFIG.LINEAR_DAMPING,
    connectionPoints: makeChassisPoints(120, 56),
  },

  wheel: {
    label: 'Wheel',
    category: 'wheel',
    radius: 14,
    isDrive: false,
    isSteering: false,
    color: CONFIG.COL.WHEEL,
    density: 0.003,
    frictionAir: CONFIG.WHEEL_DAMPING,
    connectionPoints: [{ x: 0, y: 0, role: 'axle' }],
  },
  drive_wheel: {
    label: 'Drive Wheel',
    category: 'wheel',
    radius: 14,
    isDrive: true,
    isSteering: false,
    color: CONFIG.COL.WHEEL_DRIVE,
    density: 0.003,
    frictionAir: CONFIG.WHEEL_DAMPING,
    connectionPoints: [{ x: 0, y: 0, role: 'axle' }],
  },
  steer_wheel: {
    label: 'Steer Wheel',
    category: 'wheel',
    radius: 14,
    isDrive: false,
    isSteering: true,
    color: CONFIG.COL.WHEEL_STEER,
    density: 0.003,
    frictionAir: CONFIG.WHEEL_DAMPING,
    connectionPoints: [{ x: 0, y: 0, role: 'axle' }],
  },
  drive_steer_wheel: {
    label: 'Drive+Steer Wheel',
    category: 'wheel',
    radius: 14,
    isDrive: true,
    isSteering: true,
    color: CONFIG.COL.WHEEL_DS,
    density: 0.003,
    frictionAir: CONFIG.WHEEL_DAMPING,
    connectionPoints: [{ x: 0, y: 0, role: 'axle' }],
  },

  obstacle_box: {
    label: 'Box',
    category: 'obstacle',
    width: 50, height: 50,
    isStatic: true,
    color: CONFIG.COL.OBSTACLE,
    border: CONFIG.COL.OBSTACLE_BORDER,
    connectionPoints: [],
  },
  obstacle_wall: {
    label: 'Wall',
    category: 'obstacle',
    width: 120, height: 20,
    isStatic: true,
    color: CONFIG.COL.OBSTACLE,
    border: CONFIG.COL.OBSTACLE_BORDER,
    connectionPoints: [],
  },
};

function makeChassisPoints(w, h) {
  const hw = w / 2, hh = h / 2;
  return [
    // Corners
    { x: -hw, y: -hh, role: 'any' },
    { x:  hw, y: -hh, role: 'any' },
    { x:  hw, y:  hh, role: 'any' },
    { x: -hw, y:  hh, role: 'any' },
    // Edge midpoints
    { x:  0,  y: -hh, role: 'any' },
    { x:  hw, y:  0,  role: 'any' },
    { x:  0,  y:  hh, role: 'any' },
    { x: -hw, y:  0,  role: 'any' },
  ];
}

// ── Part instance ─────────────────────────────────────────────────────────────

let _nextId = 1;

class Part {
  constructor(typeKey, x, y, angle = 0) {
    this.id = _nextId++;
    this.typeKey = typeKey;
    this.def = PART_DEFS[typeKey];
    this.body = null;           // Matter.js body
    this.connections = [];      // [{partId, constraintA, constraintB?, type:'pin'|'weld'}]
    this.vehicleId = null;      // assigned when piloting

    // Initial position (body will own truth after creation)
    this._initX = x;
    this._initY = y;
    this._initAngle = angle;
  }

  get x() { return this.body ? this.body.position.x : this._initX; }
  get y() { return this.body ? this.body.position.y : this._initY; }
  get angle() { return this.body ? this.body.angle : this._initAngle; }
  get isStatic() { return !!(this.def.isStatic); }
  get isChassis() { return this.def.category === 'chassis'; }
  get isWheel() { return this.def.category === 'wheel'; }

  // World-space connection points
  worldConnectionPoints() {
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    return this.def.connectionPoints.map(cp => ({
      wx: this.x + cp.x * cos - cp.y * sin,
      wy: this.y + cp.x * sin + cp.y * cos,
      lx: cp.x, ly: cp.y,
      role: cp.role,
    }));
  }
}

// ── Part store ────────────────────────────────────────────────────────────────

const Parts = (() => {
  let parts = new Map(); // id → Part

  function add(part) { parts.set(part.id, part); return part; }
  function remove(id) { parts.delete(id); }
  function get(id) { return parts.get(id); }
  function all() { return [...parts.values()]; }
  function clear() { parts.clear(); }
  function count() { return parts.size; }

  // Find the part whose body is the given Matter.js body
  function byBody(body) {
    for (const p of parts.values()) if (p.body === body) return p;
    return null;
  }

  // Find parts near a world point within radius
  function near(wx, wy, radius) {
    const result = [];
    for (const p of parts.values()) {
      const dx = p.x - wx, dy = p.y - wy;
      if (dx * dx + dy * dy < radius * radius) result.push(p);
    }
    return result;
  }

  // Find nearest connection point across all parts (excluding a given part)
  function nearestConnectionPoint(wx, wy, excludePartId, maxDist) {
    let best = null, bestDist2 = maxDist * maxDist;
    for (const p of parts.values()) {
      if (p.id === excludePartId) continue;
      for (const cp of p.worldConnectionPoints()) {
        const dx = cp.wx - wx, dy = cp.wy - wy;
        const d2 = dx * dx + dy * dy;
        if (d2 < bestDist2) { bestDist2 = d2; best = { part: p, cp }; }
      }
    }
    return best;
  }

  // Graph traversal: collect all parts reachable from startId via connections
  function connectedComponent(startId) {
    const visited = new Set();
    const queue = [startId];
    while (queue.length) {
      const id = queue.shift();
      if (visited.has(id)) continue;
      visited.add(id);
      const p = parts.get(id);
      if (!p) continue;
      for (const conn of p.connections) {
        if (!visited.has(conn.partId)) queue.push(conn.partId);
      }
    }
    return [...visited].map(id => parts.get(id)).filter(Boolean);
  }

  // Find all connected components (vehicles = chassis clusters)
  function findVehicles() {
    const visited = new Set();
    const vehicles = [];
    for (const p of parts.values()) {
      if (visited.has(p.id) || p.isStatic) continue;
      const comp = connectedComponent(p.id);
      comp.forEach(q => visited.add(q.id));
      const chassis = comp.filter(q => q.isChassis);
      if (chassis.length > 0) vehicles.push(comp);
    }
    return vehicles;
  }

  return { add, remove, get, all, clear, count, byBody, near, nearestConnectionPoint, connectedComponent, findVehicles };
})();
