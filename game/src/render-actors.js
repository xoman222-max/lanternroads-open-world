// render-actors.js — the lantern keeper you play, the 36 drivable vehicles
// and the 432 wanderers who walk the roads between landmarks.

import { worldToScreen, roundRect } from './render-world.js';

// The player: a hooded courier with a glowing lantern staff and a red scarf.
export function drawCourier(ctx, cam, view, player, time) {
  const [sx, sy] = worldToScreen(cam, view, player.x, player.y);
  const z = cam.zoom;
  const moving = Math.hypot(player.vx, player.vy) > 12;
  const bob = moving ? Math.abs(Math.sin(player.stepPhase)) * 3.2 * z : Math.sin(time * 2) * 0.8 * z;
  const flip = Math.cos(player.angle) < 0 ? -1 : 1;

  // Lantern light pool, stronger after dark.
  const glow = ctx.createRadialGradient(sx, sy - 18 * z, 4, sx, sy - 18 * z, 96 * z);
  glow.addColorStop(0, 'rgba(255,210,120,0.34)');
  glow.addColorStop(1, 'rgba(255,210,120,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy - 18 * z, 96 * z, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = 'rgba(25,35,30,0.32)';
  ctx.beginPath(); ctx.ellipse(sx + 5 * z, sy + 3 * z, 16 * z, 5.5 * z, 0, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.translate(sx, sy - bob);
  ctx.scale(flip * z, z);
  // Boots stepping.
  const stride = moving ? Math.sin(player.stepPhase) * 8 : 0;
  ctx.fillStyle = '#4a3626';
  ctx.beginPath(); ctx.ellipse(-5 + stride * 0.6, -1, 5.5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(6 - stride * 0.6, -1, 5.5, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak: a deep teal bell with a lighter hem.
  const cloakGrad = ctx.createLinearGradient(0, -46, 0, 0);
  cloakGrad.addColorStop(0, '#2e6f73');
  cloakGrad.addColorStop(1, '#1d4a52');
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(-13, -2);
  ctx.quadraticCurveTo(-15, -34, -6, -45);
  ctx.lineTo(8, -45);
  ctx.quadraticCurveTo(15, -30, 13, -2);
  ctx.quadraticCurveTo(0, 3, -13, -2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2c879';
  ctx.fillRect(-12, -7, 24, 3.4);
  // Satchel of parcels on the back.
  ctx.fillStyle = '#a9743f';
  roundRect(ctx, -17, -34, 12, 15, 3); ctx.fill();
  ctx.fillStyle = '#f4e8cf';
  ctx.fillRect(-15.5, -31, 9, 6);
  ctx.strokeStyle = '#7a5228'; ctx.lineWidth = 1.2;
  ctx.strokeRect(-15.5, -31, 9, 6);
  // Head, hood and face.
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(1, -50, 8.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#25555e';
  ctx.beginPath(); ctx.arc(-1, -53, 10.4, Math.PI * 0.85, Math.PI * 2.05); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-10, -52); ctx.quadraticCurveTo(-16, -38, -11, -34);
  ctx.quadraticCurveTo(-6, -42, -6, -50); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#26303a';
  ctx.beginPath(); ctx.arc(5.5, -50, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(230,140,120,0.65)';
  ctx.beginPath(); ctx.arc(6.5, -46, 2.6, 0, Math.PI * 2); ctx.fill();
  // Red scarf streaming behind.
  const flutter = Math.sin(time * 6 + player.stepPhase) * 2.4;
  ctx.fillStyle = '#c94f43';
  ctx.beginPath();
  ctx.moveTo(-4, -43);
  ctx.quadraticCurveTo(-20, -42 + flutter, -27, -34 + flutter * 1.6);
  ctx.quadraticCurveTo(-17, -33, -5, -37);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(-6, -45, 15, 5);
  // Arm and lantern staff held ahead.
  ctx.strokeStyle = '#25555e';
  ctx.lineWidth = 6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(7, -36); ctx.lineTo(17, -28); ctx.stroke();
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(18, -52); ctx.lineTo(18, -4); ctx.stroke();
  ctx.strokeStyle = '#5d4a26'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(18, -52); ctx.quadraticCurveTo(27, -52, 27, -45); ctx.stroke();
  const lampGlow = ctx.createRadialGradient(27, -38, 2, 27, -38, 26);
  lampGlow.addColorStop(0, 'rgba(255,220,140,0.85)');
  lampGlow.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = lampGlow;
  ctx.beginPath(); ctx.arc(27, -38, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd97a';
  roundRect(ctx, 21.5, -45, 11, 14, 3); ctx.fill();
  ctx.strokeStyle = '#5d4a26'; ctx.lineWidth = 1.6;
  roundRect(ctx, 21.5, -45, 11, 14, 3); ctx.stroke();
  ctx.fillStyle = '#fff3c9';
  ctx.beginPath(); ctx.arc(27, -38, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Name plate so the character reads instantly in every screenshot.
  ctx.font = '700 12px system-ui, sans-serif';
  const label = 'YOU · Lantern Keeper';
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = 'rgba(18,24,38,0.74)';
  roundRect(ctx, sx - w / 2, sy - 86 * z, w, 20, 10); ctx.fill();
  ctx.fillStyle = '#ffd97a';
  ctx.textAlign = 'center';
  ctx.fillText(label, sx, sy - 86 * z + 14);
}

// A vehicle seen from a three-quarter top view, rotated to its heading.
export function drawVehicle(ctx, cam, view, vehicle, time, isDriven) {
  const [sx, sy] = worldToScreen(cam, view, vehicle.x, vehicle.y);
  const z = cam.zoom;
  if (sx < -160 || sy < -160 || sx > view.w + 160 || sy > view.h + 160) return;
  ctx.fillStyle = 'rgba(25,35,30,0.34)';
  ctx.beginPath(); ctx.ellipse(sx + 8 * z, sy + 10 * z, 46 * z, 15 * z, vehicle.angle * 0.12, 0, Math.PI * 2); ctx.fill();

  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(vehicle.angle);
  ctx.scale(z, z);
  // Wheels with hubcaps, front pair turned by steering.
  const wheel = (wx, wy, steer) => {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(steer || 0);
    ctx.fillStyle = '#23282f';
    roundRect(ctx, -10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#c9cfd6';
    ctx.beginPath(); ctx.arc(0, 0, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  const steer = isDriven ? (vehicle.steerVis || 0) : 0;
  wheel(30, -24, steer); wheel(30, 24, steer);
  wheel(-30, -24, 0); wheel(-30, 24, 0);
  // Body shell with a lighter roof and racing stripe.
  const bodyGrad = ctx.createLinearGradient(0, -26, 0, 26);
  bodyGrad.addColorStop(0, vehicle.body);
  bodyGrad.addColorStop(0.5, shade(vehicle.body, 26));
  bodyGrad.addColorStop(1, shade(vehicle.body, -34));
  ctx.fillStyle = bodyGrad;
  roundRect(ctx, -48, -25, 96, 50, 17); ctx.fill();
  ctx.strokeStyle = 'rgba(30,34,44,0.45)';
  ctx.lineWidth = 2;
  roundRect(ctx, -48, -25, 96, 50, 17); ctx.stroke();
  ctx.fillStyle = 'rgba(255,246,220,0.92)';
  ctx.fillRect(-46, -4.5, 92, 9);
  // Cabin glass with the courier visible at the wheel when driving.
  ctx.fillStyle = '#22303e';
  roundRect(ctx, -20, -19, 44, 38, 11); ctx.fill();
  ctx.fillStyle = 'rgba(168,216,235,0.75)';
  roundRect(ctx, 8, -16, 13, 32, 6); ctx.fill();
  roundRect(ctx, -18, -16, 9, 32, 5); ctx.fill();
  if (isDriven) {
    ctx.fillStyle = '#25555e';
    ctx.beginPath(); ctx.arc(-2, 0, 10.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f0c8a0';
    ctx.beginPath(); ctx.arc(1, 0, 6.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c94f43';
    ctx.fillRect(-9, -4, 7, 8);
    // Roof lantern rack: the courier's light rides along.
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(-14, 0, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5d4a26'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  // Headlamps and tail lamps.
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(45, -15, 5.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(45, 15, 5.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d94f43';
  ctx.fillRect(-48, -18, 4, 9);
  ctx.fillRect(-48, 9, 4, 9);
  // Cargo crates strapped behind the cabin.
  ctx.fillStyle = '#a9743f';
  roundRect(ctx, -44, -13, 15, 26, 3); ctx.fill();
  ctx.strokeStyle = '#7a5228'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(-44, 0); ctx.lineTo(-29, 0); ctx.stroke();
  ctx.restore();

  if (isDriven && Math.abs(vehicle.speed) > 60) {
    // Headlamp beams and speed streaks.
    const hx = sx + Math.cos(vehicle.angle) * 48 * z;
    const hy = sy + Math.sin(vehicle.angle) * 48 * z;
    const beam = ctx.createRadialGradient(hx, hy, 6, hx + Math.cos(vehicle.angle) * 190 * z, hy + Math.sin(vehicle.angle) * 190 * z, 200 * z);
    beam.addColorStop(0, 'rgba(255,233,168,0.30)');
    beam.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    const spread = 0.30;
    ctx.lineTo(hx + Math.cos(vehicle.angle - spread) * 230 * z, hy + Math.sin(vehicle.angle - spread) * 230 * z);
    ctx.lineTo(hx + Math.cos(vehicle.angle + spread) * 230 * z, hy + Math.sin(vehicle.angle + spread) * 230 * z);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const off = (i - 2) * 17 * z;
      const px = sx - Math.cos(vehicle.angle) * 62 * z - Math.sin(vehicle.angle) * off;
      const py = sy - Math.sin(vehicle.angle) * 62 * z + Math.cos(vehicle.angle) * off;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - Math.cos(vehicle.angle) * (34 + Math.abs(vehicle.speed) * 0.09) * z,
                 py - Math.sin(vehicle.angle) * (34 + Math.abs(vehicle.speed) * 0.09) * z);
      ctx.stroke();
    }
  }

  if (!isDriven && cam.zoom > 0.55) {
    ctx.font = '700 11px system-ui, sans-serif';
    const w = ctx.measureText(vehicle.name).width + 14;
    ctx.fillStyle = 'rgba(18,24,38,0.66)';
    roundRect(ctx, sx - w / 2, sy + 34 * z, w, 18, 9); ctx.fill();
    ctx.fillStyle = '#e8ecf2';
    ctx.textAlign = 'center';
    ctx.fillText(vehicle.name, sx, sy + 34 * z + 13);
  }
}

function shade(hex, amount) {
  const parts = [1, 3, 5].map((i) => Math.min(255, Math.max(0, parseInt(hex.slice(i, i + 2), 16) + amount)));
  return `rgb(${parts[0]},${parts[1]},${parts[2]})`;
}

// A wanderer: small cloaked figure with a walking bob and a role label.
export function drawWanderer(ctx, cam, view, npc, time, showLabel) {
  const [sx, sy] = worldToScreen(cam, view, npc.x, npc.y);
  const z = cam.zoom;
  if (sx < -70 || sy < -110 || sx > view.w + 70 || sy > view.h + 70) return;
  const bob = Math.abs(Math.sin(time * 5 + npc.phase)) * 2.2 * z;
  ctx.fillStyle = 'rgba(25,35,30,0.28)';
  ctx.beginPath(); ctx.ellipse(sx + 4 * z, sy + 2 * z, 11 * z, 4 * z, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(sx, sy - bob);
  ctx.scale(z, z);
  ctx.fillStyle = npc.cloak;
  ctx.beginPath();
  ctx.moveTo(-9, 0);
  ctx.quadraticCurveTo(-10, -24, -4, -31);
  ctx.lineTo(6, -31);
  ctx.quadraticCurveTo(10, -20, 9, 0);
  ctx.quadraticCurveTo(0, 3, -9, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath(); ctx.arc(1, -36, 6.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = shade(npc.cloak, -42);
  ctx.beginPath(); ctx.arc(0, -38.5, 7.6, Math.PI * 0.9, Math.PI * 2.05); ctx.closePath(); ctx.fill();
  // A tiny carried lantern.
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.arc(12, -18, 3.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5d4a26'; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.restore();
  if (showLabel) {
    const label = `${npc.name} · ${npc.role}`;
    ctx.font = '600 11px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(18,24,38,0.68)';
    roundRect(ctx, sx - w / 2, sy - 62 * z, w, 18, 9); ctx.fill();
    ctx.fillStyle = '#e8ecf2';
    ctx.textAlign = 'center';
    ctx.fillText(label, sx, sy - 62 * z + 13);
  }
}

// Speech bubble for the nearest wanderer or a task giver.
export function drawSpeechBubble(ctx, x, y, lines) {
  ctx.font = '600 13px system-ui, sans-serif';
  const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 26;
  const h = lines.length * 18 + 18;
  ctx.fillStyle = 'rgba(255,251,240,0.96)';
  roundRect(ctx, x - w / 2, y - h, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(120,96,58,0.8)';
  ctx.lineWidth = 1.6;
  roundRect(ctx, x - w / 2, y - h, w, h, 12); ctx.stroke();
  ctx.fillStyle = 'rgba(255,251,240,0.96)';
  ctx.beginPath();
  ctx.moveTo(x - 8, y - 2); ctx.lineTo(x + 8, y - 2); ctx.lineTo(x, y + 10);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c3440';
  ctx.textAlign = 'center';
  lines.forEach((line, i) => ctx.fillText(line, x, y - h + 24 + i * 18));
}
