// Pasar Malam Brawl — bootstrap.
// One job: wire the canvas, input, engine, renderer and sound together and
// run the 60 fps loop. Staged screenshot states freeze the engine so the
// photographed frame is always the same pose.

import { CANVAS_W, CANVAS_H } from './config.js';
import { createInput } from './input.js';
import { stepEngine } from './engine.js';
import { drawGame } from './render.js';
import { startMusic, unlockAudio } from './audio.js';
import { newStagedEngine } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const input = createInput(canvas);
const engine = newStagedEngine(params);

// Any gesture unlocks audio and starts the gamelan loop.
function onFirstGesture() {
  unlockAudio();
  startMusic();
  window.removeEventListener('keydown', onFirstGesture);
  canvas.removeEventListener('mousedown', onFirstGesture);
}
window.addEventListener('keydown', onFirstGesture);
canvas.addEventListener('mousedown', onFirstGesture);

// Surface load errors visibly so a headless check can see them.
window.addEventListener('error', (event) => {
  document.title = `GAME ERROR: ${event.message}`;
  const el = document.getElementById('load-error');
  if (el) el.textContent = `Error: ${event.message}`;
});

let frame = 0;
let last = performance.now();
let accumulator = 0;

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(100, now - last);
  last = now;
  accumulator += dt;
  // Fixed 60 fps steps keep the fight identical on any display.
  while (accumulator >= 1000 / 60) {
    accumulator -= 1000 / 60;
    frame++;
    if (!engine.staged) stepEngine(engine, input);
  }
  drawGame(ctx, engine, frame);
}

requestAnimationFrame(loop);
