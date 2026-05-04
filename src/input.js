'use strict';

const Input = (() => {
  const keys = {};
  let mouseX = 0, mouseY = 0;
  let mouseDown = false, rightDown = false;
  let mouseJustDown = false, rightJustDown = false;
  let mouseJustUp = false;
  let scrollDelta = 0;

  const justDownKeys = new Set();
  const justUpKeys = new Set();

  function init() {
    document.addEventListener('keydown', e => {
      if (!keys[e.code]) justDownKeys.add(e.code);
      keys[e.code] = true;
      // Prevent arrow key page scroll
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) {
        e.preventDefault();
      }
    });

    document.addEventListener('keyup', e => {
      justUpKeys.add(e.code);
      delete keys[e.code];
    });

    document.addEventListener('mousemove', e => {
      const canvas = document.getElementById('canvas');
      const rect = canvas.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
    });

    document.addEventListener('mousedown', e => {
      if (e.button === 0) { mouseDown = true; mouseJustDown = true; }
      if (e.button === 2) { rightDown = true; rightJustDown = true; }
    });

    document.addEventListener('mouseup', e => {
      if (e.button === 0) { mouseDown = false; mouseJustUp = true; }
      if (e.button === 2) { rightDown = false; }
    });

    document.addEventListener('contextmenu', e => e.preventDefault());

    document.addEventListener('wheel', e => {
      scrollDelta += e.deltaY;
    }, { passive: true });
  }

  function endFrame() {
    mouseJustDown = false;
    rightJustDown = false;
    mouseJustUp = false;
    justDownKeys.clear();
    justUpKeys.clear();
    scrollDelta = 0;
  }

  function isDown(code) { return !!keys[code]; }
  function justPressed(code) { return justDownKeys.has(code); }
  function justReleased(code) { return justUpKeys.has(code); }

  // Vehicle control axes (−1 to 1)
  function throttle() {
    if (isDown('ArrowUp') || isDown('KeyW')) return 1;
    if (isDown('ArrowDown') || isDown('KeyS')) return -0.5;
    return 0;
  }

  function steer() {
    let v = 0;
    if (isDown('ArrowLeft') || isDown('KeyA')) v -= 1;
    if (isDown('ArrowRight') || isDown('KeyD')) v += 1;
    return v;
  }

  return {
    init,
    endFrame,
    isDown,
    justPressed,
    justReleased,
    get x() { return mouseX; },
    get y() { return mouseY; },
    get down() { return mouseDown; },
    get justDown() { return mouseJustDown; },
    get justUp() { return mouseJustUp; },
    get rightJustDown() { return rightJustDown; },
    get scroll() { return scrollDelta; },
    throttle,
    steer,
  };
})();
