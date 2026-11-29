// Pasar Malam Brawl — input.
// One job: turn raw keyboard / mouse events into a per-player intent object
// the engine reads every frame. No game logic lives here.

// Key map: code -> { player, action }. Two players share one keyboard.
const KEYMAP = {
  // Player 1 — left hand, WASD + F/G/H/T
  KeyA: { player: 0, action: 'left' },
  KeyD: { player: 0, action: 'right' },
  KeyW: { player: 0, action: 'jump' },
  KeyS: { player: 0, action: 'block' },
  KeyF: { player: 0, action: 'jab' },
  KeyG: { player: 0, action: 'kick' },
  KeyH: { player: 0, action: 'heavy' },
  KeyT: { player: 0, action: 'special' },
  // Player 2 — right hand, arrows + , . / M (numpad works too)
  ArrowLeft: { player: 1, action: 'left' },
  ArrowRight: { player: 1, action: 'right' },
  ArrowUp: { player: 1, action: 'jump' },
  ArrowDown: { player: 1, action: 'block' },
  Comma: { player: 1, action: 'jab' },
  Period: { player: 1, action: 'kick' },
  Slash: { player: 1, action: 'heavy' },
  KeyM: { player: 1, action: 'special' },
  Numpad1: { player: 1, action: 'jab' },
  Numpad2: { player: 1, action: 'kick' },
  Numpad3: { player: 1, action: 'heavy' },
  Numpad0: { player: 1, action: 'special' },
};

const HELD_ACTIONS = ['left', 'right', 'jump', 'block'];
const PRESS_ACTIONS = ['jab', 'kick', 'heavy', 'special'];

function freshPlayerInput() {
  return {
    left: false, right: false, jump: false, block: false,
    // edge-triggered presses, consumed by the engine each frame
    pressed: { jab: false, kick: false, heavy: false, special: false },
  };
}

export function createInput(canvas) {
  const players = [freshPlayerInput(), freshPlayerInput()];
  const state = {
    players,
    startPressed: false, // Enter or click: advance menus
    restartPressed: false, // R: rematch after a match ends
    anyKeyPressed: false,
    click: null, // {x, y} in canvas pixels, consumed by the menu
  };

  function onKeyDown(e) {
    // Never let arrow keys / space scroll the page while fighting.
    if (e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' || e.code === 'Space') e.preventDefault();
    state.anyKeyPressed = true;
    if (e.code === 'Enter' || e.code === 'Space') { state.startPressed = true; return; }
    if (e.code === 'KeyR') { state.restartPressed = true; return; }
    const mapping = KEYMAP[e.code];
    if (!mapping) return;
    const p = players[mapping.player];
    if (HELD_ACTIONS.includes(mapping.action)) p[mapping.action] = true;
    else if (PRESS_ACTIONS.includes(mapping.action) && !e.repeat) p.pressed[mapping.action] = true;
  }

  function onKeyUp(e) {
    const mapping = KEYMAP[e.code];
    if (!mapping) return;
    const p = players[mapping.player];
    if (HELD_ACTIONS.includes(mapping.action)) p[mapping.action] = false;
  }

  function onMouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    state.click = { x: (e.clientX - rect.left) * scaleX, y: (e.clientY - rect.top) * scaleY };
    state.startPressed = true;
    state.anyKeyPressed = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);

  // Called by the engine once per frame after reading intents.
  state.consumePresses = function () {
    for (const p of players) {
      p.pressed.jab = false;
      p.pressed.kick = false;
      p.pressed.heavy = false;
      p.pressed.special = false;
    }
    state.startPressed = false;
    state.restartPressed = false;
    state.click = null;
  };

  return state;
}
