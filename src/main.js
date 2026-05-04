'use strict';

window.addEventListener('DOMContentLoaded', () => {
  // Init subsystems
  Input.init();
  Physics.init();
  Renderer.init(document.getElementById('canvas'));
  Editor.setupPaletteListeners();

  // Spawn a default scene so the user has something to play with immediately
  spawnDemo();

  // Start main loop
  Game.init();
});

function spawnDemo() {
  // Place a medium chassis in the centre of the world
  const cx = 0, cy = 0;

  const chassis = new Part('chassis_m', cx, cy, 0);
  Physics.createBodyForPart(chassis);
  Parts.add(chassis);

  // Four drive+steer wheels at corners
  const offsets = [
    { x: -35, y: -20, drive: true, steer: true,  type: 'drive_steer_wheel' },
    { x:  35, y: -20, drive: true, steer: true,  type: 'drive_steer_wheel' },
    { x: -35, y:  20, drive: true, steer: false, type: 'drive_wheel' },
    { x:  35, y:  20, drive: true, steer: false, type: 'drive_wheel' },
  ];

  for (const off of offsets) {
    const wx = cx + off.x, wy = cy + off.y;
    const wheel = new Part(off.type, wx, wy, 0);
    Physics.createBodyForPart(wheel);
    Parts.add(wheel);

    // Connect wheel to chassis via pin
    const localWheel   = { x: 0, y: 0 };
    const localChassis = { x: off.x, y: off.y };
    const c = Physics.createPinConstraint(wheel, localWheel, chassis, localChassis);
    wheel.connections.push({ partId: chassis.id, constraintA: c, type: 'pin' });
    chassis.connections.push({ partId: wheel.id, constraintA: c, type: 'pin' });
  }

  // Place some obstacles around the arena
  const obstacleData = [
    { type: 'obstacle_wall', x:  200, y:    0, angle: Math.PI / 2 },
    { type: 'obstacle_wall', x: -200, y:    0, angle: Math.PI / 2 },
    { type: 'obstacle_wall', x:    0, y:  160, angle: 0 },
    { type: 'obstacle_wall', x:    0, y: -160, angle: 0 },
    { type: 'obstacle_box',  x:  120, y:   80, angle: 0.3 },
    { type: 'obstacle_box',  x: -100, y:  -90, angle: -0.4 },
    { type: 'obstacle_box',  x:   60, y: -130, angle: 0.1 },
  ];

  for (const od of obstacleData) {
    const obs = new Part(od.type, od.x, od.y, od.angle);
    obs._initAngle = od.angle;
    Physics.createBodyForPart(obs);
    Parts.add(obs);
  }
}
