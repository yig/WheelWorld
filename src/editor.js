'use strict';

// Editor manages EDITOR mode: part placement, connection, deletion.

const Editor = (() => {
  // Sub-modes
  const SUB = { SELECT: 'select', PLACE: 'place', CONNECT: 'connect' };

  let subMode = SUB.SELECT;
  let selectedPartType = null;   // typeKey string (when placing)
  let selectedParts = [];        // [partA, partB] for connect; [part] for select
  let hoveredPart = null;
  let snapTarget = null;         // { part, cp } — nearest connection point to snap to

  // Camera / pan state
  let camX = 0, camY = 0;
  let isPanning = false;
  let panStartX = 0, panStartY = 0, panCamX = 0, panCamY = 0;

  // ── Palette interaction ──────────────────────────────────────────────────────

  function selectPartType(typeKey) {
    selectedPartType = typeKey;
    selectedParts = [];
    subMode = SUB.PLACE;
    updatePaletteHighlight();
    updateConnectButton();
  }

  function cancelPlacement() {
    selectedPartType = null;
    subMode = SUB.SELECT;
    snapTarget = null;
    updatePaletteHighlight();
    updateConnectButton();
  }

  function enterConnectMode() {
    cancelPlacement();
    selectedParts = [];
    subMode = SUB.CONNECT;
    updateConnectButton();
  }

  function exitConnectMode() {
    selectedParts = [];
    subMode = SUB.SELECT;
    updateConnectButton();
  }

  function updatePaletteHighlight() {
    document.querySelectorAll('.palette-item').forEach(el => {
      el.classList.toggle('selected', el.dataset.part === selectedPartType);
    });
  }

  function updateConnectButton() {
    const btn = document.getElementById('btn-connect');
    if (btn) btn.classList.toggle('active', subMode === SUB.CONNECT);
  }

  // ── Mouse → world coords ─────────────────────────────────────────────────────

  function screenToWorld(sx, sy) {
    return { x: sx - camX, y: sy - camY };
  }

  function worldToScreen(wx, wy) {
    return { x: wx + camX, y: wy + camY };
  }

  // ── Hover / snap detection ───────────────────────────────────────────────────

  function updateHover(wx, wy) {
    // Nearest part under cursor
    const hits = Physics.bodiesAtPoint(wx, wy);
    hoveredPart = null;
    for (const body of hits) {
      const p = Parts.byBody(body);
      if (p) { hoveredPart = p; break; }
    }
  }

  function updateSnap(wx, wy, excludeId) {
    snapTarget = Parts.nearestConnectionPoint(wx, wy, excludeId, CONFIG.SNAP_DISTANCE);
  }

  // ── Placement ────────────────────────────────────────────────────────────────

  function getGhostPosition(wx, wy) {
    if (snapTarget) {
      return { x: snapTarget.cp.wx, y: snapTarget.cp.wy, snapped: true };
    }
    return { x: wx, y: wy, snapped: false };
  }

  function placePart(typeKey, wx, wy) {
    const def = PART_DEFS[typeKey];
    if (!def) return null;

    // Determine snap target
    let placeX = wx, placeY = wy;
    let snapInfo = null;

    if (snapTarget) {
      placeX = snapTarget.cp.wx;
      placeY = snapTarget.cp.wy;
      snapInfo = snapTarget;
    }

    const part = new Part(typeKey, placeX, placeY, 0);
    Physics.createBodyForPart(part);
    Parts.add(part);

    // Auto-connect to snapped target
    if (snapInfo) {
      autoConnect(part, snapInfo.part, snapInfo.cp.wx, snapInfo.cp.wy);
    }

    return part;
  }

  function autoConnect(newPart, existingPart, wx, wy) {
    const newCat = newPart.def.category;
    const exCat = existingPart.def.category;

    if (newCat === 'wheel' && exCat === 'chassis') {
      // Pin the wheel centre to the chassis connection point
      connectWheelToChassis(newPart, existingPart, wx, wy);
    } else if (newCat === 'chassis' && exCat === 'wheel') {
      connectWheelToChassis(existingPart, newPart, wx, wy);
    } else if (newCat === 'chassis' && exCat === 'chassis') {
      connectChassisToChassis(newPart, existingPart, wx, wy);
    }
  }

  function toLocalOffset(body, wx, wy) {
    const cos = Math.cos(-body.angle);
    const sin = Math.sin(-body.angle);
    const dx = wx - body.position.x;
    const dy = wy - body.position.y;
    return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
  }

  function connectWheelToChassis(wheelPart, chassisPart, wx, wy) {
    const localWheel   = toLocalOffset(wheelPart.body, wx, wy);
    const localChassis = toLocalOffset(chassisPart.body, wx, wy);

    const c = Physics.createPinConstraint(wheelPart, localWheel, chassisPart, localChassis);

    // Record bidirectional
    wheelPart.connections.push({ partId: chassisPart.id, constraintA: c, type: 'pin' });
    chassisPart.connections.push({ partId: wheelPart.id, constraintA: c, type: 'pin' });
  }

  function connectChassisToChassis(partA, partB, wx, wy) {
    const [c1, c2] = Physics.createWeldConstraints(partA, wx, wy, partB);

    partA.connections.push({ partId: partB.id, constraintA: c1, constraintB: c2, type: 'weld' });
    partB.connections.push({ partId: partA.id, constraintA: c1, constraintB: c2, type: 'weld' });
  }

  // ── Deletion ─────────────────────────────────────────────────────────────────

  function deletePart(part) {
    if (!part) return;

    // Remove all constraints connected to/from this part
    for (const conn of part.connections) {
      Physics.removeConstraint(conn.constraintA);
      if (conn.constraintB) Physics.removeConstraint(conn.constraintB);

      // Remove back-reference from the other part
      const other = Parts.get(conn.partId);
      if (other) {
        other.connections = other.connections.filter(c => c.partId !== part.id);
      }
    }

    Physics.removeBodyForPart(part);
    Parts.remove(part.id);

    if (selectedParts.includes(part)) {
      selectedParts = selectedParts.filter(p => p !== part);
    }
    if (hoveredPart === part) hoveredPart = null;
  }

  function clearAll() {
    const all = Parts.all();
    for (const p of all) {
      for (const conn of p.connections) {
        Physics.removeConstraint(conn.constraintA);
        if (conn.constraintB) Physics.removeConstraint(conn.constraintB);
      }
      Physics.removeBodyForPart(p);
    }
    Parts.clear();
    selectedParts = [];
    hoveredPart = null;
    snapTarget = null;
  }

  // ── Connect mode ─────────────────────────────────────────────────────────────

  function connectModeClick(part) {
    if (!part) { selectedParts = []; return; }

    if (selectedParts.length === 0) {
      selectedParts = [part];
    } else if (selectedParts.length === 1) {
      if (selectedParts[0] === part) { selectedParts = []; return; }
      const partA = selectedParts[0];
      const partB = part;

      // Find a reasonable contact point: midpoint between centres
      const mx = (partA.x + partB.x) / 2;
      const my = (partA.y + partB.y) / 2;

      const catA = partA.def.category;
      const catB = partB.def.category;

      if ((catA === 'wheel' && catB === 'chassis') || (catA === 'chassis' && catB === 'wheel')) {
        const wheel   = catA === 'wheel' ? partA : partB;
        const chassis = catA === 'chassis' ? partA : partB;
        connectWheelToChassis(wheel, chassis, wheel.x, wheel.y);
      } else if (catA === 'chassis' && catB === 'chassis') {
        connectChassisToChassis(partA, partB, mx, my);
      }

      selectedParts = [];
      exitConnectMode();
    }
  }

  // ── Frame update ─────────────────────────────────────────────────────────────

  function update(dt) {
    const wx = Input.x - camX;
    const wy = Input.y - camY;

    // ── Pan: hold Space and drag mouse ──
    if (Input.isDown('Space')) {
      if (!isPanning) {
        isPanning = true;
        panStartX = Input.x; panStartY = Input.y;
        panCamX = camX; panCamY = camY;
      }
      camX = panCamX + (Input.x - panStartX);
      camY = panCamY + (Input.y - panStartY);
    } else {
      if (isPanning) {
        // Reset so next Space press starts fresh
        isPanning = false;
      }
    }

    if (subMode === SUB.PLACE) {
      updateSnap(wx, wy, -1);
    } else {
      updateHover(wx, wy);
      snapTarget = null;
    }

    // Keyboard shortcuts
    if (Input.justPressed('Escape') || Input.justPressed('KeyE')) {
      if (subMode === SUB.PLACE) cancelPlacement();
      else if (subMode === SUB.CONNECT) exitConnectMode();
      else selectedParts = [];
    }

    if (Input.justPressed('KeyC')) {
      if (subMode === SUB.CONNECT) exitConnectMode();
      else enterConnectMode();
    }

    if (Input.justPressed('Delete') || Input.justPressed('Backspace')) {
      if (selectedParts.length === 1) deletePart(selectedParts[0]);
    }

    // ── Mouse clicks ────────────────────────────────────────────────────────
    if (Input.justDown) {
      if (subMode === SUB.PLACE && selectedPartType) {
        placePart(selectedPartType, wx, wy);
        // Stay in place mode (allow rapid placement); press ESC to stop
      } else if (subMode === SUB.CONNECT) {
        connectModeClick(hoveredPart);
      } else {
        // SELECT mode: click to select
        selectedParts = hoveredPart ? [hoveredPart] : [];
      }
    }

    // Right-click to delete
    if (Input.rightJustDown) {
      const hits = Physics.bodiesAtPoint(wx, wy);
      for (const body of hits) {
        const p = Parts.byBody(body);
        if (p) { deletePart(p); break; }
      }
    }
  }

  // ── Accessors ────────────────────────────────────────────────────────────────

  function getState() {
    return {
      subMode,
      selectedPartType,
      selectedParts,
      hoveredPart,
      snapTarget,
      camX, camY,
    };
  }

  function getCam() { return { x: camX, y: camY }; }
  function setCam(x, y) { camX = x; camY = y; }

  function setupPaletteListeners() {
    document.querySelectorAll('.palette-item').forEach(el => {
      el.addEventListener('click', () => {
        if (selectedPartType === el.dataset.part && subMode === SUB.PLACE) {
          cancelPlacement();
        } else {
          selectPartType(el.dataset.part);
        }
      });
    });

    document.getElementById('btn-connect').addEventListener('click', () => {
      if (subMode === SUB.CONNECT) exitConnectMode();
      else enterConnectMode();
    });

    document.getElementById('btn-delete').addEventListener('click', () => {
      if (selectedParts.length === 1) deletePart(selectedParts[0]);
    });

    document.getElementById('btn-clear').addEventListener('click', () => {
      if (confirm('Clear all parts?')) clearAll();
    });
  }

  return {
    update,
    getState,
    getCam, setCam,
    clearAll,
    setupPaletteListeners,
    screenToWorld,
    worldToScreen,
    get subMode() { return subMode; },
    get hoveredPart() { return hoveredPart; },
    get selectedParts() { return selectedParts; },
    get snapTarget() { return snapTarget; },
    get camX() { return camX; },
    get camY() { return camY; },
    enterConnectMode, exitConnectMode, cancelPlacement,
    SUB,
  };
})();
