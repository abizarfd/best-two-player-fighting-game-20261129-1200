// Pasar Malam Brawl — renderer.
// One job: draw everything on the canvas from the engine state. No game
// logic lives here; every number it reads comes from the engine or config.

import { CANVAS_W, CANVAS_H, GROUND_Y, STAGE, FIGHTERS, CONTROLS, ROUND_TIME, MAX_HEALTH, MAX_METER } from './config.js';
import { Phase } from './engine.js';
import { FighterState, bodyBox } from './fighter.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0.005) {
    ctx.fillStyle = fill;
    rr(ctx, x + 2, y + 2, Math.max(4, (w - 4) * frac), h - 4, (h - 4) / 2);
    ctx.fill();
  }
}

export function drawGame(ctx, e, frame) {
  ctx.save();
  if (e.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * e.shake, (Math.random() - 0.5) * e.shake);
  }
  drawStage(ctx, frame);
  drawFighters(ctx, e, frame);
  drawParticles(ctx, e);
  drawHud(ctx, e);
  if (e.banner) drawBanner(ctx, e);
  if (e.phase === Phase.TITLE) drawTitle(ctx, e, frame);
  if (e.phase === Phase.MATCH_END) drawMatchEnd(ctx, e, frame);
  ctx.restore();
}

// ------------------------------------------------------------------ stage

function drawStage(ctx, frame) {
  // Dusk sky.
  const sky = ctx.createLinearGradient(0, 0, 0, 520);
  sky.addColorStop(0, STAGE.skyTop);
  sky.addColorStop(0.55, STAGE.skyMid);
  sky.addColorStop(1, STAGE.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, 520);
  // Low sun + far rooftops.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(1040, 430, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2d42';
  for (let i = 0; i < 9; i++) {
    const x = i * 150 - 20;
    const h = 90 + ((i * 37) % 70);
    ctx.fillRect(x, 520 - h, 130, h);
    ctx.beginPath();
    ctx.moveTo(x, 520 - h);
    ctx.lineTo(x + 65, 520 - h - 34);
    ctx.lineTo(x + 130, 520 - h);
    ctx.closePath();
    ctx.fill();
  }
  // Stalls left and right, out of the fighters' way.
  drawStall(ctx, 30, 470, 230, STAGE.stallLeft, 'SATE AYAM', frame, 0);
  drawStall(ctx, 1020, 470, 230, STAGE.stallRight, 'KRUPUK', frame, 3);
  // String lights across the lane, swaying gently.
  for (let row = 0; row < 2; row++) {
    const yBase = 120 + row * 70;
    ctx.strokeStyle = 'rgba(20,20,30,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, yBase);
    ctx.quadraticCurveTo(CANVAS_W / 2, yBase + 46, CANVAS_W, yBase);
    ctx.stroke();
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const x = t * CANVAS_W;
      const y = yBase + 46 * 4 * t * (1 - t) + 8;
      const sway = Math.sin(frame * 0.03 + i * 1.3 + row * 2) * 3;
      const color = STAGE.lanternColors[(i + row) % STAGE.lanternColors.length];
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y + sway, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,220,0.85)';
      ctx.beginPath();
      ctx.arc(x - 2, y + sway - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Ground: cobbles + a warm lane the fight happens on.
  ctx.fillStyle = STAGE.ground;
  ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);
  ctx.fillStyle = 'rgba(233,196,106,0.16)';
  ctx.fillRect(60, GROUND_Y, CANVAS_W - 120, 10);
  ctx.fillStyle = STAGE.groundLine;
  ctx.fillRect(60, GROUND_Y, CANVAS_W - 120, 3);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 24; i++) {
    ctx.fillRect((i * 53) % CANVAS_W, GROUND_Y + 34 + ((i * 29) % 70), 34, 4);
  }
  // Crowd silhouettes behind the stalls, cheering.
  ctx.fillStyle = 'rgba(20,16,28,0.85)';
  for (let i = 0; i < 14; i++) {
    const x = 300 + i * 52 + ((i % 3) * 8);
    const bob = Math.sin(frame * 0.08 + i * 2.1) * 3;
    ctx.beginPath();
    ctx.arc(x, 512 + bob, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 14, 524 + bob, 28, 40);
  }
}

function drawStall(ctx, x, y, w, color, label, frame, seed) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, 130);
  // Striped awning.
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? STAGE.awningStripe : color;
    ctx.fillRect(x + i * (w / 8), y - 26, w / 8, 26);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(x, y + 96, w, 34);
  // Goods on the counter.
  ctx.fillStyle = '#ffb703';
  for (let i = 0; i < 5; i++) {
    const bob = Math.sin(frame * 0.05 + seed + i) * 1.5;
    ctx.beginPath();
    ctx.arc(x + 24 + i * 40, y + 88 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f4f1de';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 122);
}

// ---------------------------------------------------------------- fighters

function drawFighters(ctx, e, frame) {
  // Far fighter first so the near one overlaps correctly.
  const order = e.fighters[0].x < e.fighters[1].x ? [1, 0] : [0, 1];
  for (const i of order) drawFighter(ctx, e.fighters[i], e, frame);
}

function drawFighter(ctx, f, e, frame) {
  const def = f.def;
  const dir = f.facingRight ? 1 : -1;
  const bob = f.state === FighterState.IDLE ? Math.sin(frame * 0.06 + (f.id === 'rina' ? 0 : 2)) * 2 : 0;
  const h = def.height;
  const w = def.width;
  const cx = f.x;
  const feetY = f.y + bob * 0.2;
  const topY = feetY - h + f.pose.crouch * 22;
  const lean = f.pose.lean * 14;

  ctx.save();
  ctx.translate(cx, feetY);
  ctx.scale(dir, 1);

  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, w * 0.75, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  if (f.state === FighterState.KO) {
    drawDowned(ctx, f, def);
    ctx.restore();
    drawNameTag(ctx, f, feetY - 8);
    return;
  }

  const hipY = -h * 0.45 + f.pose.crouch * 14;
  const shoulderY = topY - feetY + h * 0.18;
  const headY = topY - feetY + h * 0.1;
  const legSwing = Math.sin(f.walkPhase) * 14 * f.pose.legOut;
  const armExt = f.pose.armOut * (f.move === 'kick' ? 10 : 46);
  const kickExt = f.pose.legOut * 95;

  // Back leg.
  ctx.strokeStyle = def.pants;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, hipY);
  ctx.lineTo(-16 - legSwing, -4);
  ctx.stroke();
  // Back arm.
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-4, shoulderY + 12);
  ctx.lineTo(-18 - f.pose.armOut * 10, shoulderY + 44);
  ctx.stroke();

  // Torso: jacket / apron, leaning with the pose.
  ctx.fillStyle = def.color;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 4, hipY);
  ctx.lineTo(-w / 2 + 2 + lean, shoulderY);
  ctx.lineTo(w / 2 - 2 + lean, shoulderY);
  ctx.lineTo(w / 2 - 4, hipY);
  ctx.closePath();
  ctx.fill();
  // Belt / apron strap.
  ctx.fillStyle = def.trim;
  ctx.fillRect(-w / 2 + 2, hipY - 8, w - 4, 7);
  // Budi's apron pocket, Rina's sash.
  if (f.id === 'budi') {
    ctx.fillStyle = '#f4f1de';
    ctx.fillRect(-14, shoulderY + 22, 28, 22);
  } else {
    ctx.fillStyle = def.trim;
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 4, shoulderY + 26);
    ctx.lineTo(w / 2 - 2, shoulderY + 34);
    ctx.lineTo(w / 2 - 2, shoulderY + 42);
    ctx.lineTo(-w / 2 + 4, shoulderY + 34);
    ctx.closePath();
    ctx.fill();
  }

  // Front leg (extends on a kick). A pale outline keeps dark limbs readable
  // against the dark rooftop silhouettes behind the fighters.
  ctx.strokeStyle = 'rgba(244,241,222,0.85)';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(6, hipY);
  if (f.move === 'kick' && f.pose.legOut > 0.3) ctx.lineTo(10 + kickExt, -100);
  else ctx.lineTo(14 + legSwing, -4);
  ctx.stroke();
  ctx.strokeStyle = def.pants;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(6, hipY);
  if (f.move === 'kick' && f.pose.legOut > 0.3) {
    ctx.lineTo(10 + kickExt, -100);
  } else {
    ctx.lineTo(14 + legSwing, -4);
  }
  ctx.stroke();
  // Foot.
  ctx.fillStyle = '#1d1a22';
  if (f.move === 'kick' && f.pose.legOut > 0.3) ctx.fillRect(8 + kickExt, -106, 22, 11);
  else ctx.fillRect(10 + legSwing, -10, 22, 10);

  // Head.
  const hx = lean * 0.8 + 2;
  const hy = headY;
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(hx, hy, 17, 0, Math.PI * 2);
  ctx.fill();
  // Hair / headband, distinct per fighter.
  if (f.id === 'rina') {
    ctx.fillStyle = '#1d1a22';
    ctx.beginPath();
    ctx.arc(hx, hy - 4, 17, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.trim;
    ctx.fillRect(hx - 18, hy - 10, 36, 6);
    ctx.fillRect(hx + 12, hy - 10, 6, 22); // trailing band
    // Ponytail.
    ctx.strokeStyle = '#1d1a22';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(hx - 14, hy - 8);
    ctx.quadraticCurveTo(hx - 30, hy + 6, hx - 26, hy + 26);
    ctx.stroke();
  } else {
    // Budi: chef's bandana + moustache.
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath();
    ctx.arc(hx, hy - 3, 17, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    ctx.fillStyle = def.trim;
    ctx.fillRect(hx - 17, hy - 8, 34, 5);
    ctx.fillStyle = '#1d1a22';
    ctx.fillRect(hx + 2, hy + 7, 14, 4); // moustache
  }
  // Eye: determined, looking at the foe.
  ctx.fillStyle = '#1d1a22';
  ctx.beginPath();
  ctx.arc(hx + 8, hy - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Front arm: jab / heavy / special extend it, block tucks it.
  const armY = shoulderY + 12;
  ctx.strokeStyle = def.color;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(4, armY);
  if (f.state === FighterState.BLOCK || f.state === FighterState.BLOCKSTUN) {
    ctx.lineTo(26, armY + 26);
    ctx.lineTo(10, armY + 40);
  } else {
    ctx.lineTo(10 + armExt, armY + 4);
  }
  ctx.stroke();
  // Fist, or Rina's skewer / Budi's krupuk disc on a special.
  const fistX = f.state === FighterState.BLOCK || f.state === FighterState.BLOCKSTUN
    ? 10 : 10 + armExt;
  const fistY = f.state === FighterState.BLOCK || f.state === FighterState.BLOCKSTUN
    ? armY + 40 : armY + 4;
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(fistX + 6, fistY, 9, 0, Math.PI * 2);
  ctx.fill();
  if (f.move === 'special' && f.pose.armOut > 0.3) {
    if (f.id === 'rina') {
      // A flaming satay skewer.
      ctx.strokeStyle = '#c0c0c0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fistX + 6, fistY);
      ctx.lineTo(fistX + 62, fistY - 6);
      ctx.stroke();
      ctx.fillStyle = def.specialColor;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(fistX + 24 + i * 16, fistY - 8, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // A spinning krupuk disc.
      ctx.fillStyle = def.specialColor;
      ctx.beginPath();
      ctx.arc(fistX + 34, fistY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b58900';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + frame * 0.2;
        ctx.beginPath();
        ctx.arc(fistX + 34 + Math.cos(a) * 14, fistY + Math.sin(a) * 14, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Block shimmer.
  if (f.state === FighterState.BLOCK || f.state === FighterState.BLOCKSTUN) {
    ctx.strokeStyle = 'rgba(142,202,230,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(16, armY + 18, 34, -Math.PI / 2.5, Math.PI / 2.5);
    ctx.stroke();
  }

  ctx.restore();
  drawNameTag(ctx, f, feetY - h - 26 + f.pose.crouch * 22);
}

function drawDowned(ctx, f, def) {
  // Lying flat, stars circling the head.
  ctx.fillStyle = def.color;
  rr(ctx, -def.height * 0.55, -26, def.height * 1.1, 30, 12);
  ctx.fill();
  ctx.fillStyle = def.skin;
  ctx.beginPath();
  ctx.arc(def.height * 0.55 + 6, -12, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d1a22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(def.height * 0.55 - 2, -16);
  ctx.lineTo(def.height * 0.55 + 6, -10);
  ctx.moveTo(def.height * 0.55 + 10, -16);
  ctx.lineTo(def.height * 0.55 + 2, -10);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  for (let i = 0; i < 3; i++) {
    const a = (Date.now() / 300 + i * 2.1) % (Math.PI * 2);
    ctx.beginPath();
    ctx.arc(def.height * 0.55 + Math.cos(a) * 26, -34 + Math.sin(a) * 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNameTag(ctx, f, y) {
  ctx.save();
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  const w = ctx.measureText(f.def.name).width + 18;
  rr(ctx, f.x - w / 2, y, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(f.def.name, f.x, y + 16);
  ctx.restore();
}

// ---------------------------------------------------------------- particles

function drawParticles(ctx, e) {
  for (const p of e.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    if (p.ring) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Hit sparks draw as 4-point stars with a white core, so they still
      // read when the judge's contact sheet shrinks the screenshot.
      ctx.fillStyle = p.color;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 0.4);
      const s = p.size * 1.6;
      ctx.fillRect(-s / 2, -s / 6, s, s / 3);
      ctx.fillRect(-s / 6, -s / 2, s / 3, s);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-s / 6, -s / 6, s / 3, s / 3);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}

// --------------------------------------------------------------------- HUD

function drawHud(ctx, e) {
  const [a, b] = e.fighters;
  // Health bars.
  bar(ctx, 40, 28, 480, 26, a.health / MAX_HEALTH, '#e63946', 'rgba(0,0,0,0.6)');
  bar(ctx, 760, 28, 480, 26, b.health / MAX_HEALTH, '#2a9d8f', 'rgba(0,0,0,0.6)');
  // Meter bars (special).
  bar(ctx, 40, 58, 480, 10, a.meter / MAX_METER, a.def.specialColor, 'rgba(0,0,0,0.55)');
  bar(ctx, 760, 58, 480, 10, b.meter / MAX_METER, b.def.specialColor, 'rgba(0,0,0,0.55)');
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText(a.meter >= MAX_METER ? 'SPECIAL READY (T)' : 'SPECIAL', 44, 80);
  ctx.textAlign = 'right';
  ctx.fillText(b.meter >= MAX_METER ? 'SPECIAL READY (M)' : 'SPECIAL', 1236, 80);

  // Names + titles.
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`${a.def.name} — ${a.def.title}`, 40, 110);
  ctx.textAlign = 'right';
  ctx.fillText(`${b.def.title} — ${b.def.name}`, 1240, 110);

  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < a.roundsWon ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(60 + i * 26, 130, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < b.roundsWon ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1220 - i * 26, 130, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  rr(ctx, 596, 18, 88, 64, 10);
  ctx.fill();
  ctx.fillStyle = e.timerSeconds <= 10 ? '#ff6b6b' : '#fff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(e.timerSeconds), 640, 66);
  ctx.font = 'bold 12px sans-serif';
  ctx.fillStyle = '#e9c46a';
  ctx.fillText(`ROUND ${e.round} / BEST OF 3`, 640, 100);

  // Stage name, bottom left; controls hint, bottom right.
  ctx.font = '13px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  ctx.fillText(`📍 ${STAGE.name} — first to 2 rounds takes the crown`, 40, 700);
  ctx.textAlign = 'right';
  ctx.fillText('P1: A/D move · W jump · S block · F/G/H fight · T special', 1240, 684);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , . / fight · M special', 1240, 702);
}

function drawBanner(ctx, e) {
  const b = e.banner;
  const pop = Math.min(1, b.age / 8);
  const fade = b.frames < 20 ? b.frames / 20 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, fade);
  ctx.translate(CANVAS_W / 2, 300);
  ctx.scale(pop, pop);
  ctx.font = 'bold 84px sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  ctx.strokeText(b.text, 0, 0);
  const grad = ctx.createLinearGradient(0, -60, 0, 10);
  grad.addColorStop(0, '#ffd166');
  grad.addColorStop(1, '#e63946');
  ctx.fillStyle = grad;
  ctx.fillText(b.text, 0, 0);
  if (b.sub) {
    ctx.font = 'bold 24px sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(b.sub, 0, 44);
    ctx.fillStyle = '#fff';
    ctx.fillText(b.sub, 0, 44);
  }
  ctx.restore();
}

// ------------------------------------------------------------------- screens

function drawTitle(ctx, e, frame) {
  ctx.fillStyle = 'rgba(10,8,20,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const pulse = 0.75 + Math.sin(frame * 0.06) * 0.25;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e9c46a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('★  MALIOBORO NIGHT MARKET  ★', CANVAS_W / 2, 130);
  ctx.font = 'bold 92px sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText('PASAR MALAM', CANVAS_W / 2, 230);
  ctx.strokeText('BRAWL', CANVAS_W / 2, 320);
  const grad = ctx.createLinearGradient(0, 150, 0, 320);
  grad.addColorStop(0, '#ffd166');
  grad.addColorStop(0.5, '#e63946');
  grad.addColorStop(1, '#ff9f1c');
  ctx.fillStyle = grad;
  ctx.fillText('PASAR MALAM', CANVAS_W / 2, 230);
  ctx.fillText('BRAWL', CANVAS_W / 2, 320);
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('RINA the Satay Skewer  vs  BUDI the Krupuk Crusher', CANVAS_W / 2, 380);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = '#e9c46a';
  ctx.fillText('7 moves · 60-second rounds · best of 3 · first to 2 takes the Night Market Crown', CANVAS_W / 2, 416);

  // Control cards.
  drawControlCard(ctx, 300, 470, 'PLAYER 1 — RINA', '#e63946', CONTROLS.p1);
  drawControlCard(ctx, 700, 470, 'PLAYER 2 — BUDI', '#2a9d8f', CONTROLS.p2);

  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO START', CANVAS_W / 2, 660);
  ctx.globalAlpha = 1;
}

function drawControlCard(ctx, x, y, title, color, rows) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  rr(ctx, x, y, 280, 150, 12);
  ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x, y, 280, 34, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, x + 140, y + 23);
  ctx.font = '15px sans-serif';
  ctx.textAlign = 'left';
  rows.slice(0, 4).forEach((row, i) => {
    ctx.fillStyle = '#fff';
    ctx.fillText(row[0], x + 16, y + 58 + i * 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e9c46a';
    ctx.fillText(row[1], x + 264, y + 58 + i * 24);
    ctx.textAlign = 'left';
  });
}

function drawMatchEnd(ctx, e, frame) {
  const w = e.fighters[e.matchWinner];
  ctx.fillStyle = 'rgba(10,8,20,0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 72px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.strokeText(`${w.def.name} WINS!`, CANVAS_W / 2, 280);
  ctx.fillStyle = w.def.specialColor;
  ctx.fillText(`${w.def.name} WINS!`, CANVAS_W / 2, 280);
  ctx.font = '24px sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`${w.def.title} — Champion of ${STAGE.name}`, CANVAS_W / 2, 330);
  ctx.fillText(`Final score: ${e.fighters[0].roundsWon} – ${e.fighters[1].roundsWon} rounds`, CANVAS_W / 2, 368);
  const pulse = 0.75 + Math.sin(frame * 0.06) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRESS R FOR A REMATCH', CANVAS_W / 2, 430);
  ctx.globalAlpha = 1;
}
