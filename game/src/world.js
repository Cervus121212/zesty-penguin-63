// Stadium Strikers — the match itself, with no drawing and no browser in it:
// 5v5 players, ball physics, dribbling, passing, charged shots, tackles,
// goalkeeper saves, goal detection, kickoffs, the 3-minute clock, and the
// match stats (shots, on target, passes, possession). step() advances one
// fixed step and returns what happened as bit flags, so the caller can react
// (sounds, banners) without the world knowing about screens or sound.

import {
  AI, BALL, FIELD, GOAL_CELEBRATION, GOAL_DEPTH, GOAL_MOUTH, MATCH_SECONDS,
  PITCH, PITCH_CX, PITCH_CY, PLAYER, STEP, TEAM, TEAMS,
} from './config.js';
import { range } from './random.js';

export const EVENT_GOAL = 1;
export const EVENT_SHOT = 2;
export const EVENT_OVER = 4;
export const EVENT_KICK = 8;
export const EVENT_SAVE = 16;
export const EVENT_PASS = 32;

const GOAL_TOP = PITCH_CY - GOAL_MOUTH / 2;
const GOAL_BOT = PITCH_CY + GOAL_MOUTH / 2;
const GRAVITY = 900;

/** Home spots as fractions of the pitch; blue mirrors red. */
const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.26 },
  { role: 'DF', x: 0.24, y: 0.74 },
  { role: 'FW', x: 0.44, y: 0.3 },
  { role: 'FW', x: 0.44, y: 0.7 },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let i = 0; i < 5; i += 1) {
      const home = FORMATION[i];
      const hx = team === TEAM.FOXES
        ? PITCH.x + home.x * PITCH.w
        : PITCH.x + (1 - home.x) * PITCH.w;
      players.push({
        team, role: home.role, num: i + 1,
        x: hx, y: PITCH.y + home.y * PITCH.h,
        vx: 0, vy: 0, hx, hy: PITCH.y + home.y * PITCH.h,
        stamina: PLAYER.staminaMax, kickCd: 0, tackleCd: 0,
        aiCharge: 0, holdBall: 0, pressureT: 0, willPass: false, controlled: false,
      });
    }
  }

  const ball = { x: PITCH_CX, y: PITCH_CY, vx: 0, vy: 0, z: 0, vz: 0 };
  const particles = [];
  const state = {
    players, ball, particles,
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'play', // play | goal | over
    goalTimer: 0,
    goalTeam: -1,
    goalScorer: '',
    crowdExcite: 0,
    controlledIndex: 3, // a forward starts on the ball
    kickoffTeam: TEAM.FOXES,
    stats: { shots: [0, 0], onTarget: [0, 0], passes: [0, 0], poss: [0, 0] },
    lastTouch: TEAM.FOXES,
    kickoffAt: 0, // match time of the last kickoff: no tackles just after it
    dribbler: null, // the player currently dribbling; sticky until dislodged
    elapsed: 0,
  };

  function goalX(team) {
    // The goal a team attacks: Foxes attack right, Wolves attack left.
    return team === TEAM.FOXES ? PITCH.x + PITCH.w : PITCH.x;
  }

  function ownGoalX(team) {
    return team === TEAM.FOXES ? PITCH.x : PITCH.x + PITCH.w;
  }

  function resetPositions(kickoffTeam) {
    for (const p of players) {
      p.x = p.hx;
      p.y = p.hy;
      p.vx = 0;
      p.vy = 0;
      p.stamina = PLAYER.staminaMax;
      p.kickCd = 0;
      p.tackleCd = 0;
      p.aiCharge = 0;
      p.holdBall = 0;
      p.pressureT = 0;
      p.willPass = false;
    }
    // The kickoff taker stands on the ball at the centre spot.
    const taker = players[kickoffTeam === TEAM.FOXES ? 3 : 8];
    taker.x = PITCH_CX;
    taker.y = PITCH_CY;
    ball.x = PITCH_CX;
    ball.y = PITCH_CY;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    state.lastTouch = kickoffTeam;
    state.kickoffAt = state.elapsed;
    state.dribbler = taker;
    state.controlledIndex = kickoffTeam === TEAM.FOXES ? 3 : 3;
    setControlled(nearestToBall(TEAM.FOXES));
  }

  function reset() {
    state.score = [0, 0];
    state.clock = MATCH_SECONDS;
    state.phase = 'play';
    state.goalTimer = 0;
    state.goalTeam = -1;
    state.goalScorer = '';
    state.crowdExcite = 0;
    state.stats = { shots: [0, 0], onTarget: [0, 0], passes: [0, 0], poss: [0, 0] };
    state.elapsed = 0;
    particles.length = 0;
    resetPositions(TEAM.FOXES);
  }

  function setControlled(player) {
    for (const p of players) p.controlled = false;
    player.controlled = true;
    state.controlledIndex = players.indexOf(player);
  }

  function nearestToBall(team) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  function ballSpeed() {
    return Math.hypot(ball.vx, ball.vy);
  }

  /** The player currently dribbling, or null when the ball is loose.
   * The dribble is sticky: a defender cannot take the ball just by running
   * into it — only a tackle, a kick or a save dislodges it. A loose ball is
   * trapped by the nearest player, from further away when it is slow. */
  function carrier() {
    const speed = ballSpeed();
    if (ball.z > 26 || speed > 340) {
      state.dribbler = null;
      return null;
    }
    const d = state.dribbler;
    if (d && dist(d.x, d.y, ball.x, ball.y) < BALL.dribbleRadius + 12) return d;
    const trap = speed < 160 ? 46 : 34;
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      const dd = dist(p.x, p.y, ball.x, ball.y);
      if (dd < trap && dd < bestD) {
        bestD = dd;
        best = p;
      }
    }
    state.dribbler = best;
    return best;
  }

  function burst(x, y, count, colours, speed, life) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const s = range(random, speed * 0.3, speed);
      particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - speed * 0.45,
        life: range(random, life * 0.6, life),
        maxLife: life,
        colour: colours[Math.floor(random() * colours.length)],
        size: range(random, 3, 7),
      });
    }
  }

  function celebrateGoal(team, scorer) {
    state.phase = 'goal';
    state.goalTimer = GOAL_CELEBRATION;
    state.goalTeam = team;
    state.goalScorer = scorer;
    state.crowdExcite = 1;
    const gx = goalX(team);
    burst(gx, PITCH_CY, 130,
      [TEAMS[team].colour, TEAMS[team].trim, '#ffffff', '#ffd166'], 320, 2.2);
    burst(PITCH_CX, PITCH_CY, 40, ['#ffffff', '#ffd166'], 200, 1.6);
  }

  function kickoff(team) {
    resetPositions(team);
    state.phase = 'play';
  }

  function aimAtGoal(player, charge) {
    const gx = goalX(player.team);
    // Aim between the posts: favour the far post from where the shooter stands.
    const spread = GOAL_MOUTH / 2 - 14;
    const aimY = PITCH_CY + (player.y < PITCH_CY ? 1 : -1) * spread * (0.35 + charge * 0.5);
    const dx = gx - player.x;
    const dy = aimY - player.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  }

  function shoot(player, charge) {
    const dir = aimAtGoal(player, charge);
    const speed = BALL.shotMin + charge * (BALL.shotMax - BALL.shotMin);
    ball.vx = dir.x * speed;
    ball.vy = dir.y * speed;
    ball.vz = 60 + charge * 180;
    ball.z = 2;
    state.dribbler = null;
    state.stats.shots[player.team] += 1;
    state.lastTouch = player.team;
    player.kickCd = PLAYER.kickCooldown;
    burst(ball.x, ball.y, 6, ['#ffffff', '#dfe6ee'], 120, 0.4);
    return EVENT_SHOT | EVENT_KICK;
  }

  /** Pick the teammate who is most open moving toward the opponent goal. */
  function bestPassTarget(player) {
    const gx = goalX(player.team);
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== player.team || mate === player) continue;
      const forward = player.team === TEAM.FOXES
        ? mate.x - player.x
        : player.x - mate.x;
      let openness = Infinity;
      for (const opp of players) {
        if (opp.team === player.team) continue;
        openness = Math.min(openness, dist(opp.x, opp.y, mate.x, mate.y));
      }
      const score = forward * 2.5 + openness * 1.2 - dist(player.x, player.y, mate.x, mate.y) * 0.35 + random() * 30;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function passBall(player, targetPoint) {
    let tx;
    let ty;
    let receiver = null;
    if (targetPoint) {
      tx = targetPoint.x;
      ty = targetPoint.y;
      receiver = nearestToBall(player.team);
    } else {
      receiver = bestPassTarget(player);
      if (!receiver) return 0;
      tx = receiver.x + receiver.vx * 0.25;
      ty = receiver.y + receiver.vy * 0.25;
    }
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * BALL.passSpeed;
    ball.vy = (dy / len) * BALL.passSpeed;
    ball.vz = 70;
    ball.z = 2;
    state.dribbler = null;
    state.stats.passes[player.team] += 1;
    state.lastTouch = player.team;
    player.kickCd = PLAYER.kickCooldown;
    // A human pass moves control to the receiver; an AI pass never does.
    if (receiver && player.controlled && player.team === TEAM.FOXES) setControlled(receiver);
    return EVENT_PASS | EVENT_KICK;
  }

  /** Move a player toward a desired velocity with acceleration and stamina.
   * Dribbling is slower than sprinting free: a carrier cannot outrun a
   * defender chasing the ball. */
  function drive(player, mx, my, sprint, dt) {
    const wantSprint = sprint && player.stamina > 1 && (mx !== 0 || my !== 0);
    const speed = wantSprint
      ? (state.dribbler === player ? 285 : PLAYER.sprintSpeed)
      : PLAYER.walkSpeed;
    if (wantSprint) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
    const tx = mx * speed;
    const ty = my * speed;
    player.vx += clamp(tx - player.vx, -PLAYER.accel * dt, PLAYER.accel * dt);
    player.vy += clamp(ty - player.vy, -PLAYER.accel * dt, PLAYER.accel * dt);
    player.x = clamp(player.x + player.vx * dt, PITCH.x + 6, PITCH.x + PITCH.w - 6);
    player.y = clamp(player.y + player.vy * dt, PITCH.y + 6, PITCH.y + PITCH.h - 6);
    if (player.kickCd > 0) player.kickCd -= dt;
    if (player.tackleCd > 0) player.tackleCd -= dt;
    if (player.pressureT > 0) player.pressureT -= dt;
  }

  /** AI intent for one non-controlled player: {mx, my, sprint, shoot, pass}. */
  function aiIntent(player, ballCarrier, dt) {
    const gx = goalX(player.team);
    const ogx = ownGoalX(player.team);
    const intent = { mx: 0, my: 0, sprint: false, shoot: false, pass: false };
    const toBallX = ball.x - player.x;
    const toBallY = ball.y - player.y;
    const dBall = Math.hypot(toBallX, toBallY) || 1;

    if (player.role === 'GK') {
      // Hold the line, shuffle with the ball, rush out only for a loose ball.
      const lineX = ogx + (player.team === TEAM.FOXES ? AI.keeperLine : -AI.keeperLine);
      let targetY = clamp(ball.y, GOAL_TOP + 10, GOAL_BOT - 10);
      let targetX = lineX;
      // Rush out only for a loose ball the keeper can reach — never a shot.
      if (!ballCarrier && dBall < 200 && ballSpeed() < 380) {
        targetX = ball.x;
        targetY = ball.y;
        intent.sprint = true;
      }
      const dx = targetX - player.x;
      const dy = targetY - player.y;
      const len = Math.hypot(dx, dy);
      if (len > 6) {
        intent.mx = dx / len;
        intent.my = dy / len;
        intent.sprint = len > 90;
      }
      // Keeper with the ball distributes quickly.
      if (ballCarrier === player) {
        player.holdBall += dt;
        if (player.holdBall > 0.6) {
          player.holdBall = 0;
          intent.pass = true;
        }
      }
      return intent;
    }

    if (ballCarrier === player) {
      // With the ball: drive at goal, shoot in range, pass when pressed.
      const dGoal = dist(player.x, player.y, gx, PITCH_CY);
      let nearestOpp = Infinity;
      let nearestOppP = null;
      for (const opp of players) {
        if (opp.team !== player.team) {
          const d = dist(opp.x, opp.y, player.x, player.y);
          if (d < nearestOpp) {
            nearestOpp = d;
            nearestOppP = opp;
          }
        }
      }
      if (dGoal < AI.shootRange && player.kickCd <= 0) {
        player.aiCharge += dt;
        if (player.aiCharge > 0.15 + random() * 0.15) {
          player.aiCharge = 0;
          intent.shoot = true;
          return intent;
        }
        // Strafe sideways while charging: shoot from range, not on the keeper.
        const gdx = (gx - player.x) / (dGoal || 1);
        const gdy = (PITCH_CY - player.y) / (dGoal || 1);
        const strafe = player.num % 2 === 0 ? 1 : -1;
        intent.mx = -gdy * strafe;
        intent.my = gdx * strafe;
        return intent;
      }
      if (nearestOpp < AI.passWhenPressed && player.kickCd <= 0) {
        // Decide once per half-second: lay it off, or dribble through.
        if (player.pressureT <= 0) {
          player.pressureT = 0.5;
          player.willPass = random() < 0.55;
        }
        if (player.willPass) {
          intent.pass = true;
          return intent;
        }
        // Dribble through: sprint at goal, sidestepping away from the marker.
        const gdx = gx - player.x;
        const gdy = (PITCH_CY - player.y) * 0.7;
        const away = nearestOppP ? (player.y <= nearestOppP.y ? -1 : 1) : 0;
        const mx = gdx + away * 40;
        const my = gdy + away * 160;
        const len = Math.hypot(mx, my) || 1;
        intent.mx = mx / len;
        intent.my = my / len;
        intent.sprint = true;
        return intent;
      }
      const dx = gx - player.x;
      const dy = (PITCH_CY - player.y) * 0.7 + (player.y < PITCH_CY ? -26 : 26);
      const len = Math.hypot(dx, dy) || 1;
      intent.mx = dx / len;
      intent.my = dy / len;
      intent.sprint = dGoal > 260;
      return intent;
    }

    if (ballCarrier && ballCarrier.team !== player.team) {
      // Defending: the closest two press the carrier, the rest fall back.
      const mates = players.filter((p) => p.team === player.team && p.role !== 'GK');
      const sorted = [...mates].sort((a, b) =>
        dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
      const pressing = sorted.indexOf(player) < 2;
      if (pressing) {
        // Intercept a point just ahead of the ball.
        const px = ball.x + ball.vx * 0.18;
        const py = ball.y + ball.vy * 0.18;
        const dx = px - player.x;
        const dy = py - player.y;
        const len = Math.hypot(dx, dy) || 1;
        intent.mx = dx / len;
        intent.my = dy / len;
        intent.sprint = true;
        return intent;
      }
    }

    if (!ballCarrier) {
      // Loose ball: the nearest outfield player of each team chases it.
      const mates = players.filter((p) => p.team === player.team && p.role !== 'GK');
      const sorted = [...mates].sort((a, b) =>
        dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
      if (sorted[0] === player) {
        intent.mx = toBallX / dBall;
        intent.my = toBallY / dBall;
        intent.sprint = dBall > 120;
        return intent;
      }
    }

    // Otherwise hold a formation spot shifted toward the ball.
    const shiftX = (ball.x - PITCH_CX) * 0.3;
    const shiftY = (ball.y - PITCH_CY) * 0.3;
    const dx = (player.hx + shiftX) - player.x;
    const dy = (player.hy + shiftY) - player.y;
    const len = Math.hypot(dx, dy);
    if (len > 10) {
      intent.mx = dx / len;
      intent.my = dy / len;
      intent.sprint = len > 200;
    }
    return intent;
  }

  function tryTackles(ballCarrier) {
    if (!ballCarrier) return 0;
    // No instant tackle off a kickoff: the taker gets a beat to play out.
    if (state.elapsed - state.kickoffAt < 0.8) return 0;
    for (const p of players) {
      if (p.team === ballCarrier.team || p.tackleCd > 0) continue;
      if (dist(p.x, p.y, ball.x, ball.y) < 28) {
        p.tackleCd = 0.55;
        if (random() < 0.45) {
          // Poke the ball loose away from the tackler.
          const dx = ball.x - p.x;
          const dy = ball.y - p.y;
          const len = Math.hypot(dx, dy) || 1;
          ball.vx = (dx / len) * 230 + range(random, -60, 60);
          ball.vy = (dy / len) * 230 + range(random, -60, 60);
          ball.vz = 40;
          ball.z = 2;
          state.dribbler = null;
          state.lastTouch = p.team;
          return EVENT_KICK;
        }
      }
    }
    return 0;
  }

  function trySave() {
    // A fast ball heading for goal meets the keeper: deflect it wide.
    // Only a ball still in front of the keeper can be saved.
    const speed = ballSpeed();
    if (speed < 350 || ball.z > 100) return 0;
    for (const p of players) {
      if (p.role !== 'GK') continue;
      const gx = ownGoalX(p.team);
      const headingGoal = (p.team === TEAM.FOXES && ball.vx < 0) || (p.team === TEAM.WOLVES && ball.vx > 0);
      if (!headingGoal) continue;
      const inFront = p.team === TEAM.FOXES ? ball.x > p.x - 6 : ball.x < p.x + 6;
      if (!inFront) continue;
      if (Math.abs(ball.x - gx) > 130) continue;
      if (dist(p.x, p.y, ball.x, ball.y) < 44) {
        const away = p.team === TEAM.FOXES ? 1 : -1;
        ball.vx = away * range(random, 380, 560);
        ball.vy = range(random, -320, 320);
        ball.vz = 120;
        ball.z = 2;
        state.dribbler = null;
        state.stats.onTarget[1 - p.team] += 1;
        state.lastTouch = p.team;
        burst(ball.x, ball.y, 10, ['#ffffff', '#9fd8ff'], 160, 0.5);
        return EVENT_SAVE | EVENT_KICK;
      }
    }
    return 0;
  }

  /**
   * One fixed step. `control` is the human intent for the controlled Fox:
   * {mx, my, sprint, charge, shot (charge 0..1 or null), pass (bool),
   * click (point or null)}. Returns EVENT_* flags.
   */
  function step(dt, control) {
    let events = 0;
    state.elapsed += dt;

    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.22);
      updateParticles(dt);
      if (state.goalTimer <= 0) kickoff(1 - state.goalTeam);
      return events;
    }
    if (state.phase === 'over') {
      updateParticles(dt);
      return events;
    }

    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'over';
      return EVENT_OVER;
    }
    state.crowdExcite = Math.max(0, state.crowdExcite - dt * 0.12);

    const ballCarrier = carrier();
    if (ballCarrier) state.stats.poss[ballCarrier.team] += dt;

    // Drive every player: the controlled Fox by the human, the rest by AI.
    for (const p of players) {
      if (p.controlled && p.team === TEAM.FOXES) {
        drive(p, control.mx, control.my, control.sprint, dt);
      } else {
        const intent = aiIntent(p, ballCarrier, dt);
        drive(p, intent.mx, intent.my, intent.sprint, dt);
        if (intent.shoot && p.kickCd <= 0) events |= shoot(p, 0.65 + random() * 0.3);
        else if (intent.pass && p.kickCd <= 0) events |= passBall(p, null);
      }
    }

    // The human's shot and pass, only when dribbling.
    const controlled = players[state.controlledIndex];
    const nowCarrier = carrier();
    if (controlled && nowCarrier === controlled && controlled.kickCd <= 0) {
      if (control.shot !== null && control.shot !== undefined) {
        events |= shoot(controlled, Math.max(0.25, control.shot));
      } else if (control.pass) {
        events |= passBall(controlled, null);
      } else if (control.click) {
        events |= passBall(controlled, control.click);
      }
    } else if (control.pass || control.click) {
      // Not on the ball: X / click switches to the Fox nearest the ball.
      setControlled(nearestToBall(TEAM.FOXES));
    }

    // Auto-switch control to the Fox nearest the ball when the Wolves take it.
    if (ballCarrier && ballCarrier.team === TEAM.WOLVES && players[state.controlledIndex].team === TEAM.FOXES) {
      const nearest = nearestToBall(TEAM.FOXES);
      if (nearest !== players[state.controlledIndex] && dist(nearest.x, nearest.y, ball.x, ball.y) < 170) {
        setControlled(nearest);
      }
    }

    events |= tryTackles(carrier());
    events |= trySave();

    // Ball physics: dribble with the carrier, otherwise roll free.
    const carrying = carrier();
    if (carrying) {
      const fx = carrying.vx;
      const fy = carrying.vy;
      const fl = Math.hypot(fx, fy);
      const lead = 14;
      // The ball never crosses the goal line while carried: clamp it inside.
      ball.x = clamp(carrying.x + (fl > 20 ? (fx / fl) * lead : lead), PITCH.x + BALL.radius, PITCH.x + PITCH.w - BALL.radius);
      ball.y = clamp(carrying.y + (fl > 20 ? (fy / fl) * lead : 0), PITCH.y + BALL.radius, PITCH.y + PITCH.h - BALL.radius);
      ball.vx = carrying.vx;
      ball.vy = carrying.vy;
      ball.z = 0;
      ball.vz = 0;
    } else {
      const damp = Math.exp(-BALL.friction * dt);
      ball.vx *= damp;
      ball.vy *= damp;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (ball.z > 0 || ball.vz !== 0) {
        ball.vz -= GRAVITY * dt;
        ball.z += ball.vz * dt;
        if (ball.z <= 0) {
          ball.z = 0;
          ball.vz = 0;
          ball.vx *= 0.82;
          ball.vy *= 0.82;
        }
      }
      if (ballSpeed() < BALL.stopSpeed && ball.z === 0) {
        ball.vx = 0;
        ball.vy = 0;
      }
      // Walls: bounce off the touchlines and behind the goals, except the mouths.
      if (ball.y < PITCH.y + BALL.radius) {
        ball.y = PITCH.y + BALL.radius;
        ball.vy = Math.abs(ball.vy) * 0.7;
      } else if (ball.y > PITCH.y + PITCH.h - BALL.radius) {
        ball.y = PITCH.y + PITCH.h - BALL.radius;
        ball.vy = -Math.abs(ball.vy) * 0.7;
      }
      const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOT;
      // A goal needs the ball's centre past the line, moving toward it with
      // some pace — a ball trickling along the line is trapped first.
      if (ball.x < PITCH.x - 2) {
        if (inMouth && ball.z < 60 && ball.vx < -150) {
          // The left goal is the Foxes' own: a ball crossing it is a Wolves goal.
          state.score[TEAM.WOLVES] += 1;
          state.stats.onTarget[TEAM.WOLVES] += 1;
          celebrateGoal(TEAM.WOLVES, 'Azure Wolves');
          return EVENT_GOAL;
        }
        ball.x = PITCH.x + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.7;
      } else if (ball.x > PITCH.x + PITCH.w + 2) {
        if (inMouth && ball.z < 60 && ball.vx > 150) {
          state.score[TEAM.FOXES] += 1;
          state.stats.onTarget[TEAM.FOXES] += 1;
          celebrateGoal(TEAM.FOXES, 'Ember Foxes');
          return EVENT_GOAL;
        }
        ball.x = PITCH.x + PITCH.w - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.7;
      }
    }

    updateParticles(dt);
    return events;
  }

  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      pt.vy += 500 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  reset();
  return { state, reset, step, carrier, nearestToBall, setControlled };
}
