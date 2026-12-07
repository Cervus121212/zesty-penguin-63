// Stadium Strikers — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps (several in a slow frame, none in a
// fast one), and the renderer paints what is there. The game moves between
// four screens: title, play, paused and full time. The title screen runs a
// live AI demo behind its panel.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_PASS, EVENT_SAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilot, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { time: world.state.elapsed, charge: 0, best: scene.best });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let charge = 0;
  let passQueued = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.startCrowdBed();
    audio.click();
    world.reset();
    input.cancelShot();
    accumulator = 0;
    charge = 0;
    passQueued = false;
    screen = SCREEN_PLAY;
    audio.whistle(false);
    announce('Playing. Ember Foxes versus Azure Wolves. Three minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(true);
    const goals = world.state.score[0];
    if (goals > best) {
      best = goals;
      saveBest(best);
    }
    const s = world.state.score;
    announce(`Full time. Ember Foxes ${s[0]}, Azure Wolves ${s[1]}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_PASS) passQueued = true;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function readControl() {
    const move = input.move();
    charge = input.chargeShot(STEP, 0.9);
    const pass = passQueued;
    passQueued = false;
    return {
      mx: move.x,
      my: move.y,
      sprint: input.sprinting(),
      charge,
      shot: input.takeShot(),
      pass,
      click: input.takeClick(),
    };
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // Live demo behind the title: the autopilot drives the Foxes.
      world.step(STEP, autopilot(world));
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const control = readControl();
    const events = world.step(STEP, control);
    if (events & EVENT_KICK) audio.kick(control.shot !== null ? Math.max(0.25, control.shot) : 0.4);
    if (events & EVENT_PASS) audio.pass();
    if (events & EVENT_GOAL) {
      audio.cheer();
      audio.crowdSwell(1);
      const s = world.state.score;
      announce(`Goal! ${world.state.goalScorer}. ${s[0]} - ${s[1]}.`);
    } else if (events & EVENT_SAVE) {
      audio.groan();
      announce('Saved by the keeper!');
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, { time: world.state.elapsed, charge, best });
  }

  // Leaving the tab pauses a running game rather than letting it play unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Stadium Strikers. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
