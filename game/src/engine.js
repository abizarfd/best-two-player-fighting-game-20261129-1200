// Pasar Malam Brawl — engine.
// One job: the match. Rounds, timer, hitstop, particles, screen shake and
// the phase machine (title -> intro -> fight -> round end -> match end).
// Fighters own their bodies; the renderer owns the pixels.

import {
  CANVAS_W, GROUND_Y, ROUND_TIME, ROUNDS_TO_WIN, MAX_HEALTH, MAX_METER,
  HITSTOP_LIGHT, HITSTOP_HEAVY, STAGE,
} from './config.js';
import { createFighter, stepFighter, resolveHit, resetForRound, FighterState, bodyBox } from './fighter.js';
import { sfx } from './audio.js';

export const Phase = {
  TITLE: 'title', INTRO: 'intro', FIGHT: 'fight',
  ROUND_END: 'roundEnd', MATCH_END: 'matchEnd',
};

const P1_START_X = 420;
const P2_START_X = 860;

export function createEngine() {
  return {
    phase: Phase.TITLE,
    phaseFrame: 0,
    round: 1,
    timerFrames: ROUND_TIME * 60,
    timerSeconds: ROUND_TIME,
    fighters: [
      createFighter('rina', P1_START_X, true),
      createFighter('budi', P2_START_X, false),
    ],
    hitstop: 0,
    shake: 0,
    particles: [], // {x,y,vx,vy,life,maxLife,color,size}
    banner: null, // {text, sub, frames}
    roundWinner: -1,
    matchWinner: -1,
    frame: 0,
    // double-tap memory for dashes, per player per direction
    lastTap: [{ left: -99, right: -99 }, { left: -99, right: -99 }],
    prevHeld: [{ left: false, right: false }, { left: false, right: false }],
  };
}

function spawnSparks(e, x, y, color, n, power) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.6;
    const speed = (2 + Math.random() * power) * (power > 6 ? 1.6 : 1);
    e.particles.push({
      x, y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 1.5,
      life: 14 + Math.floor(Math.random() * 10), maxLife: 24,
      color, size: 3 + Math.random() * 5,
    });
  }
}

function spawnRing(e, x, y, color) {
  e.particles.push({ x, y, vx: 0, vy: 0, life: 18, maxLife: 18, color, size: 10, ring: true });
}

function showBanner(e, text, sub, frames) {
  e.banner = { text, sub: sub || '', frames, maxFrames: frames };
}

function startRound(e) {
  const [a, b] = e.fighters;
  resetForRound(a, P1_START_X, true);
  resetForRound(b, P2_START_X, false);
  e.timerFrames = ROUND_TIME * 60;
  e.timerSeconds = ROUND_TIME;
  e.hitstop = 0;
  e.shake = 0;
  e.particles = [];
  e.roundWinner = -1;
  e.phase = Phase.INTRO;
  e.phaseFrame = 0;
  showBanner(e, `ROUND ${e.round}`, `${a.def.name}  vs  ${b.def.name}`, 70);
}

function endRound(e, winnerIdx, reason) {
  const [a, b] = e.fighters;
  const winner = e.fighters[winnerIdx];
  const loser = e.fighters[1 - winnerIdx];
  winner.roundsWon++;
  winner.state = FighterState.WIN;
  winner.stateFrame = 0;
  winner.move = null;
  e.roundWinner = winnerIdx;
  e.phase = Phase.ROUND_END;
  e.phaseFrame = 0;
  if (reason === 'ko') {
    showBanner(e, 'K.O.!', `${winner.def.name} TAKES ROUND ${e.round}`, 130);
    sfx.ko();
    e.shake = 14;
    spawnSparks(e, loser.x, loser.y - 90, '#ffd166', 26, 9);
  } else {
    showBanner(e, 'TIME!', `${winner.def.name} WINS ON HEALTH — ROUND ${e.round}`, 130);
    sfx.round();
  }
  if (winner.roundsWon >= ROUNDS_TO_WIN) {
    e.matchWinner = winnerIdx;
    e.phase = Phase.MATCH_END;
    e.phaseFrame = 0;
    showBanner(e, `${winner.def.name} WINS!`, `${winner.def.title} — CHAMPION OF ${STAGE.name.toUpperCase()}`, 9999);
    sfx.win();
    spawnSparks(e, winner.x, winner.y - 120, winner.def.specialColor, 40, 10);
  }
}

function stepParticles(e) {
  for (const p of e.particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.25; p.life--;
    if (p.ring) p.size += 6;
  }
  e.particles = e.particles.filter((p) => p.life > 0);
}

// Detect a fresh double-tap on a direction and arm a dash.
function updateDash(e, input, i) {
  const f = e.fighters[i];
  const held = input.players[i];
  const prev = e.prevHeld[i];
  for (const dir of ['left', 'right']) {
    if (held[dir] && !prev[dir]) {
      if (e.frame - e.lastTap[i][dir] <= 14 && f.y >= GROUND_Y && f.state !== FighterState.ATTACK) {
        f.dashFrames = 10;
        f.dashDir = dir === 'left' ? -1 : 1;
        sfx.dash();
      }
      e.lastTap[i][dir] = e.frame;
    }
    prev[dir] = held[dir];
  }
}

export function stepEngine(e, input) {
  // Staged screenshot states are frozen: the photographed frame is the pose.
  if (e.staged) return;
  e.frame++;
  if (e.banner) {
    e.banner.frames--;
    if (e.banner.frames <= 0) e.banner = null;
  }
  if (e.shake > 0) e.shake *= 0.88;
  stepParticles(e);

  switch (e.phase) {
    case Phase.TITLE: {
      // Idle attract mode: fighters breathe, lanterns sway (renderer).
      e.fighters[0].state = FighterState.IDLE;
      e.fighters[1].state = FighterState.IDLE;
      if (input.startPressed || input.click) {
        e.round = 1;
        e.fighters[0].roundsWon = 0;
        e.fighters[1].roundsWon = 0;
        e.matchWinner = -1;
        startRound(e);
        sfx.round();
      }
      break;
    }
    case Phase.INTRO: {
      if (e.phaseFrame === 40) showBanner(e, 'FIGHT!', '', 40);
      if (e.phaseFrame >= 82) {
        e.phase = Phase.FIGHT;
        e.phaseFrame = 0;
        e.banner = null;
      }
      break;
    }
    case Phase.FIGHT: {
      // Hitstop freezes both bodies but not particles or the banner.
      if (e.hitstop > 0) { e.hitstop--; break; }
      e.timerFrames--;
      e.timerSeconds = Math.max(0, Math.ceil(e.timerFrames / 60));
      const [a, b] = e.fighters;
      updateDash(e, input, 0);
      updateDash(e, input, 1);
      stepFighter(a, input.players[0], b, true);
      stepFighter(b, input.players[1], a, true);
      // Push bodies apart when they overlap.
      const boxA = bodyBox(a);
      const boxB = bodyBox(b);
      const overlap = Math.min(boxA.x + boxA.w, boxB.x + boxB.w) - Math.max(boxA.x, boxB.x);
      if (overlap > 0 && a.y >= GROUND_Y && b.y >= GROUND_Y) {
        const push = overlap / 2 + 0.5;
        const dir = a.x <= b.x ? -1 : 1;
        a.x += dir * push;
        b.x -= dir * push;
      }
      // Resolve hits both ways, then consume this frame's presses.
      for (const [atk, def] of [[a, b], [b, a]]) {
        const result = resolveHit(atk, def);
        if (result === 'hit') {
          const mv = atk.move;
          const heavy = mv === 'heavy' || mv === 'special';
          e.hitstop = heavy ? HITSTOP_HEAVY : HITSTOP_LIGHT;
          if (heavy) e.shake = Math.max(e.shake, 7);
          const sparkX = def.x + (atk.facingRight ? -def.def.width / 2 : def.def.width / 2);
          const color = mv === 'special' ? atk.def.specialColor : '#ffe66d';
          spawnSparks(e, sparkX, def.y - 110, color, heavy ? 18 : 10, heavy ? 8 : 5);
          if (mv === 'special') spawnRing(e, sparkX, def.y - 110, atk.def.specialColor);
          if (mv === 'special') sfx.special();
          else if (mv === 'heavy') sfx.heavy();
          else if (mv === 'kick') sfx.kick();
          else sfx.jab();
          if (def.health <= 0) { endRound(e, atk === a ? 0 : 1, 'ko'); break; }
        } else if (result === 'blocked') {
          e.hitstop = 3;
          const sparkX = def.x + (atk.facingRight ? -def.def.width / 2 : def.def.width / 2);
          spawnSparks(e, sparkX, def.y - 110, '#8ecae6', 6, 4);
          sfx.block();
        }
      }
      if (e.phase === Phase.FIGHT && e.timerFrames <= 0) {
        const [x, y] = e.fighters;
        if (x.health === y.health) {
          // Dead heat: replay the round, nobody scores.
          showBanner(e, 'DRAW!', 'ROUND REPLAYED', 90);
          e.phase = Phase.ROUND_END;
          e.phaseFrame = 0;
          e.roundWinner = -1;
        } else {
          endRound(e, x.health > y.health ? 0 : 1, 'time');
        }
      }
      break;
    }
    case Phase.ROUND_END: {
      if (e.phaseFrame >= 150) {
        if (e.roundWinner === -1) {
          startRound(e); // draw replay
        } else if (e.matchWinner >= 0) {
          e.phase = Phase.MATCH_END;
          e.phaseFrame = 0;
        } else {
          e.round++;
          startRound(e);
        }
      }
      break;
    }
    case Phase.MATCH_END: {
      if (input.restartPressed || input.startPressed) {
        e.round = 1;
        e.fighters[0].roundsWon = 0;
        e.fighters[1].roundsWon = 0;
        e.matchWinner = -1;
        startRound(e);
      }
      break;
    }
  }

  if (e.phase !== Phase.FIGHT) e.phaseFrame++;
  else e.phaseFrame = 0;
  input.consumePresses();
}

// ---- staged states for screenshots (see shots.js) -------------------------
// The engine can be frozen into a readable mid-fight pose: both fighters
// visible, health bars part-drained, a spark in the air. Used by ?shot=.
export function stageFight(e, opts) {
  const [a, b] = e.fighters;
  e.phase = Phase.FIGHT;
  e.phaseFrame = 0;
  e.round = opts.round || 2;
  e.timerSeconds = opts.timer ?? 47;
  e.timerFrames = e.timerSeconds * 60;
  a.health = opts.hpA ?? 62;
  b.health = opts.hpB ?? 71;
  a.meter = opts.meterA ?? 58;
  b.meter = opts.meterB ?? 84;
  a.roundsWon = opts.winsA ?? 1;
  b.roundsWon = opts.winsB ?? 0;
  a.x = opts.xA ?? 520; a.y = GROUND_Y;
  b.x = opts.xB ?? 700; b.y = GROUND_Y;
  a.facingRight = true; b.facingRight = false;
  if (opts.pose === 'ko') {
    b.health = 0;
    b.state = FighterState.KO; b.stateFrame = 30;
    a.state = FighterState.WIN; a.stateFrame = 20;
    e.phase = Phase.ROUND_END; e.phaseFrame = 40;
    e.roundWinner = 0;
    showBanner(e, 'K.O.!', 'RINA TAKES ROUND 2', 9999);
    spawnSparks(e, b.x, b.y - 60, '#ffd166', 20, 8);
  } else if (opts.pose === 'special') {
    b.meter = MAX_METER;
    b.state = FighterState.ATTACK; b.move = 'special'; b.moveFrame = 12; b.stateFrame = 12;
    a.state = FighterState.BLOCK; a.stateFrame = 10;
    spawnSparks(e, a.x + 40, a.y - 110, b.def.specialColor, 22, 9);
    spawnRing(e, a.x + 40, a.y - 110, b.def.specialColor);
    showBanner(e, 'KRUPUK BADAI!', 'BUDI UNLEASHES HIS SPECIAL', 9999);
  } else {
    // Mid-swing: Rina's kick is connecting, Budi is reeling.
    a.state = FighterState.ATTACK; a.move = 'kick'; a.moveFrame = 9; a.stateFrame = 9;
    b.state = FighterState.HIT; b.stateFrame = 4; b.hitstunLeft = 15;
    spawnSparks(e, b.x - 40, b.y - 110, '#ffe66d', 14, 6);
  }
  return e;
}
