// Making things: what the pack holds, what it can become, and what stands
// in the vale once it is built. Gathering answers the night only when it
// turns into a torch, a trap or a roof.
import { CAMP, CRAFT } from './config.js';

export function createBuilds() {
  return { traps: [], shelter: false };
}

export function canCraft(player, key, builds) {
  const recipe = CRAFT[key];
  if (!recipe) return false;
  if (key === 'shelter' && builds && builds.shelter) return false;
  return player.pack.wood >= (recipe.wood || 0)
    && player.pack.stone >= (recipe.stone || 0)
    && player.pack.fiber >= (recipe.fiber || 0);
}

function pay(player, recipe) {
  player.pack.wood -= recipe.wood || 0;
  player.pack.stone -= recipe.stone || 0;
  player.pack.fiber -= recipe.fiber || 0;
}

/** Spend the recipe and put the thing in the world. Returns what happened. */
export function craft(player, builds, key, x, y) {
  const recipe = CRAFT[key];
  if (!recipe || !canCraft(player, key, builds)) return null;
  pay(player, recipe);
  if (key === 'torch') {
    player.torches += 1;
    return { made: 'torch', text: 'Torch lit — the wolves keep their distance' };
  }
  if (key === 'spikes') {
    // Traps sit where the forager stands, in a ring facing the dark.
    builds.traps.push({ x: x ?? player.x, y: y ?? player.y, used: false });
    return { made: 'spikes', text: 'Spike trap set — step lightly' };
  }
  builds.shelter = true;
  return { made: 'shelter', text: 'Shelter raised by the fire — dawn will heal you' };
}

/** What each craft costs, as one readable line for the HUD. */
export function recipeLine(key) {
  const r = CRAFT[key];
  const parts = [];
  if (r.wood) parts.push(`${r.wood} wood`);
  if (r.stone) parts.push(`${r.stone} stone`);
  if (r.fiber) parts.push(`${r.fiber} fiber`);
  return `${r.label}: ${parts.join(' + ')}`;
}

/** Shelter stands just off the fire, out of the footpath. */
export function shelterSpot() {
  return { x: CAMP.x + 150, y: CAMP.y + 90 };
}
