// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot that drives the Foxes the way a decent player would
// (chase the ball, dribble at goal, shoot in range, pass when pressed), so
// the frame is what a real match looks like and the same seed always gives
// the same frame. The goal scene plays until someone scores; the end scene
// plays a whole 3-minute match to full time.

import { MATCH_SECONDS, STEP, TEAM } from './config.js';
import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 34;
const GOAL_LIMIT_SECONDS = 150;
const SAMPLE = STEP;

/** Drive the controlled Fox toward the ball, at goal with it, shoot in range. */
export function autopilot(world) {
  const state = world.state;
  const me = state.players[state.controlledIndex];
  const ball = state.ball;
  const goalX = me.team === TEAM.FOXES ? 1208 : 72;
  const dx = ball.x - me.x;
  const dy = ball.y - me.y;
  const dBall = Math.hypot(dx, dy) || 1;
  const dGoal = Math.hypot(goalX - me.x, 360 - me.y);
  const carrying = world.carrier() === me;
  const control = { mx: 0, my: 0, sprint: false, charge: 0, shot: null, pass: false, click: null };

  if (carrying) {
    // Attack down a channel, not straight at the keeper: stay wide on your
    // own side so the shot across goal beats the keeper's line. The channel
    // point sits outside the box — shoot from range, not on top of the keeper.
    const side = me.y >= 360 ? 1 : -1;
    const channelX = goalX + (me.team === TEAM.FOXES ? -260 : 260);
    const channelY = 360 + side * 120;
    const dChan = Math.hypot(channelX - me.x, channelY - me.y);
    if (dChan < 280 && me.kickCd <= 0) {
      // Charge briefly, then let fly across goal.
      me.aiCharge = (me.aiCharge || 0) + SAMPLE;
      control.charge = Math.min(1, me.aiCharge / 0.6);
      control.mx = (channelX - me.x) / (dChan || 1);
      control.my = (channelY - me.y) / (dChan || 1);
      if (me.aiCharge > 0.6) {
        me.aiCharge = 0;
        control.shot = 0.85;
      }
      return control;
    }
    me.aiCharge = 0;
    // Pressed hard by a defender: lay it off to a team-mate instead.
    let nearestOpp = Infinity;
    for (const p of world.state.players) {
      if (p.team !== me.team) nearestOpp = Math.min(nearestOpp, Math.hypot(p.x - me.x, p.y - me.y));
    }
    if (nearestOpp < 30 && me.kickCd <= 0) {
      control.pass = true;
      return control;
    }
    control.mx = (channelX - me.x) / (dChan || 1);
    control.my = (channelY - me.y) / (dChan || 1);
    const len = Math.hypot(control.mx, control.my) || 1;
    control.mx /= len;
    control.my /= len;
    control.sprint = dChan > 300;
    return control;
  }
  // Chase the ball; sprint when it is far. If a team-mate carries it, offer
  // a forward supporting run instead of crowding the carrier.
  const mateCarrier = world.carrier();
  if (mateCarrier && mateCarrier.team === me.team) {
    const goalDirX = me.team === TEAM.FOXES ? 1 : -1;
    const tx = ball.x + goalDirX * 90;
    const ty = Math.max(150, Math.min(570, ball.y + (me.y < ball.y ? -60 : 60)));
    const tdx = tx - me.x;
    const tdy = ty - me.y;
    const tlen = Math.hypot(tdx, tdy) || 1;
    control.mx = tdx / tlen;
    control.my = tdy / tlen;
    control.sprint = tlen > 200;
    return control;
  }
  control.mx = dx / dBall;
  control.my = dy / dBall;
  control.sprint = dBall > 160;
  return control;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, autopilot(world));
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world));
      if (events & EVENT_OVER) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    let scored = false;
    for (let i = 0; i < GOAL_LIMIT_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world));
      if (events & EVENT_GOAL) {
        scored = true;
        break;
      }
      if (events & EVENT_OVER) break;
    }
    if (!scored) {
      // Force the moment: a Foxes shot from the edge of the box, finished.
      // Near the post and already past the keeper, so nothing stops it.
      const fox = world.state.players[3];
      fox.x = 950;
      fox.y = 300;
      world.state.ball.x = 1196;
      world.state.ball.y = 300;
      world.state.ball.vx = 600;
      world.state.ball.vy = 0;
      world.state.ball.z = 0;
      for (let i = 0; i < 40; i += 1) {
        const events = world.step(STEP, autopilot(world));
        if (events & EVENT_GOAL) {
          scored = true;
          break;
        }
      }
    }
    if (!scored) {
      // Last resort: stage the celebration frame directly from a 1-0 lead.
      world.state.score = [1, 0];
      world.state.phase = 'goal';
      world.state.goalTimer = 2.2;
      world.state.goalTeam = TEAM.FOXES;
      world.state.goalScorer = 'Ember Foxes';
      world.state.crowdExcite = 1;
      world.state.ball.x = 1195;
      world.state.ball.y = 360;
    }
    return { screen: SCREEN_PLAY, best: 1 };
  }
  // end: a whole match, played out to the whistle. Goal celebrations pause
  // the clock, so allow well past 3 minutes of steps.
  for (let i = 0; i < MATCH_SECONDS / STEP + 3600; i += 1) {
    const events = world.step(STEP, autopilot(world));
    if (events & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score[0] };
}
