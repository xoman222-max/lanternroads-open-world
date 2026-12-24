// main.js — Lanternroads game loop: walking and driving physics, the courier
// task chain, relighting landmarks, wanderers, day/night, saving and input.
// The one-sentence mechanic: drive or walk a procedural continent along
// glowing routes, relighting 324 landmarks to unlock 1,296 courier tasks.

import {
  WORLD_W, WORLD_H, COUNTS, generateWorld, nearestLandmark, tasksAt, regionAt, elevationAt,
} from './world-data.js';
import {
  drawTerrain, drawRoads, drawNavRoute, drawProps, drawShards,
  drawLandmark, drawWeather, drawCloudShadows, worldToScreen,
} from './render-world.js';
import { drawCourier, drawVehicle, drawWanderer, drawSpeechBubble } from './render-actors.js';
import {
  drawTitleBanner, drawTaskCard, drawMinimap, drawFullMap, drawJournal,
  drawBottomBar, drawSpeedometer, drawStamina, drawPrompt, drawToast, drawStartScreen,
} from './hud-map.js';
import { LanternAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const audio = new LanternAudio();

const world = generateWorld(20261224);
const spawn = nearestLandmark(world, 3550, 3350).landmark;

const state = {
  world,
  player: {
    x: spawn.x + 120, y: spawn.y + 96, vx: 0, vy: 0,
    angle: -0.6, stepPhase: 0, stepTimer: 0,
  },
  driving: null,
  cam: { x: spawn.x, y: spawn.y, zoom: 0.92 },
  targetZoom: 0.92,
  keys: new Set(),
  mouse: { x: 0, y: 0, down: false },
  time: 0,
  timeOfDay: 0.36,
  started: false,
  paused: false,
  mapOpen: false,
  journalOpen: false,
  activeTask: null,
  chainStep: 1,
  tasksDone: 0,
  litCount: 0,
  shardsTaken: 0,
  renown: 0,
  stamina: 1,
  toast: null,
  prompt: '',
  waypoint: null,
  particles: [],
  floaters: [],
  regionId: regionAt(spawn.x, spawn.y),
  regionName: '',
  clockLabel: '',
  frozen: false,
  saveTimer: 0,
};

function daylight() {
  // 0 at midnight, 1 at noon, smooth dawn and dusk shoulders.
  const sun = Math.sin((state.timeOfDay - 0.25) * Math.PI * 2);
  return Math.min(1, Math.max(0.06, 0.55 + sun * 0.62));
}

function clockLabel() {
  const mins = Math.floor(state.timeOfDay * 24 * 60);
  const hh = String(Math.floor(mins / 60)).padStart(2, '0');
  const mm = String(mins % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function showToast(title, sub = '') {
  state.toast = { title, sub, ttl: 3.4 };
  statusEl.textContent = sub ? `${title}. ${sub}` : title;
}

function burst(x, y, color, n = 26, speed = 150) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    const s = speed * (0.35 + Math.random() * 0.8);
    state.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
      ttl: 0.9 + Math.random() * 0.5, color, r: 2.4 + Math.random() * 3,
    });
  }
}

function floater(x, y, text, color = '#ffd97a') {
  state.floaters.push({ x, y, text, color, ttl: 1.8 });
}

// ---- tasks and landmarks -------------------------------------------------

function takeTaskFrom(landmark, kindIndex = null) {
  const board = tasksAt(world, landmark.id).filter((t) => !t.done);
  if (!board.length) return null;
  const task = kindIndex === null
    ? board[state.chainStep % board.length]
    : board[kindIndex % board.length];
  state.activeTask = task;
  return task;
}

// The opening task is the nearest job on the home board, so the first
// route teaches walking, the gold line and arrival within a minute.
function takeNearestTaskFrom(landmark) {
  const board = tasksAt(world, landmark.id).filter((t) => !t.done);
  if (!board.length) return null;
  const task = board.sort((a, b) => a.distance - b.distance)[0];
  state.activeTask = task;
  return task;
}

function completeActiveTask() {
  const task = state.activeTask;
  if (!task) return;
  task.done = true;
  state.tasksDone++;
  const bonus = (state.chainStep - 1) * 4;
  const gained = task.reward + bonus;
  state.renown += gained;
  const target = world.landmarks[task.to];
  burst(target.x, target.y - 40, '#ffd97a', 34, 190);
  floater(target.x, target.y - 120, `+${gained} renown`);
  audio.taskDone();
  state.chainStep++;
  const next = takeTaskFrom(target);
  showToast(
    `Task complete: ${task.title}`,
    next ? `+${gained} renown · Next: ${next.title}` : `+${gained} renown`,
  );
  saveGame();
}

function relight(landmark) {
  if (landmark.lit) return;
  landmark.lit = true;
  landmark.discovered = true;
  state.litCount++;
  state.renown += 25;
  burst(landmark.x, landmark.y - landmark.height, '#ffb042', 44, 220);
  floater(landmark.x, landmark.y - landmark.height - 46, `${landmark.name} relit · +25`);
  audio.beaconLit();
  showToast(
    `${landmark.name} ${landmark.type} relit`,
    `${state.litCount} of ${COUNTS.landmarks} landmarks burning · its 4 tasks are on the board`,
  );
  saveGame();
}

// ---- persistence ---------------------------------------------------------

const SAVE_KEY = 'lanternroads-save-v1';

function saveGame() {
  if (shotMode) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      lit: world.landmarks.filter((lm) => lm.lit).map((lm) => lm.id),
      takenShards: world.shards.filter((s) => s.taken).map((s) => s.id),
      doneTasks: world.tasks.filter((t) => t.done).map((t) => t.id),
      tasksDone: state.tasksDone,
      shardsTaken: state.shardsTaken,
      renown: state.renown,
      chainStep: state.chainStep,
      x: state.player.x, y: state.player.y,
    }));
  } catch { /* private mode: play on without saving */ }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const save = JSON.parse(raw);
    for (const id of save.lit || []) if (world.landmarks[id]) world.landmarks[id].lit = true;
    for (const id of save.takenShards || []) if (world.shards[id]) world.shards[id].taken = true;
    for (const id of save.doneTasks || []) if (world.tasks[id]) world.tasks[id].done = true;
    state.litCount = world.landmarks.filter((lm) => lm.lit).length;
    state.tasksDone = save.tasksDone || 0;
    state.shardsTaken = save.shardsTaken || 0;
    state.renown = save.renown || 0;
    state.chainStep = save.chainStep || 1;
    if (typeof save.x === 'number') { state.player.x = save.x; state.player.y = save.y; }
    return true;
  } catch {
    return false;
  }
}

// ---- interaction ---------------------------------------------------------

function nearestVehicle(x, y) {
  let best = null, bestD = Infinity;
  for (const v of world.vehicles) {
    const d = Math.hypot(v.x - x, v.y - y);
    if (d < bestD) { bestD = d; best = v; }
  }
  return { vehicle: best, distance: bestD };
}

function currentPrompt() {
  const p = state.player;
  if (state.driving) {
    const near = nearestLandmark(world, p.x, p.y);
    if (near.distance < 150 && !near.landmark.lit && Math.abs(state.driving.speed) < 30) {
      return `E — step out and relight ${near.landmark.name}`;
    }
    return 'E — step out of the vehicle';
  }
  const { vehicle, distance } = nearestVehicle(p.x, p.y);
  if (distance < 105) return `E — drive the ${vehicle.name} (${vehicle.type})`;
  const near = nearestLandmark(world, p.x, p.y);
  if (near.distance < 135) {
    if (!near.landmark.lit) return `E — relight ${near.landmark.name} ${near.landmark.type}`;
    if (state.activeTask && state.activeTask.to === near.landmark.id) return 'Arriving — task completes here';
    return `E — take courier work at ${near.landmark.name}`;
  }
  return '';
}

function interact() {
  const p = state.player;
  if (state.driving) {
    const v = state.driving;
    v.speed = 0;
    p.x = v.x + Math.cos(v.angle + Math.PI / 2) * 62;
    p.y = v.y + Math.sin(v.angle + Math.PI / 2) * 62;
    p.vx = 0; p.vy = 0;
    state.driving = null;
    state.targetZoom = 0.92;
    audio.door();
    audio.setEngine(0, false);
    return;
  }
  const { vehicle, distance } = nearestVehicle(p.x, p.y);
  if (distance < 105) {
    state.driving = vehicle;
    vehicle.steerVis = 0;
    p.x = vehicle.x; p.y = vehicle.y;
    state.targetZoom = 0.7;
    audio.door();
    showToast(`Driving the ${vehicle.name}`, `${vehicle.type} · top speed ${Math.round(vehicle.topSpeed * 0.36)} km/h · E to step out`);
    return;
  }
  const near = nearestLandmark(world, p.x, p.y);
  if (near.distance < 135) {
    if (!near.landmark.lit) { relight(near.landmark); return; }
    const task = takeTaskFrom(near.landmark);
    if (task) {
      audio.taskTaken();
      showToast(`Task taken: ${task.title}`, task.brief);
    }
  }
}

// ---- movement ------------------------------------------------------------

function inLake(x, y) {
  for (const lake of world.lakes) {
    const dx = (x - lake.x) / lake.rx, dy = (y - lake.y) / lake.ry;
    if (dx * dx + dy * dy < 1) return lake;
  }
  return null;
}

function collideLandmarks(body, radius) {
  for (const lm of world.landmarks) {
    const dx = body.x - lm.x, dy = body.y - lm.y;
    const d = Math.hypot(dx, dy);
    const min = radius + 30;
    if (d > 0.01 && d < min) {
      body.x = lm.x + (dx / d) * min;
      body.y = lm.y + (dy / d) * min;
      return lm;
    }
  }
  return null;
}

function updateWalking(dt) {
  const p = state.player;
  let ix = 0, iy = 0;
  if (state.keys.has('a') || state.keys.has('arrowleft')) ix -= 1;
  if (state.keys.has('d') || state.keys.has('arrowright')) ix += 1;
  if (state.keys.has('w') || state.keys.has('arrowup')) iy -= 1;
  if (state.keys.has('s') || state.keys.has('arrowdown')) iy += 1;
  const len = Math.hypot(ix, iy) || 1;
  const wantRun = state.keys.has('shift') && state.stamina > 0.02;
  const lake = inLake(p.x, p.y);
  const slope = elevationAt(p.x, p.y);
  let maxSpeed = wantRun ? 342 : 196;
  if (lake) maxSpeed *= 0.45;
  maxSpeed *= 1.08 - slope * 0.22;
  if (ix || iy) {
    const accel = 1500;
    p.vx += (ix / len) * accel * dt;
    p.vy += (iy / len) * accel * dt;
    p.angle = Math.atan2(iy, ix);
    if (wantRun) state.stamina = Math.max(0, state.stamina - dt * 0.24);
  } else {
    state.stamina = Math.min(1, state.stamina + dt * 0.16);
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > maxSpeed) {
    p.vx = (p.vx / speed) * maxSpeed;
    p.vy = (p.vy / speed) * maxSpeed;
  }
  const friction = Math.pow(0.0018, dt);
  if (!ix && !iy) { p.vx *= friction; p.vy *= friction; }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.min(WORLD_W - 40, Math.max(40, p.x));
  p.y = Math.min(WORLD_H - 40, Math.max(40, p.y));
  collideLandmarks(p, 16);
  if (speed > 24) {
    p.stepPhase += dt * (wantRun ? 13 : 9);
    p.stepTimer -= dt;
    if (p.stepTimer <= 0) {
      p.stepTimer = wantRun ? 0.27 : 0.38;
      if (lake) audio.splash(); else audio.footstep();
      if (wantRun && !lake) burst(p.x, p.y + 4, 'rgba(220,205,170,0.8)', 2, 42);
    }
  }
}

function updateDriving(dt) {
  const v = state.driving;
  const p = state.player;
  const throttle = (state.keys.has('w') || state.keys.has('arrowup') ? 1 : 0)
    - (state.keys.has('s') || state.keys.has('arrowdown') ? 1 : 0);
  const steer = (state.keys.has('a') || state.keys.has('arrowleft') ? -1 : 0)
    + (state.keys.has('d') || state.keys.has('arrowright') ? 1 : 0);
  const lake = inLake(v.x, v.y);
  const topSpeed = v.topSpeed * (lake ? 0.4 : 1) * (v.fuel > 0 ? 1 : 0.25);
  if (throttle > 0) v.speed += 330 * dt * (1 - Math.max(0, v.speed) / (topSpeed * 1.15));
  else if (throttle < 0) v.speed -= (v.speed > 8 ? 620 : 210) * dt;
  if (state.keys.has(' ')) v.speed -= Math.sign(v.speed) * 760 * dt;
  v.speed -= v.speed * 0.32 * dt;
  v.speed = Math.min(topSpeed, Math.max(-150, v.speed));
  if (Math.abs(v.speed) < 2 && !throttle) v.speed = 0;
  const steerRate = 1.85 * v.grip * Math.min(1, Math.abs(v.speed) / 190);
  v.angle += steer * steerRate * dt * Math.sign(v.speed || 1);
  v.steerVis = steer * 0.42;
  v.x += Math.cos(v.angle) * v.speed * dt;
  v.y += Math.sin(v.angle) * v.speed * dt;
  v.x = Math.min(WORLD_W - 50, Math.max(50, v.x));
  v.y = Math.min(WORLD_H - 50, Math.max(50, v.y));
  const hit = collideLandmarks(v, 44);
  if (hit && Math.abs(v.speed) > 130) {
    v.speed *= -0.22;
    audio.bump();
    burst(v.x, v.y, '#c9cfd6', 12, 120);
    showToast(`Bumped ${hit.name}`, 'The landmark is fine. The paint is not.');
  }
  if (Math.abs(v.speed) > 12) v.fuel = Math.max(0, v.fuel - dt * 0.55);
  const near = nearestLandmark(world, v.x, v.y);
  if (near.distance < 170 && Math.abs(v.speed) < 20 && near.landmark.lit) {
    v.fuel = Math.min(100, v.fuel + dt * 9);
  }
  p.x = v.x; p.y = v.y; p.angle = v.angle;
  p.vx = Math.cos(v.angle) * v.speed;
  p.vy = Math.sin(v.angle) * v.speed;
  if (Math.abs(v.speed) > 260 && Math.random() < 0.55) {
    burst(v.x - Math.cos(v.angle) * 48, v.y - Math.sin(v.angle) * 48,
      lake ? 'rgba(170,220,240,0.9)' : 'rgba(222,206,168,0.85)', 2, 60);
  }
  audio.setEngine(Math.abs(v.speed) / v.topSpeed, true);
}

function updateWanderers(dt) {
  const p = state.player;
  for (const npc of world.wanderers) {
    if (Math.hypot(npc.x - p.x, npc.y - p.y) > 2600) continue;
    const dx = npc.tx - npc.x, dy = npc.ty - npc.y;
    const d = Math.hypot(dx, dy);
    if (d < 36) {
      const next = world.landmarks[Math.floor(Math.random() * world.landmarks.length)];
      // Mostly local errands, occasionally a long road to another region.
      const dest = Math.random() < 0.78
        ? world.landmarks[(npc.home + Math.floor(Math.random() * 27)) % world.landmarks.length]
        : next;
      npc.tx = dest.x + (Math.random() - 0.5) * 160;
      npc.ty = dest.y + (Math.random() - 0.5) * 160;
      npc.home = dest.id;
    } else {
      npc.x += (dx / d) * npc.speed * dt;
      npc.y += (dy / d) * npc.speed * dt;
    }
  }
}

function checkPickupsAndArrival() {
  const p = state.player;
  for (const shard of world.shards) {
    if (shard.taken) continue;
    if (Math.abs(shard.x - p.x) > 70 || Math.abs(shard.y - p.y) > 70) continue;
    if (Math.hypot(shard.x - p.x, shard.y - p.y) < (state.driving ? 58 : 42)) {
      shard.taken = true;
      state.shardsTaken++;
      state.renown += 3;
      burst(shard.x, shard.y - 12, '#ffd97a', 14, 110);
      floater(shard.x, shard.y - 44, `Star shard ${state.shardsTaken}/${COUNTS.shards}`);
      audio.shard();
      saveGame();
    }
  }
  if (state.activeTask) {
    const target = world.landmarks[state.activeTask.to];
    if (Math.hypot(target.x - p.x, target.y - p.y) < 118) completeActiveTask();
  }
  for (const lm of world.landmarks) {
    if (!lm.discovered && Math.hypot(lm.x - p.x, lm.y - p.y) < 420) {
      lm.discovered = true;
      if (state.started && !shotMode) {
        showToast(`Discovered ${lm.name} ${lm.type}`, world.regions[lm.region].name);
      }
    }
  }
}

// ---- update and render ---------------------------------------------------

function update(dt) {
  state.time += dt;
  state.timeOfDay = (state.timeOfDay + dt / 360) % 1;
  if (state.toast) {
    state.toast.ttl -= dt;
    if (state.toast.ttl <= 0) state.toast = null;
  }
  for (const particle of state.particles) {
    particle.ttl -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 190 * dt;
  }
  state.particles = state.particles.filter((pt) => pt.ttl > 0);
  for (const f of state.floaters) { f.ttl -= dt; f.y -= 34 * dt; }
  state.floaters = state.floaters.filter((f) => f.ttl > 0);

  if (state.started && !state.paused && !state.mapOpen && !state.journalOpen) {
    if (state.driving) updateDriving(dt);
    else updateWalking(dt);
    updateWanderers(dt);
    checkPickupsAndArrival();
  }
  // Camera follows with velocity lookahead and a gentle mouse lean.
  const p = state.player;
  const lookX = p.vx * 0.34 + (state.mouse.x / Math.max(1, view.w) - 0.5) * 130;
  const lookY = p.vy * 0.34 + (state.mouse.y / Math.max(1, view.h) - 0.5) * 90;
  const ease = 1 - Math.pow(0.0016, dt);
  state.cam.x += (p.x + lookX - state.cam.x) * ease;
  state.cam.y += (p.y + lookY - state.cam.y) * ease;
  state.cam.zoom += (state.targetZoom - state.cam.zoom) * Math.min(1, dt * 4);
  const regionId = regionAt(p.x, p.y);
  if (regionId !== state.regionId) {
    state.regionId = regionId;
    if (state.started && !shotMode) {
      const region = world.regions[regionId];
      showToast(region.name, `27 landmarks · weather: ${region.weather}`);
    }
  }
  state.regionName = world.regions[state.regionId].name;
  state.clockLabel = clockLabel();
  state.prompt = state.started ? currentPrompt() : '';
  audio.ambientTick(dt, daylight());
  state.saveTimer -= dt;
  if (state.saveTimer <= 0) { state.saveTimer = 12; saveGame(); }
}

const view = { w: 1280, h: 480 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function render() {
  const cam = state.cam;
  const light = daylight();
  drawTerrain(ctx, world, cam, view, state.time);
  drawRoads(ctx, world, cam, view);
  if (state.waypoint) {
    drawNavRoute(ctx, cam, view, state.player.x, state.player.y,
      state.waypoint.x, state.waypoint.y, state.time);
  }
  if (state.activeTask) {
    const target = world.landmarks[state.activeTask.to];
    drawNavRoute(ctx, cam, view, state.player.x, state.player.y,
      target.x, target.y, state.time);
  }
  drawShards(ctx, world, cam, view, state.time);
  drawProps(ctx, world, cam, view, state.time);

  // Actors and landmarks sorted by depth so tall things overlap correctly.
  const drawList = [];
  for (const lm of world.landmarks) {
    if (Math.abs(lm.x - cam.x) < view.w / cam.zoom && Math.abs(lm.y - cam.y) < view.h / cam.zoom + 300) {
      drawList.push({ y: lm.y, draw: () => drawLandmark(ctx, world, cam, view, lm, state.time, light) });
    }
  }
  for (const npc of world.wanderers) {
    if (Math.hypot(npc.x - state.player.x, npc.y - state.player.y) < 1500) {
      const showLabel = Math.hypot(npc.x - state.player.x, npc.y - state.player.y) < 430;
      drawList.push({ y: npc.y, draw: () => drawWanderer(ctx, cam, view, npc, state.time, showLabel) });
    }
  }
  for (const v of world.vehicles) {
    drawList.push({ y: v.y + 8, draw: () => drawVehicle(ctx, cam, view, v, state.time, state.driving === v) });
  }
  if (!state.driving) {
    drawList.push({ y: state.player.y + 6, draw: () => drawCourier(ctx, cam, view, state.player, state.time) });
  }
  drawList.sort((a, b) => a.y - b.y);
  for (const item of drawList) item.draw();

  // Particles and floating reward text.
  for (const pt of state.particles) {
    const [sx, sy] = worldToScreen(cam, view, pt.x, pt.y);
    ctx.globalAlpha = Math.min(1, pt.ttl * 1.6);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(sx, sy, pt.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    const [sx, sy] = worldToScreen(cam, view, f.x, f.y);
    ctx.globalAlpha = Math.min(1, f.ttl);
    ctx.fillStyle = 'rgba(18,24,38,0.75)';
    ctx.fillText(f.text, sx + 1.5, sy + 1.5);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, sx, sy);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  drawCloudShadows(ctx, cam, view, state.time);
  const region = world.regions[state.regionId];
  drawWeather(ctx, view, region.weather, state.time, light);

  // Day/night tint and vignette.
  if (light < 0.92) {
    ctx.fillStyle = `rgba(16,24,58,${(0.92 - light) * 0.52})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  const vignette = ctx.createRadialGradient(
    view.w / 2, view.h / 2, Math.min(view.w, view.h) * 0.42,
    view.w / 2, view.h / 2, Math.max(view.w, view.h) * 0.78,
  );
  vignette.addColorStop(0, 'rgba(10,14,24,0)');
  vignette.addColorStop(1, 'rgba(10,14,24,0.34)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, view.w, view.h);

  // Nearest wanderer's road talk.
  if (state.started && !state.driving && !state.mapOpen && !state.journalOpen) {
    let nearest = null, nearestD = 190;
    for (const npc of world.wanderers) {
      const d = Math.hypot(npc.x - state.player.x, npc.y - state.player.y);
      if (d < nearestD) { nearestD = d; nearest = npc; }
    }
    if (nearest) {
      const [sx, sy] = worldToScreen(cam, view, nearest.x, nearest.y);
      const lines = roadTalk(nearest);
      drawSpeechBubble(ctx, sx, sy - 74 * cam.zoom, lines);
    }
  }

  // HUD.
  if (!state.mapOpen && !state.journalOpen) {
    drawTitleBanner(ctx, view, state);
    drawTaskCard(ctx, view, state);
    drawMinimap(ctx, view, state);
    drawBottomBar(ctx, view, state);
    if (state.driving) drawSpeedometer(ctx, view, state);
    else if (state.started) drawStamina(ctx, view, state);
  }
  if (state.prompt && !state.mapOpen && !state.journalOpen) drawPrompt(ctx, view, state.prompt);
  if (state.toast && !state.mapOpen) drawToast(ctx, view, state.toast);
  if (state.journalOpen) drawJournal(ctx, view, state);
  if (state.mapOpen) drawFullMap(ctx, view, state);
  if (!state.started) drawStartScreen(ctx, view, state, state.time);
  if (state.paused && state.started) {
    ctx.fillStyle = 'rgba(8,12,22,0.5)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.fillStyle = '#ffd97a';
    ctx.font = '900 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to ride on', view.w / 2, view.h / 2);
    ctx.textAlign = 'left';
  }
}

function roadTalk(npc) {
  const home = world.landmarks[npc.home];
  const talks = [
    [`${npc.name}, ${npc.role}.`, `The road to ${home.name} is kind today.`],
    [`${npc.name}, ${npc.role}.`, home.lit ? `${home.name} burns bright again.` : `${home.name} still waits for flame.`],
    [`${npc.name}, ${npc.role}.`, 'Follow the gold route, keeper.'],
    [`${npc.name}, ${npc.role}.`, 'Star shards hide off the roads.'],
    [`${npc.name}, ${npc.role}.`, 'A parked vehicle beats sore feet.'],
  ];
  return talks[npc.id % talks.length];
}

// ---- input ---------------------------------------------------------------

function beginGame() {
  if (state.started) return;
  state.started = true;
  audio.ensureStarted();
  showToast('The route is yours', 'Follow the gold line · E at landmarks and vehicles · M for the continent map');
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  audio.ensureStarted();
  if (!state.started && (key === 'enter' || key === ' ')) { beginGame(); return; }
  state.keys.add(key);
  if (key === 'e' && state.started && !state.mapOpen && !state.journalOpen) interact();
  if (key === 'm' && state.started) { state.mapOpen = !state.mapOpen; state.journalOpen = false; }
  if (key === 'j' && state.started) { state.journalOpen = !state.journalOpen; state.mapOpen = false; }
  if (key === 'p' && state.started) state.paused = !state.paused;
  if (key === 'n') showToast(audio.toggleMute() ? 'Sound off' : 'Sound on');
  if (key === 'h' && state.started) state.started = false;
  if (key === 'c') state.waypoint = null;
  if (key === 'escape') { state.mapOpen = false; state.journalOpen = false; }
});
window.addEventListener('keyup', (event) => state.keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => state.keys.clear());

canvas.addEventListener('mousemove', (event) => {
  state.mouse.x = event.clientX;
  state.mouse.y = event.clientY;
});
canvas.addEventListener('mousedown', (event) => {
  audio.ensureStarted();
  if (!state.started) { beginGame(); return; }
  if (state.mapOpen) {
    // Clicking the continent map drops a waypoint there.
    const margin = 18, legendW = 268;
    const mapW = view.w - margin * 2 - legendW - 14;
    const mapH = view.h - margin * 2 - 64;
    const mx = event.clientX - (margin + 18);
    const my = event.clientY - (margin + 56);
    if (mx >= 0 && my >= 0 && mx <= mapW && my <= mapH) {
      state.waypoint = { x: (mx / mapW) * WORLD_W, y: (my / mapH) * WORLD_H };
      showToast('Waypoint set', 'White-gold route drawn · C clears it');
    }
    return;
  }
  // Clicking the world sets a waypoint to walk or drive toward.
  const wx = state.cam.x + (event.clientX - view.w / 2) / state.cam.zoom;
  const wy = state.cam.y + (event.clientY - view.h / 2) / state.cam.zoom;
  state.waypoint = {
    x: Math.min(WORLD_W - 40, Math.max(40, wx)),
    y: Math.min(WORLD_H - 40, Math.max(40, wy)),
  };
});
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  state.targetZoom = Math.min(1.55, Math.max(0.42, state.targetZoom * (event.deltaY < 0 ? 1.1 : 0.9)));
}, { passive: false });

// ---- screenshot staging ----------------------------------------------------
// ?shot=map|foot|drive|night stages a real scene of the game itself at a
// fixed time so the four entry screenshots are honest renders.

function stageShot(mode) {
  state.started = true;
  state.frozen = true;
  state.time = 12.5;
  // A believable mid-journey save: many beacons lit along the roads.
  world.landmarks.forEach((lm, i) => { if (i % 4 !== 3) lm.lit = true; lm.discovered = true; });
  state.litCount = world.landmarks.filter((lm) => lm.lit).length;
  state.tasksDone = 23;
  state.shardsTaken = 41;
  state.renown = 612;
  state.chainStep = 4;

  const scenic = world.landmarks
    .filter((lm) => lm.region === 5)
    .sort((a, b) => Math.hypot(a.x - 3900, a.y - 3300) - Math.hypot(b.x - 3900, b.y - 3300))[0];
  const p = state.player;

  if (mode === 'map') {
    state.timeOfDay = 0.38;
    p.x = scenic.x + 140; p.y = scenic.y + 110;
    takeTaskFrom(scenic, 0);
    state.mapOpen = true;
  } else if (mode === 'foot') {
    state.timeOfDay = 0.34;
    scenic.lit = false;
    state.litCount--;
    p.x = scenic.x + 98; p.y = scenic.y + 84;
    p.angle = Math.atan2(scenic.y - p.y, scenic.x - p.x);
    takeTaskFrom(scenic, 1);
    // Gather wanderers in frame, spread wide so nobody hides the courier.
    const footOffsets = [[-280, 190], [-205, 225], [-130, 185], [225, 200], [300, 160]];
    world.wanderers.slice(0, 5).forEach((npc, i) => {
      npc.x = scenic.x + footOffsets[i][0];
      npc.y = scenic.y + footOffsets[i][1];
      npc.home = scenic.id;
    });
    state.cam.zoom = 1.02;
    state.targetZoom = 1.02;
  } else if (mode === 'drive') {
    state.timeOfDay = 0.42;
    const v = world.vehicles[4];
    const road = world.routes.find((r) => r.from === scenic.id);
    const target = world.landmarks[road.to];
    v.x = scenic.x + 190; v.y = scenic.y + 120;
    v.angle = Math.atan2(target.y - v.y, target.x - v.x);
    v.speed = 468;
    v.fuel = 78;
    state.driving = v;
    p.x = v.x; p.y = v.y; p.angle = v.angle;
    p.vx = Math.cos(v.angle) * v.speed;
    p.vy = Math.sin(v.angle) * v.speed;
    takeTaskFrom(scenic, 0);
    state.cam.zoom = 0.82;
    state.targetZoom = 0.82;
  } else if (mode === 'night') {
    state.timeOfDay = 0.92;
    const nightLake = world.lakes[11];
    const shrine = world.landmarks
      .filter((lm) => lm.region === 11)
      .sort((a, b) => Math.hypot(b.x - nightLake.x, b.y - nightLake.y)
        - Math.hypot(a.x - nightLake.x, a.y - nightLake.y))[0];
    p.x = shrine.x + 100; p.y = shrine.y + 84;
    p.angle = Math.atan2(shrine.y - p.y, shrine.x - p.x);
    takeTaskFrom(shrine, 1);
    const v = world.vehicles[10];
    v.x = shrine.x - 285; v.y = shrine.y + 150; v.angle = -0.25;
    const nightOffsets = [[-260, 230], [-170, 200], [300, 220], [380, 170], [-360, 130]];
    world.wanderers.slice(6, 11).forEach((npc, i) => {
      npc.x = shrine.x + nightOffsets[i][0];
      npc.y = shrine.y + nightOffsets[i][1];
      npc.home = shrine.id;
    });
    state.cam.zoom = 1.0;
    state.targetZoom = 1.0;
    // Keep the courier unobscured: no wanderer stands on the lantern light.
    for (const npc of world.wanderers) {
      if (Math.hypot(npc.x - p.x, npc.y - p.y) < 205) npc.x += 560;
    }
  }
  state.cam.x = p.x;
  state.cam.y = p.y;
  state.regionId = regionAt(p.x, p.y);
  state.regionName = world.regions[state.regionId].name;
  state.clockLabel = clockLabel();
  state.prompt = currentPrompt();
}

// ---- boot ------------------------------------------------------------------

if (shotMode) {
  stageShot(shotMode);
} else {
  const hadSave = loadGame();
  if (!world.landmarks[spawn.id].lit && !hadSave) {
    // The home beacon starts lit so the first task board is open.
    world.landmarks[spawn.id].lit = true;
    state.litCount = 1;
  }
  takeNearestTaskFrom(spawn);
  state.cam.x = state.player.x;
  state.cam.y = state.player.y;
  state.regionName = world.regions[state.regionId].name;
  state.clockLabel = clockLabel();
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (!state.frozen) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
