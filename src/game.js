'use strict';

// Game — top-level state machine: EDITOR ↔ PILOT

const Game = (() => {
  const MODES = { EDITOR: 'editor', PILOT: 'pilot' };

  let mode = MODES.EDITOR;
  let pilotVehicle = null;      // VehicleController currently being driven
  let vehicles = [];            // All VehicleControllers (updated each frame in pilot mode)
  let lastTime = 0;
  const FIXED_DT = 1000 / 60;  // ms

  // ── Mode switching ────────────────────────────────────────────────────────

  function enterEditor() {
    mode = MODES.EDITOR;
    pilotVehicle = null;
    Vehicles.clear();

    document.getElementById('btn-editor').classList.add('active');
    document.getElementById('btn-pilot').classList.remove('active');
    document.getElementById('hud-mode').textContent = 'BUILD MODE';
    document.getElementById('help-editor').classList.remove('hidden');
    document.getElementById('help-pilot').classList.add('hidden');
    document.getElementById('editor-actions').style.display = '';

    Editor.exitConnectMode();
    Editor.cancelPlacement();
  }

  function enterPilot() {
    mode = MODES.PILOT;

    // Sync pilot cam from editor cam to avoid jump
    pilotCamX = Editor.camX;
    pilotCamY = Editor.camY;

    // Build vehicle controllers from connected part graph
    vehicles = Vehicles.buildAll();

    // Auto-select first vehicle if only one
    if (vehicles.length === 1) {
      pilotVehicle = vehicles[0];
    } else {
      pilotVehicle = null;
    }

    document.getElementById('btn-pilot').classList.add('active');
    document.getElementById('btn-editor').classList.remove('active');
    document.getElementById('hud-mode').textContent = 'PILOT MODE';
    document.getElementById('help-editor').classList.add('hidden');
    document.getElementById('help-pilot').classList.remove('hidden');
    document.getElementById('editor-actions').style.display = 'none';

    updateHudInfo();
  }

  function updateHudInfo() {
    const el = document.getElementById('hud-info');
    if (mode === MODES.PILOT) {
      if (!pilotVehicle) {
        el.textContent = vehicles.length
          ? `${vehicles.length} vehicle(s) — click one to pilot`
          : 'No vehicles found. Go back to Build and add chassis + wheels.';
      } else {
        el.textContent = `Piloting vehicle ${pilotVehicle.id}  •  ${pilotVehicle.wheels.length} wheel(s)`;
      }
    } else {
      const c = Parts.all().filter(p => p.isChassis).length;
      const w = Parts.all().filter(p => p.isWheel).length;
      el.textContent = `${c} chassis  •  ${w} wheels  •  ${Parts.count() - c - w} obstacles`;
    }
  }

  // ── Main loop ─────────────────────────────────────────────────────────────

  function frame(timestamp) {
    const dt = Math.min(timestamp - lastTime, 50); // cap at 50ms
    lastTime = timestamp;

    // Physics step (always runs so editor placement also sees physics)
    Physics.step(FIXED_DT);

    // Mode-specific update
    if (mode === MODES.EDITOR) {
      Editor.update(dt);
    } else if (mode === MODES.PILOT) {
      pilotUpdate(dt);
    }

    // Global shortcuts
    if (Input.justPressed('KeyP') || Input.justPressed('KeyB')) {
      if (mode === MODES.EDITOR) enterPilot();
      else enterEditor();
    }
    if (mode === MODES.PILOT && Input.justPressed('Escape')) {
      enterEditor();
    }

    // Update pilot camera once per frame (has lerp state — must not be called multiple times)
    if (mode === MODES.PILOT) updatePilotCam();

    // Render
    const camX = mode === MODES.EDITOR ? Editor.camX : pilotCamX;
    const camY = mode === MODES.EDITOR ? Editor.camY : pilotCamY;

    Renderer.render({
      mode,
      camX,
      camY,
      pilotVehicle,
    });

    updateHudInfo();
    Input.endFrame();
    requestAnimationFrame(frame);
  }

  // ── Pilot update ──────────────────────────────────────────────────────────

  function pilotUpdate(dt) {
    // Click to select a vehicle (use cached cam position)
    if (Input.justDown) {
      const wx = Input.x - pilotCamX;
      const wy = Input.y - pilotCamY;
      const v = Vehicles.atPoint(wx, wy);
      if (v) pilotVehicle = v;
    }

    if (!pilotVehicle) return;

    const throttle = Input.throttle();
    const steer = Input.steer();
    pilotVehicle.update(throttle, steer);
  }

  // ── Camera (pilot mode) ───────────────────────────────────────────────────

  let pilotCamX = 0, pilotCamY = 0;

  function updatePilotCam() {
    if (pilotVehicle && pilotVehicle.primaryBody) {
      const canvas = document.getElementById('canvas');
      const tx = -pilotVehicle.primaryBody.position.x + canvas.width  * 0.5;
      const ty = -pilotVehicle.primaryBody.position.y + canvas.height * 0.5;
      pilotCamX += (tx - pilotCamX) * 0.08;
      pilotCamY += (ty - pilotCamY) * 0.08;
    }
  }

  // ── Init ──────────────────────────────────────────────────────────────────

  function init() {
    document.getElementById('btn-editor').addEventListener('click', enterEditor);
    document.getElementById('btn-pilot').addEventListener('click', enterPilot);

    // Seed editor camera so world origin (0,0) appears at canvas centre
    const container = document.getElementById('canvas-container');
    const cw = container.clientWidth  || 800;
    const ch = container.clientHeight || 600;
    Editor.setCam(cw / 2, ch / 2);
    pilotCamX = cw / 2;
    pilotCamY = ch / 2;

    requestAnimationFrame(t => { lastTime = t; requestAnimationFrame(frame); });
  }

  return { init, get mode() { return mode; } };
})();
