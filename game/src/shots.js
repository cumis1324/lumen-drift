// Lumen Drift — the screenshot scenes behind ?shot=start|play|scan|end.
// One file, one job: play the real rules forward from a fresh world with a
// simple survey autopilot, so each frame is what a short game really looks
// like and the same seed always gives the same frame.

import { BELTS, HOME, RESOURCES, SHIP, STEP } from './config.js';
import { EVENT_DISCOVERED, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 3;
const PLAY_SECONDS = 100;
const SCAN_SECONDS = 120;
const END_SECONDS = 700;
const SAMPLE = STEP;

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest site worth flying to, beacons and fuel first when they matter. */
function pickTarget(state) {
  let best = null;
  let bestScore = Infinity;
  const consider = (site, bonus) => {
    if (site.found) return;
    const d = distance(state.ship.x, state.ship.y, site.x, site.y);
    const score = d - bonus;
    if (score < bestScore) { bestScore = score; best = site; }
  };
  for (const p of state.planets) consider(p, p.beacon ? 700 : 0);
  for (const d of state.derelicts) consider(d, state.fuel < 75 ? 1000 : 0);
  return best;
}

/** The nearest place that refuels the ship: home, a found fuel world, or an
 *  unscanned derelict (scanning one salvages fuel). */
function pickFuelStop(state) {
  let best = { x: HOME.x, y: HOME.y, radius: 46, name: HOME.name, kind: 'station' };
  let bestD = distance(state.ship.x, state.ship.y, HOME.x, HOME.y);
  for (const p of state.planets) {
    if (p.type !== 'fuel' || !p.found) continue;
    const d = distance(state.ship.x, state.ship.y, p.x, p.y);
    if (d < bestD) { bestD = d; best = { x: p.x, y: p.y, radius: p.radius + 30, name: p.name, kind: 'station' }; }
  }
  for (const d of state.derelicts) {
    if (d.found) continue;
    const dist = distance(state.ship.x, state.ship.y, d.x, d.y);
    if (dist < bestD) { bestD = dist; best = { x: d.x, y: d.y, radius: d.radius, name: d.name, kind: 'derelict', site: d }; }
  }
  return best;
}

/** Does the straight leg from the ship to (x, y) cross a rock belt? */
function legHitsBelt(ax, ay, bx, by, belt, pad) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((belt.x - ax) * dx + (belt.y - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return distance(cx, cy, belt.x, belt.y) < belt.radius + pad;
}

/** A waypoint around a belt: the side that keeps the whole leg shortest. */
function detourPoint(ship, target, belt) {
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const off = belt.radius + 150;
  const a = { x: belt.x + px * off, y: belt.y + py * off };
  const b = { x: belt.x - px * off, y: belt.y - py * off };
  const da = distance(ship.x, ship.y, a.x, a.y) + distance(a.x, a.y, target.x, target.y);
  const db = distance(ship.x, ship.y, b.x, b.y) + distance(b.x, b.y, target.x, target.y);
  return da <= db ? a : b;
}

/**
 * Fly to (x, y), detouring around any rock belt the straight leg would
 * cross. The detour waypoint lives on the state until the ship reaches it.
 */
function flyTo(world, x, y) {
  const state = world.state;
  const ship = state.ship;
  if (state.autoVia) {
    if (distance(ship.x, ship.y, state.autoVia.x, state.autoVia.y) < 110) state.autoVia = null;
    else { world.setNav(state.autoVia.x, state.autoVia.y); return; }
  }
  for (const belt of BELTS) {
    if (legHitsBelt(ship.x, ship.y, x, y, belt, 70)) {
      state.autoVia = detourPoint(ship, { x, y }, belt);
      world.setNav(state.autoVia.x, state.autoVia.y);
      return;
    }
  }
  world.setNav(x, y);
}

/**
 * One autopilot step: fly to the target and scan it, or detour for fuel.
 * Returns the input object for this fixed step.
 */
function autopilot(world) {
  const state = world.state;
  const ship = state.ship;
  const input = { up: false, down: false, left: false, right: false, scan: false, brake: false };

  if (state.scan) {
    input.scan = true;
    return input;
  }
  const speed = Math.hypot(ship.vx, ship.vy);
  if (state.fuel < 40 && !state.docked) {
    const stop = pickFuelStop(state);
    const d = distance(ship.x, ship.y, stop.x, stop.y);
    if (stop.kind === 'derelict') {
      if (d <= SHIP.scanRange + stop.radius - 12) { input.scan = true; return input; }
      flyTo(world, stop.x, stop.y);
      return input;
    }
    if (d > stop.radius + 30) {
      flyTo(world, stop.x, stop.y);
      return input;
    }
    if (speed > RESOURCES.dockSpeed) { input.brake = true; return input; }
    return input;
  }
  if (state.docked && state.fuel < 98) return input;
  const target = pickTarget(state);
  if (!target) return input;
  const d = distance(ship.x, ship.y, target.x, target.y);
  if (d <= SHIP.scanRange + target.radius - 12) {
    input.scan = true;
    return input;
  }
  flyTo(world, target.x, target.y);
  return input;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title over the live chart. play: a mid-survey flight with a
 * fresh discovery on screen. scan: a scan ring half-drawn around a world.
 * end: a finished survey — all seven beacons charted, if the pilot makes it.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'scan' && name !== 'end') {
    // Title over the Ember Reach system: two worlds in frame, not empty dark.
    state.ship.x = 1900;
    state.ship.y = 1250;
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, {}, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'scan') {
    let found = 0;
    let afterFirst = -1;
    for (let i = 0; i < SCAN_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world), false);
      if (events & EVENT_DISCOVERED) {
        found += 1;
        if (found === 1) afterFirst = 0;
      }
      if (afterFirst >= 0) afterFirst += 1;
      if (state.scan && state.scan.progress >= 0.55 && afterFirst > 0) break;
      if (events & EVENT_OVER) break;
    }
    state.toastTime = 0;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    for (let i = 0; i < END_SECONDS / STEP; i += 1) {
      const events = world.step(STEP, autopilot(world), false);
      if (events & EVENT_OVER) break;
    }
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  let found = 0;
  let settle = -1;
  for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
    const events = world.step(STEP, autopilot(world), false);
    if (events & EVENT_DISCOVERED) {
      found += 1;
      if (found >= 2) settle = 0;
    }
    if (settle >= 0) {
      settle += 1;
      if (settle > 1.2 / STEP) break;
    }
    if (events & EVENT_OVER) break;
  }
  return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
}
