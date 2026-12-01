// The wolves: they come with the dark, circle the firelight, and charge
// when they smell fear. They are the night's tax on a day spent gathering.
import { CAMP, PLAYER, WOLF, WORLD } from './config.js';
import { range } from './random.js';

export function createWolves() {
  return [];
}

/** How many wolves the night calls: more each night, never a flood. */
export function wolvesForNight(day) {
  return Math.min(2 + day, 6);
}

export function spawnWolves(wolves, world, rng, count) {
  for (let i = 0; i < count; i += 1) {
    const edge = Math.floor(rng() * 4);
    let x;
    let y;
    if (edge === 0) {
      x = range(rng, 100, WORLD.width - 100);
      y = 60;
    } else if (edge === 1) {
      x = range(rng, 100, WORLD.width - 100);
      y = WORLD.height - 60;
    } else if (edge === 2) {
      x = 60;
      y = range(rng, 100, WORLD.height - 100);
    } else {
      x = WORLD.width - 60;
      y = range(rng, 100, WORLD.height - 100);
    }
    wolves.push({
      x,
      y,
      hp: WOLF.hp,
      angle: 0,
      biteTimer: 0,
      // stalk: circle the prey at range; charge: run it down; flee: fire won.
      mode: 'stalk',
      stalkAngle: rng() * Math.PI * 2,
      flash: 0,
      step: rng() * 10,
    });
  }
}

function distToFire(x, y) {
  return Math.hypot(x - CAMP.x, y - CAMP.y);
}

/** One wolf, one step: stalk the fire's edge, charge the forager, bite. */
export function tickWolf(wolf, player, world, dt, rng) {
  wolf.step += dt * 8;
  if (wolf.flash > 0) wolf.flash -= dt;
  if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
  const dx = player.x - wolf.x;
  const dy = player.y - wolf.y;
  const dist = Math.hypot(dx, dy) || 1;
  const fireDist = distToFire(wolf.x, wolf.y);
  // From day 3 the wolves are hungrier and push into the glow.
  const shyLine = CAMP.fireRadius + (world.day >= 3 ? WOLF.hungryPush : 0);
  const torchDist = player.torches > 0 ? dist : Infinity;
  const scared = fireDist < shyLine || torchDist < WOLF.torchShy;

  if (wolf.mode === 'flee') {
    wolf.x += ((wolf.x - player.x) / dist) * WOLF.speed * 1.4 * dt;
    wolf.y += ((wolf.y - player.y) / dist) * WOLF.speed * 1.4 * dt;
    if (dist > 700) wolf.hp = 0;
    return;
  }
  if (scared && dist > 90) {
    // Circle the light, looking for a gap.
    wolf.mode = 'stalk';
    wolf.stalkAngle += dt * 0.6;
    const tx = player.x + Math.cos(wolf.stalkAngle) * (shyLine + 30);
    const ty = player.y + Math.sin(wolf.stalkAngle) * (shyLine + 30);
    const tdx = tx - wolf.x;
    const tdy = ty - wolf.y;
    const td = Math.hypot(tdx, tdy) || 1;
    wolf.x += (tdx / td) * WOLF.speed * dt;
    wolf.y += (tdy / td) * WOLF.speed * dt;
    wolf.angle = Math.atan2(tdy, tdx);
    return;
  }
  // Close enough to charge, or already on her.
  wolf.mode = dist < WOLF.chargeRange ? 'charge' : 'stalk';
  const speed = wolf.mode === 'charge' ? WOLF.chargeSpeed : WOLF.speed;
  wolf.x += (dx / dist) * speed * dt;
  wolf.y += (dy / dist) * speed * dt;
  wolf.angle = Math.atan2(dy, dx);
  if (dist < WOLF.radius + PLAYER.radius + 4 && wolf.biteTimer <= 0) {
    wolf.biteTimer = WOLF.biteCooldown;
    return 'bite';
  }
  return null;
}

/** A hatchet swing: every wolf inside the arc takes the hit. */
export function swingAt(wolves, player) {
  let hits = 0;
  for (const w of wolves) {
    const dx = w.x - player.x;
    const dy = w.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > PLAYER.attackRange + WOLF.radius) continue;
    let da = Math.atan2(dy, dx) - player.angle;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    if (Math.abs(da) > PLAYER.attackArc / 2) continue;
    w.hp -= PLAYER.attackDamage;
    w.flash = 0.18;
    hits += 1;
    if (w.hp <= 0) continue;
    // A hurt wolf breaks off and runs for the trees.
    w.mode = 'flee';
  }
  return hits;
}

/** Spike traps bite back: a wolf crossing one is hurt and driven off. */
export function trapCheck(wolves, traps) {
  let hits = 0;
  for (const w of wolves) {
    if (w.hp <= 0) continue;
    for (const t of traps) {
      if (t.used) continue;
      const dx = w.x - t.x;
      const dy = w.y - t.y;
      if (dx * dx + dy * dy < 42 * 42) {
        t.used = true;
        w.hp -= 2;
        w.flash = 0.25;
        w.mode = 'flee';
        hits += 1;
        break;
      }
    }
  }
  return hits;
}
