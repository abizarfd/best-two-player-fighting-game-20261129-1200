// Pasar Malam Brawl — fighter.
// One job: one fighter's body, state machine and hitboxes. The engine owns
// the match (rounds, timer, hitstop); this file owns a single body.

import { GROUND_Y, GRAVITY, WALK_SPEED, DASH_SPEED, DASH_FRAMES, MAX_HEALTH, MAX_METER, moveOf, FIGHTERS } from './config.js';

export const FighterState = {
  IDLE: 'idle', WALK: 'walk', JUMP: 'jump', ATTACK: 'attack',
  BLOCK: 'block', HIT: 'hit', BLOCKSTUN: 'blockstun', KO: 'ko', WIN: 'win',
};

export function createFighter(fighterId, x, facingRight) {
  const def = FIGHTERS[fighterId];
  return {
    id: fighterId,
    def,
    x, y: GROUND_Y,
    vx: 0, vy: 0,
    facingRight,
    health: MAX_HEALTH,
    meter: 0,
    state: FighterState.IDLE,
    stateFrame: 0, // frames spent in the current state
    move: null, // active move name while attacking
    moveFrame: 0,
    hasHit: false, // this swing already connected once
    roundsWon: 0,
    dashFrames: 0,
    dashDir: 0,
    walkPhase: 0,
    // pose hints the renderer reads (0..1 amounts)
    pose: { lean: 0, armOut: 0, legOut: 0, crouch: 0 },
  };
}

export function bodyBox(f) {
  const w = f.def.width;
  const h = f.state === FighterState.KO ? 34 : f.def.height;
  return { x: f.x - w / 2, y: f.y - h, w, h };
}

// The striking limb's box, only while a move is in its active frames.
export function attackBox(f) {
  if (f.state !== FighterState.ATTACK || !f.move) return null;
  const mv = moveOf(f.id, f.move);
  if (f.moveFrame < mv.startup || f.moveFrame >= mv.startup + mv.active) return null;
  const dir = f.facingRight ? 1 : -1;
  const reach = mv.reach;
  const isKick = f.move === 'kick' || f.move === 'heavy';
  const boxH = isKick ? 26 : 22;
  const boxY = f.y - (isKick ? 96 : 128);
  const x0 = f.facingRight ? f.x + f.def.width / 2 - 6 : f.x - f.def.width / 2 + 6 - reach;
  return { x: x0, y: boxY, w: reach, h: boxH };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function isBlocking(f) {
  return f.state === FighterState.BLOCK || f.state === FighterState.BLOCKSTUN;
}

export function isVulnerable(f) {
  return f.state !== FighterState.KO && f.state !== FighterState.WIN;
}

export function startMove(f, moveName) {
  f.state = FighterState.ATTACK;
  f.stateFrame = 0;
  f.move = moveName;
  f.moveFrame = 0;
  f.hasHit = false;
  f.vx = 0;
}

function startHit(f, mv, blocked) {
  if (blocked) {
    f.state = FighterState.BLOCKSTUN;
    f.stateFrame = 0;
    f.move = null;
    f.blockstunLeft = mv.blockstun;
  } else {
    f.state = FighterState.HIT;
    f.stateFrame = 0;
    f.move = null;
    f.hitstunLeft = mv.hitstun;
    f.vx = (f.facingRight ? -1 : 1) * mv.knockback * 0.6;
  }
}

// Resolve one attacker's active hitbox against one defender.
// Returns 'hit' | 'blocked' | null. Mutates both fighters.
export function resolveHit(attacker, defender) {
  const box = attackBox(attacker);
  if (!box || attacker.hasHit || !isVulnerable(defender)) return null;
  if (!boxesOverlap(box, bodyBox(defender))) return null;
  const mv = moveOf(attacker.id, attacker.move);
  attacker.hasHit = true;
  const blocked = isBlocking(defender) && defender.facingRight !== attacker.facingRight;
  const raw = Math.round(mv.damage * attacker.def.damageMul);
  if (blocked) {
    defender.health = Math.max(0, defender.health - 1); // chip damage
    defender.meter = Math.min(MAX_METER, defender.meter + 4);
    startHit(defender, mv, true);
    return 'blocked';
  }
  defender.health = Math.max(0, defender.health - raw);
  defender.meter = Math.min(MAX_METER, defender.meter + 5);
  attacker.meter = Math.min(MAX_METER, attacker.meter + mv.meter);
  startHit(defender, mv, false);
  if (defender.health <= 0) {
    defender.state = FighterState.KO;
    defender.stateFrame = 0;
    defender.move = null;
    defender.vy = -9;
  }
  return 'hit';
}

export function resetForRound(f, x, facingRight) {
  f.x = x;
  f.y = GROUND_Y;
  f.vx = 0; f.vy = 0;
  f.facingRight = facingRight;
  f.health = MAX_HEALTH;
  f.meter = 0;
  f.state = FighterState.IDLE;
  f.stateFrame = 0;
  f.move = null;
  f.hasHit = false;
  f.dashFrames = 0;
}

// One simulation step for a single fighter. `input` is that player's intent,
// `foe` the other fighter (for facing), `canAct` false during intros/KO.
export function stepFighter(f, input, foe, canAct) {
  f.stateFrame++;
  if (f.move) f.moveFrame++;

  // Facing always tracks the foe while standing.
  if (f.state !== FighterState.KO && f.state !== FighterState.WIN) {
    f.facingRight = foe.x >= f.x;
  }

  switch (f.state) {
    case FighterState.KO:
    case FighterState.WIN:
      break;
    case FighterState.HIT: {
      if (f.stateFrame >= (f.hitstunLeft || 12)) {
        f.state = FighterState.IDLE; f.stateFrame = 0;
      }
      break;
    }
    case FighterState.BLOCKSTUN: {
      if (f.stateFrame >= (f.blockstunLeft || 8)) {
        f.state = FighterState.IDLE; f.stateFrame = 0;
      }
      break;
    }
    case FighterState.ATTACK: {
      const mv = moveOf(f.id, f.move);
      const total = mv.startup + mv.active + mv.recovery;
      // A heavy lunges a little; a special lunges a lot.
      if (f.move === 'heavy' && f.moveFrame < mv.startup) f.vx = (f.facingRight ? 1 : -1) * 1.6;
      else if (f.move === 'special' && f.moveFrame < mv.startup) f.vx = (f.facingRight ? 1 : -1) * 4.2;
      else f.vx = 0;
      if (f.moveFrame >= total) {
        f.state = FighterState.IDLE; f.stateFrame = 0; f.move = null;
      }
      break;
    }
    default: {
      // Idle / walk / jump / block: read the player's intent.
      if (!canAct) { f.vx = 0; break; }
      const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (input.block && f.y >= GROUND_Y) {
        f.state = FighterState.BLOCK; f.stateFrame = 0; f.vx = 0;
        break;
      }
      if (f.state === FighterState.BLOCK && !input.block) {
        f.state = FighterState.IDLE; f.stateFrame = 0;
      }
      // Double-tap a direction to dash (handled by the engine's tap memory).
      if (f.dashFrames > 0) {
        f.dashFrames--;
        f.vx = f.dashDir * DASH_SPEED;
        f.state = FighterState.WALK; f.stateFrame = 0;
      } else if (dir !== 0 && f.y >= GROUND_Y) {
        f.vx = dir * f.def.walkSpeed;
        f.state = FighterState.WALK;
        f.walkPhase += 0.35;
      } else if (f.y >= GROUND_Y) {
        f.vx = 0;
        if (f.state !== FighterState.BLOCK) f.state = FighterState.IDLE;
      }
      if (input.jump && f.y >= GROUND_Y && f.state !== FighterState.BLOCK) {
        f.vy = f.def.jumpVelocity;
        f.state = FighterState.JUMP; f.stateFrame = 0;
      }
      if (input.pressed.jab) startMove(f, 'jab');
      else if (input.pressed.kick) startMove(f, 'kick');
      else if (input.pressed.heavy) startMove(f, 'heavy');
      else if (input.pressed.special && f.meter >= MAX_METER) {
        f.meter = 0;
        startMove(f, 'special');
      }
      break;
    }
  }

  // Physics: gravity + ground + arena walls.
  f.x += f.vx;
  f.y += f.vy;
  if (f.y < GROUND_Y) f.vy += GRAVITY;
  else { f.y = GROUND_Y; f.vy = 0; if (f.state === FighterState.JUMP) { f.state = FighterState.IDLE; f.stateFrame = 0; } }
  const half = f.def.width / 2;
  f.x = Math.max(70 + half, Math.min(1280 - 70 - half, f.x));

  // Pose hints for the renderer, eased toward the current state's target.
  const target = poseTarget(f);
  for (const k of Object.keys(f.pose)) f.pose[k] += (target[k] - f.pose[k]) * 0.35;
}

function poseTarget(f) {
  const p = { lean: 0, armOut: 0, legOut: 0, crouch: 0 };
  switch (f.state) {
    case FighterState.WALK: p.legOut = 0.5; p.lean = 0.15; break;
    case FighterState.JUMP: p.legOut = 0.7; p.crouch = 0.4; break;
    case FighterState.BLOCK:
    case FighterState.BLOCKSTUN: p.crouch = 0.55; p.armOut = 0.35; p.lean = -0.2; break;
    case FighterState.HIT: p.lean = -0.7; p.armOut = 0.4; break;
    case FighterState.KO: p.lean = -1; p.crouch = 1; break;
    case FighterState.WIN: p.armOut = 0.9; p.lean = 0.2; break;
    case FighterState.ATTACK: {
      const mv = f.move ? moveOf(f.id, f.move) : null;
      if (mv && f.moveFrame >= mv.startup && f.moveFrame < mv.startup + mv.active) {
        p.armOut = f.move === 'kick' || f.move === 'heavy' ? 0.4 : 1;
        p.legOut = f.move === 'kick' ? 1 : f.move === 'heavy' ? 0.7 : 0;
        p.lean = 0.45;
      } else if (mv && f.moveFrame < mv.startup) {
        p.lean = -0.3; p.armOut = 0.15; // wind-up
      } else {
        p.lean = 0.2; p.armOut = 0.3; // recovery
      }
      break;
    }
    default: break;
  }
  // Idle bob lives in the renderer, not the pose.
  return p;
}
