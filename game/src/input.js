// Keyboard and mouse, folded into one input frame a step: where to walk,
// where the cursor points in the world, whether the axe swings this step,
// and the one-shot keys (eat, build, pause, restart, mute).

export function makeInput() {
  const keys = new Set();
  const state = {
    moveX: 0,
    moveY: 0,
    act: false,
    actX: 0,
    actY: 0,
    eat: false,
    build: null,
    mouseDown: false,
    mouseSX: 0,
    mouseSY: 0,
  };
  let pressed = new Set();

  function keyDir() {
    let x = 0;
    let y = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
    return { x, y };
  }

  return {
    state,
    /** Call once per animation frame, before the step, with the camera. */
    poll(camera, scale) {
      const dir = keyDir();
      state.moveX = dir.x;
      state.moveY = dir.y;
      state.act = state.mouseDown;
      state.actX = camera.x + state.mouseSX / scale;
      state.actY = camera.y + state.mouseSY / scale;
      const frame = { ...state };
      // One-shot keys are spent by the frame that reads them.
      state.eat = false;
      state.build = null;
      pressed = new Set();
      return frame;
    },
    attach(canvas, hooks) {
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        keys.add(e.code);
        pressed.add(e.code);
        if (e.code === 'KeyQ') state.eat = true;
        if (e.code === 'Digit1') state.build = '1';
        if (e.code === 'Digit2') state.build = '2';
        if (e.code === 'Digit3') state.build = '3';
        if (e.code === 'Digit4') state.build = '4';
        if (e.code === 'KeyP') hooks.onPause();
        if (e.code === 'KeyM') hooks.onMute();
        if (e.code === 'KeyR') hooks.onRestart();
        if (e.code === 'Enter' || e.code === 'Space') hooks.onConfirm();
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      });
      window.addEventListener('keyup', (e) => keys.delete(e.code));
      window.addEventListener('blur', () => keys.clear());
      canvas.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        state.mouseSX = e.clientX - rect.left;
        state.mouseSY = e.clientY - rect.top;
      });
      canvas.addEventListener('mousedown', (e) => {
        if (e.button !== 0) return;
        state.mouseDown = true;
        const rect = canvas.getBoundingClientRect();
        state.mouseSX = e.clientX - rect.left;
        state.mouseSY = e.clientY - rect.top;
        hooks.onPress();
      });
      window.addEventListener('mouseup', () => {
        state.mouseDown = false;
      });
      canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    },
  };
}
