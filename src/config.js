'use strict';

const CONFIG = {
  // Physics
  // Matter.js Body.update uses: pos += vel + force/mass * delta^2 (delta in ms)
  // With delta=16.67ms, delta^2≈277.8. To cancel lateral in one step: LF = 1/277.8 ≈ 0.0036.
  // Use ~0.85 * 0.0036 ≈ 0.003 for strong but non-oscillating grip.
  LATERAL_FRICTION: 0.003,
  DRIVE_FORCE: 0.0008,        // Per drive wheel (tunes to ~12-15 px/frame top speed with 4 wheels)
  MAX_STEER_ANGLE: Math.PI / 5.2,  // ~34 degrees
  STEER_SPEED: 0.07,          // How fast steer angle changes per frame
  ANGULAR_DAMPING: 0.15,      // Chassis spin damping
  LINEAR_DAMPING: 0.04,       // Ground drag on chassis
  WHEEL_DAMPING: 0.02,        // Ground drag on wheel bodies

  // Snap / connection
  SNAP_DISTANCE: 22,          // Pixels — snap wheel/chassis connection points together
  CONNECTION_RENDER_RADIUS: 5,

  // Camera (pan)
  CAMERA_PAN_SPEED: 8,

  // Colors
  COL: {
    BG: '#111122',
    GRID: '#191930',
    GRID_MAJOR: '#1e1e3a',
    CHASSIS: '#3a5f94',
    CHASSIS_BORDER: '#5a80b8',
    CHASSIS_SELECTED: '#2a8a4a',
    CHASSIS_HOVER: '#3a7060',
    CHASSIS_PILOT: '#1a6030',
    WHEEL: '#222222',
    WHEEL_TIRE: '#333333',
    WHEEL_HUB: '#555555',
    WHEEL_DRIVE: '#3a1510',
    WHEEL_STEER: '#103520',
    WHEEL_DS: '#302010',
    OBSTACLE: '#7a3a10',
    OBSTACLE_BORDER: '#9a5020',
    CONSTRAINT: '#ffcc0066',
    CONN_POINT: '#404080',
    CONN_POINT_HOVER: '#60a0ff',
    SNAP_RING: '#00ff88',
    SELECTED_A: '#ffcc00',
    SELECTED_B: '#ff8800',
    PILOT_RING: '#00ff44',
    SPEED_BAR: '#2a8a4a',
    TEXT: '#e0e0ff',
    TEXT_DIM: '#6060a0',
  },

  GRID_SIZE: 20,
};
