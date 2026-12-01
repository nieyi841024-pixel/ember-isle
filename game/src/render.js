// Ember Isle — everything the player sees: the island, the day/night light,
// the creatures, and the HUD. Drawing only; no rules live here.
import { VIEW_H, VIEW_W } from './config.js';
import { daylight, isNight, scoreOf } from './world.js';

const SCREEN_TITLE = 'title';
const SCREEN_PLAY = 'play';
const SCREEN_OVER = 'over';
const SCREEN_WIN = 'win';

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 8, y + h / 2);
}

function drawTree(ctx, x, y, r, sway, time) {
  const lean = Math.sin(time * 1.2 + sway) * 2;
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - 5, y - 4, 10, 18);
  ctx.fillStyle = '#2f7d32';
  ctx.beginPath();
  ctx.arc(x + lean, y - 18, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3f9e46';
  ctx.beginPath();
  ctx.arc(x + lean - 7, y - 26, r * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#57b95e';
  ctx.beginPath();
  ctx.arc(x + lean + 6, y - 28, r * 0.45, 0, Math.PI * 2);
  ctx.fill();
}

function drawWolf(ctx, x, y, time) {
  const bob = Math.sin(time * 9 + x) * 2;
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.ellipse(x, y + bob, 26, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 22, y - 10 + bob, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath();
  ctx.moveTo(x + 14, y - 18 + bob); ctx.lineTo(x + 18, y - 30 + bob); ctx.lineTo(x + 24, y - 18 + bob);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 26, y - 18 + bob); ctx.lineTo(x + 30, y - 30 + bob); ctx.lineTo(x + 34, y - 18 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5340';
  ctx.beginPath(); ctx.arc(x + 26, y - 11 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 32, y - 11 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2c2f38';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - 20, y + 10); ctx.lineTo(x - 26, y + 22); ctx.stroke();
}

function drawPlayer(ctx, p, time) {
  const walk = Math.sin(time * 10) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak body
  ctx.fillStyle = '#c96f2e';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8a04c';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 2, 14, 0, Math.PI * 2);
  ctx.fill();
  // Face
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath(); ctx.arc(p.x, p.y - 4, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(p.x - 4, p.y - 6, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 4, p.y - 6, 1.8, 0, Math.PI * 2); ctx.fill();
  // Hood
  ctx.fillStyle = '#8a4d1d';
  ctx.beginPath(); ctx.arc(p.x, p.y - 9, 12, Math.PI, Math.PI * 2); ctx.fill();
  // Axe, swung when the player just struck
  const swing = p.swing > 0 ? Math.sin((0.28 - p.swing) / 0.28 * Math.PI) * 1.1 : 0.15;
  const ang = p.facing + swing;
  const hx = p.x + Math.cos(ang) * 26;
  const hy = p.y + Math.sin(ang) * 26;
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(hx, hy); ctx.stroke();
  ctx.fillStyle = '#cfd6dd';
  ctx.beginPath(); ctx.arc(hx, hy, 8, 0, Math.PI * 2); ctx.fill();
  void walk;
}

function drawFire(ctx, f, time) {
  const flick = Math.sin(time * 11 + f.flicker) * 0.5 + Math.sin(time * 23 + f.flicker * 2) * 0.5;
  const glow = ctx.createRadialGradient(f.x, f.y, 8, f.x, f.y, 150 + flick * 12);
  glow.addColorStop(0, 'rgba(255,190,80,0.55)');
  glow.addColorStop(1, 'rgba(255,120,20,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(f.x, f.y, 150 + flick * 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5d4037';
  ctx.beginPath(); ctx.arc(f.x, f.y + 4, 22, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff8c1a';
  ctx.beginPath();
  ctx.moveTo(f.x, f.y - 26 - flick * 4);
  ctx.quadraticCurveTo(f.x + 12, f.y - 4, f.x, f.y + 8);
  ctx.quadraticCurveTo(f.x - 12, f.y - 4, f.x, f.y - 26 - flick * 4);
  ctx.fill();
  ctx.fillStyle = '#ffd54a';
  ctx.beginPath();
  ctx.moveTo(f.x, f.y - 14 - flick * 3);
  ctx.quadraticCurveTo(f.x + 7, f.y, f.x, f.y + 6);
  ctx.quadraticCurveTo(f.x - 7, f.y, f.x, f.y - 14 - flick * 3);
  ctx.fill();
}

export function drawWorld(ctx, world, time) {
  const p = world.player;
  const camX = Math.max(0, Math.min(world.pond.x * 0 + 2600 - VIEW_W, p.x - VIEW_W / 2));
  const camY = Math.max(0, Math.min(1900 - VIEW_H, p.y - VIEW_H / 2));
  ctx.save();
  ctx.translate(-camX, -camY);

  // Grass
  ctx.fillStyle = '#69a84f';
  ctx.fillRect(camX, camY, VIEW_W, VIEW_H);
  const tile = 130;
  for (let ty = Math.floor(camY / tile); ty <= Math.floor((camY + VIEW_H) / tile); ty += 1) {
    for (let tx = Math.floor(camX / tile); tx <= Math.floor((camX + VIEW_W) / tile); tx += 1) {
      if (hash(tx, ty) < 0.5) {
        ctx.fillStyle = 'rgba(0,0,0,0.05)';
        ctx.fillRect(tx * tile, ty * tile, tile, tile);
      }
      const n = 3 + Math.floor(hash(tx, ty) * 4);
      ctx.strokeStyle = 'rgba(30,90,30,0.5)';
      ctx.lineWidth = 2;
      for (let i = 0; i < n; i += 1) {
        const gx = tx * tile + hash(tx * 7 + i, ty) * tile;
        const gy = ty * tile + hash(tx, ty * 7 + i) * tile;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + 3, gy - 9); ctx.stroke();
      }
    }
  }

  // Pond
  ctx.fillStyle = '#3d8fd1';
  ctx.beginPath(); ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx, world.pond.ry, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath(); ctx.ellipse(world.pond.x - 40, world.pond.y - 30, world.pond.rx * 0.45, world.pond.ry * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.ellipse(world.pond.x, world.pond.y, world.pond.rx + 4, world.pond.ry + 4, 0, 0, Math.PI * 2); ctx.stroke();

  // Rocks and bushes
  for (const r of world.rocks) {
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c3c8cf';
    ctx.beginPath(); ctx.arc(r.x - 6, r.y - 7, r.r * 0.55, 0, Math.PI * 2); ctx.fill();
  }
  for (const b of world.bushes) {
    ctx.fillStyle = '#2e7d32';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e84a7a';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(b.x - 9 + i * 9, b.y - 4 + (i % 2) * 8, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Walls
  for (const w of world.walls) {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(w.x - 26, w.y - 12, 52, 24);
    ctx.fillStyle = '#a9743a';
    ctx.fillRect(w.x - 26, w.y - 12, 52, 8);
    ctx.strokeStyle = '#5d3a17';
    ctx.lineWidth = 2;
    ctx.strokeRect(w.x - 26, w.y - 12, 52, 24);
  }
  // Trees
  for (const t of world.trees) drawTree(ctx, t.x, t.y, t.r, t.sway, time);
  // Campfires (glow under the night overlay is drawn here, before the overlay)
  for (const f of world.fires) drawFire(ctx, f, time);
  // Wolves, then the player
  for (const w of world.wolves) drawWolf(ctx, w.x, w.y, time);
  drawPlayer(ctx, p, time);
  // Particles
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Night overlay + stars
  const light = daylight(world);
  if (light < 1) {
    ctx.fillStyle = `rgba(8,16,48,${(1 - light) * 0.55})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (light < 0.4) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 40; i += 1) {
        const sx = hash(i, 3) * VIEW_W;
        const sy = hash(i, 7) * VIEW_H * 0.5;
        ctx.globalAlpha = 0.3 + hash(i, 11) * 0.6;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }
  }
  return { camX, camY };
}

function drawHud(ctx, world, time) {
  const p = world.player;
  const night = isNight(world);
  // Top-left vitals
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(14, 12, 330, 96);
  bar(ctx, 24, 22, 300, 24, p.hp / 100, '#e74c3c', '❤ HP', `${Math.ceil(p.hp)}`);
  bar(ctx, 24, 52, 300, 24, p.hunger / 100, '#f39c12', '🍖 Food', `${Math.ceil(p.hunger)}`);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const cycle = 160;
  const t = world.time % cycle;
  const clock = night ? '🌙 Night' : '☀️ Day';
  ctx.fillText(`${clock}  •  Day ${world.day} of 3  •  ${Math.floor(t)}s`, 24, 100);

  // Top-right inventory
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(VIEW_W - 344, 12, 330, 96);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  const inv = [
    `🪵 Wood ${p.wood}`,
    `🪨 Stone ${p.stone}`,
    `🫐 Berries ${p.food}`,
    `🍖 Meat ${p.meat}`,
  ];
  inv.forEach((line, i) => ctx.fillText(line, VIEW_W - 330, 40 + i * 22));

  // Score
  ctx.textAlign = 'right';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`Score ${scoreOf(world)}   •   🐺 ${world.kills} slain`, VIEW_W - 20, 138);
  ctx.textAlign = 'left';

  // Hotbar
  const tools = [
    { id: 'axe', label: '1  Axe', sub: 'chop · mine · fight' },
    { id: 'fire', label: '2  Campfire', sub: '5 wood + 3 stone' },
    { id: 'wall', label: '3  Log wall', sub: '4 wood' },
  ];
  tools.forEach((tool, i) => {
    const x = VIEW_W / 2 - 330 + i * 224;
    const y = VIEW_H - 78;
    const selected = p.tool === tool.id;
    ctx.fillStyle = selected ? 'rgba(255,200,60,0.9)' : 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, 214, 62);
    ctx.fillStyle = selected ? '#222' : '#fff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText(tool.label, x + 12, y + 26);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#333' : '#ddd';
    ctx.fillText(tool.sub, x + 12, y + 50);
  });
  // Controls hint — top-center, clear of the hotbar and the message log.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(VIEW_W / 2 - 280, 12, 560, 28);
  ctx.fillStyle = '#fff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move  •  Click to use tool  •  E eat  •  P pause  •  M mute', VIEW_W / 2, 31);
  ctx.textAlign = 'left';

  // Recent messages
  ctx.font = '17px system-ui, sans-serif';
  world.messages.forEach((m, i) => {
    ctx.globalAlpha = Math.max(0.25, 1 - m.age / 6);
    ctx.fillStyle = '#fff';
    ctx.fillText(m.text, 24, VIEW_H - 120 - (world.messages.length - 1 - i) * 24);
  });
  ctx.globalAlpha = 1;
  void time;
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(8,14,28,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = accent;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 70);
  ctx.fillStyle = '#fff';
  ctx.font = '24px system-ui, sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, VIEW_H / 2 - 10 + i * 38));
  ctx.textAlign = 'left';
}

export function render(ctx, world, time) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawWorld(ctx, world, time);
  if (world.screen === SCREEN_TITLE) {
    overlay(ctx, '🔥 EMBER ISLE', [
      'A tiny survival game: gather by day, survive the wolves by night.',
      'Chop wood, mine stone, pick berries — build a campfire and walls.',
      'Eat (E) when you are hungry. Survive 3 days to win.',
      '',
      'Click or press Enter to start',
    ], '#ffb347');
    return;
  }
  drawHud(ctx, world, time);
  if (world.screen === SCREEN_OVER) {
    overlay(ctx, '💀 YOU DID NOT SURVIVE', [
      `You lasted ${world.day - 1} day${world.day - 1 === 1 ? '' : 's'} on Ember Isle.  Score: ${scoreOf(world)}`,
      `Wood ${world.gathered.wood}  •  Stone ${world.gathered.stone}  •  Berries ${world.gathered.food}  •  Wolves slain ${world.kills}`,
      '',
      'Press R or click to try again',
    ], '#e74c3c');
  } else if (world.screen === SCREEN_WIN) {
    overlay(ctx, '🏆 YOU SURVIVED!', [
      `Three days and three nights on Ember Isle — Score: ${scoreOf(world)}`,
      `Wolves slain ${world.kills}  •  Campfires ${world.built.fire}  •  Walls ${world.built.wall}`,
      '',
      'Press R or click to play again',
    ], '#ffd54a');
  }
}

export { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN };
