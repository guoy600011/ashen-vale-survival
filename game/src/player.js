// The forager: where she stands, what she carries, and what keeps her
// alive. Hunger is the slow threat; wolves are the fast one.
import { BERRY_HUNGER, CAMP, GATHER, PLAYER, WORLD } from './config.js';

export function createPlayer() {
  return {
    x: CAMP.x + 60,
    y: CAMP.y + 40,
    // Facing angle; the hatchet swings where she looks.
    angle: -Math.PI / 2,
    moving: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    sinceHurt: 99,
    attackTimer: 0,
    swing: 0,
    gatherTimer: 0,
    gatherTarget: null,
    // The four things she carries, plus torches lit.
    pack: { wood: 0, stone: 0, berry: 0, fiber: 0 },
    torches: 0,
    steps: 0,
  };
}

export function movePlayer(player, dx, dy, dt) {
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    player.moving = false;
    return;
  }
  const nx = player.x + (dx / len) * PLAYER.speed * dt;
  const ny = player.y + (dy / len) * PLAYER.speed * dt;
  player.x = Math.max(24, Math.min(WORLD.width - 24, nx));
  player.y = Math.max(24, Math.min(WORLD.height - 24, ny));
  player.angle = Math.atan2(dy, dx);
  player.moving = true;
  player.steps += dt * 9;
}

/** Hunger ticks down; starving eats health. Returns true while alive. */
export function tickVitals(player, dt) {
  player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
  player.sinceHurt += dt;
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - PLAYER.starveDamage * dt);
  } else if (player.hunger > 60 && player.sinceHurt > PLAYER.regenDelay) {
    player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.regenRate * dt);
  }
  if (player.attackTimer > 0) player.attackTimer -= dt;
  if (player.swing > 0) player.swing -= dt;
  return player.health > 0;
}

export function hurtPlayer(player, damage) {
  player.health = Math.max(0, player.health - damage);
  player.sinceHurt = 0;
  return player.health > 0;
}

export function eatBerry(player) {
  if (player.pack.berry <= 0 || player.hunger >= PLAYER.maxHunger) return false;
  player.pack.berry -= 1;
  player.hunger = Math.min(PLAYER.maxHunger, player.hunger + BERRY_HUNGER);
  return true;
}

/** A gather that finished on `node` banks one unit of its kind. */
export function bankGather(player, node) {
  if (node.kind === 'tree') player.pack.wood += 1;
  else if (node.kind === 'rock') player.pack.stone += 1;
  else if (node.kind === 'bush') player.pack.berry += 1;
  else if (node.kind === 'grass') player.pack.fiber += 1;
  else if (node.kind === 'mushroom') player.pack.berry += 1;
}

/** Is `node` close enough to work on? */
export function inGatherRange(player, node) {
  const dx = node.x - player.x;
  const dy = node.y - player.y;
  return dx * dx + dy * dy < GATHER.gatherRange * GATHER.gatherRange;
}
