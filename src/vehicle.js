'use strict';

// VehicleController — drives one connected vehicle component each frame.
// Applies wheel physics (lateral friction + drive force) to all wheel bodies,
// with steer angle smoothly tracking input.

let _vehicleNextId = 1;

class VehicleController {
  constructor(partList) {
    this.id = _vehicleNextId++;
    this.parts = partList;                    // All parts in this component
    this.chassis = partList.filter(p => p.isChassis);
    this.wheels  = partList.filter(p => p.isWheel);

    this.steerAngle = 0;    // Current steering angle (radians)
    this.throttle   = 0;    // −1 to 1
    this.steerInput = 0;    // −1 to 1

    // Mark parts as belonging to this vehicle
    partList.forEach(p => p.vehicleId = this.id);
  }

  // Primary chassis body (for camera tracking, speed readout, etc.)
  get primaryBody() {
    return this.chassis[0] ? this.chassis[0].body : null;
  }

  get speed() {
    const b = this.primaryBody;
    if (!b) return 0;
    return Math.sqrt(b.velocity.x ** 2 + b.velocity.y ** 2);
  }

  get hasWheels() { return this.wheels.length > 0; }
  get hasDriveWheels() { return this.wheels.some(w => w.def.isDrive); }
  get hasSteerWheels() { return this.wheels.some(w => w.def.isSteering); }

  update(throttleInput, steerInput) {
    this.throttle   = throttleInput;
    this.steerInput = steerInput;

    // Smoothly interpolate steer angle toward target
    const targetSteer = steerInput * CONFIG.MAX_STEER_ANGLE;
    this.steerAngle += (targetSteer - this.steerAngle) * CONFIG.STEER_SPEED * 3;

    // Find the primary chassis body to use as reference for roll direction.
    // All wheels should roll aligned with this chassis (or steered from it).
    const refBody = this.primaryBody;
    if (!refBody) return;

    for (const wheel of this.wheels) {
      Physics.applyWheelForces(wheel, refBody, this.steerAngle, this.throttle);
    }
  }

  destroy() {
    this.parts.forEach(p => p.vehicleId = null);
  }
}

// ── Vehicle registry ──────────────────────────────────────────────────────────

const Vehicles = (() => {
  let controllers = [];

  function buildAll() {
    // Tear down existing
    controllers.forEach(v => v.destroy());
    controllers = [];

    const vehicleGroups = Parts.findVehicles();
    for (const group of vehicleGroups) {
      controllers.push(new VehicleController(group));
    }
    return controllers;
  }

  function all() { return controllers; }

  function forPart(partId) {
    const p = Parts.get(partId);
    if (!p || p.vehicleId === null) return null;
    return controllers.find(v => v.id === p.vehicleId) || null;
  }

  function clear() {
    controllers.forEach(v => v.destroy());
    controllers = [];
  }

  // Find which vehicle the user clicked on (by checking if a body hit belongs to a vehicle)
  function atPoint(wx, wy) {
    const hits = Physics.bodiesAtPoint(wx, wy);
    for (const body of hits) {
      const part = Parts.byBody(body);
      if (part && part.vehicleId !== null) {
        return controllers.find(v => v.id === part.vehicleId) || null;
      }
    }
    return null;
  }

  return { buildAll, all, forPart, atPoint, clear };
})();
