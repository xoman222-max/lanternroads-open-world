// hud-map.js — title banner, task card, minimap, the full continent map,
// the courier journal, speedometer and prompts. Big type throughout so
// every panel stays readable when a screenshot shrinks to a thumbnail.

import { WORLD_W, WORLD_H, COUNTS, TOTAL_DISCOVERIES, formatCount } from './world-data.js';
import { roundRect } from './render-world.js';

const INK = '#f2ead8';
const GOLD = '#ffd97a';
const PANEL = 'rgba(16,22,36,0.82)';
const PANEL_EDGE = 'rgba(255,217,122,0.55)';

export function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, r); ctx.stroke();
}

export function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

export function drawTitleBanner(ctx, view, state) {
  const w = Math.min(560, view.w * 0.52);
  panel(ctx, 14, 12, w, 74, 16);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.font = '900 30px Georgia, serif';
  ctx.fillText('LANTERNROADS', 30, 46);
  ctx.fillStyle = INK;
  ctx.font = '700 14.5px system-ui, sans-serif';
  ctx.fillText(
    `${formatCount(TOTAL_DISCOVERIES)} discoveries · ${COUNTS.landmarks} landmarks · ${formatCount(COUNTS.tasks)} tasks · ${COUNTS.routes} routes`,
    30, 70,
  );
  // Lit-beacon progress ribbon under the counts.
  const litRatio = state.litCount / COUNTS.landmarks;
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, w - 132, 26, 104, 10, 5); ctx.fill();
  ctx.fillStyle = GOLD;
  if (litRatio > 0) { roundRect(ctx, w - 132, 26, Math.max(10, 104 * litRatio), 10, 5); ctx.fill(); }
  ctx.fillStyle = INK;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.litCount}/${COUNTS.landmarks} lit`, w - 80, 52);
  ctx.textAlign = 'left';
}

export function drawTaskCard(ctx, view, state) {
  const task = state.activeTask;
  const x = 14, y = 96, w = 352;
  if (!task) {
    panel(ctx, x, y, w, 86);
    ctx.fillStyle = GOLD;
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText('NO ACTIVE TASK', x + 16, y + 30);
    ctx.fillStyle = INK;
    ctx.font = '600 14px system-ui, sans-serif';
    wrapText(ctx, 'Walk to any landmark and press E to take courier work from its board.', w - 32)
      .forEach((line, i) => ctx.fillText(line, x + 16, y + 54 + i * 19));
    return;
  }
  const target = state.world.landmarks[task.to];
  const dist = Math.round(Math.hypot(target.x - state.player.x, target.y - state.player.y));
  panel(ctx, x, y, w, 138);
  ctx.fillStyle = '#ffb042';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText(`TASK ${state.chainStep} · ${task.kind.toUpperCase()} · TIER ${task.tier}`, x + 16, y + 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px system-ui, sans-serif';
  wrapText(ctx, task.title, w - 32).slice(0, 2)
    .forEach((line, i) => ctx.fillText(line, x + 16, y + 50 + i * 21));
  ctx.fillStyle = INK;
  ctx.font = '600 13.5px system-ui, sans-serif';
  wrapText(ctx, task.brief, w - 32).slice(0, 2)
    .forEach((line, i) => ctx.fillText(line, x + 16, y + 92 + i * 18));
  ctx.fillStyle = GOLD;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(`Route ${formatCount(dist)} m  ·  Reward ${task.reward} renown`, x + 16, y + 126);
}

export function drawMinimap(ctx, view, state) {
  const w = 216, h = 156;
  const x = view.w - w - 14, y = 12;
  panel(ctx, x - 6, y - 6, w + 12, h + 34, 16);
  drawMapCanvas(ctx, state, x, y, w, h, true);
  ctx.fillStyle = GOLD;
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MAP · M', x + 2, y + h + 20);
  ctx.fillStyle = INK;
  ctx.textAlign = 'right';
  ctx.fillText(state.regionName, x + w - 2, y + h + 20);
  ctx.textAlign = 'left';
}

// Shared map painter for the minimap and the full-screen continent map.
export function drawMapCanvas(ctx, state, x, y, w, h, mini) {
  const world = state.world;
  const sx = (wx) => x + (wx / WORLD_W) * w;
  const sy = (wy) => y + (wy / WORLD_H) * h;
  ctx.save();
  roundRect(ctx, x, y, w, h, 10);
  ctx.clip();
  ctx.fillStyle = '#274b5e';
  ctx.fillRect(x, y, w, h);
  // Region blocks in their biome colours with names on the big map.
  for (const region of world.regions) {
    const rx = x + region.col * (w / 4), ry = y + region.row * (h / 3);
    ctx.fillStyle = region.ground;
    ctx.fillRect(rx, ry, w / 4, h / 3);
    ctx.fillStyle = region.deep;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(rx, ry + h / 3 - 14, w / 4, 14);
    ctx.globalAlpha = 1;
    if (!mini) {
      ctx.fillStyle = 'rgba(20,28,24,0.78)';
      ctx.font = '800 15px Georgia, serif';
      ctx.textAlign = 'center';
      const words = region.name.split(' ');
      ctx.fillText(words.slice(0, -1).join(' ') || region.name, rx + w / 8, ry + 24);
      ctx.fillText(words[words.length - 1], rx + w / 8, ry + 43);
      const litHere = world.landmarks.filter((lm) => lm.region === region.id && lm.lit).length;
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(20,28,24,0.85)';
      ctx.fillText(`${litHere}/27 lit`, rx + w / 8, ry + h / 3 - 10);
    }
  }
  // Lakes.
  for (const lake of world.lakes) {
    ctx.fillStyle = world.regions[lake.region].water;
    ctx.beginPath();
    ctx.ellipse(sx(lake.x), sy(lake.y), (lake.rx / WORLD_W) * w, (lake.ry / WORLD_H) * h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The 648-route road web.
  ctx.strokeStyle = mini ? 'rgba(240,226,190,0.55)' : 'rgba(240,226,190,0.75)';
  ctx.lineWidth = mini ? 0.7 : 1.3;
  ctx.beginPath();
  for (const route of world.routes) {
    const a = world.landmarks[route.from], c = world.landmarks[route.to];
    ctx.moveTo(sx(a.x), sy(a.y));
    ctx.lineTo(sx(c.x), sy(c.y));
  }
  ctx.stroke();
  // Landmark pins: gold once lit, pale while dark.
  for (const lm of world.landmarks) {
    ctx.fillStyle = lm.lit ? '#ffb042' : 'rgba(245,248,252,0.9)';
    ctx.beginPath();
    ctx.arc(sx(lm.x), sy(lm.y), mini ? 1.6 : 3.1, 0, Math.PI * 2);
    ctx.fill();
    if (!mini && lm.lit) {
      ctx.strokeStyle = 'rgba(138,90,29,0.9)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  // Vehicles as little teal squares.
  ctx.fillStyle = '#2e8f86';
  for (const v of world.vehicles) {
    const s = mini ? 3 : 6;
    ctx.fillRect(sx(v.x) - s / 2, sy(v.y) - s / 2, s, s);
  }
  // Active task route and target ring.
  if (state.activeTask) {
    const target = world.landmarks[state.activeTask.to];
    ctx.strokeStyle = '#ffb042';
    ctx.lineWidth = mini ? 2.4 : 4;
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    ctx.moveTo(sx(state.player.x), sy(state.player.y));
    ctx.lineTo(sx(target.x), sy(target.y));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffb042';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(sx(target.x), sy(target.y), mini ? 7 : 13, 0, Math.PI * 2);
    ctx.stroke();
    if (!mini) {
      ctx.fillStyle = '#7a4a12';
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`TASK: ${target.name}`, sx(target.x), sy(target.y) - 20);
    }
  }
  // The player arrow.
  const px = sx(state.player.x), py = sy(state.player.y);
  const heading = state.driving ? state.driving.angle : state.player.angle;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(heading);
  ctx.fillStyle = '#c94f43';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  const s = mini ? 7 : 11;
  ctx.beginPath();
  ctx.moveTo(s, 0); ctx.lineTo(-s * 0.75, -s * 0.62); ctx.lineTo(-s * 0.4, 0); ctx.lineTo(-s * 0.75, s * 0.62);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,122,0.6)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  // Compass.
  ctx.fillStyle = GOLD;
  ctx.font = '900 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', x + w - 14, y + 18);
  ctx.beginPath();
  ctx.moveTo(x + w - 14, y + 22); ctx.lineTo(x + w - 19, y + 32); ctx.lineTo(x + w - 9, y + 32);
  ctx.closePath(); ctx.fill();
  ctx.textAlign = 'left';
}

export function drawFullMap(ctx, view, state) {
  ctx.fillStyle = 'rgba(8,12,22,0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  const margin = 18;
  const legendW = 268;
  const mapW = view.w - margin * 2 - legendW - 14;
  const mapH = view.h - margin * 2 - 64;
  panel(ctx, margin, margin, view.w - margin * 2, view.h - margin * 2, 20);
  ctx.fillStyle = GOLD;
  ctx.font = '900 27px Georgia, serif';
  ctx.fillText('THE LANTERNROADS CONTINENT', margin + 22, margin + 40);
  ctx.fillStyle = INK;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Walk it, drive it, relight it — one glowing route at a time.', margin + 560, margin + 40);
  drawMapCanvas(ctx, state, margin + 18, margin + 56, mapW, mapH, false);
  // Legend and census of the procedural world.
  const lx = margin + 18 + mapW + 16;
  let ly = margin + 82;
  ctx.fillStyle = GOLD;
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText('WORLD CENSUS', lx, ly);
  ly += 12;
  const rows = [
    ['Regions', COUNTS.regions],
    ['Landmarks', COUNTS.landmarks],
    ['Courier tasks', COUNTS.tasks],
    ['Route segments', COUNTS.routes],
    ['Star shards', COUNTS.shards],
    ['Wanderers', COUNTS.wanderers],
    ['Vehicles', COUNTS.vehicles],
  ];
  ctx.font = '700 15.5px system-ui, sans-serif';
  for (const [label, value] of rows) {
    ly += 23;
    ctx.fillStyle = INK;
    ctx.fillText(label, lx, ly);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(formatCount(value), lx + legendW - 26, ly);
    ctx.textAlign = 'left';
  }
  ly += 30;
  ctx.fillStyle = GOLD;
  ctx.font = '900 21px Georgia, serif';
  ctx.fillText(`${formatCount(TOTAL_DISCOVERIES)} discoveries`, lx, ly);
  ly += 30;
  const legend = [
    ['#ffb042', 'Lit landmark'],
    ['#f5f8fc', 'Dark landmark'],
    ['#2e8f86', 'Parked vehicle'],
    ['#c94f43', 'You'],
  ];
  ctx.font = '700 14.5px system-ui, sans-serif';
  for (const [color, label] of legend) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(lx + 8, ly - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = INK;
    ctx.fillText(label, lx + 24, ly);
    ly += 21;
  }
  ly += 4;
  ctx.fillStyle = INK;
  ctx.font = '600 13.5px system-ui, sans-serif';
  wrapText(ctx, 'Gold dashed line: your active task route. Press M to close, click the map to set a waypoint.', legendW - 30)
    .forEach((line) => { ctx.fillText(line, lx, ly); ly += 19; });
}

export function drawJournal(ctx, view, state) {
  ctx.fillStyle = 'rgba(8,12,22,0.5)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = Math.min(860, view.w - 60);
  const h = Math.min(430, view.h - 44);
  const x = (view.w - w) / 2, y = (view.h - h) / 2;
  panel(ctx, x, y, w, h, 20);
  ctx.fillStyle = GOLD;
  ctx.font = '900 25px Georgia, serif';
  ctx.fillText('COURIER JOURNAL', x + 24, y + 42);
  ctx.fillStyle = INK;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(
    `${state.tasksDone} tasks done · ${state.litCount}/${COUNTS.landmarks} landmarks lit · ${state.shardsTaken}/${COUNTS.shards} shards · ${state.renown} renown`,
    x + 24, y + 68,
  );
  // Twelve region progress bars, two columns.
  const colW = (w - 72) / 2;
  state.world.regions.forEach((region, i) => {
    const cx = x + 24 + (i % 2) * (colW + 24);
    const cy = y + 102 + Math.floor(i / 2) * 46;
    const lit = state.world.landmarks.filter((lm) => lm.region === region.id && lm.lit).length;
    ctx.fillStyle = region.accent;
    ctx.beginPath(); ctx.arc(cx + 7, cy - 5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(region.name, cx + 20, cy);
    ctx.fillStyle = INK;
    ctx.textAlign = 'right';
    ctx.fillText(`${lit}/27 lit`, cx + colW, cy);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    roundRect(ctx, cx, cy + 8, colW, 9, 4.5); ctx.fill();
    ctx.fillStyle = GOLD;
    if (lit > 0) { roundRect(ctx, cx, cy + 8, Math.max(9, colW * (lit / 27)), 9, 4.5); ctx.fill(); }
  });
  ctx.fillStyle = INK;
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Chain reward grows with every delivery. Relighting a landmark reveals its 4 tasks on the board.', x + 24, y + h - 20);
}

export function drawBottomBar(ctx, view, state) {
  // Stat chips, bottom-left.
  const chips = [
    `Lit ${state.litCount}/${COUNTS.landmarks}`,
    `Tasks ${state.tasksDone}`,
    `Shards ${state.shardsTaken}`,
    `Renown ${state.renown}`,
    state.clockLabel,
  ];
  ctx.font = '800 14px system-ui, sans-serif';
  let x = 14;
  const y = view.h - 42;
  for (const chip of chips) {
    const w = ctx.measureText(chip).width + 26;
    panel(ctx, x, y, w, 30, 15);
    ctx.fillStyle = INK;
    ctx.fillText(chip, x + 13, y + 20);
    x += w + 8;
  }
  // Controls hint, top-centre between the title banner and the minimap.
  const hint = state.driving
    ? 'W/S drive · A/D steer · Space brake · E step out'
    : 'WASD walk · Shift run · E interact · M map';
  ctx.font = '700 13px system-ui, sans-serif';
  const hw = ctx.measureText(hint).width + 30;
  const hx = view.w > 1100 ? 586 : (view.w - hw) / 2;
  panel(ctx, hx, 12, hw, 30, 15);
  ctx.fillStyle = GOLD;
  ctx.textAlign = 'center';
  ctx.fillText(hint, hx + hw / 2, 32);
  ctx.textAlign = 'left';
}

export function drawSpeedometer(ctx, view, state) {
  const cx = view.w - 92, cy = view.h - 96, r = 64;
  panel(ctx, cx - r - 12, cy - r - 12, (r + 12) * 2, (r + 12) * 2, 22);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(cx, cy, r - 10, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  const ratio = Math.min(1, Math.abs(state.driving.speed) / state.driving.topSpeed);
  ctx.strokeStyle = ratio > 0.82 ? '#e06a4e' : GOLD;
  ctx.beginPath(); ctx.arc(cx, cy, r - 10, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * ratio)); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.round(Math.abs(state.driving.speed) * 0.36)), cx, cy + 8);
  ctx.fillStyle = INK;
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('km/h', cx, cy + 28);
  ctx.fillStyle = GOLD;
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.fillText(state.driving.name, cx, cy + r + 2);
  // Fuel arc label.
  ctx.fillStyle = INK;
  ctx.font = '700 11.5px system-ui, sans-serif';
  ctx.fillText(`fuel ${Math.round(state.driving.fuel)}%`, cx, cy - r + 4);
  ctx.textAlign = 'left';
}

export function drawStamina(ctx, view, state) {
  const w = 190, x = view.w - w - 14, y = view.h - 42;
  panel(ctx, x, y, w, 30, 15);
  ctx.fillStyle = INK;
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.fillText('STAMINA', x + 13, y + 20);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  roundRect(ctx, x + 82, y + 10, w - 96, 10, 5); ctx.fill();
  ctx.fillStyle = state.stamina > 0.25 ? '#7fc97f' : '#e06a4e';
  roundRect(ctx, x + 82, y + 10, Math.max(6, (w - 96) * state.stamina), 10, 5); ctx.fill();
}

export function drawPrompt(ctx, view, text) {
  ctx.font = '800 16px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 44;
  const x = (view.w - w) / 2, y = view.h - 96;
  panel(ctx, x, y, w, 38, 19);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(text, view.w / 2, y + 25);
  ctx.textAlign = 'left';
}

export function drawToast(ctx, view, toast) {
  const alpha = Math.min(1, toast.ttl / 0.6);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '900 21px Georgia, serif';
  const w = Math.max(ctx.measureText(toast.title).width, ctx.measureText(toast.sub || '').width) + 56;
  const x = (view.w - w) / 2, y = 104;
  panel(ctx, x, y, w, toast.sub ? 72 : 50, 16);
  ctx.fillStyle = GOLD;
  ctx.textAlign = 'center';
  ctx.fillText(toast.title, view.w / 2, y + 33);
  if (toast.sub) {
    ctx.fillStyle = INK;
    ctx.font = '700 14.5px system-ui, sans-serif';
    ctx.fillText(toast.sub, view.w / 2, y + 57);
  }
  ctx.restore();
  ctx.textAlign = 'left';
}

export function drawStartScreen(ctx, view, state, time) {
  ctx.fillStyle = 'rgba(10,15,28,0.44)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = Math.min(760, view.w - 80);
  const h = 356;
  const x = (view.w - w) / 2, y = Math.max(30, (view.h - h) / 2);
  panel(ctx, x, y, w, h, 24);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = '900 54px Georgia, serif';
  ctx.fillText('LANTERNROADS', view.w / 2, y + 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillText('Drive or walk a procedural continent, follow the glowing routes,', view.w / 2, y + 108);
  ctx.fillText('and relight its 324 landmarks one courier task at a time.', view.w / 2, y + 134);
  ctx.fillStyle = INK;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(
    `12 regions · 324 landmarks · 1,296 tasks · 648 routes · 864 shards · 432 wanderers · 36 vehicles`,
    view.w / 2, y + 172,
  );
  ctx.fillStyle = GOLD;
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.fillText(`${formatCount(TOTAL_DISCOVERIES)} DISCOVERIES AWAIT`, view.w / 2, y + 202);
  const lines = [
    'WASD / arrows — walk        Shift — run        E — relight, take tasks, drive',
    'M — continent map        J — journal        Mouse — look, click for waypoint',
    'Wheel — zoom        P — pause        N — sound on/off',
  ];
  ctx.fillStyle = INK;
  ctx.font = '600 15px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, view.w / 2, y + 238 + i * 24));
  const pulse = 0.72 + Math.sin(time * 3.4) * 0.28;
  ctx.fillStyle = `rgba(255,217,122,${pulse})`;
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO BEGIN THE ROUTE', view.w / 2, y + h - 26);
  ctx.textAlign = 'left';
}
