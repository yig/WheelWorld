'use strict';

const Renderer = (() => {
  let canvas, ctx;
  let width = 0, height = 0;

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
  }

  function resize() {
    const container = canvas.parentElement;
    width  = container.clientWidth;
    height = container.clientHeight;
    canvas.width  = width;
    canvas.height = height;
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  function clear() {
    ctx.fillStyle = CONFIG.COL.BG;
    ctx.fillRect(0, 0, width, height);
  }

  function drawGrid(camX, camY) {
    const gs = CONFIG.GRID_SIZE;
    const ox = ((camX % gs) + gs) % gs;
    const oy = ((camY % gs) + gs) % gs;

    ctx.strokeStyle = CONFIG.COL.GRID;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    for (let x = ox; x < width; x += gs) {
      ctx.moveTo(x, 0); ctx.lineTo(x, height);
    }
    for (let y = oy; y < height; y += gs) {
      ctx.moveTo(0, y); ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Major grid every 5 cells
    const mg = gs * 5;
    const mox = ((camX % mg) + mg) % mg;
    const moy = ((camY % mg) + mg) % mg;
    ctx.strokeStyle = CONFIG.COL.GRID_MAJOR;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    for (let x = mox; x < width; x += mg) {
      ctx.moveTo(x, 0); ctx.lineTo(x, height);
    }
    for (let y = moy; y < height; y += mg) {
      ctx.moveTo(0, y); ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  // ── Part drawing ──────────────────────────────────────────────────────────

  function drawChassis(part, highlight) {
    const { x, y, angle } = part;
    const { width: w, height: h, color, border } = part.def;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Body
    ctx.fillStyle = highlight || color;
    ctx.strokeStyle = border || '#fff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.rect(-w / 2, -h / 2, w, h);
    ctx.fill();
    ctx.stroke();

    // Internal grid lines (Lego-like studs pattern)
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 0.5;
    const gridStep = 12;
    ctx.beginPath();
    for (let gx = -w/2 + gridStep; gx < w/2; gx += gridStep) {
      ctx.moveTo(gx, -h/2); ctx.lineTo(gx, h/2);
    }
    for (let gy = -h/2 + gridStep; gy < h/2; gy += gridStep) {
      ctx.moveTo(-w/2, gy); ctx.lineTo(w/2, gy);
    }
    ctx.stroke();

    // Arrow showing forward direction
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(w * 0.3, 0);
    ctx.moveTo(w * 0.3, 0); ctx.lineTo(w * 0.18, -h * 0.18);
    ctx.moveTo(w * 0.3, 0); ctx.lineTo(w * 0.18,  h * 0.18);
    ctx.stroke();

    ctx.restore();
  }

  function drawWheel(part, highlight, steerAngle) {
    const { x, y, angle } = part;
    const r = part.def.radius;
    const color = part.def.color;
    const isSteer = part.def.isSteering;
    const isDrive = part.def.isDrive;

    ctx.save();
    ctx.translate(x, y);
    // Wheel body spins (body angle) but we also apply steer for steering wheels
    ctx.rotate(angle + (isSteer ? (steerAngle || 0) : 0));

    // Tire
    ctx.fillStyle = '#1a1a1a';
    ctx.strokeStyle = isSteer ? '#40a060' : (isDrive ? '#c06040' : '#444');
    ctx.lineWidth = r * 0.35;
    ctx.beginPath();
    ctx.arc(0, 0, r - ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();

    // Hub
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // Spokes
    ctx.strokeStyle = 'rgba(200,200,200,0.35)';
    ctx.lineWidth = 1.5;
    const spokeCount = 5;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42);
      ctx.lineTo(Math.cos(a) * (r - 3), Math.sin(a) * (r - 3));
      ctx.stroke();
    }

    // Centre dot
    ctx.fillStyle = '#888';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawObstacle(part) {
    const { x, y, angle } = part;
    const { width: w, height: h, color, border } = part.def;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Shadow / depth effect
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-w/2 + 3, -h/2 + 3, w, h);

    ctx.fillStyle = color;
    ctx.strokeStyle = border || '#ccc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(-w/2, -h/2, w, h);
    ctx.fill();
    ctx.stroke();

    // Crosshatch
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -h; i < w; i += 14) {
      ctx.moveTo(-w/2 + i, -h/2);
      ctx.lineTo(-w/2 + i + h, h/2);
    }
    ctx.stroke();

    ctx.restore();
  }

  function drawPart(part, highlight, steerAngle) {
    switch (part.def.category) {
      case 'chassis':  drawChassis(part, highlight); break;
      case 'wheel':    drawWheel(part, highlight, steerAngle); break;
      case 'obstacle': drawObstacle(part); break;
    }
  }

  // ── Connection points ─────────────────────────────────────────────────────

  function drawConnectionPoints(part, highlight) {
    const wcp = part.worldConnectionPoints();
    for (const cp of wcp) {
      ctx.beginPath();
      ctx.arc(cp.wx, cp.wy, CONFIG.CONNECTION_RENDER_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = highlight ? CONFIG.COL.CONN_POINT_HOVER : CONFIG.COL.CONN_POINT;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // ── Snap indicator ────────────────────────────────────────────────────────

  function drawSnapRing(wx, wy) {
    ctx.beginPath();
    ctx.arc(wx, wy, CONFIG.SNAP_DISTANCE * 0.7, 0, Math.PI * 2);
    ctx.strokeStyle = CONFIG.COL.SNAP_RING;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(wx, wy, 4, 0, Math.PI * 2);
    ctx.fillStyle = CONFIG.COL.SNAP_RING;
    ctx.fill();
  }

  // ── Ghost (preview) part while placing ───────────────────────────────────

  function drawGhostPart(typeKey, wx, wy, snapped) {
    const def = PART_DEFS[typeKey];
    if (!def) return;

    ctx.save();
    ctx.globalAlpha = snapped ? 0.75 : 0.45;

    // Fake a part-like object for drawing
    const ghost = {
      x: wx, y: wy, angle: 0,
      def,
    };

    if (def.category === 'chassis') drawChassis(ghost, snapped ? '#3a8a6a' : CONFIG.COL.CHASSIS);
    else if (def.category === 'wheel') drawWheel(ghost, false, 0);
    else if (def.category === 'obstacle') drawObstacle(ghost);

    ctx.restore();

    if (snapped) drawSnapRing(wx, wy);
  }

  // ── Selection highlight ───────────────────────────────────────────────────

  function drawSelectionRing(part, color) {
    const r = part.def.category === 'wheel' ? part.def.radius + 5 :
              Math.max(part.def.width, part.def.height) / 2 + 6;
    ctx.beginPath();
    ctx.arc(part.x, part.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // ── Constraints (debug view) ──────────────────────────────────────────────

  function drawConstraints() {
    const constraints = Matter.Composite.allConstraints(Physics.world);
    ctx.strokeStyle = CONFIG.COL.CONSTRAINT;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    for (const c of constraints) {
      if (!c.bodyA || !c.bodyB) continue;
      const ax = c.bodyA.position.x + (c.pointA ? c.pointA.x * Math.cos(c.bodyA.angle) - c.pointA.y * Math.sin(c.bodyA.angle) : 0);
      const ay = c.bodyA.position.y + (c.pointA ? c.pointA.x * Math.sin(c.bodyA.angle) + c.pointA.y * Math.cos(c.bodyA.angle) : 0);
      const bx = c.bodyB.position.x + (c.pointB ? c.pointB.x * Math.cos(c.bodyB.angle) - c.pointB.y * Math.sin(c.bodyB.angle) : 0);
      const by = c.bodyB.position.y + (c.pointB ? c.pointB.x * Math.sin(c.bodyB.angle) + c.pointB.y * Math.cos(c.bodyB.angle) : 0);
      ctx.beginPath();
      ctx.moveTo(ax, ay); ctx.lineTo(bx, by);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  // ── Speed bar (pilot HUD) ─────────────────────────────────────────────────

  function drawSpeedBar(speed) {
    const x = width - 130, y = height - 30;
    const maxW = 120, barH = 10;
    const fill = Math.min(speed / 12, 1);

    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - 2, y - 2, maxW + 4, barH + 4);
    ctx.fillStyle = CONFIG.COL.SPEED_BAR;
    ctx.fillRect(x, y, maxW * fill, barH);
    ctx.strokeStyle = '#3a6a5a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, maxW, barH);

    ctx.fillStyle = CONFIG.COL.TEXT;
    ctx.font = '10px monospace';
    ctx.fillText(`SPD ${speed.toFixed(1)}`, x, y - 4);
  }

  // ── Main render ───────────────────────────────────────────────────────────

  function render(game) {
    clear();
    drawGrid(game.camX, game.camY);

    // Camera transform
    ctx.save();
    ctx.translate(game.camX, game.camY);

    // Draw constraints (editor mode)
    if (game.mode === 'editor') drawConstraints();

    // Draw all parts
    const parts = Parts.all();
    for (const part of parts) {
      let hl = null;
      let steerAngle = 0;

      if (game.mode === 'editor') {
        const { selectedParts, hoveredPart } = Editor;
        if (selectedParts[0] === part) hl = CONFIG.COL.SELECTED_A;
        else if (selectedParts[1] === part) hl = CONFIG.COL.SELECTED_B;
        else if (hoveredPart === part) hl = CONFIG.COL.CHASSIS_HOVER;
      } else if (game.mode === 'pilot') {
        // Steering wheels: apply visual steer angle
        if (part.isWheel && part.def.isSteering && game.pilotVehicle) {
          steerAngle = game.pilotVehicle.steerAngle;
        }
        if (game.pilotVehicle && game.pilotVehicle.parts.includes(part)) {
          hl = null; // no override; pilot ring drawn separately
        }
      }

      drawPart(part, hl, steerAngle);
    }

    // Editor overlays: connection points on hovered/selected parts
    if (game.mode === 'editor') {
      const { selectedParts, hoveredPart, subMode, SUB } = Editor;
      const showCpFor = new Set([
        ...(hoveredPart ? [hoveredPart] : []),
        ...selectedParts,
      ]);

      if (subMode === SUB.PLACE || subMode === SUB.CONNECT) {
        // Show connection points on all parts
        for (const p of parts) drawConnectionPoints(p, p === hoveredPart);
      } else {
        for (const p of showCpFor) drawConnectionPoints(p, p === hoveredPart);
      }

      // Selection rings
      if (selectedParts[0]) drawSelectionRing(selectedParts[0], CONFIG.COL.SELECTED_A);
      if (selectedParts[1]) drawSelectionRing(selectedParts[1], CONFIG.COL.SELECTED_B);

      // Ghost preview
      if (subMode === SUB.PLACE && Editor.selectedPartType) {
        const snap = Editor.snapTarget;
        const wx = snap ? snap.cp.wx : (Input.x - game.camX);
        const wy = snap ? snap.cp.wy : (Input.y - game.camY);
        drawGhostPart(Editor.selectedPartType, wx, wy, !!snap);
      }
    }

    // Pilot mode: ring around piloted vehicle parts
    if (game.mode === 'pilot' && game.pilotVehicle) {
      for (const p of game.pilotVehicle.parts) {
        drawSelectionRing(p, CONFIG.COL.PILOT_RING);
      }
    }

    ctx.restore(); // end camera transform

    // HUD (pilot)
    if (game.mode === 'pilot' && game.pilotVehicle) {
      drawSpeedBar(game.pilotVehicle.speed);
    }
  }

  return { init, render, resize };
})();
