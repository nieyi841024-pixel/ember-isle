// Ember Isle — the game rules: the world, the player, gathering, building,
// hunger and health, the day/night cycle and the wolves. No drawing here,
// no input here: step() takes a plain input object so the same rules can be
// driven by a keyboard, a mouse, or the screenshot autopilot.
import {
  AXE_RANGE, COST_FIRE, COST_WALL, DAY_LENGTH, DAYS_TO_WIN, EAT_HEAL,
  EAT_HUNGER, FIRE_HEAL, FIRE_REPEL_RADIUS, HUNGER_DRAIN, MEAT_HEAL,
  MEAT_HUNGER, NIGHT_LENGTH, PLAYER_MAX_HP, PLAYER_MAX_HUNGER, PLAYER_RADIUS,
  PLAYER_SPEED, SCORE_PER_DAY, SCORE_PER_KILL, STARVE_DPS, TREE_HP, ROCK_HP,
  BUSH_HP, WOLF_BITE_COOLDOWN, WOLF_DAMAGE, WOLF_HP, WOLF_SPEED, WORLD_H,
  WORLD_W, YIELD_BERRIES, YIELD_MEAT, YIELD_STONE, YIELD_WOOD,
} from './config.js';
import { makeRng, range } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const EVENT_OVER = 1;
export const EVENT_WIN = 2;

const DAY_TOTAL = DAY_LENGTH + NIGHT_LENGTH;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  const pond = {
    x: cx + range(rng, -700, 700),
    y: cy + range(rng, -450, 450),
    rx: range(rng, 190, 260),
    ry: range(rng, 130, 180),
  };
  // Keep the pond away from the spawn clearing.
  if (dist(pond.x, pond.y, cx, cy) < 420) { pond.x = cx + 720; pond.y = cy - 480; }

  const scatter = (count, minR, make) => {
    const out = [];
    let guard = 0;
    while (out.length < count && guard < count * 40) {
      guard += 1;
      const x = range(rng, 90, WORLD_W - 90);
      const y = range(rng, 90, WORLD_H - 90);
      if (dist(x, y, cx, cy) < 190) continue;
      if (dist(x, y, pond.x, pond.y) < Math.max(pond.rx, pond.ry) + 60) continue;
      if (out.some((o) => dist(x, y, o.x, o.y) < minR)) continue;
      out.push(make(x, y));
    }
    return out;
  };

  const world = {
    seed,
    time: 0,
    day: 1,
    screen: 'title',
    player: {
      x: cx, y: cy, hp: PLAYER_MAX_HP, hunger: PLAYER_MAX_HUNGER,
      facing: -Math.PI / 2, swing: 0, tool: 'axe',
      wood: 0, stone: 0, food: 2, meat: 0,
    },
    trees: scatter(64, 74, (x, y) => ({ x, y, hp: TREE_HP, r: 24, sway: rng() * Math.PI * 2 })),
    rocks: scatter(26, 90, (x, y) => ({ x, y, hp: ROCK_HP, r: 26 })),
    bushes: scatter(24, 80, (x, y) => ({ x, y, hp: BUSH_HP, r: 20, berries: 3 })),
    wolves: [],
    fires: [],
    walls: [],
    particles: [],
    messages: [],
    kills: 0,
    gathered: { wood: 0, stone: 0, food: 0 },
    built: { fire: 0, wall: 0 },
    nightHowled: false,
    pond,
    rng,
  };
  return world;
}

export function isNight(world) {
  return (world.time % DAY_TOTAL) >= DAY_LENGTH;
}

export function daylight(world) {
  // 1 in full daylight, 0 in the dead of night, smooth at dawn and dusk.
  const t = world.time % DAY_TOTAL;
  if (t < DAY_LENGTH - 8) return 1;
  if (t < DAY_LENGTH) return 1 - (t - (DAY_LENGTH - 8)) / 8;
  if (t < DAY_TOTAL - 8) return 0;
  return (t - (DAY_TOTAL - 8)) / 8;
}

export function scoreOf(world) {
  return (world.day - 1) * SCORE_PER_DAY + world.kills * SCORE_PER_KILL
    + world.gathered.wood + world.gathered.stone + world.gathered.food;
}

function say(world, text) {
  world.messages.push({ text, age: 0 });
  if (world.messages.length > 4) world.messages.shift();
}

function burst(world, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const s = 40 + world.rng() * 90;
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: 0.5, maxLife: 0.5, color, size: 3 + world.rng() * 4,
    });
  }
}

function blockedAt(world, x, y, radius) {
  if (x < 40 + radius || x > WORLD_W - 40 - radius || y < 40 + radius || y > WORLD_H - 40 - radius) return true;
  const inPond = ((x - world.pond.x) / world.pond.rx) ** 2 + ((y - world.pond.y) / world.pond.ry) ** 2 < 1;
  if (inPond) return true;
  for (const t of world.trees) if (dist(x, y, t.x, t.y) < t.r + radius - 6) return true;
  for (const r of world.rocks) if (dist(x, y, r.x, r.y) < r.r + radius - 6) return true;
  for (const w of world.walls) if (dist(x, y, w.x, w.y) < 30 + radius - 8) return true;
  return false;
}

function nearestOf(world, list, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const item of list) {
    const d = dist(x, y, item.x, item.y);
    if (d < bestD) { best = item; bestD = d; }
  }
  return best;
}

export function nearestResource(world, kind) {
  const p = world.player;
  if (kind === KIND_TREE) return nearestOf(world, world.trees, p.x, p.y, Infinity);
  if (kind === KIND_ROCK) return nearestOf(world, world.rocks, p.x, p.y, Infinity);
  return nearestOf(world, world.bushes, p.x, p.y, Infinity);
}

export function nearestWolf(world) {
  const p = world.player;
  return nearestOf(world, world.wolves, p.x, p.y, Infinity);
}

function useAxe(world) {
  const p = world.player;
  p.swing = 0.28;
  const wolf = nearestOf(world, world.wolves, p.x, p.y, AXE_RANGE + 14);
  if (wolf) {
    wolf.hp -= 1;
    burst(world, wolf.x, wolf.y, '#e74c3c', 8);
    if (wolf.hp <= 0) {
      world.wolves.splice(world.wolves.indexOf(wolf), 1);
      p.meat += YIELD_MEAT;
      world.kills += 1;
      say(world, `Wolf driven off! +${YIELD_MEAT} meat`);
      return 'wolfDie';
    }
    return 'chop';
  }
  const tree = nearestOf(world, world.trees, p.x, p.y, AXE_RANGE);
  const rock = nearestOf(world, world.rocks, p.x, p.y, AXE_RANGE);
  const bush = nearestOf(world, world.bushes, p.x, p.y, AXE_RANGE);
  const target = [tree, rock, bush].filter(Boolean).sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0];
  if (!target) return null;
  target.hp -= 1;
  burst(world, target.x, target.y, target === tree ? '#7ec850' : target === rock ? '#b8bcc4' : '#e84a7a', 8);
  if (target.hp > 0) return target === rock ? 'mine' : 'chop';
  if (target === tree) {
    world.trees.splice(world.trees.indexOf(target), 1);
    p.wood += YIELD_WOOD;
    world.gathered.wood += YIELD_WOOD;
    say(world, `+${YIELD_WOOD} wood`);
  } else if (target === rock) {
    world.rocks.splice(world.rocks.indexOf(target), 1);
    p.stone += YIELD_STONE;
    world.gathered.stone += YIELD_STONE;
    say(world, `+${YIELD_STONE} stone`);
  } else {
    world.bushes.splice(world.bushes.indexOf(target), 1);
    p.food += YIELD_BERRIES;
    world.gathered.food += YIELD_BERRIES;
    say(world, `+${YIELD_BERRIES} berries`);
  }
  return 'pickup';
}

function tryBuild(world, kind, wx, wy) {
  const p = world.player;
  const cost = kind === 'fire' ? COST_FIRE : COST_WALL;
  if (p.wood < cost.wood || p.stone < cost.stone) {
    say(world, `Need ${cost.wood} wood${cost.stone ? ` and ${cost.stone} stone` : ''}`);
    return null;
  }
  if (dist(wx, wy, p.x, p.y) > 130) { say(world, 'Too far to build there'); return null; }
  if (blockedAt(world, wx, wy, 18)) { say(world, 'No room to build here'); return null; }
  if (world.fires.some((f) => dist(wx, wy, f.x, f.y) < 70) || world.walls.some((w) => dist(wx, wy, w.x, w.y) < 60)) {
    say(world, 'Too close to another building');
    return null;
  }
  p.wood -= cost.wood;
  p.stone -= cost.stone;
  if (kind === 'fire') {
    world.fires.push({ x: wx, y: wy, flicker: world.rng() * 10 });
    world.built.fire += 1;
    say(world, 'Campfire lit — wolves keep their distance');
  } else {
    world.walls.push({ x: wx, y: wy });
    world.built.wall += 1;
    say(world, 'Log wall raised');
  }
  return 'build';
}

// One fixed step of the rules. `input` is { mx, my, click, clickX, clickY,
// tool, eat } — the same shape the keyboard, the mouse, or an autopilot fills.
export function stepWorld(world, dt, input) {
  const p = world.player;
  if (world.screen !== 'play') return 0;

  // --- clock, day and night ---
  const wasNight = isNight(world);
  world.time += dt;
  const cycle = Math.floor(world.time / DAY_TOTAL);
  const newDay = cycle + 1;
  if (newDay !== world.day) {
    world.day = newDay;
    if (world.day > DAYS_TO_WIN) {
      world.screen = 'win';
      return EVENT_WIN;
    }
    say(world, `Day ${world.day} — the island wakes`);
  }
  const nightNow = isNight(world);
  if (nightNow && !wasNight && !world.nightHowled) {
    world.nightHowled = true;
    say(world, 'Night falls. Something howls in the dark…');
  }
  if (!nightNow) world.nightHowled = false;

  // --- tools and eating ---
  if (input.tool) p.tool = input.tool;
  if (input.eat && (p.food > 0 || p.meat > 0) && (p.hunger < PLAYER_MAX_HUNGER || p.hp < PLAYER_MAX_HP)) {
    // Berries first, then meat from a wolf: both keep the player alive.
    if (p.food > 0) {
      p.food -= 1;
      p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + EAT_HUNGER);
      p.hp = Math.min(PLAYER_MAX_HP, p.hp + EAT_HEAL);
    } else {
      p.meat -= 1;
      p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + MEAT_HUNGER);
      p.hp = Math.min(PLAYER_MAX_HP, p.hp + MEAT_HEAL);
    }
  }
  if (input.click) {
    if (p.tool === 'axe') {
      const snd = useAxe(world);
      if (snd) world.lastSound = snd;
    } else {
      const snd = tryBuild(world, p.tool, input.clickX ?? p.x, input.clickY ?? p.y);
      if (snd) world.lastSound = snd;
    }
  }

  // --- movement ---
  // A bad driver (undefined or NaN) must never corrupt the player's position.
  const mx = Number.isFinite(input.mx) ? input.mx : 0;
  const my = Number.isFinite(input.my) ? input.my : 0;
  const nx = p.x + mx * PLAYER_SPEED * dt;
  const ny = p.y + my * PLAYER_SPEED * dt;
  if (!blockedAt(world, nx, p.y, PLAYER_RADIUS)) p.x = nx;
  if (!blockedAt(world, p.x, ny, PLAYER_RADIUS)) p.y = ny;
  if (input.mx !== 0 || input.my !== 0) p.facing = Math.atan2(input.my, input.mx);
  if (p.swing > 0) p.swing -= dt;

  // --- hunger, starving, and the campfire's warmth ---
  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) p.hp -= STARVE_DPS * dt;
  const nearFire = world.fires.some((f) => dist(p.x, p.y, f.x, f.y) < 130);
  if (nearFire && p.hp < PLAYER_MAX_HP) p.hp = Math.min(PLAYER_MAX_HP, p.hp + FIRE_HEAL * dt);

  // --- wolves ---
  const wantWolves = nightNow ? Math.min(2 + world.day, 5) : 0;
  if (world.wolves.length < wantWolves) {
    const angle = world.rng() * Math.PI * 2;
    const wx = p.x + Math.cos(angle) * 640;
    const wy = p.y + Math.sin(angle) * 640;
    if (wx > 60 && wx < WORLD_W - 60 && wy > 60 && wy < WORLD_H - 60) {
      world.wolves.push({ x: wx, y: wy, hp: WOLF_HP, biteCd: 0 });
    }
  }
  for (const wolf of world.wolves) {
    wolf.biteCd -= dt;
    const d = dist(wolf.x, wolf.y, p.x, p.y);
    const fireNear = world.fires.find((f) => dist(wolf.x, wolf.y, f.x, f.y) < FIRE_REPEL_RADIUS);
    let vx = 0;
    let vy = 0;
    if (fireNear && d > 70) {
      // Circle the fire's edge instead of charging through the light.
      const away = Math.atan2(wolf.y - fireNear.y, wolf.x - fireNear.x);
      vx = Math.cos(away + 0.9) * WOLF_SPEED * 0.7;
      vy = Math.sin(away + 0.9) * WOLF_SPEED * 0.7;
    } else {
      vx = ((p.x - wolf.x) / (d || 1)) * WOLF_SPEED;
      vy = ((p.y - wolf.y) / (d || 1)) * WOLF_SPEED;
    }
    const wx2 = wolf.x + vx * dt;
    const wy2 = wolf.y + vy * dt;
    const blockedByWall = world.walls.some((w) => dist(wx2, wy2, w.x, w.y) < 34);
    if (!blockedByWall) { wolf.x = wx2; wolf.y = wy2; }
    if (d < 36 && wolf.biteCd <= 0) {
      wolf.biteCd = WOLF_BITE_COOLDOWN;
      p.hp -= WOLF_DAMAGE;
      p.x += ((p.x - wolf.x) / (d || 1)) * 26;
      p.y += ((p.y - wolf.y) / (d || 1)) * 26;
      burst(world, p.x, p.y, '#e74c3c', 7);
      world.lastSound = 'hurt';
      say(world, 'A wolf bites you!');
    }
  }
  if (!nightNow && world.wolves.length > 0) {
    // Dawn scatters the pack.
    world.wolves = [];
    say(world, 'Dawn breaks — the wolves melt away');
  }

  // --- particles and messages age ---
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const m of world.messages) m.age += dt;
  world.messages = world.messages.filter((m) => m.age < 6);

  if (p.hp <= 0) {
    p.hp = 0;
    world.screen = 'over';
    return EVENT_OVER;
  }
  return 0;
}
