// Lumen Drift — the renderer: everything the eye sees, on one canvas.
// One file, one job: paint the starfield, the charted worlds, the ship and
// the whole interface — HUD, discovery log, minimap, title and end screens —
// from the world state, at whatever size the window is.

import { HOME, RESOURCES, SHIP, WORLD, rankFor } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FONT = '"Segoe UI", system-ui, -apple-system, sans-serif';
const MONO = '"Cascadia Mono", "SF Mono", Consolas, "Liberation Mono", monospace';
const CYAN = '#7fd4ff';
const AMBER = '#ffd27f';
const GREEN = '#7fe0b2';
const RED = '#ff6b6b';
const PANEL = 'rgba(6, 14, 26, 0.74)';
const PANEL_LINE = 'rgba(127, 212, 255, 0.28)';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PANEL;
    ctx.strokeStyle = PANEL_LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function bar(x, y, w, h, fraction, color, label, value) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(6, w * clamp(fraction, 0, 1)), h, 4);
    ctx.fill();
    ctx.fillStyle = '#eaf6ff';
    ctx.font = `700 13px ${MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${label} ${value}`, x + 8, y + h / 2 + 0.5);
  }

  function drawBackground(view, state, time) {
    const { w, h } = view;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#070b1a');
    g.addColorStop(0.55, '#05070f');
    g.addColorStop(1, '#0a0616');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    for (const neb of state.nebulae) {
      const sx = neb.x - view.camX;
      const sy = neb.y - view.camY;
      if (sx < -neb.radius || sx > w + neb.radius || sy < -neb.radius || sy > h + neb.radius) continue;
      const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.radius);
      rg.addColorStop(0, neb.hue + '2e');
      rg.addColorStop(1, neb.hue + '00');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(sx, sy, neb.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const star of state.stars) {
      const par = 1 - star.layer * 0.22;
      const sx = star.x * par - view.camX * par;
      const sy = star.y * par - view.camY * par;
      const wx = ((sx % WORLD.width) + WORLD.width) % WORLD.width;
      const wy = ((sy % WORLD.height) + WORLD.height) % WORLD.height;
      if (wx < -4 || wx > w + 4 || wy < -4 || wy > h + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
      ctx.globalAlpha = tw * (0.5 + star.layer * 0.2);
      ctx.fillStyle = star.layer === 2 ? '#cfe8ff' : '#ffffff';
      ctx.fillRect(wx, wy, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawStorms(view, state, time) {
    for (const storm of state.storms) {
      const sx = storm.x - view.camX;
      const sy = storm.y - view.camY;
      const pulse = 0.5 + 0.2 * Math.sin(time * 2 + storm.x);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(time * 0.12);
      const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, storm.radius);
      rg.addColorStop(0, 'rgba(150, 80, 255, 0.05)');
      rg.addColorStop(0.7, `rgba(150, 80, 255, ${0.14 * pulse})`);
      rg.addColorStop(1, 'rgba(150, 80, 255, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, 0, storm.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(190, 140, 255, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, storm.radius * 0.82, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      ctx.fillStyle = '#c9a7ff';
      ctx.font = `700 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('VOID STORM', sx, sy - storm.radius - 8);
    }
  }

  function drawPlanet(view, planet, time, state) {
    const sx = planet.x - view.camX;
    const sy = planet.y - view.camY;
    if (sx < -160 || sx > view.w + 160 || sy < -160 || sy > view.h + 160) return;
    const r = planet.radius;
    ctx.save();
    ctx.shadowColor = planet.atmo;
    ctx.shadowBlur = 18;
    const g = ctx.createRadialGradient(sx - r * 0.4, sy - r * 0.4, r * 0.1, sx, sy, r);
    g.addColorStop(0, planet.land);
    g.addColorStop(0.55, planet.sea);
    g.addColorStop(1, '#0a0a18');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.clip();
    if (planet.type === 'gas') {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      for (let i = -2; i <= 2; i += 1) ctx.fillRect(sx - r, sy + i * r * 0.32, r * 2, r * 0.14);
    } else {
      ctx.fillStyle = planet.land;
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.ellipse(sx - r * 0.3, sy - r * 0.2, r * 0.42, r * 0.22, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + r * 0.35, sy + r * 0.3, r * 0.3, r * 0.18, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    const shade = ctx.createLinearGradient(sx - r, sy - r, sx + r, sy + r);
    shade.addColorStop(0, 'rgba(4,6,16,0)');
    shade.addColorStop(1, 'rgba(4,6,16,0.55)');
    ctx.fillStyle = shade;
    ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
    ctx.restore();
    ctx.strokeStyle = planet.atmo;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (planet.type === 'gas' || planet.type === 'crystal') {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.35);
      ctx.strokeStyle = planet.type === 'gas' ? 'rgba(232, 192, 122, 0.75)' : 'rgba(201, 167, 255, 0.7)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    const scanning = state.scan && state.scan.site === planet;
    if (scanning) {
      ctx.strokeStyle = CYAN;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 12, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(127, 212, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Names, markers and status float only when the world itself is on
    // screen: a label without its planet reads as a stray line at the edge.
    if (sx < -10 || sx > view.w + 10 || sy < -10 || sy > view.h + 10) return;
    if (planet.beacon && !planet.found) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 3);
      ctx.fillStyle = `rgba(255, 210, 127, ${pulse})`;
      ctx.font = '700 15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('◆', sx, sy - r - 26);
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText(planet.name.toUpperCase(), sx, sy - r - 10);
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = planet.found ? GREEN : planet.revealed ? AMBER : 'rgba(207, 232, 255, 0.75)';
    const sub = planet.found
      ? `CHARTED  +${planet.value}`
      : planet.revealed
        ? `${planet.type.toUpperCase()} · ${planet.value} DATA`
        : planet.beacon ? 'BEACON WORLD · UNCHARTED' : 'UNCHARTED';
    ctx.fillText(sub, sx, sy + r + 16);
  }

  function drawDerelict(view, site, time, state) {
    const sx = site.x - view.camX;
    const sy = site.y - view.camY;
    if (sx < -80 || sx > view.w + 80 || sy < -80 || sy > view.h + 80) return;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.sin(time * 0.4 + site.x) * 0.08);
    ctx.strokeStyle = site.found ? GREEN : '#b8c4d4';
    ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(40, 52, 72, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-22, -6); ctx.lineTo(10, -8); ctx.lineTo(24, 0); ctx.lineTo(10, 8); ctx.lineTo(-22, 6); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = AMBER;
    ctx.beginPath(); ctx.arc(4, 0, 3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const scanning = state.scan && state.scan.site === site;
    if (scanning) {
      ctx.strokeStyle = CYAN;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, 34, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 12px ${FONT}`;
    if (sx < -10 || sx > view.w + 10 || sy < -10 || sy > view.h + 10) return;
    ctx.fillText(site.name.toUpperCase(), sx, sy - 34);
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = site.found ? GREEN : AMBER;
    ctx.fillText(site.found ? 'SALVAGED  +60' : 'DERELICT · FUEL +45', sx, sy + 48);
  }

  function drawHome(view, state, time) {
    const sx = HOME.x - view.camX;
    const sy = HOME.y - view.camY;
    if (sx < -120 || sx > view.w + 120 || sy < -120 || sy > view.h + 120) return;
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.2);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(time * 0.15);
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 2;
    ctx.fillStyle = 'rgba(20, 48, 38, 0.9)';
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * 26;
      const py = Math.sin(a) * 26;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.rotate(-time * 0.15);
    ctx.fillStyle = `rgba(127, 224, 178, ${pulse})`;
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 13px ${FONT}`;
    ctx.fillText('MERIDIAN STATION', sx, sy - 40);
    ctx.font = `600 11px ${FONT}`;
    ctx.fillStyle = GREEN;
    ctx.fillText('HOME · DOCK TO REFUEL', sx, sy + 44);
  }

  function drawShip(view, state, time) {
    const ship = state.ship;
    const sx = ship.x - view.camX;
    const sy = ship.y - view.camY;
    for (const p of state.trail) {
      const tx = p.x - view.camX;
      const ty = p.y - view.camY;
      ctx.globalAlpha = (p.life / 0.5) * 0.5;
      ctx.fillStyle = '#ffb35c';
      ctx.beginPath();
      ctx.arc(tx, ty, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    if (ship.thrusting) {
      const flick = 14 + Math.sin(time * 42) * 5 + Math.random() * 4;
      const fg = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
      fg.addColorStop(0, 'rgba(255, 220, 140, 0.95)');
      fg.addColorStop(1, 'rgba(255, 90, 31, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-12, -5); ctx.lineTo(-12 - flick, 0); ctx.lineTo(-12, 5); ctx.closePath();
      ctx.fill();
    }
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#dfe9f5';
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(-12, -11); ctx.lineTo(-6, 0); ctx.lineTo(-12, 11); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#12283d';
    ctx.beginPath(); ctx.arc(6, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = CYAN;
    ctx.beginPath(); ctx.arc(6, 0, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (state.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) {
      ctx.strokeStyle = 'rgba(255, 107, 107, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawNav(view, state) {
    if (!state.navTarget) return;
    const sx = state.ship.x - view.camX;
    const sy = state.ship.y - view.camY;
    const tx = state.navTarget.x - view.camX;
    const ty = state.navTarget.y - view.camY;
    ctx.save();
    ctx.strokeStyle = 'rgba(127, 212, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = CYAN;
    ctx.beginPath(); ctx.arc(tx, ty, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx - 14, ty); ctx.lineTo(tx + 14, ty); ctx.moveTo(tx, ty - 14); ctx.lineTo(tx, ty + 14); ctx.stroke();
    ctx.restore();
  }

  function drawHud(view, state) {
    const { w } = view;
    panel(14, 12, 250, 74);
    bar(24, 22, 230, 20, state.fuel / RESOURCES.fuelMax, state.fuel < 25 ? RED : AMBER, 'FUEL', `${Math.round(state.fuel)}`);
    bar(24, 52, 230, 20, state.hull / RESOURCES.hullMax, state.hull < 30 ? RED : GREEN, 'HULL', `${Math.round(state.hull)}`);

    panel(w / 2 - 190, 12, 380, 74);
    ctx.textAlign = 'center';
    ctx.fillStyle = AMBER;
    ctx.font = `700 15px ${MONO}`;
    ctx.fillText(`BEACONS  ${state.beacons}/${state.beaconsTotal}      DATA  ${state.data}`, w / 2, 34);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(`SOL ${state.sol} / ${RESOURCES.missionSols}  ·  SURVEY ${Math.round((state.sitesFound / state.sitesTotal) * 100)}%  ·  ${state.sitesFound}/${state.sitesTotal} SITES`, w / 2, 58);
    ctx.fillStyle = 'rgba(207, 232, 255, 0.75)';
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('Chart all seven beacon worlds before Sol 30', w / 2, 76);

    drawMinimap(view, state);

    panel(14, view.h - 24 - state.log.length * 19 - 30, 540, state.log.length * 19 + 30);
    ctx.textAlign = 'left';
    ctx.fillStyle = CYAN;
    ctx.font = `700 11px ${FONT}`;
    ctx.fillText('— DISCOVERY LOG —', 26, view.h - 24 - state.log.length * 19 - 12);
    ctx.font = `600 12.5px ${FONT}`;
    state.log.forEach((entry, i) => {
      ctx.fillStyle = i === state.log.length - 1 ? '#ffffff' : 'rgba(207, 232, 255, 0.8)';
      ctx.fillText(entry.text, 26, view.h - 24 - state.log.length * 19 + 8 + i * 19);
    });

    if (state.toast && state.toastTime > 0) {
      const alpha = clamp(state.toastTime, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      const tw = 560;
      panel(w / 2 - tw / 2, 100, tw, 64);
      ctx.textAlign = 'center';
      ctx.fillStyle = AMBER;
      ctx.font = `700 16px ${FONT}`;
      ctx.fillText(state.toast.title, w / 2, 124);
      ctx.fillStyle = '#ffffff';
      ctx.font = `600 13px ${FONT}`;
      ctx.fillText(`${state.toast.line}  (+${state.toast.value} DATA)`, w / 2, 148);
      ctx.restore();
    }

    let hint = 'WASD / ARROWS thrust · CLICK set course · E scan · SPACE brake · P pause';
    if (state.docked) hint = `DOCKED at ${state.docked.name} — refuelling…`;
    else if (state.scan) hint = 'SCANNING… hold steady';
    else if (state.fuel < 25) hint = 'LOW FUEL — dock at Meridian Station, a derelict, or fuel world Ondine';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(207, 232, 255, 0.85)';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText(hint, w / 2, view.h - 10);
  }

  function drawMinimap(view, state) {
    const mw = 210;
    const mh = 140;
    const mx = view.w - mw - 14;
    const my = 12;
    panel(mx - 6, my - 6, mw + 12, mh + 30);
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    ctx.save();
    ctx.beginPath();
    ctx.rect(mx, my, mw, mh);
    ctx.clip();
    ctx.fillStyle = 'rgba(10, 18, 36, 0.9)';
    ctx.fillRect(mx, my, mw, mh);
    for (const storm of state.storms) {
      ctx.fillStyle = 'rgba(150, 80, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(mx + storm.x * sx, my + storm.y * sy, Math.max(3, storm.radius * sx), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const planet of state.planets) {
      ctx.fillStyle = planet.found ? GREEN : planet.beacon ? AMBER : '#8fb8dd';
      const px = mx + planet.x * sx;
      const py = my + planet.y * sy;
      if (planet.beacon && !planet.found) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(px, py, planet.found ? 3.5 : 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const d of state.derelicts) {
      ctx.fillStyle = d.found ? GREEN : '#b8c4d4';
      ctx.fillRect(mx + d.x * sx - 2, my + d.y * sy - 2, 4, 4);
    }
    ctx.fillStyle = GREEN;
    ctx.fillRect(mx + HOME.x * sx - 3, my + HOME.y * sy - 3, 6, 6);
    const shipX = mx + state.ship.x * sx;
    const shipY = my + state.ship.y * sy;
    ctx.save();
    ctx.translate(shipX, shipY);
    ctx.rotate(state.ship.angle);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(6, 0); ctx.lineTo(-4, -4); ctx.lineTo(-4, 4); ctx.closePath();
    ctx.fill();
    ctx.restore();
    const vw = (view.w / WORLD.width) * mw;
    const vh = (view.h / WORLD.height) * mh;
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      clamp(mx + (view.camX + view.w / 2) * sx - vw / 2, mx, mx + mw - vw),
      clamp(my + (view.camY + view.h / 2) * sy - vh / 2, my, my + mh - vh),
      vw, vh,
    );
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `700 10px ${FONT}`;
    ctx.fillText('THE VERGE · ◆ BEACON · ● WORLD', mx + mw / 2, my + mh + 16);
  }

  function drawTitle(view, state, best) {
    const { w, h } = view;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(5, 7, 15, 0.25)');
    g.addColorStop(1, 'rgba(5, 7, 15, 0.82)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#eaf6ff';
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText('LUMEN DRIFT', w / 2, h / 2 - 118);
    ctx.shadowBlur = 0;
    ctx.fillStyle = AMBER;
    ctx.font = `600 19px ${FONT}`;
    ctx.fillText('A deep-range survey of the Verge — chart the seven beacon worlds', w / 2, h / 2 - 82);
    panel(w / 2 - 300, h / 2 - 52, 600, 118);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText('Fuel is the route. Time is the price. Every discovery changes the next move.', w / 2, h / 2 - 24);
    ctx.fillText('Scan worlds · Salvage derelicts · Dock to refuel · Mind the storms and the rocks', w / 2, h / 2 + 2);
    ctx.fillStyle = 'rgba(207, 232, 255, 0.8)';
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText('WASD / ARROWS thrust  ·  CLICK set course  ·  E scan  ·  SPACE brake  ·  P pause', w / 2, h / 2 + 34);
    const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 350);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText('CLICK OR PRESS SPACE TO LAUNCH', w / 2, h / 2 + 108);
    ctx.globalAlpha = 1;
    if (best > 0) {
      ctx.fillStyle = AMBER;
      ctx.font = `700 14px ${MONO}`;
      ctx.fillText(`BEST SURVEY  ${best} DATA`, w / 2, h / 2 + 140);
    }
    ctx.fillStyle = 'rgba(207, 232, 255, 0.6)';
    ctx.font = `600 12px ${FONT}`;
    ctx.fillText('SS Lumen · Meridian Station · Sol 1 of 30', w / 2, h - 24);
  }

  function drawPaused(view) {
    const { w, h } = view;
    ctx.fillStyle = 'rgba(5, 7, 15, 0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText('PAUSED', w / 2, h / 2 - 8);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText('Press P or click to keep flying', w / 2, h / 2 + 26);
  }

  function drawOver(view, state, best) {
    const { w, h } = view;
    ctx.fillStyle = 'rgba(5, 7, 15, 0.72)';
    ctx.fillRect(0, 0, w, h);
    const kind = state.overKind;
    const title = kind === 'victory' ? 'THE VERGE, CHARTED' : kind === 'adrift' ? 'ADRIFT' : kind === 'destroyed' ? 'HULL LOST' : 'WINDOW CLOSED';
    const line = kind === 'victory'
      ? 'All seven beacon worlds charted. The survey office salutes you, Captain.'
      : kind === 'adrift'
        ? 'Tanks dry, between the stars. The rescue beacon is already lit.'
        : kind === 'destroyed'
          ? 'The Lumen broke apart among the rocks. The chart survives.'
          : 'Sol 30 has passed. The Verge keeps the rest of its secrets — for now.';
    ctx.textAlign = 'center';
    ctx.shadowColor = kind === 'victory' ? AMBER : RED;
    ctx.shadowBlur = 22;
    ctx.fillStyle = kind === 'victory' ? AMBER : '#ffffff';
    ctx.font = `800 52px ${FONT}`;
    ctx.fillText(title, w / 2, h / 2 - 118);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eaf6ff';
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(line, w / 2, h / 2 - 84);
    panel(w / 2 - 280, h / 2 - 56, 560, 150);
    const rows = [
      [`DATA`, `${state.data}`],
      [`BEACONS`, `${state.beacons} / ${state.beaconsTotal}`],
      [`SITES CHARTED`, `${state.sitesFound} / ${state.sitesTotal}`],
      [`SOLS FLOWN`, `${state.sol} / ${RESOURCES.missionSols}`],
      [`FUEL LEFT`, `${Math.round(state.fuel)}`],
      [`HULL LEFT`, `${Math.round(state.hull)}`],
    ];
    ctx.font = `700 15px ${MONO}`;
    rows.forEach((row, i) => {
      const y = h / 2 - 30 + i * 22;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(207, 232, 255, 0.8)';
      ctx.fillText(row[0], w / 2 - 250, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(row[1], w / 2 + 250, y);
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = AMBER;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText(`RANK: ${rankFor(state.data)}`, w / 2, h / 2 + 122);
    if (state.data > best) {
      ctx.fillStyle = GREEN;
      ctx.font = `700 14px ${MONO}`;
      ctx.fillText('NEW BEST SURVEY', w / 2, h / 2 + 148);
    }
    const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 350);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 16px ${FONT}`;
    ctx.fillText('PRESS SPACE TO FLY AGAIN', w / 2, h / 2 + 182);
    ctx.globalAlpha = 1;
  }

  /** Paint one frame. `screen` is one of the SCREEN_* constants. */
  function draw(state, screen, best, time = 0) {
    const view = fit();
    const ship = state.ship;
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * 10 * state.shake : 0;
    view.camX = clamp(ship.x - view.w / 2, 0, Math.max(0, WORLD.width - view.w)) + shakeX;
    view.camY = clamp(ship.y - view.h / 2, 0, Math.max(0, WORLD.height - view.h)) + shakeY;
    if (screen === SCREEN_TITLE) {
      view.camX = clamp(ship.x - view.w / 2, 0, WORLD.width - view.w);
      view.camY = clamp(ship.y - view.h / 2, 0, WORLD.height - view.h);
    }
    drawBackground(view, state, time);
    ctx.fillStyle = 'rgba(207, 232, 255, 0.5)';
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'center';
    for (const system of state.systems) {
      const sx = system.x - view.camX;
      const sy = system.y - view.camY;
      if (sx < -200 || sx > view.w + 200 || sy < -200 || sy > view.h + 200) continue;
      // Never ghost a label through the HUD band at the top of the frame.
      if (sy - 210 < 100) continue;
      ctx.fillText(system.name.toUpperCase(), sx, sy - 210);
    }
    drawStorms(view, state, time);
    for (const rock of state.asteroids) {
      const sx = rock.x - view.camX;
      const sy = rock.y - view.camY;
      if (sx < -40 || sx > view.w + 40 || sy < -40 || sy > view.h + 40) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rock.angle + time * rock.spin * 0.1);
      ctx.fillStyle = '#6b6257';
      ctx.strokeStyle = '#8a7a68';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const rr = rock.radius * (0.8 + ((i * 37) % 10) / 40);
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    for (const planet of state.planets) drawPlanet(view, planet, time, state);
    for (const site of state.derelicts) drawDerelict(view, site, time, state);
    drawHome(view, state, time);
    drawNav(view, state);
    drawShip(view, state, time);
    if (screen === SCREEN_TITLE) drawTitle(view, state, best);
    else if (screen === SCREEN_PAUSED) { drawHud(view, state); drawPaused(view); }
    else if (screen === SCREEN_OVER) { drawHud(view, state); drawOver(view, state, best); }
    else drawHud(view, state);
  }

  return { draw, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER };
}
