// Stadium Strikers — every pixel, no drawing anywhere else: the stadium and
// its crowd, the striped pitch and its markings, the two goals, the players
// and the ball, the particles, the scoreboard and clock, and the title,
// pause, goal and full-time screens.

import {
  FIELD, FONT, GOAL_DEPTH, GOAL_MOUTH, PALETTE, PITCH,
  PITCH_CX, PITCH_CY, PLAYER, TEAMS,
} from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const GOAL_TOP = PITCH_CY - GOAL_MOUTH / 2;
const GOAL_BOT = PITCH_CY + GOAL_MOUTH / 2;
const CROWD_COLOURS = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD, '#c084fc', '#fca5a5'];

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const ctx = canvas.getContext('2d');

  // The crowd never moves seats: one fixed scatter, bounced by excitement.
  const crowd = [];
  const crand = createRandom(20261207);
  for (let i = 0; i < 950; i += 1) {
    let x;
    let y;
    const band = crand();
    if (band < 0.42) {
      x = 10 + crand() * (FIELD.width - 20);
      y = 8 + crand() * 78;
    } else if (band < 0.84) {
      x = 10 + crand() * (FIELD.width - 20);
      y = 634 + crand() * 78;
    } else if (band < 0.92) {
      x = 10 + crand() * 52;
      y = 96 + crand() * (PITCH.h - 8);
    } else {
      x = 1218 + crand() * 52;
      y = 96 + crand() * (PITCH.h - 8);
    }
    crowd.push({
      x, y,
      colour: CROWD_COLOURS[Math.floor(crand() * CROWD_COLOURS.length)],
      phase: crand() * Math.PI * 2,
      size: 3 + crand() * 3.5,
    });
  }

  function drawStands(time, excite) {
    ctx.fillStyle = PALETTE.stands;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.standsDark;
    ctx.fillRect(0, 0, FIELD.width, 6);
    ctx.fillRect(0, FIELD.height - 6, FIELD.width, 6);
    // Advertising boards around the pitch.
    ctx.fillStyle = '#e8ecf2';
    ctx.fillRect(PITCH.x - 10, PITCH.y - 12, PITCH.w + 20, 10);
    ctx.fillRect(PITCH.x - 10, PITCH.y + PITCH.h + 2, PITCH.w + 20, 10);
    ctx.fillStyle = '#c8102e';
    ctx.font = 'bold 8px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S T A D I U M   S T R I K E R S', PITCH_CX, PITCH.y - 7);
    ctx.fillText('★  EMBER FOXES  vs  AZURE WOLVES  ★', PITCH_CX, PITCH.y + PITCH.h + 7);
    for (const dot of crowd) {
      const bounce = excite * Math.abs(Math.sin(time * 7 + dot.phase)) * 7;
      ctx.fillStyle = dot.colour;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - bounce, dot.size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Mowing stripes.
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.w) / 12, PITCH.y, PITCH.w / 12 + 1, PITCH.h);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(PITCH_CX, PITCH.y);
    ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes, penalty spots and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH_CY - 132, 150, 264);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH_CY - 78, 62, 156);
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, PITCH_CY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + dir * 108, PITCH_CY, 62, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
      ctx.stroke();
      // Corner arcs.
      const cx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const nx = side === 0 ? x0 - GOAL_DEPTH : x0;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(nx, GOAL_TOP, GOAL_DEPTH, GOAL_MOUTH);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1;
      for (let gx = nx; gx <= nx + GOAL_DEPTH; gx += 8) {
        ctx.beginPath();
        ctx.moveTo(gx, GOAL_TOP);
        ctx.lineTo(gx, GOAL_BOT);
        ctx.stroke();
      }
      for (let gy = GOAL_TOP; gy <= GOAL_BOT; gy += 8) {
        ctx.beginPath();
        ctx.moveTo(nx, gy);
        ctx.lineTo(nx + GOAL_DEPTH, gy);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x0, GOAL_TOP);
      ctx.lineTo(x0, GOAL_BOT);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x0, GOAL_TOP, 5, 0, Math.PI * 2);
      ctx.arc(x0, GOAL_BOT, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawShadow(x, y, r) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(p, time) {
    const team = TEAMS[p.team];
    drawShadow(p.x, p.y + 12, PLAYER.radius + 2);
    // Kit: circle with trim ring, number, and a facing tick.
    ctx.fillStyle = team.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = team.trim;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Direction tick from velocity.
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 40) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + (p.vx / speed) * (PLAYER.radius + 7), p.y + (p.vy / speed) * (PLAYER.radius + 7));
      ctx.stroke();
    }
    if (p.controlled) {
      // Pulsing ring + name tag on the player you drive.
      const pulse = 3 + Math.sin(time * 5) * 1.5;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius + 6 + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER.radius - 14);
      ctx.lineTo(p.x - 6, p.y - PLAYER.radius - 24);
      ctx.lineTo(p.x + 6, p.y - PLAYER.radius - 24);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawBall(ball) {
    const lift = ball.z;
    const scale = 1 + lift / 260;
    drawShadow(ball.x, ball.y + 7, BALL_RADIUS * (1 + lift / 400));
    const by = ball.y - lift;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL_RADIUS * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#22252c';
    ctx.stroke();
    // Pentagon spots so the ball reads at speed.
    ctx.fillStyle = '#22252c';
    ctx.beginPath();
    ctx.arc(ball.x, by, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 5, by - 4, 1.8, 0, Math.PI * 2);
    ctx.arc(ball.x + 5, by - 3, 1.8, 0, Math.PI * 2);
    ctx.arc(ball.x + 4, by + 5, 1.8, 0, Math.PI * 2);
    ctx.arc(ball.x - 4, by + 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Motion streak when it flies.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 500) {
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ball.x - (ball.vx / speed) * 26, by - (ball.vy / speed) * 26);
      ctx.lineTo(ball.x - (ball.vx / speed) * 8, by - (ball.vy / speed) * 8);
      ctx.stroke();
    }
  }

  function drawParticles(particles) {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.colour;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size * 0.7);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    const w = 560;
    const h = 54;
    const x = (FIELD.width - w) / 2;
    const y = 10;
    ctx.fillStyle = PALETTE.hud;
    roundRect(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 19px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillStyle = TEAMS[0].colour;
    ctx.fillText(TEAMS[0].short, x + 118, y + 20);
    ctx.textAlign = 'left';
    ctx.fillStyle = TEAMS[1].colour;
    ctx.fillText(TEAMS[1].short, x + w - 118, y + 20);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, x + w / 2, y + 21);
    ctx.font = 'bold 15px ' + FONT;
    ctx.fillStyle = state.clock <= 30 && state.phase === 'play' ? '#ff6b6b' : PALETTE.gold;
    ctx.fillText(clockText(state.clock), x + w / 2, y + 44);
    ctx.font = '11px ' + FONT;
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'right';
    ctx.fillText(TEAMS[0].name.toUpperCase(), x + 118, y + 44);
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[1].name.toUpperCase(), x + w - 118, y + 44);
  }

  function drawBottomBar(state, charge, screen) {
    const controlled = state.players[state.controlledIndex];
    const y = FIELD.height - 34;
    ctx.fillStyle = 'rgba(16,19,26,0.85)';
    roundRect(ctx, 16, y - 8, 420, 30, 8);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 13px ' + FONT;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`YOU  •  #${controlled.num} ${controlled.role}`, 30, y + 7);
    // Stamina bar.
    ctx.fillStyle = '#2c3342';
    roundRect(ctx, 168, y - 1, 130, 12, 6);
    ctx.fill();
    ctx.fillStyle = controlled.stamina > 30 ? '#51cf66' : '#ffa94d';
    const sw = 130 * (controlled.stamina / 100);
    if (sw > 4) {
      roundRect(ctx, 168, y - 1, sw, 12, 6);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '11px ' + FONT;
    ctx.fillText('STAMINA (SHIFT = SPRINT)', 306, y + 7);
    if (charge > 0 && screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(16,19,26,0.85)';
      roundRect(ctx, FIELD.width - 316, y - 8, 300, 30, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.muted;
      ctx.font = 'bold 12px ' + FONT;
      ctx.fillText('SHOT POWER', FIELD.width - 302, y + 7);
      ctx.fillStyle = '#2c3342';
      roundRect(ctx, FIELD.width - 208, y - 1, 180, 12, 6);
      ctx.fill();
      ctx.fillStyle = charge > 0.66 ? '#ff6b6b' : PALETTE.gold;
      roundRect(ctx, FIELD.width - 208, y - 1, Math.max(4, 180 * charge), 12, 6);
      ctx.fill();
    } else if (screen === SCREEN_PLAY) {
      ctx.fillStyle = 'rgba(16,19,26,0.85)';
      roundRect(ctx, FIELD.width - 316, y - 8, 300, 30, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '12px ' + FONT;
      ctx.textAlign = 'right';
      ctx.fillText('WASD move  •  SPACE shoot  •  X pass  •  CLICK pass  •  P pause', FIELD.width - 30, y + 7);
      ctx.textAlign = 'left';
    }
  }

  function drawGoalBanner(state) {
    const team = TEAMS[state.goalTeam];
    ctx.fillStyle = 'rgba(10,12,18,0.45)';
    ctx.fillRect(0, 250, FIELD.width, 150);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = team.colour;
    ctx.font = 'bold 92px ' + FONT;
    ctx.fillText('GOAL!', FIELD.width / 2, 310);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText(`${team.name}  —  ${state.score[0]} : ${state.score[1]}`, FIELD.width / 2, 368);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(10,13,20,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 84px ' + FONT;
    ctx.fillText('STADIUM STRIKERS', FIELD.width / 2, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px ' + FONT;
    ctx.fillText('5-a-side football under the lights', FIELD.width / 2, 232);
    ctx.font = 'bold 30px ' + FONT;
    ctx.fillStyle = TEAMS[0].colour;
    ctx.fillText('EMBER FOXES', FIELD.width / 2 - 190, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('vs', FIELD.width / 2, 300);
    ctx.fillStyle = TEAMS[1].colour;
    ctx.fillText('AZURE WOLVES', FIELD.width / 2 + 190, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px ' + FONT;
    ctx.fillText('You play the Foxes in red. First to the final whistle wins — 3 minutes, no draws ducked.', FIELD.width / 2, 352);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '18px ' + FONT;
    ctx.fillText('WASD / ARROWS — move     SHIFT — sprint     SPACE (hold) — charge & shoot', FIELD.width / 2, 420);
    ctx.fillText('X — pass to a team-mate     CLICK — pass to that spot     P — pause', FIELD.width / 2, 450);
    const blink = Math.sin(Date.now() / 280) > -0.2;
    if (blink) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 26px ' + FONT;
      ctx.fillText('Press SPACE or click to kick off', FIELD.width / 2, 528);
    }
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '16px ' + FONT;
      ctx.fillText(`Best match: ${best} goal${best === 1 ? '' : 's'} for the Foxes`, FIELD.width / 2, 580);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,13,20,0.66)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 56px ' + FONT;
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '20px ' + FONT;
    ctx.fillText('Press P or SPACE to play on', FIELD.width / 2, 392);
  }

  function drawFullTime(state) {
    const s = state.stats;
    const foxWin = state.score[0] > state.score[1];
    const draw = state.score[0] === state.score[1];
    const possTotal = Math.max(1, s.poss[0] + s.poss[1]);
    const possFox = Math.round((s.poss[0] / possTotal) * 100);
    ctx.fillStyle = 'rgba(10,13,20,0.78)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 64px ' + FONT;
    ctx.fillText('FULL TIME', FIELD.width / 2, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 40px ' + FONT;
    ctx.fillText(`${TEAMS[0].name}  ${state.score[0]}  –  ${state.score[1]}  ${TEAMS[1].name}`, FIELD.width / 2, 224);
    ctx.font = 'bold 28px ' + FONT;
    ctx.fillStyle = draw ? PALETTE.text : foxWin ? TEAMS[0].colour : TEAMS[1].colour;
    ctx.fillText(draw ? 'A hard-fought draw.' : foxWin ? 'The Foxes take it — the crowd goes wild!' : 'The Wolves take it. Run it back!', FIELD.width / 2, 276);
    // Stats table.
    const rows = [
      ['Shots', s.shots[0], s.shots[1]],
      ['Shots on target', s.onTarget[0], s.onTarget[1]],
      ['Passes', s.passes[0], s.passes[1]],
      ['Possession', `${possFox}%`, `${100 - possFox}%`],
    ];
    ctx.font = '20px ' + FONT;
    let y = 340;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('FOX', FIELD.width / 2 - 200, y);
    ctx.fillText('WLF', FIELD.width / 2 + 200, y);
    y += 34;
    for (const [label, a, b] of rows) {
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(label, FIELD.width / 2, y);
      ctx.fillStyle = TEAMS[0].colour;
      ctx.font = 'bold 20px ' + FONT;
      ctx.fillText(String(a), FIELD.width / 2 - 200, y);
      ctx.fillStyle = TEAMS[1].colour;
      ctx.fillText(String(b), FIELD.width / 2 + 200, y);
      ctx.font = '20px ' + FONT;
      y += 32;
    }
    const blink = Math.sin(Date.now() / 280) > -0.2;
    if (blink) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 24px ' + FONT;
      ctx.fillText('Press SPACE to play again', FIELD.width / 2, 540);
    }
  }

  function draw(state, screen, extras) {
    const time = extras.time ?? 0;
    const charge = extras.charge ?? 0;
    const best = extras.best ?? 0;
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawStands(time, state.crowdExcite);
    drawPitch();
    drawGoals();
    // Players behind the ball read better when sorted by y.
    const sorted = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) drawPlayer(p, time);
    drawBall(state.ball);
    drawParticles(state.particles);
    drawScoreboard(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawBottomBar(state, charge, screen);
    if (state.phase === 'goal' && screen === SCREEN_PLAY) drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawFullTime(state);
  }

  return { draw };
}

const BALL_RADIUS = 9;
