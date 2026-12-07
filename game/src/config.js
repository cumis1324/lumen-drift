// Lumen Drift — tuning, fiction and the charted Verge.
// One file, one job: every number and name the world is built from lives here,
// so the world, the renderer and the screenshot scenes all agree on the same map.

export const WORLD = { width: 6400, height: 4200 };
export const SHIP = {
  radius: 14,
  accel: 300,
  maxSpeed: 360,
  drag: 0.12,
  brake: 2.4,
  thrustBurn: 3.5,
  scanRange: 175,
  scanTime: 1.6,
};
export const RESOURCES = {
  fuelMax: 100,
  hullMax: 100,
  solSeconds: 25,
  missionSols: 30,
  dockRadius: 95,
  dockSpeed: 42,
  stationRefuel: 26,
  planetRefuel: 16,
  derelictFuel: 45,
  asteroidDamage: 10,
  stormDamage: 4,
};
export const STEP = 1 / 60;
export const BEST_KEY = 'lumen-drift-best';

// Four systems, thirteen worlds, seven beacon worlds to chart before Sol 30.
// Positions are fixed so every seed shows the same chart; only the asteroids
// and the starfield are shuffled by the seed.
export const SYSTEMS = [
  { name: 'Ember Reach', x: 1700, y: 1150, tint: '#ff7a3c' },
  { name: 'Pale Choir', x: 3350, y: 850, tint: '#9fd8ff' },
  { name: 'Vermilion Deep', x: 4800, y: 1750, tint: '#ff4d6d' },
  { name: 'Hollow Crown', x: 5650, y: 3250, tint: '#c9a7ff' },
];

export const HOME = { name: 'Meridian Station', x: 700, y: 2100 };

// type: garden ocean ice desert volcanic gas crystal archive storm fuel toxic barren exotic
// beacon: one of the seven worlds the survey must chart. value: data points.
export const PLANETS = [
  { name: 'Vey', system: 0, x: 1480, y: 980, radius: 40, type: 'garden', beacon: true, value: 150, sea: '#2fae7d', land: '#7ddc9a', atmo: '#7fe0b2' },
  { name: 'Keth', system: 0, x: 1960, y: 1420, radius: 32, type: 'volcanic', beacon: true, value: 110, sea: '#3a0d08', land: '#ff5a1f', atmo: '#ff8a4d' },
  { name: 'Pell', system: 0, x: 1730, y: 760, radius: 24, type: 'barren', beacon: false, value: 40, sea: '#8a7a68', land: '#b8a88f', atmo: '#cbb89a' },
  { name: 'Thalassa', system: 1, x: 3120, y: 640, radius: 44, type: 'ocean', beacon: true, value: 120, sea: '#1d6fd1', land: '#3ec6a7', atmo: '#7fd4ff' },
  { name: 'Mirelle', system: 1, x: 3600, y: 1120, radius: 30, type: 'ice', beacon: false, value: 90, sea: '#cfe8ff', land: '#8fb8dd', atmo: '#dff1ff' },
  { name: 'Sable', system: 1, x: 3380, y: 480, radius: 48, type: 'gas', beacon: false, value: 100, sea: '#c98f4e', land: '#e8c07a', atmo: '#f2d49b' },
  { name: 'Zephra', system: 2, x: 4580, y: 1560, radius: 34, type: 'crystal', beacon: true, value: 180, sea: '#7a4fd0', land: '#c9a7ff', atmo: '#e0c8ff' },
  { name: 'Ondine', system: 2, x: 5050, y: 2010, radius: 36, type: 'fuel', beacon: false, value: 100, sea: '#0f7a5c', land: '#e0a53c', atmo: '#ffd27f' },
  { name: 'Rook', system: 2, x: 4760, y: 1330, radius: 28, type: 'desert', beacon: false, value: 80, sea: '#a8622a', land: '#e0a35c', atmo: '#f2c184' },
  { name: 'Ilyra', system: 3, x: 5420, y: 3030, radius: 38, type: 'archive', beacon: true, value: 200, sea: '#274b8f', land: '#9fc4ff', atmo: '#bcd6ff' },
  { name: 'Norvain', system: 3, x: 5880, y: 3480, radius: 30, type: 'exotic', beacon: true, value: 300, sea: '#12041f', land: '#ff4dd8', atmo: '#ff9df0' },
  { name: 'Caelum', system: 3, x: 5900, y: 2960, radius: 34, type: 'storm', beacon: true, value: 130, sea: '#5c5c8a', land: '#c9c9ff', atmo: '#dadaff' },
  { name: 'Bastion', system: 3, x: 5300, y: 3520, radius: 26, type: 'toxic', beacon: false, value: 70, sea: '#4d6b1f', land: '#a8c94d', atmo: '#d4e88a' },
];

export const DERELICTS = [
  { name: 'Derelict Kestrel', x: 2600, y: 2050, value: 60 },
  { name: 'Derelict Halcyon', x: 4300, y: 2950, value: 60 },
  { name: 'Derelict Morrow', x: 5450, y: 700, value: 60 },
];

export const BELTS = [
  { x: 2450, y: 1500, radius: 280, rocks: 26 },
  { x: 5050, y: 2650, radius: 320, rocks: 30 },
];

export const STORMS = [
  { x: 2900, y: 2600, radius: 190, driftX: 6, driftY: -4 },
  { x: 4400, y: 1100, radius: 170, driftX: -5, driftY: 5 },
];

export const TYPE_LINES = {
  garden: 'Garden world — biosignatures everywhere. The chart sings.',
  ocean: 'Ocean world — endless shallows, teeming with light.',
  ice: 'Ice world — frozen seas, quiet as a held breath.',
  desert: 'Desert world — dunes like a sleeping sea.',
  volcanic: 'Volcanic world — rivers of fire under black glass.',
  gas: 'Gas giant — bands of storm, wider than moons.',
  crystal: 'Crystal world — the whole crust hums one clear note.',
  archive: 'Archive world — a dead civilisation left its library open.',
  storm: 'Storm world — lightning that never stops, never repeats.',
  fuel: 'Fuel world — skim the clouds, tanks drink deep.',
  toxic: 'Toxic world — beautiful, and best admired from orbit.',
  barren: 'Barren world — dust, and the patience of dust.',
  exotic: 'Exotic world — physics here keeps different hours.',
};

export const RANKS = [
  { data: 1400, title: 'MASTER OF THE VERGE' },
  { data: 1000, title: 'GRAND CARTOGRAPHER' },
  { data: 600, title: 'SURVEYOR' },
  { data: 0, title: 'DRIFTER' },
];

export function rankFor(data) {
  for (const rank of RANKS) if (data >= rank.data) return rank.title;
  return 'DRIFTER';
}
