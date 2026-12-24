// render-world.js — draws the continent: terrain, lakes, the 648-route road
// web, forests and peaks, the 324 pseudo-3D landmarks, shards and weather.
// The camera is a plain {x, y, zoom} centred on the player.

import { WORLD_W, WORLD_H, hash2, valueNoise, elevationAt, regionAt } from './world-data.js';

export function worldToScreen(cam, view, x, y) {
  return [(x - cam.x) * cam.zoom + view.w / 2, (y - cam.y) * cam.zoom + view.h / 2];
}

export function visibleBounds(cam, view, pad = 260) {
  const hw = view.w / 2 / cam.zoom + pad;
  const hh = view.h / 2 / cam.zoom + pad;
  return { x0: cam.x - hw, y0: cam.y - hh, x1: cam.x + hw, y1: cam.y + hh };
}

function mixColor(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function drawTerrain(ctx, world, cam, view, time) {
  const b = visibleBounds(cam, view, 0);
  ctx.fillStyle = '#274b5e';
  ctx.fillRect(0, 0, view.w, view.h);
  // Patchwork ground cells tinted by elevation and region palette.
  const cell = 240;
  const gx0 = Math.floor(Math.max(0, b.x0) / cell), gx1 = Math.floor(Math.min(WORLD_W, b.x1) / cell);
  const gy0 = Math.floor(Math.max(0, b.y0) / cell), gy1 = Math.floor(Math.min(WORLD_H, b.y1) / cell);
  for (let gy = gy0; gy <= gy1; gy++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const x = gx * cell, y = gy * cell;
      const region = world.regions[regionAt(x + cell / 2, y + cell / 2)];
      const e = elevationAt(x + cell / 2, y + cell / 2);
      const [sx, sy] = worldToScreen(cam, view, x, y);
      const s = cell * cam.zoom + 1;
      ctx.fillStyle = mixColor(region.deep, region.ground, 0.25 + e * 0.75);
      ctx.fillRect(sx, sy, s, s);
      // Soft meadow blotches so the ground never reads as a flat grid.
      const blotch = hash2(gx * 3 + 11, gy * 5 + 7);
      if (blotch > 0.45) {
        ctx.fillStyle = mixColor(region.ground, region.accent, 0.16);
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.ellipse(sx + s * (0.25 + blotch * 0.5), sy + s * (0.3 + hash2(gx, gy) * 0.4), s * 0.42, s * 0.26, blotch * 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }
  // Continent edge: a pale cliff rim where land meets the surrounding sea.
  const [ex0, ey0] = worldToScreen(cam, view, 0, 0);
  const [ex1, ey1] = worldToScreen(cam, view, WORLD_W, WORLD_H);
  ctx.strokeStyle = 'rgba(240,226,190,0.85)';
  ctx.lineWidth = Math.max(3, 14 * cam.zoom);
  ctx.strokeRect(ex0, ey0, ex1 - ex0, ey1 - ey0);
  drawLakes(ctx, world, cam, view, time);
}

function drawLakes(ctx, world, cam, view, time) {
  for (const lake of world.lakes) {
    const [sx, sy] = worldToScreen(cam, view, lake.x, lake.y);
    const rx = lake.rx * cam.zoom, ry = lake.ry * cam.zoom;
    if (sx + rx < 0 || sy + ry < 0 || sx - rx > view.w || sy - ry > view.h) continue;
    const region = world.regions[lake.region];
    ctx.fillStyle = 'rgba(238,228,196,0.9)';
    ctx.beginPath(); ctx.ellipse(sx, sy, rx * 1.06, ry * 1.1, 0, 0, Math.PI * 2); ctx.fill();
    const grad = ctx.createRadialGradient(sx - rx * 0.3, sy - ry * 0.4, rx * 0.1, sx, sy, rx);
    grad.addColorStop(0, mixColor(region.water, '#cfe8ef', 0.45));
    grad.addColorStop(1, region.water);
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const wy = sy - ry * 0.5 + i * ry * 0.32;
      const wob = Math.sin(time * 1.4 + i * 1.7 + lake.region) * 6 * cam.zoom;
      ctx.beginPath();
      ctx.moveTo(sx - rx * 0.55 + wob, wy);
      ctx.quadraticCurveTo(sx, wy - 7 * cam.zoom, sx + rx * 0.55 + wob, wy);
      ctx.stroke();
    }
  }
}

export function routeCurvePoint(world, route, t) {
  const a = world.landmarks[route.from];
  const c = world.landmarks[route.to];
  const mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2;
  const dx = c.x - a.x, dy = c.y - a.y;
  const bendX = mx - dy * route.bend, bendY = my + dx * route.bend;
  const u = 1 - t;
  return [
    u * u * a.x + 2 * u * t * bendX + t * t * c.x,
    u * u * a.y + 2 * u * t * bendY + t * t * c.y,
  ];
}

function traceRoute(ctx, world, cam, view, route) {
  const a = world.landmarks[route.from];
  const c = world.landmarks[route.to];
  const [ax, ay] = worldToScreen(cam, view, a.x, a.y);
  const [cx, cy] = worldToScreen(cam, view, c.x, c.y);
  const mx = (ax + cx) / 2, my = (ay + cy) / 2;
  const bendX = mx - (cy - ay) * route.bend;
  const bendY = my + (cx - ax) * route.bend;
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.quadraticCurveTo(bendX, bendY, cx, cy);
}

export function drawRoads(ctx, world, cam, view) {
  const b = visibleBounds(cam, view, 500);
  const near = world.routes.filter((r) => {
    const a = world.landmarks[r.from], c = world.landmarks[r.to];
    return Math.max(a.x, c.x) > b.x0 && Math.min(a.x, c.x) < b.x1 &&
           Math.max(a.y, c.y) > b.y0 && Math.min(a.y, c.y) < b.y1;
  });
  ctx.lineCap = 'round';
  // Three passes: dark verge, pale packed earth, worn centre line.
  const passes = [
    { width: 30, style: 'rgba(96,78,52,0.55)' },
    { width: 22, style: '#cdb27e' },
    { width: 13, style: '#dec794' },
  ];
  for (const pass of passes) {
    ctx.strokeStyle = pass.style;
    ctx.lineWidth = Math.max(1.5, pass.width * cam.zoom);
    for (const route of near) { traceRoute(ctx, world, cam, view, route); ctx.stroke(); }
  }
  ctx.strokeStyle = 'rgba(255,248,225,0.75)';
  ctx.lineWidth = Math.max(1, 2.4 * cam.zoom);
  ctx.setLineDash([14 * cam.zoom, 18 * cam.zoom]);
  for (const route of near) { traceRoute(ctx, world, cam, view, route); ctx.stroke(); }
  ctx.setLineDash([]);
}

// The glowing navigation route to the active task target, drawn over roads
// and cross-country alike, with marching chevrons.
export function drawNavRoute(ctx, cam, view, fromX, fromY, toX, toY, time) {
  const [ax, ay] = worldToScreen(cam, view, fromX, fromY);
  const [bx, by] = worldToScreen(cam, view, toX, toY);
  const mx = (ax + bx) / 2 - (by - ay) * 0.12;
  const my = (ay + by) / 2 + (bx - ax) * 0.12;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,176,66,0.35)';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
  ctx.strokeStyle = '#ffb042';
  ctx.lineWidth = 4.5;
  ctx.setLineDash([16, 12]);
  ctx.lineDashOffset = -time * 90;
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
  ctx.setLineDash([]);
  // Destination beacon pillar so the goal reads from far away.
  const pulse = 1 + Math.sin(time * 3.2) * 0.16;
  ctx.fillStyle = 'rgba(255,196,86,0.20)';
  ctx.beginPath(); ctx.ellipse(bx, by, 44 * pulse, 15 * pulse, 0, 0, Math.PI * 2); ctx.fill();
  const beam = ctx.createLinearGradient(bx, by, bx, by - 190);
  beam.addColorStop(0, 'rgba(255,205,110,0.75)');
  beam.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = beam;
  ctx.fillRect(bx - 5, by - 190, 10, 190);
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.arc(bx, by - 16, 9, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#8a5a1d'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

// Forests, rocks, cacti, pines and peaks from a deterministic scatter grid.
export function drawProps(ctx, world, cam, view, time) {
  const cell = 96;
  const b = visibleBounds(cam, view, 120);
  const gx0 = Math.floor(Math.max(0, b.x0) / cell), gx1 = Math.floor(Math.min(WORLD_W, b.x1) / cell);
  const gy0 = Math.floor(Math.max(0, b.y0) / cell), gy1 = Math.floor(Math.min(WORLD_H, b.y1) / cell);
  const items = [];
  for (let gy = gy0; gy <= gy1; gy++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const h = hash2(gx * 17 + 3, gy * 23 + 9);
      const x = gx * cell + hash2(gx, gy * 7) * cell;
      const y = gy * cell + hash2(gx * 5, gy) * cell;
      const region = world.regions[regionAt(x, y)];
      const density = valueNoise(x, y, 900);
      if (h < density * 0.62) items.push({ kind: 'tree', x, y, h, region });
      else if (h > 0.93) items.push({ kind: 'rock', x, y, h, region });
      else if (h > 0.86) items.push({ kind: 'flowers', x, y, h, region });
    }
  }
  items.sort((p, q) => p.y - q.y);
  for (const item of items) {
    const [sx, sy] = worldToScreen(cam, view, item.x, item.y);
    const z = cam.zoom;
    if (item.kind === 'tree') drawTree(ctx, sx, sy, z, item, time);
    else if (item.kind === 'rock') drawRock(ctx, sx, sy, z, item);
    else drawFlowers(ctx, sx, sy, z, item);
  }
}

function drawTree(ctx, sx, sy, z, item, time) {
  const biome = item.region.biome;
  const sway = Math.sin(time * 1.3 + item.x * 0.01) * 1.6 * z;
  ctx.fillStyle = 'rgba(30,45,30,0.28)';
  ctx.beginPath(); ctx.ellipse(sx + 9 * z, sy + 3 * z, 17 * z, 6 * z, 0, 0, Math.PI * 2); ctx.fill();
  if (biome === 'desert' || biome === 'saltflat') {
    // Saguaro-like cactus with arms.
    ctx.strokeStyle = '#4e7a4a';
    ctx.lineCap = 'round';
    ctx.lineWidth = 9 * z;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + sway * 0.3, sy - 42 * z); ctx.stroke();
    ctx.lineWidth = 6 * z;
    ctx.beginPath(); ctx.moveTo(sx, sy - 24 * z); ctx.lineTo(sx - 13 * z, sy - 24 * z); ctx.lineTo(sx - 13 * z, sy - 36 * z); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx, sy - 30 * z); ctx.lineTo(sx + 13 * z, sy - 30 * z); ctx.lineTo(sx + 13 * z, sy - 43 * z); ctx.stroke();
    ctx.fillStyle = '#e58bb0';
    ctx.beginPath(); ctx.arc(sx + sway * 0.3, sy - 45 * z, 4 * z, 0, Math.PI * 2); ctx.fill();
    return;
  }
  ctx.fillStyle = '#6b4a2f';
  ctx.fillRect(sx - 3 * z, sy - 16 * z, 6 * z, 17 * z);
  const pine = biome === 'tundra' || biome === 'peaks' || biome === 'highland';
  if (pine) {
    ctx.fillStyle = item.region.tree;
    for (let i = 0; i < 3; i++) {
      const w = (26 - i * 6) * z, top = sy - (26 + i * 15) * z;
      ctx.beginPath();
      ctx.moveTo(sx + sway, top - 16 * z);
      ctx.lineTo(sx - w / 2, top + 8 * z);
      ctx.lineTo(sx + w / 2, top + 8 * z);
      ctx.closePath(); ctx.fill();
    }
    if (biome === 'tundra') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(sx + sway, sy - 74 * z, 5 * z, 0, Math.PI * 2); ctx.fill();
    }
    return;
  }
  const r = (17 + item.h * 9) * z;
  ctx.fillStyle = item.region.tree;
  for (const [ox, oy, s] of [[-0.55, -1.15, 0.75], [0.55, -1.2, 0.8], [0, -1.65, 1]]) {
    ctx.beginPath(); ctx.arc(sx + ox * r + sway, sy + oy * r, r * s, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = mixColor(item.region.tree, '#ffffff', 0.22);
  ctx.beginPath(); ctx.arc(sx - r * 0.3 + sway, sy - r * 1.85, r * 0.55, 0, Math.PI * 2); ctx.fill();
  if (item.region.biome === 'vale' || item.region.biome === 'fen') {
    ctx.fillStyle = item.region.accent;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(sx + Math.cos(i * 2.4 + item.h * 9) * r * 0.7 + sway, sy - r * 1.5 + Math.sin(i * 2.4) * r * 0.4, 2.6 * z, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRock(ctx, sx, sy, z, item) {
  const peak = item.region.biome === 'peaks' || item.region.biome === 'highland';
  const w = (peak ? 64 : 30) * z, h = (peak ? 74 : 24) * z;
  ctx.fillStyle = 'rgba(30,40,45,0.25)';
  ctx.beginPath(); ctx.ellipse(sx + 8 * z, sy + 3 * z, w * 0.55, 7 * z, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = peak ? '#6d7a80' : '#8a8d84';
  ctx.beginPath();
  ctx.moveTo(sx - w / 2, sy); ctx.lineTo(sx - w * 0.12, sy - h);
  ctx.lineTo(sx + w * 0.18, sy - h * 0.72); ctx.lineTo(sx + w / 2, sy);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = peak ? '#87969c' : '#a3a69a';
  ctx.beginPath();
  ctx.moveTo(sx - w * 0.12, sy - h); ctx.lineTo(sx + w * 0.18, sy - h * 0.72);
  ctx.lineTo(sx + w * 0.08, sy); ctx.lineTo(sx - w * 0.2, sy);
  ctx.closePath(); ctx.fill();
  if (peak) {
    ctx.fillStyle = '#f4f7f5';
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.12, sy - h); ctx.lineTo(sx + w * 0.02, sy - h * 0.8);
    ctx.lineTo(sx - w * 0.05, sy - h * 0.74); ctx.lineTo(sx - w * 0.2, sy - h * 0.8);
    ctx.closePath(); ctx.fill();
  }
}

function drawFlowers(ctx, sx, sy, z, item) {
  for (let i = 0; i < 7; i++) {
    const a = hash2(i * 31, Math.floor(item.x)) * Math.PI * 2;
    const r = hash2(i * 17, Math.floor(item.y)) * 20 * z;
    ctx.fillStyle = i % 2 ? item.region.accent : '#fff3c9';
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * r, sy + Math.sin(a) * r * 0.5, 2.8 * z, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawShards(ctx, world, cam, view, time) {
  const b = visibleBounds(cam, view, 60);
  for (const shard of world.shards) {
    if (shard.taken || shard.x < b.x0 || shard.x > b.x1 || shard.y < b.y0 || shard.y > b.y1) continue;
    const [sx, sy] = worldToScreen(cam, view, shard.x, shard.y);
    const bob = Math.sin(time * 2.6 + shard.spin) * 4;
    const z = cam.zoom;
    ctx.fillStyle = 'rgba(255,217,122,0.30)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 8 * z, 13 * z, 4.5 * z, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(sx, sy - 10 * z + bob * z);
    ctx.rotate(Math.sin(time * 1.8 + shard.spin) * 0.35);
    ctx.fillStyle = '#ffd97a';
    ctx.strokeStyle = '#a86f1d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -11 * z); ctx.lineTo(7 * z, 0); ctx.lineTo(0, 11 * z); ctx.lineTo(-7 * z, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(-2 * z, -3 * z, 2.4 * z, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

// One landmark, drawn by type with a shadow, a lit lantern and a name plate.
export function drawLandmark(ctx, world, cam, view, lm, time, daylight) {
  const [sx, sy] = worldToScreen(cam, view, lm.x, lm.y);
  const z = cam.zoom;
  if (sx < -180 || sy < -260 || sx > view.w + 180 || sy > view.h + 120) return;
  const region = world.regions[lm.region];
  const h = lm.height * z;
  const lit = lm.lit;
  // Plaza disc and long shadow.
  ctx.fillStyle = 'rgba(60,50,38,0.30)';
  ctx.beginPath(); ctx.ellipse(sx + h * 0.34, sy + 6 * z, 52 * z, 13 * z, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lit ? '#e6d3a3' : '#c9bd9e';
  ctx.beginPath(); ctx.ellipse(sx, sy + 4 * z, 54 * z, 16 * z, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,96,58,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(sx, sy + 4 * z, 44 * z, 12 * z, 0, 0, Math.PI * 2); ctx.stroke();

  if (lit) {
    const glow = ctx.createRadialGradient(sx, sy - h, 4, sx, sy - h, 120 * z);
    glow.addColorStop(0, `rgba(255,205,110,${0.5 - daylight * 0.22})`);
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sx, sy - h, 120 * z, 0, Math.PI * 2); ctx.fill();
  }

  const stone = lit ? '#e8ddc4' : '#b9b4a4';
  const stoneDark = lit ? '#c4b28c' : '#948e7c';
  const roof = region.accent;
  const tower = (wTop, wBase, height) => {
    ctx.fillStyle = stone;
    ctx.beginPath();
    ctx.moveTo(sx - wBase * z, sy); ctx.lineTo(sx - wTop * z, sy - height);
    ctx.lineTo(sx + wTop * z, sy - height); ctx.lineTo(sx + wBase * z, sy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = stoneDark;
    ctx.beginPath();
    ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - height);
    ctx.lineTo(sx + wTop * z, sy - height); ctx.lineTo(sx + wBase * z, sy);
    ctx.closePath(); ctx.fill();
  };
  const lantern = (lx, ly, r) => {
    ctx.fillStyle = lit ? '#ffd97a' : '#7d8a96';
    ctx.beginPath(); ctx.arc(lx, ly, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5d4a26'; ctx.lineWidth = 1.6; ctx.stroke();
    if (lit) {
      ctx.fillStyle = '#fff3c9';
      ctx.beginPath(); ctx.arc(lx - r * 0.3, ly - r * 0.3, r * 0.38, 0, Math.PI * 2); ctx.fill();
    }
  };
  const flag = (fx, fy) => {
    ctx.strokeStyle = '#5d4a26'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 22 * z); ctx.stroke();
    const wave = Math.sin(time * 4 + lm.id) * 3 * z;
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(fx, fy - 22 * z);
    ctx.quadraticCurveTo(fx + 13 * z, fy - 19 * z + wave, fx + 24 * z, fy - 15 * z + wave);
    ctx.quadraticCurveTo(fx + 12 * z, fy - 12 * z, fx, fy - 10 * z);
    ctx.closePath(); ctx.fill();
  };

  switch (lm.type) {
    case 'Sky Arch': {
      ctx.fillStyle = stone;
      ctx.fillRect(sx - 40 * z, sy - h * 0.82, 15 * z, h * 0.82);
      ctx.fillRect(sx + 25 * z, sy - h * 0.82, 15 * z, h * 0.82);
      ctx.fillStyle = stoneDark;
      ctx.fillRect(sx + 32 * z, sy - h * 0.82, 8 * z, h * 0.82);
      ctx.fillStyle = stone;
      ctx.beginPath();
      ctx.moveTo(sx - 48 * z, sy - h * 0.82);
      ctx.quadraticCurveTo(sx, sy - h * 1.22, sx + 48 * z, sy - h * 0.82);
      ctx.lineTo(sx + 40 * z, sy - h * 0.68);
      ctx.quadraticCurveTo(sx, sy - h * 1.02, sx - 40 * z, sy - h * 0.68);
      ctx.closePath(); ctx.fill();
      lantern(sx, sy - h * 0.86, 8 * z);
      flag(sx, sy - h * 1.08);
      break;
    }
    case 'Windmill': {
      tower(13, 24, h);
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(sx - 20 * z, sy - h); ctx.lineTo(sx, sy - h - 24 * z); ctx.lineTo(sx + 20 * z, sy - h);
      ctx.closePath(); ctx.fill();
      ctx.save();
      ctx.translate(sx, sy - h + 6 * z);
      ctx.rotate(time * 0.55 + lm.id);
      ctx.fillStyle = 'rgba(250,244,226,0.92)';
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(7 * z, -h * 0.52); ctx.lineTo(17 * z, -h * 0.52); ctx.lineTo(5 * z, 0);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      lantern(sx, sy - h * 0.45, 6 * z);
      break;
    }
    case 'Lighthouse': {
      tower(12, 22, h * 1.12);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sx - 22 * z, sy); ctx.lineTo(sx - 12 * z, sy - h * 1.12);
      ctx.lineTo(sx + 12 * z, sy - h * 1.12); ctx.lineTo(sx + 22 * z, sy);
      ctx.closePath(); ctx.clip();
      ctx.fillStyle = '#c9564a';
      for (let i = 0; i < 3; i++) ctx.fillRect(sx - 24 * z, sy - h * (0.28 + i * 0.3), 48 * z, h * 0.15);
      ctx.restore();
      ctx.fillStyle = '#3d4654';
      ctx.fillRect(sx - 14 * z, sy - h * 1.12 - 13 * z, 28 * z, 13 * z);
      lantern(sx, sy - h * 1.12 - 6 * z, 7 * z);
      if (lit) {
        const sweep = Math.sin(time * 0.7 + lm.id) * 0.7;
        ctx.fillStyle = 'rgba(255,230,160,0.20)';
        ctx.beginPath();
        ctx.moveTo(sx, sy - h * 1.12 - 6 * z);
        ctx.lineTo(sx + Math.cos(sweep) * 300 * z, sy - h * 1.12 + Math.sin(sweep) * 90 * z - 34 * z);
        ctx.lineTo(sx + Math.cos(sweep) * 300 * z, sy - h * 1.12 + Math.sin(sweep) * 90 * z + 34 * z);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'Observatory': {
      tower(20, 28, h * 0.72);
      ctx.fillStyle = '#7a86a8';
      ctx.beginPath(); ctx.arc(sx, sy - h * 0.72, 27 * z, Math.PI, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#97a5c4';
      ctx.beginPath(); ctx.arc(sx - 8 * z, sy - h * 0.72, 20 * z, Math.PI, Math.PI * 1.55); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3d4654'; ctx.lineWidth = 6 * z; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + 6 * z, sy - h * 0.86);
      ctx.lineTo(sx + 42 * z, sy - h * 1.12);
      ctx.stroke();
      lantern(sx, sy - h * 0.4, 6 * z);
      flag(sx - 20 * z, sy - h * 0.72);
      break;
    }
    case 'Lantern Shrine': {
      ctx.fillStyle = stone;
      ctx.fillRect(sx - 24 * z, sy - h * 0.55, 48 * z, h * 0.55);
      for (let i = 0; i < 3; i++) {
        const w = (58 - i * 13) * z, y = sy - h * (0.55 + i * 0.2);
        ctx.fillStyle = i % 2 ? stoneDark : roof;
        ctx.beginPath();
        ctx.moveTo(sx - w / 2, y); ctx.quadraticCurveTo(sx, y - 13 * z, sx + w / 2, y);
        ctx.lineTo(sx + w / 2 - 6 * z, y + 7 * z); ctx.lineTo(sx - w / 2 + 6 * z, y + 7 * z);
        ctx.closePath(); ctx.fill();
      }
      lantern(sx, sy - h * 0.32, 9 * z);
      lantern(sx - 34 * z, sy - 16 * z, 5 * z);
      lantern(sx + 34 * z, sy - 16 * z, 5 * z);
      break;
    }
    case 'Pilgrim Gate': {
      ctx.fillStyle = '#8a5a3b';
      ctx.fillRect(sx - 38 * z, sy - h * 0.9, 11 * z, h * 0.9);
      ctx.fillRect(sx + 27 * z, sy - h * 0.9, 11 * z, h * 0.9);
      ctx.fillStyle = roof;
      ctx.fillRect(sx - 50 * z, sy - h * 0.98, 100 * z, 10 * z);
      ctx.fillRect(sx - 42 * z, sy - h * 0.76, 84 * z, 8 * z);
      lantern(sx - 32 * z, sy - h * 0.62, 6 * z);
      lantern(sx + 32 * z, sy - h * 0.62, 6 * z);
      lantern(sx, sy - h * 0.86, 7 * z);
      break;
    }
    case 'Stone Statue': {
      ctx.fillStyle = stoneDark;
      ctx.fillRect(sx - 26 * z, sy - 14 * z, 52 * z, 14 * z);
      ctx.fillStyle = stone;
      ctx.beginPath();
      ctx.moveTo(sx - 15 * z, sy - 14 * z);
      ctx.quadraticCurveTo(sx - 19 * z, sy - h * 0.72, sx - 8 * z, sy - h * 0.86);
      ctx.lineTo(sx + 10 * z, sy - h * 0.86);
      ctx.quadraticCurveTo(sx + 18 * z, sy - h * 0.6, sx + 15 * z, sy - 14 * z);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(sx, sy - h * 0.95, 11 * z, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = stone;
      ctx.lineWidth = 9 * z; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx + 8 * z, sy - h * 0.78); ctx.lineTo(sx + 34 * z, sy - h * 0.98); ctx.stroke();
      lantern(sx + 38 * z, sy - h * 1.02, 8 * z);
      break;
    }
    case 'Falls Terrace': {
      ctx.fillStyle = '#7d8a80';
      ctx.beginPath();
      ctx.moveTo(sx - 48 * z, sy); ctx.lineTo(sx - 30 * z, sy - h);
      ctx.lineTo(sx + 30 * z, sy - h); ctx.lineTo(sx + 48 * z, sy);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = region.water;
      ctx.beginPath(); ctx.ellipse(sx, sy - h, 34 * z, 9 * z, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 5; i++) {
        const fx = sx - 20 * z + i * 10 * z;
        ctx.strokeStyle = `rgba(190,228,240,${0.65 + Math.sin(time * 5 + i) * 0.25})`;
        ctx.lineWidth = 4.5 * z;
        ctx.beginPath();
        ctx.moveTo(fx, sy - h + 4 * z);
        ctx.quadraticCurveTo(fx + 3 * z, sy - h * 0.5, fx, sy - 4 * z);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(230,245,250,0.75)';
      ctx.beginPath(); ctx.ellipse(sx, sy + 2 * z, 34 * z, 8 * z, 0, 0, Math.PI * 2); ctx.fill();
      lantern(sx + 40 * z, sy - 26 * z, 6 * z);
      break;
    }
    default: { // Beacon Tower
      tower(14, 25, h);
      ctx.fillStyle = roof;
      ctx.beginPath();
      ctx.moveTo(sx - 22 * z, sy - h); ctx.lineTo(sx, sy - h - 30 * z); ctx.lineTo(sx + 22 * z, sy - h);
      ctx.closePath(); ctx.fill();
      lantern(sx, sy - h - 8 * z, 8 * z);
      lantern(sx, sy - h * 0.55, 5.5 * z);
      flag(sx, sy - h - 26 * z);
    }
  }

  // Door arch and windows give every landmark a human scale.
  ctx.fillStyle = '#4a3a28';
  ctx.beginPath();
  ctx.moveTo(sx - 8 * z, sy);
  ctx.lineTo(sx - 8 * z, sy - 17 * z);
  ctx.quadraticCurveTo(sx, sy - 26 * z, sx + 8 * z, sy - 17 * z);
  ctx.lineTo(sx + 8 * z, sy);
  ctx.closePath(); ctx.fill();

  if (cam.zoom > 0.52) {
    const label = `${lm.name} ${lm.type}`;
    ctx.font = `700 ${Math.max(11, 13 * z)}px system-ui, sans-serif`;
    const w = ctx.measureText(label).width + 16;
    ctx.fillStyle = 'rgba(18,24,38,0.72)';
    roundRect(ctx, sx - w / 2, sy + 14 * z, w, 21, 10);
    ctx.fill();
    ctx.fillStyle = lit ? '#ffd97a' : '#e8ecf2';
    ctx.textAlign = 'center';
    ctx.fillText(label, sx, sy + 14 * z + 15);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y); ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr); ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h); ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr); ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

// Region weather: snow, rain, petals, fireflies, ash, dust, leaves, glints.
export function drawWeather(ctx, view, weather, time, daylight) {
  const n = weather === 'rain' ? 130 : 70;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const seed = hash2(i * 13, weather.length * 7);
    const speed = weather === 'rain' ? 620 : weather === 'snow' ? 55 : 34;
    const x = ((seed * view.w + time * (weather === 'dust' || weather === 'ash' ? 46 : 14) * (0.5 + seed)) % (view.w + 40)) - 20;
    const y = ((hash2(i, 99) * view.h + time * speed * (0.6 + seed * 0.7)) % (view.h + 30)) - 15;
    if (weather === 'rain') {
      ctx.strokeStyle = 'rgba(180,210,235,0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17); ctx.stroke();
    } else if (weather === 'fireflies') {
      const glow = 0.35 + Math.abs(Math.sin(time * 2.2 + i * 1.7)) * 0.65;
      ctx.fillStyle = `rgba(255,230,140,${glow * (1.15 - daylight)})`;
      ctx.beginPath(); ctx.arc(x, y + Math.sin(time + i) * 9, 2.4, 0, Math.PI * 2); ctx.fill();
    } else if (weather === 'petals' || weather === 'leaves' || weather === 'pollen') {
      ctx.fillStyle = weather === 'petals' ? 'rgba(246,196,220,0.8)' : weather === 'leaves' ? 'rgba(226,150,78,0.8)' : 'rgba(255,240,180,0.65)';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 1.6 + i);
      ctx.beginPath(); ctx.ellipse(0, 0, 4.6, 2.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (weather === 'snow') {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath(); ctx.arc(x + Math.sin(time * 1.4 + i) * 8, y, 2.2 + seed * 1.8, 0, Math.PI * 2); ctx.fill();
    } else if (weather === 'gulls') {
      if (i > 9) break;
      const gx = ((seed * view.w + time * 34) % (view.w + 80)) - 40;
      const gy = 46 + hash2(i, 4) * 110 + Math.sin(time * 2 + i) * 7;
      ctx.strokeStyle = 'rgba(40,55,70,0.75)';
      ctx.lineWidth = 2;
      const flap = Math.sin(time * 7 + i * 2) * 5;
      ctx.beginPath();
      ctx.moveTo(gx - 11, gy + flap); ctx.quadraticCurveTo(gx - 4, gy - 4, gx, gy);
      ctx.quadraticCurveTo(gx + 4, gy - 4, gx + 11, gy + flap);
      ctx.stroke();
    } else {
      ctx.fillStyle = weather === 'ash' ? 'rgba(90,84,80,0.55)' : 'rgba(255,244,200,0.5)';
      ctx.beginPath(); ctx.arc(x, y, 1.8 + seed * 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

// Drifting cloud shadows sell the scale of the continent.
export function drawCloudShadows(ctx, cam, view, time) {
  ctx.fillStyle = 'rgba(28,42,58,0.13)';
  for (let i = 0; i < 7; i++) {
    const wx = ((hash2(i, 31) * 12000 + time * 26) % 12000) - 1200;
    const wy = hash2(i, 57) * 6400;
    const [sx, sy] = worldToScreen(cam, view, wx, wy);
    const r = (260 + hash2(i, 71) * 240) * cam.zoom;
    if (sx + r < 0 || sy + r < 0 || sx - r > view.w || sy - r > view.h) continue;
    for (const [ox, oy, s] of [[0, 0, 1], [-0.6, 0.14, 0.65], [0.62, 0.1, 0.72]]) {
      ctx.beginPath();
      ctx.ellipse(sx + ox * r, sy + oy * r, r * s, r * 0.34 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
