// Ember Isle — the four staged scenes behind ?shot=day|night|build|fight.
// Each scene plays the real rules forward from a fresh seeded world, steered
// by a small autopilot (walk to the nearest thing it needs, use the axe, build
// when it can afford it, stand by the fire at night), so every frame is what
// a short game really looks like — and the same seed always gives the same
// frame. No state is placed by hand.
import { createWorld, isNight, nearestResource, nearestWolf, stepWorld } from './world.js';
import { COST_FIRE, COST_WALL } from './config.js';

const STEP = 1 / 30;

// Is the straight walk from (x0,y0) to (x1,y1) clear of trees, rocks, walls
// and the pond? The autopilot has no pathfinding, so it only walks rays it
// has checked first.
function rayClear(world, x0, y0, x1, y1) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 15);
  for (let i = 1; i <= steps; i += 1) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = y0 + ((y1 - y0) * i) / steps;
    if (x < 60 || x > 2540 || y < 60 || y > 1840) return false;
    if (((x - world.pond.x) / world.pond.rx) ** 2 + ((y - world.pond.y) / world.pond.ry) ** 2 < 1) return false;
    if (world.trees.some((t) => Math.hypot(x - t.x, y - t.y) < t.r + 20)) return false;
    if (world.rocks.some((r) => Math.hypot(x - r.x, y - r.y) < r.r + 20)) return false;
    if (world.walls.some((w) => Math.hypot(x - w.x, y - w.y) < 50)) return false;
  }
  return true;
}

function toward(world, tx, ty, range) {
  const p = world.player;
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d <= range) return { mx: 0, my: 0, click: true, clickX: tx, clickY: ty, tool: 'axe' };
  return { mx: dx / d, my: dy / d, click: false, tool: 'axe' };
}

function run(world, seconds, decide) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = decide(world) || { mx: 0, my: 0, click: false, tool: 'axe' };
    if (world.player.hunger < 55 && (world.player.food > 0 || world.player.meat > 0)) input.eat = true;
    stepWorld(world, STEP, input);
    if (world.screen !== 'play') break;
    if (input.done) break;
  }
}

// Gather until the player holds at least the given wood / stone / food.
function gatherUntil(world, wood, stone, food) {
  const p = world.player;
  return (w) => {
    if (p.wood >= wood && p.stone >= stone && p.food >= food) return { mx: 0, my: 0, click: false, done: true };
    let target = null;
    let kind = null;
    if (p.wood < wood) { target = nearestResource(w, 'tree'); kind = 'tree'; }
    else if (p.stone < stone) { target = nearestResource(w, 'rock'); kind = 'rock'; }
    else if (p.food < food) { target = nearestResource(w, 'bush'); kind = 'bush'; }
    if (!target) return { mx: 0, my: 0, click: false, done: true };
    void kind;
    return toward(w, target.x, target.y, 62);
  };
}

function buildFireAtFeet(world) {
  const p = world.player;
  if (world.fires.length > 0) return { mx: 0, my: 0, click: false, done: true };
  if (p.wood < COST_FIRE.wood || p.stone < COST_FIRE.stone) return gatherUntil(world, COST_FIRE.wood, COST_FIRE.stone, 4)(world);
  return { mx: 0, my: 0, click: true, clickX: p.x, clickY: p.y, tool: 'fire' };
}

// Stand by the fire; swat any wolf that gets close. Never finishes on its
// own — the caller decides when to stop.
function waitByFire(world) {
  const p = world.player;
  return (w) => {
    const fire = w.fires[0];
    const wolf = nearestWolf(w);
    if (wolf && Math.hypot(wolf.x - p.x, wolf.y - p.y) < 80) {
      return { mx: 0, my: 0, click: true, clickX: wolf.x, clickY: wolf.y, tool: 'axe' };
    }
    // Stand just east of the fire so the flame stays visible beside the player.
    if (fire) return toward(w, fire.x + 75, fire.y, 45);
    return { mx: 0, my: 0, click: false };
  };
}

function waitForNightWithWolves(world) {
  const p = world.player;
  const byFire = waitByFire(world);
  return (w) => {
    if (isNight(w) && w.wolves.length >= 2) {
      const near = w.wolves.some((wolf) => Math.hypot(wolf.x - p.x, wolf.y - p.y) < 380);
      if (near) return { mx: 0, my: 0, click: false, done: true };
    }
    return byFire(w);
  };
}

export function stageShot(name, seed = 1) {
  const world = createWorld(seed);
  world.screen = 'play';

  if (name === 'day') {
    run(world, 60, gatherUntil(world, 6, 0, 2));
    // End mid-chop on a fresh tree so the axe and the gathered wood both read.
    run(world, 8, (w) => {
      const tree = nearestResource(w, 'tree');
      if (!tree) return { mx: 0, my: 0, click: false, done: true };
      return toward(w, tree.x, tree.y, 62);
    });
  } else if (name === 'night') {
    run(world, 120, gatherUntil(world, COST_FIRE.wood, COST_FIRE.stone, 4));
    run(world, 10, buildFireAtFeet);
    run(world, 200, waitForNightWithWolves(world));
  } else if (name === 'build') {
    const nightWait = waitForNightWithWolves(world);
    run(world, 120, gatherUntil(world, COST_FIRE.wood, COST_FIRE.stone, 2));
    run(world, 10, buildFireAtFeet);
    run(world, 200, nightWait);
    // Wait out the rest of night 1 by the fire, then build in daylight.
    const byFire = waitByFire(world);
    run(world, 120, (w) => {
      if (!isNight(w)) return { mx: 0, my: 0, click: false, done: true };
      return byFire(w);
    });
    // Dawn of day 2: raise three walls around the fire, then mine a rock.
    // A wall spot can be blocked by a tree, so try the eight points around
    // the fire in turn and move on when one refuses to take.
    let spotIdx = 0;
    let spotStuck = 0;
    let lastWalls = 0;
    run(world, 150, (w) => {
      const p = w.player;
      if (w.walls.length >= 3) return { mx: 0, my: 0, click: false, done: true };
      // Stock wood for the next wall and berries to eat while building.
      if (p.wood < COST_WALL.wood || p.food < 4) {
        // gatherUntil's done means "stocked", not "phase finished" — strip it.
        const g = gatherUntil(w, COST_WALL.wood, 0, 4)(w);
        return g.done ? { mx: 0, my: 0, click: false } : g;
      }
      const fire = w.fires[0];
      if (!fire) return { mx: 0, my: 0, click: false, done: true };
      if (w.walls.length !== lastWalls) { lastWalls = w.walls.length; spotStuck = 0; }
      const spots = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const a = (k * Math.PI) / 4;
        return { x: fire.x + Math.cos(a) * 100, y: fire.y + Math.sin(a) * 100 };
      });
      // Take the first spot whose walk from the fire is clear and that is not
      // blocked by a tree or another wall.
      let spot = null;
      for (let k = 0; k < spots.length; k += 1) {
        const cand = spots[(spotIdx + k) % spots.length];
        if (w.walls.some((wall) => Math.hypot(cand.x - wall.x, cand.y - wall.y) < 60)) continue;
        if (!rayClear(w, fire.x, fire.y, cand.x, cand.y)) continue;
        if (!rayClear(w, p.x, p.y, cand.x, cand.y)) continue;
        spot = cand;
        spotIdx = (spotIdx + k) % spots.length;
        break;
      }
      if (!spot) return { mx: 0, my: 0, click: false, done: true };
      const d = Math.hypot(p.x - spot.x, p.y - spot.y);
      if (d > 55) {
        return { mx: (spot.x - p.x) / d, my: (spot.y - p.y) / d, click: false, tool: 'wall' };
      }
      spotStuck += 1;
      if (spotStuck > 90) { spotIdx += 1; spotStuck = 0; }
      return { mx: 0, my: 0, click: true, clickX: spot.x, clickY: spot.y, tool: 'wall' };
    });
    // Still day 2: mine a rock so the frame shows stone in the pack too.
    run(world, 60, (w) => {
      if (w.player.stone >= 3) return { mx: 0, my: 0, click: false, done: true };
      const rock = nearestResource(w, 'rock');
      if (!rock) return { mx: 0, my: 0, click: false, done: true };
      return toward(w, rock.x, rock.y, 62);
    });
  } else if (name === 'fight') {
    run(world, 120, gatherUntil(world, COST_FIRE.wood, COST_FIRE.stone, 4));
    run(world, 10, buildFireAtFeet);
    run(world, 200, waitForNightWithWolves(world));
    // Leave the firelight and meet the nearest wolf head-on. End the scene
    // once the player has bloodied the pack and the next wolf is right on
    // top of them — the frame is mid-fight, at night, with a wolf close by.
    // (Ending on "took a bite" was luck: the autopilot usually kills a wolf
    // before it can bite, so the scene ran on to dawn and the frame lost
    // its night and its wolves.)
    run(world, 60, (w) => {
      const p = w.player;
      const wolf = nearestWolf(w);
      if (!wolf) return { mx: 0, my: 0, click: false, done: true };
      const d = Math.hypot(wolf.x - p.x, wolf.y - p.y);
      if (d < 64) return { mx: 0, my: 0, click: true, clickX: wolf.x, clickY: wolf.y, tool: 'axe', done: w.kills >= 2 };
      return { mx: (wolf.x - p.x) / d, my: (wolf.y - p.y) / d, click: false, tool: 'axe' };
    });
  } else {
    run(world, 20, gatherUntil(world, 3, 0, 0));
  }
  // Let pickup particles fade so the frame is clean.
  run(world, 0.8, () => ({ mx: 0, my: 0, click: false }));
  return world;
}
