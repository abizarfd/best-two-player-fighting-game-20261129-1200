// Pasar Malam Brawl — staged screenshot states.
// One job: read ?shot= from the URL and freeze the engine into a readable
// pose for the screenshots. The game itself never depends on this file for
// play; it only stages what the maker photographs.
//
//   ?shot=start   title screen, both fighters posed
//   ?shot=play    mid-fight: Rina's kick connecting, spark in the air
//   ?shot=ko      K.O. banner, Budi down, Rina victorious
//   ?shot=special Budi's KRUPUK BADAI special against Rina's block

import { createEngine, stageFight } from './engine.js';
import { Phase } from './engine.js';

export function applyShot(engine, params) {
  const shot = params.get('shot');
  if (!shot) return engine;
  if (shot === 'start') {
    engine.phase = Phase.TITLE;
    engine.phaseFrame = 0;
    engine.staged = true;
    return engine;
  }
  if (shot === 'play') {
    stageFight(engine, { pose: 'play', round: 2, timer: 47, hpA: 62, hpB: 71, meterA: 58, meterB: 84, winsA: 1, winsB: 0 });
  } else if (shot === 'ko') {
    stageFight(engine, { pose: 'ko', round: 2, timer: 31, hpA: 78, hpB: 0, meterA: 100, meterB: 41, winsA: 1, winsB: 0 });
  } else if (shot === 'special') {
    stageFight(engine, { pose: 'special', round: 3, timer: 52, hpA: 44, hpB: 38, meterA: 33, meterB: 100, winsA: 1, winsB: 1 });
  } else {
    return engine;
  }
  // Frozen: the frame the screenshot catches is the staged pose, every time.
  engine.staged = true;
  return engine;
}

export function newStagedEngine(params) {
  const engine = createEngine();
  return applyShot(engine, params);
}
