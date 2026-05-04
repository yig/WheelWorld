# WheelWorld

A 2D overhead vehicle construction kit game. Build vehicles from parts (chassis, wheels, motors), place obstacles, then pilot your creation.

## Running

Open `index.html` in a browser (no build step needed). Uses Matter.js via CDN.

## Architecture

```
index.html          Entry point, loads CDN + scripts
style.css           UI styling
src/
  config.js         Constants (physics params, part dimensions, colors)
  input.js          Keyboard/mouse state tracking
  parts.js          Part type definitions and factory functions
  physics.js        Matter.js world setup + wheel force application
  vehicle.js        VehicleController — applies throttle/steer forces each frame
  editor.js         Editor mode: placement, snapping, connection creation
  renderer.js       Canvas drawing (chassis, wheels, constraints, UI overlays)
  game.js           Top-level game loop, mode switching (EDITOR ↔ PILOT)
  main.js           App init, wires everything together
```

## Gameplay

**Build mode (default):**
- Select a part from the left palette
- Click canvas to place it; parts snap to nearby connection points
- Wheel → Chassis creates a pin joint (wheel spins freely)
- Chassis → Chassis creates a weld (rigid connection)
- Right-click a part to delete it
- Press `C` or click "Connect" to enter connection mode; click two parts to link them

**Pilot mode:**
- Press `P` or click "Pilot" button to switch
- Click a vehicle to select it (highlighted in green)
- `W`/`↑` throttle, `S`/`↓` brake/reverse, `A`/`D` or `←`/`→` steer
- `ESC` returns to editor

## Physics model

Top-down, no gravity. Each drive wheel applies a force along the chassis forward axis. Each wheel applies lateral friction opposing sideways slip — this creates realistic car-like turning. Steering wheels rotate their effective roll direction by up to 35°.

## Part types

| Part | Description |
|------|-------------|
| Chassis S/M/L | Dynamic rectangle body, snappable connection points on edges |
| Wheel | Free-spinning, reduces drag |
| Drive Wheel | Like wheel + motor; propels vehicle |
| Steer Wheel | Like wheel + servo; turns with A/D |
| Drive+Steer | Wheel that both drives and steers |
| Box Obstacle | Static solid block |
| Wall | Static long barrier |
