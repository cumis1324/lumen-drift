// Lumen Drift — boot and the one loop.
// One file, one job: read the seed and the shot, run the fixed-step loop,
// move between title, play, paused and over, and announce what happens.
// ?seed=N fixes the chart. ?shot=start|play|scan|end stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.

import { BEST_KEY, STEP, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DISCOVERED, EVENT_HIT, EVENT_OVER, EVENT_STORM } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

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
    // Storage can be off (private windows): the best score lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.state.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lowFuelWarned = false;

  const input = createInput(canvas, (clientX, clientY) => {
    const ship = world.state.ship;
    const camX = Math.max(0, Math.min(WORLD.width - window.innerWidth, ship.x - window.innerWidth / 2));
    const camY = Math.max(0, Math.min(WORLD.height - window.innerHeight, ship.y - window.innerHeight / 2));
    return { x: clientX + camX, y: clientY + camY };
  });

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    lowFuelWarned = false;
    screen = SCREEN_PLAY;
    announce('Flying. Chart all seven beacon worlds before Sol 30. Mind your fuel.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.setThrust(false);
    if (world.state.data > best) {
      best = world.state.data;
      saveBest(best);
    }
    const kind = world.state.overKind;
    announce(kind === 'victory'
      ? `Survey complete. ${world.state.data} data. Rank ${world.state.data >= 1400 ? 'Master of the Verge' : 'Cartographer'}.`
      : `Run over. ${world.state.data} data, ${world.state.beacons} of 7 beacons.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Flying.');
    }
    const click = input.takeClick();
    if (click) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY) world.setNav(click.x, click.y);
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, {}, true);
      return;
    }
    const dir = input.direction();
    const events = world.step(STEP, dir, false);
    audio.setThrust(world.state.ship.thrusting);
    if (events & EVENT_DISCOVERED) {
      audio.discovered();
      announce(world.state.log[world.state.log.length - 1]?.text ?? 'Discovered.');
    } else if (events & EVENT_HIT) {
      audio.hit();
      announce('Asteroid impact. Hull damaged.');
    } else if (events & EVENT_STORM) {
      audio.alarm();
      announce('Void storm. Hull taking damage.');
    }
    if (!lowFuelWarned && world.state.fuel < 25 && screen === SCREEN_PLAY) {
      lowFuelWarned = true;
      audio.alarm();
      announce('Low fuel. Dock at Meridian Station, a derelict, or fuel world Ondine.');
    }
    if (world.state.scan && !world.state._pinged) {
      world.state._pinged = true;
      audio.scanPing();
    } else if (!world.state.scan) {
      world.state._pinged = false;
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
    renderer.draw(world.state, screen, best, world.state.time);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(false);
      announce('Paused.');
    }
  });

  announce('Lumen Drift. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
