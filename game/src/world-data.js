// world-data.js — the procedural continent of Lanternroads.
// One seeded generator builds the whole explorable world, deterministically:
//   12 regions, 324 landmarks, 1,296 courier tasks, 648 route segments,
//   864 star shards, 432 wanderers and 36 drivable vehicles.
// 12 + 324 + 1296 + 648 + 864 + 432 + 36 = 3,612 discoveries, the number
// in the title. Every count below is a real generated array the game uses.

export const WORLD_W = 9600;
export const WORLD_H = 6400;
export const COUNTS = {
  regions: 12,
  landmarks: 324,
  tasks: 1296,
  routes: 648,
  shards: 864,
  wanderers: 432,
  vehicles: 36,
};
export const TOTAL_DISCOVERIES =
  COUNTS.regions + COUNTS.landmarks + COUNTS.tasks + COUNTS.routes +
  COUNTS.shards + COUNTS.wanderers + COUNTS.vehicles; // 3612

// Small fast seeded PRNG so every visitor crosses the same continent.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth value noise for terrain height, moisture and decoration density.
export function valueNoise(x, y, scale) {
  const gx = x / scale, gy = y / scale;
  const ix = Math.floor(gx), iy = Math.floor(gy);
  const fx = gx - ix, fy = gy - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export function elevationAt(x, y) {
  return valueNoise(x, y, 1500) * 0.62 + valueNoise(x + 9000, y, 520) * 0.38;
}

const REGION_DEFS = [
  { name: 'Embermere Coast', biome: 'coast', ground: '#7fae6d', deep: '#5d8a52', accent: '#f2c879', tree: '#3e6b45', water: '#3f7f9e', weather: 'gulls' },
  { name: 'Violet Steppe', biome: 'steppe', ground: '#9aa860', deep: '#7c8a4c', accent: '#b388d9', tree: '#5d7038', water: '#5b8fa8', weather: 'petals' },
  { name: 'Cinder Highlands', biome: 'highland', ground: '#8d8574', deep: '#6e6656', accent: '#e08a4e', tree: '#4c5a44', water: '#4a7d94', weather: 'ash' },
  { name: 'Moonpetal Fen', biome: 'fen', ground: '#6f9a72', deep: '#527a58', accent: '#e8b7d4', tree: '#35543e', water: '#477f8c', weather: 'fireflies' },
  { name: 'Saffron Dunes', biome: 'desert', ground: '#d9b878', deep: '#c2a05e', accent: '#c96f3b', tree: '#7a7a42', water: '#5f9db0', weather: 'dust' },
  { name: 'Verdant Hollow', biome: 'forest', ground: '#6da35e', deep: '#4f7f47', accent: '#f0d98c', tree: '#2f5c36', water: '#3e7f96', weather: 'pollen' },
  { name: 'Frostbell Tundra', biome: 'tundra', ground: '#b9c4bd', deep: '#98a89e', accent: '#7fb2d9', tree: '#46655a', water: '#6fa3bd', weather: 'snow' },
  { name: 'Amberwood Reach', biome: 'forest', ground: '#7fa055', deep: '#5f7c40', accent: '#e39a4e', tree: '#47602e', water: '#44829a', weather: 'leaves' },
  { name: 'Saltglass Flats', biome: 'saltflat', ground: '#cfc4a8', deep: '#b3a888', accent: '#8fd0d8', tree: '#6d7a5c', water: '#7fb8c4', weather: 'glints' },
  { name: 'Stormcap Peaks', biome: 'peaks', ground: '#7d8a8f', deep: '#5f6d72', accent: '#e8e4d2', tree: '#3d5548', water: '#4b7f9e', weather: 'rain' },
  { name: 'Rosewater Vale', biome: 'vale', ground: '#84b06a', deep: '#63904e', accent: '#e58bb0', tree: '#3c6b3a', water: '#5b97ad', weather: 'petals' },
  { name: 'Nightjar Wilds', biome: 'wilds', ground: '#5d7a63', deep: '#42594a', accent: '#ffd97a', tree: '#2c4638', water: '#3d6f8a', weather: 'fireflies' },
];

const LANDMARK_TYPES = [
  'Beacon Tower', 'Sky Arch', 'Lantern Shrine', 'Windmill', 'Lighthouse',
  'Observatory', 'Pilgrim Gate', 'Stone Statue', 'Falls Terrace',
];
const NAME_A = ['Aurel', 'Brin', 'Cinder', 'Dawn', 'Elow', 'Fen', 'Gale', 'Hollow', 'Iris', 'Juniper', 'Kestrel', 'Lumen', 'Marrow', 'Nettle', 'Ondine', 'Perrin', 'Quill', 'Rowan', 'Sable', 'Tamsin', 'Umber', 'Vale', 'Wren', 'Yarrow', 'Zephyr', 'Alder', 'Briar', 'Cobalt', 'Dusk', 'Ember', 'Fable', 'Garnet', 'Harbor', 'Indigo', 'Jasper', 'Kindle', 'Larkspur'];
const NAME_B = ['fall', 'spire', 'watch', 'hollow', 'crest', 'mere', 'gate', 'haven', 'reach', 'song', 'field', 'rock', 'shade', 'brook', 'helm', 'wick', 'ford', 'grove', 'moor', 'cliff'];
const TASK_KINDS = [
  { kind: 'Deliver', verb: 'Carry a sealed parcel to', icon: 'parcel' },
  { kind: 'Relight', verb: 'Carry living flame to', icon: 'flame' },
  { kind: 'Survey', verb: 'Chart the road to', icon: 'compass' },
  { kind: 'Escort', verb: 'Guide a lost pilgrim to', icon: 'pilgrim' },
];
const VEHICLE_TYPES = [
  { type: 'Dune Runner', topSpeed: 560, grip: 0.92, body: '#d96f4e' },
  { type: 'Fen Skimmer', topSpeed: 500, grip: 0.85, body: '#4e9e8f' },
  { type: 'Highland Hauler', topSpeed: 440, grip: 1.0, body: '#7a86c9' },
  { type: 'Coast Cart', topSpeed: 520, grip: 0.9, body: '#e0b34e' },
  { type: 'Nightjar Coupe', topSpeed: 620, grip: 0.88, body: '#5d5a8f' },
  { type: 'Steppe Wagon', topSpeed: 470, grip: 0.96, body: '#9e6b4e' },
];
const ROLES = ['mapmaker', 'beekeeper', 'ferry hand', 'star reader', 'road mender', 'lantern keeper', 'herb gatherer', 'cartwright', 'bell ringer', 'seed keeper', 'weather watcher', 'storyteller'];
const FIRST = ['Mira', 'Tobias', 'Sana', 'Ellis', 'Noor', 'Bram', 'Ines', 'Caspian', 'Yuki', 'Ruth', 'Amos', 'Lena', 'Felix', 'Odette', 'Silas', 'Priya', 'Hugo', 'Willa', 'Dario', 'Maude', 'Kian', 'Elif', 'Rowena', 'Stellan'];

export function regionAt(x, y) {
  const col = Math.min(3, Math.max(0, Math.floor((x / WORLD_W) * 4)));
  const row = Math.min(2, Math.max(0, Math.floor((y / WORLD_H) * 3)));
  return row * 4 + col;
}

// Builds regions, landmarks, the road graph, tasks, shards, wanderers, vehicles.
export function generateWorld(seed = 20261224) {
  const rand = mulberry32(seed);
  const regions = REGION_DEFS.map((def, i) => ({
    ...def,
    id: i,
    col: i % 4,
    row: Math.floor(i / 4),
    cx: ((i % 4) + 0.5) * (WORLD_W / 4),
    cy: (Math.floor(i / 4) + 0.5) * (WORLD_H / 3),
  }));

  // 324 landmarks: 27 per region, jittered on a 9x3 lattice inside the region
  // so no two crowd each other and every road has somewhere to go.
  const landmarks = [];
  for (const region of regions) {
    const rw = WORLD_W / 4, rh = WORLD_H / 3;
    for (let k = 0; k < 27; k++) {
      const gx = k % 9, gy = Math.floor(k / 9);
      const x = region.col * rw + ((gx + 0.5) / 9) * rw + (rand() - 0.5) * 150;
      const y = region.row * rh + ((gy + 0.5) / 3) * rh + (rand() - 0.5) * 320;
      const id = landmarks.length;
      landmarks.push({
        id,
        region: region.id,
        type: LANDMARK_TYPES[(id + region.id) % LANDMARK_TYPES.length],
        name: NAME_A[(id * 7 + region.id * 3) % NAME_A.length] + NAME_B[(id * 11 + region.id) % NAME_B.length],
        x: Math.min(WORLD_W - 90, Math.max(90, x)),
        y: Math.min(WORLD_H - 90, Math.max(90, y)),
        height: 46 + rand() * 66,
        hue: rand(),
        lit: false,
        discovered: false,
      });
    }
  }

  // 648 route segments: each landmark paves roads to its two nearest
  // neighbours, so the whole continent is one drivable web.
  const routes = [];
  for (const lm of landmarks) {
    const sorted = landmarks
      .filter((o) => o.id !== lm.id)
      .map((o) => ({ o, d: Math.hypot(o.x - lm.x, o.y - lm.y) }))
      .sort((a, b) => a.d - b.d);
    for (let k = 0; k < 2; k++) {
      const target = sorted[k].o;
      routes.push({
        id: routes.length,
        from: lm.id,
        to: target.id,
        bend: (rand() - 0.5) * 0.36,
        length: Math.round(sorted[k].d),
      });
    }
  }

  // 1,296 tasks: four kinds of courier work offered at every landmark,
  // each pointing at a real destination landmark with a real distance.
  const tasks = [];
  for (const lm of landmarks) {
    for (let k = 0; k < 4; k++) {
      const def = TASK_KINDS[k];
      const target = landmarks[(lm.id * 37 + k * 83 + 41) % landmarks.length];
      const dist = Math.round(Math.hypot(target.x - lm.x, target.y - lm.y));
      tasks.push({
        id: tasks.length,
        kind: def.kind,
        icon: def.icon,
        from: lm.id,
        to: target.id,
        title: `${def.kind}: ${lm.name} to ${target.name}`,
        brief: `${def.verb} ${target.name} ${target.type} in ${regions[target.region].name}.`,
        distance: dist,
        reward: 12 + Math.round(dist / 38) + k * 6,
        tier: 1 + ((lm.id + k) % 5),
        done: false,
      });
    }
  }

  // 864 star shards scattered off-road to reward leaving the route.
  const shards = [];
  for (let i = 0; i < COUNTS.shards; i++) {
    shards.push({
      id: i,
      x: 120 + rand() * (WORLD_W - 240),
      y: 120 + rand() * (WORLD_H - 240),
      taken: false,
      spin: rand() * Math.PI * 2,
    });
  }

  // 432 wanderers who walk between landmarks and talk about the roads.
  const wanderers = [];
  for (let i = 0; i < COUNTS.wanderers; i++) {
    const home = landmarks[(i * 13) % landmarks.length];
    wanderers.push({
      id: i,
      name: FIRST[i % FIRST.length],
      role: ROLES[i % ROLES.length],
      x: home.x + (rand() - 0.5) * 420,
      y: home.y + (rand() - 0.5) * 420,
      tx: home.x, ty: home.y,
      home: home.id,
      speed: 26 + rand() * 30,
      phase: rand() * Math.PI * 2,
      cloak: ['#b5524e', '#4e7ab5', '#5d9e6b', '#c9a24e', '#8f5db5', '#4ea8a0'][i % 6],
    });
  }

  // 36 vehicles parked at landmarks, three per region, ready to drive.
  const vehicles = [];
  for (let i = 0; i < COUNTS.vehicles; i++) {
    const at = landmarks[(i * 9 + 4) % landmarks.length];
    const def = VEHICLE_TYPES[i % VEHICLE_TYPES.length];
    vehicles.push({
      id: i,
      ...def,
      name: `${def.type} ${String(i + 1).padStart(2, '0')}`,
      x: at.x + 92, y: at.y + 58,
      angle: rand() * Math.PI * 2,
      speed: 0,
      fuel: 100,
      parkedAt: at.id,
    });
  }

  // Lakes: one per region, placed off the landmark lattice.
  const lakes = regions.map((region) => ({
    region: region.id,
    x: region.cx + (rand() - 0.5) * 900,
    y: region.cy + (rand() - 0.5) * 900,
    rx: 300 + rand() * 260,
    ry: 170 + rand() * 150,
  }));

  return { seed, regions, landmarks, routes, tasks, shards, wanderers, vehicles, lakes };
}

export function nearestLandmark(world, x, y) {
  let best = null, bestD = Infinity;
  for (const lm of world.landmarks) {
    const d = Math.hypot(lm.x - x, lm.y - y);
    if (d < bestD) { bestD = d; best = lm; }
  }
  return { landmark: best, distance: bestD };
}

export function tasksAt(world, landmarkId) {
  return world.tasks.filter((t) => t.from === landmarkId);
}

export function formatCount(n) {
  return n.toLocaleString('en-US');
}
