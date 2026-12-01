// Ember Isle — boot and the main loop. With ?shot=<name>&seed=<n> in the URL
// it stages one deterministic scene and draws a single frame (that is how the
// screenshots are taken); otherwise it runs the game for a human player.
import { VIEW_H, VIEW_W } from './config.js';
import { createWorld, isNight, stepWorld } from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

function mouseWorld(input, camX, camY) {
  return { x: input.mouse.x + camX, y: input.mouse.y + camY };
}

if (shotName) {
  // Screenshot mode: one staged frame, no loop, no sound.
  const world = stageShot(shotName, seed);
  render(ctx, world, world.time);
  document.title = `Ember Isle — ${shotName}`;
} else {
  const input = createInput(canvas);
  const world = createWorld((Math.random() * 1e9) | 0);
  let last = performance.now();
  let paused = false;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const p = world.player;

    if (input.wasPressed('enter') || input.wasPressed('space')) {
      if (world.screen === 'title') { world.screen = 'play'; sfx.unlock(); }
    }
    if (input.wasPressed('p') && world.screen === 'play') paused = !paused;
    if (input.wasPressed('m')) sfx.toggleMute();
    if (input.wasPressed('r') && (world.screen === 'over' || world.screen === 'win')) {
      const fresh = createWorld((Math.random() * 1e9) | 0);
      Object.assign(world, fresh);
      world.screen = 'play';
    }
    if ((world.screen === 'over' || world.screen === 'win') && input.mouse.clicked) {
      const fresh = createWorld((Math.random() * 1e9) | 0);
      Object.assign(world, fresh);
      world.screen = 'play';
    }
    if (world.screen === 'title' && input.mouse.clicked) {
      world.screen = 'play';
      sfx.unlock();
    }

    if (world.screen === 'play' && !paused) {
      const move = input.moveVector();
      const camX = Math.max(0, Math.min(2600 - VIEW_W, p.x - VIEW_W / 2));
      const camY = Math.max(0, Math.min(1900 - VIEW_H, p.y - VIEW_H / 2));
      const mw = mouseWorld(input, camX, camY);
      let tool = null;
      if (input.wasPressed('1')) tool = 'axe';
      if (input.wasPressed('2')) tool = 'fire';
      if (input.wasPressed('3')) tool = 'wall';
      const before = world.screen;
      stepWorld(world, dt, {
        mx: move.x, my: move.y,
        click: input.mouse.clicked,
        clickX: mw.x, clickY: mw.y,
        tool, eat: input.wasPressed('e'),
      });
      const snd = world.lastSound;
      world.lastSound = null;
      if (snd && sfx[snd]) sfx[snd]();
      if (world.screen === 'win' && before !== 'win') sfx.win();
      if (world.screen === 'over' && before !== 'over') sfx.lose();
      if (isNight(world) && !world._howled && world.nightHowled) { sfx.howl(); world._howled = true; }
      if (!isNight(world)) world._howled = false;
    }
    render(ctx, world, now / 1000);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
