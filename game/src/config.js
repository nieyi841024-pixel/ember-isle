// Ember Isle — shared tuning numbers for the whole game.
// One place for every magic number so balancing is a single edit.
export const VIEW_W = 1280;
export const VIEW_H = 800;
export const WORLD_W = 2600;
export const WORLD_H = 1900;

export const PLAYER_SPEED = 250; // px per second
export const PLAYER_RADIUS = 20;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_HUNGER = 100;

export const DAY_LENGTH = 100; // seconds of daylight in one day
export const NIGHT_LENGTH = 60; // seconds of night in one day
export const DAYS_TO_WIN = 3;

export const HUNGER_DRAIN = 0.85; // hunger per second
export const STARVE_DPS = 4; // hp lost per second while hunger is 0
export const EAT_HEAL = 6; // hp restored by eating one berry
export const EAT_HUNGER = 28; // hunger restored by eating one berry
export const MEAT_HEAL = 10; // hp restored by eating one piece of meat
export const MEAT_HUNGER = 40; // hunger restored by eating one piece of meat
export const FIRE_HEAL = 2.5; // hp per second while standing by a lit campfire

export const AXE_RANGE = 70;
export const AXE_DAMAGE = 1; // hits to fell a tree / break a rock / kill a wolf use hp below
export const TREE_HP = 3;
export const ROCK_HP = 4;
export const BUSH_HP = 1;
export const WOLF_HP = 3;
export const WOLF_SPEED = 195;
export const WOLF_DAMAGE = 9;
export const WOLF_BITE_COOLDOWN = 1.1;
export const FIRE_REPEL_RADIUS = 190; // wolves will not come closer to a lit fire than this

export const COST_FIRE = { wood: 5, stone: 3 };
export const COST_WALL = { wood: 4, stone: 0 };
export const COST_TORCH = { wood: 2, stone: 0 };

export const YIELD_WOOD = 3;
export const YIELD_STONE = 3;
export const YIELD_BERRIES = 2;
export const YIELD_MEAT = 2;

export const SCORE_PER_DAY = 100;
export const SCORE_PER_KILL = 25;

export const TOOLS = ['axe', 'fire', 'wall'];
export const TOOL_NAMES = { axe: 'Axe', fire: 'Campfire', wall: 'Log wall' };
