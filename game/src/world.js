// Lumen Drift — the world: the charted Verge, the ship, and the rules.
// One file, one job: build the state from config, then advance it one fixed
// step at a time — thrust and drift, scanning and discovery, fuel, hull and
// the mission clock. It never draws anything and never reads input.

import {
  BELTS, DERELICTS, HOME, PLANETS, RESOURCES, SHIP, STORMS, SYSTEMS, TYPE_LINES, WORLD,
} from './config.js';

export const EVENT_DISCOVERED = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_REFUEL = 8;
export const EVENT_STORM = 16;

export const KIND_PLANET = 'planet';
export const KIND_DERELICT = 'derelict';

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A fresh world for `seed`: fixed chart, shuffled asteroids and starfield. */
export function createWorld(random) {
  const state = {
    time: 0,
    sol: 1,
    fuel: RESOURCES.fuelMax,
    hull: RESOURCES.hullMax,
    data: 0,
    beacons: 0,
    beaconsTotal: PLANETS.filter((p) => p.beacon).length,
    sitesFound: 0,
    sitesTotal: PLANETS.length + DERELICTS.length,
    over: false,
    overKind: null,
    ship: { x: HOME.x + 130, y: HOME.y + 40, vx: 0, vy: 0, angle: -0.4, thrusting: false },
    planets: PLANETS.map((p) => ({ ...p, kind: KIND_PLANET, found: false, revealed: false })),
    derelicts: DERELICTS.map((d) => ({ ...d, kind: KIND_DERELICT, found: false, revealed: false, radius: 20 })),
    systems: SYSTEMS.map((s) => ({ ...s })),
    asteroids: [],
    storms: STORMS.map((s) => ({ ...s })),
    scan: null,
    log: [],
    toast: null,
    toastTime: 0,
    shake: 0,
    invulnerable: 0,
    inStorm: false,
    docked: null,
    trail: [],
    navTarget: null,
  };
  for (const belt of BELTS) {
    for (let i = 0; i < belt.rocks; i += 1) {
      const angle = random.next() * Math.PI * 2;
      const r = belt.radius * (0.55 + random.next() * 0.45);
      state.asteroids.push({
        x: belt.x + Math.cos(angle) * r,
        y: belt.y + Math.sin(angle) * r * 0.8,
        radius: 9 + random.next() * 13,
        spin: random.range(-0.6, 0.6),
        angle: random.next() * Math.PI * 2,
      });
    }
  }
  state.stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = layer === 0 ? 260 : layer === 1 ? 150 : 80;
    for (let i = 0; i < count; i += 1) {
      state.stars.push({
        x: random.next() * WORLD.width,
        y: random.next() * WORLD.height,
        layer,
        size: layer === 0 ? 1 : layer === 1 ? 1.6 : 2.4,
        twinkle: random.next() * Math.PI * 2,
      });
    }
  }
  state.nebulae = [];
  for (let i = 0; i < 14; i += 1) {
    state.nebulae.push({
      x: random.next() * WORLD.width,
      y: random.next() * WORLD.height,
      radius: random.range(420, 900),
      hue: random.pick(['#1d3a6e', '#4d1d5c', '#0f4d3a', '#5c2a1d']),
    });
  }
  return {
    state,
    reset() {
      const fresh = createWorld(random);
      Object.keys(state).forEach((key) => delete state[key]);
      Object.assign(state, fresh.state);
    },
    step,
    startScan,
    setNav,
  };

  function log(text) {
    state.log.push({ sol: state.sol, text });
    if (state.log.length > 6) state.log.shift();
  }

  function announceDiscovery(site, value) {
    state.data += value;
    state.sitesFound += 1;
    if (site.kind === KIND_PLANET && site.beacon) state.beacons += 1;
    log(`Sol ${state.sol} — ${site.name}: ${TYPE_LINES[site.type] ?? 'A silent wreck, picked clean by the dark.'} +${value} DATA`);
    state.toast = { title: `DISCOVERED — ${site.name.toUpperCase()}`, line: TYPE_LINES[site.type] ?? 'Derelict surveyed. Fuel and salvage recovered.', value };
    state.toastTime = 3.2;
    if (site.kind === KIND_PLANET && site.type === 'archive') {
      const system = state.planets.filter((p) => p.system === site.system && !p.found);
      for (const p of system) p.revealed = true;
      log(`Sol ${state.sol} — Archive uplink: ${system.length} site${system.length === 1 ? '' : 's'} in ${state.systems[site.system].name} revealed.`);
    }
    if (site.kind === KIND_DERELICT) {
      state.fuel = Math.min(RESOURCES.fuelMax, state.fuel + RESOURCES.derelictFuel);
      log(`Sol ${state.sol} — Salvaged +${RESOURCES.derelictFuel} FUEL from ${site.name}.`);
    }
    if (state.beacons >= state.beaconsTotal) endRun('victory');
  }

  function endRun(kind) {
    if (state.over) return;
    state.over = true;
    state.overKind = kind;
    if (kind === 'victory') log(`Sol ${state.sol} — ALL SEVEN BEACONS CHARTED. The Verge is yours.`);
    else if (kind === 'adrift') log(`Sol ${state.sol} — Tanks dry, adrift between the stars.`);
    else if (kind === 'destroyed') log(`Sol ${state.sol} — Hull failure. The Lumen is silent.`);
    else log(`Sol ${state.sol} — The survey window closed. The Verge keeps its secrets.`);
  }

  function nearestSite(x, y, onlyUnfound) {
    let best = null;
    let bestD = Infinity;
    const consider = (site) => {
      if (onlyUnfound && site.found) return;
      const d = distance(x, y, site.x, site.y);
      if (d < bestD) { bestD = d; best = site; }
    };
    for (const p of state.planets) consider(p);
    for (const d of state.derelicts) consider(d);
    return best;
  }

  /** Begin (or keep) a scan of `site` when the ship is in range. */
  function startScan(site) {
    if (!site || site.found || state.over) return false;
    if (distance(state.ship.x, state.ship.y, site.x, site.y) > SHIP.scanRange + site.radius) return false;
    state.scan = { site, progress: state.scan && state.scan.site === site ? state.scan.progress : 0 };
    return true;
  }

  /** Click-to-fly: the autopilot steers for this point until it arrives. */
  function setNav(x, y) {
    state.navTarget = { x: Math.max(40, Math.min(WORLD.width - 40, x)), y: Math.max(40, Math.min(WORLD.height - 40, y)) };
  }

  function step(dt, input, attract) {
    if (state.over) return 0;
    let events = 0;
    const ship = state.ship;
    state.time += dt;
    state.sol = Math.min(RESOURCES.missionSols, 1 + Math.floor(state.time / RESOURCES.solSeconds));
    if (state.time >= RESOURCES.missionSols * RESOURCES.solSeconds) {
      endRun('window');
      return EVENT_OVER;
    }
    if (state.toastTime > 0) state.toastTime -= dt;
    if (state.shake > 0) state.shake -= dt;
    if (state.invulnerable > 0) state.invulnerable -= dt;

    // --- steering: keys, or the click-to-fly autopilot ---
    let ax = 0;
    let ay = 0;
    if (state.navTarget) {
      const d = distance(ship.x, ship.y, state.navTarget.x, state.navTarget.y);
      const speed = Math.hypot(ship.vx, ship.vy);
      if (d < 70 || (d < 260 && speed < 60)) state.navTarget = null;
      else {
        const want = Math.min(SHIP.maxSpeed, d * 0.9);
        const tx = ((state.navTarget.x - ship.x) / d) * want;
        const ty = ((state.navTarget.y - ship.y) / d) * want;
        const ex = tx - ship.vx;
        const ey = ty - ship.vy;
        const err = Math.hypot(ex, ey);
        // Coast when already close to the wanted velocity: endless small
        // corrections burn fuel for nothing, and drag does the rest.
        if (err > 30) {
          const scale = Math.min(1, err / 150);
          ax = (ex / err) * SHIP.accel * scale;
          ay = (ey / err) * SHIP.accel * scale;
        }
      }
    } else {
      ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
      if (ax !== 0 || ay !== 0) {
        const mag = Math.hypot(ax, ay);
        ax = (ax / mag) * SHIP.accel;
        ay = (ay / mag) * SHIP.accel;
      }
      if (input.brake) {
        ship.vx *= Math.exp(-SHIP.brake * dt);
        ship.vy *= Math.exp(-SHIP.brake * dt);
      }
    }
    const thrusting = (ax !== 0 || ay !== 0) && state.fuel > 0;
    if (thrusting) {
      ship.vx += ax * dt;
      ship.vy += ay * dt;
      state.fuel = Math.max(0, state.fuel - SHIP.thrustBurn * dt);
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > SHIP.maxSpeed) { ship.vx = (ship.vx / speed) * SHIP.maxSpeed; ship.vy = (ship.vy / speed) * SHIP.maxSpeed; }
      ship.angle = Math.atan2(ay, ax);
      state.trail.push({ x: ship.x, y: ship.y, life: 0.5 });
    }
    ship.vx *= Math.exp(-SHIP.drag * dt);
    ship.vy *= Math.exp(-SHIP.drag * dt);
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    ship.x = Math.max(30, Math.min(WORLD.width - 30, ship.x));
    ship.y = Math.max(30, Math.min(WORLD.height - 30, ship.y));
    ship.thrusting = thrusting;
    for (const p of state.trail) p.life -= dt;
    state.trail = state.trail.filter((p) => p.life > 0);
    if (state.trail.length > 60) state.trail.shift();

    // --- drifting storms ---
    let insideStorm = false;
    for (const storm of state.storms) {
      storm.x += storm.driftX * dt;
      storm.y += storm.driftY * dt;
      if (storm.x < 200 || storm.x > WORLD.width - 200) storm.driftX *= -1;
      if (storm.y < 200 || storm.y > WORLD.height - 200) storm.driftY *= -1;
      if (distance(ship.x, ship.y, storm.x, storm.y) < storm.radius) insideStorm = true;
    }
    if (insideStorm && !state.inStorm) {
      log(`Sol ${state.sol} — Void storm! Hull taking damage — burn clear.`);
      events |= EVENT_STORM;
    }
    state.inStorm = insideStorm;
    if (insideStorm) {
      state.hull = Math.max(0, state.hull - RESOURCES.stormDamage * dt);
      if (state.hull <= 0) { endRun('destroyed'); return events | EVENT_OVER; }
    }

    // --- planets are solid: bounce off, no damage, a soft lesson ---
    for (const planet of state.planets) {
      const d = distance(ship.x, ship.y, planet.x, planet.y);
      const min = planet.radius + SHIP.radius;
      if (d < min && d > 0) {
        const nx = (ship.x - planet.x) / d;
        const ny = (ship.y - planet.y) / d;
        ship.x = planet.x + nx * min;
        ship.y = planet.y + ny * min;
        const dot = ship.vx * nx + ship.vy * ny;
        if (dot < 0) { ship.vx -= 1.8 * dot * nx; ship.vy -= 1.8 * dot * ny; }
      }
    }

    // --- asteroids bite ---
    if (state.invulnerable <= 0) {
      for (const rock of state.asteroids) {
        const d = distance(ship.x, ship.y, rock.x, rock.y);
        if (d < rock.radius + SHIP.radius - 2) {
          state.hull = Math.max(0, state.hull - RESOURCES.asteroidDamage);
          state.invulnerable = 1.2;
          state.shake = 0.5;
          const nx = (ship.x - rock.x) / (d || 1);
          const ny = (ship.y - rock.y) / (d || 1);
          ship.vx = nx * 220;
          ship.vy = ny * 220;
          log(`Sol ${state.sol} — Asteroid impact! Hull ${Math.round(state.hull)}.`);
          events |= EVENT_HIT;
          if (state.hull <= 0) { endRun('destroyed'); return events | EVENT_OVER; }
          break;
        }
      }
    }

    // --- docking: slow near home, a derelict's berth, or a fuel world ---
    state.docked = null;
    const speed = Math.hypot(ship.vx, ship.vy);
    const dockSpots = [
      { x: HOME.x, y: HOME.y, radius: 46, rate: RESOURCES.stationRefuel, name: HOME.name },
      ...state.planets.filter((p) => p.type === 'fuel' && p.found).map((p) => ({ x: p.x, y: p.y, radius: p.radius + 30, rate: RESOURCES.planetRefuel, name: p.name })),
    ];
    for (const spot of dockSpots) {
      if (distance(ship.x, ship.y, spot.x, spot.y) < spot.radius + 46 && speed < RESOURCES.dockSpeed) {
        state.docked = spot;
        if (state.fuel < RESOURCES.fuelMax) {
          state.fuel = Math.min(RESOURCES.fuelMax, state.fuel + spot.rate * dt);
          events |= EVENT_REFUEL;
        }
        break;
      }
    }

    // --- scanning: hold near a site and the survey completes ---
    if (input.scan) {
      const site = nearestSite(ship.x, ship.y, true);
      if (site && distance(ship.x, ship.y, site.x, site.y) <= SHIP.scanRange + site.radius) {
        if (!state.scan || state.scan.site !== site) state.scan = { site, progress: 0 };
        state.scan.progress += dt / SHIP.scanTime;
        if (state.scan.progress >= 1) {
          const found = state.scan.site;
          state.scan = null;
          found.found = true;
          announceDiscovery(found, found.value);
          events |= EVENT_DISCOVERED;
          if (state.over) return events | EVENT_OVER;
        }
      } else {
        state.scan = null;
      }
    } else {
      state.scan = null;
    }

    // --- out of fuel, dead in the water ---
    if (state.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 8 && !state.docked) {
      endRun('adrift');
      return events | EVENT_OVER;
    }
    if (attract) return events;
    return events;
  }
}
