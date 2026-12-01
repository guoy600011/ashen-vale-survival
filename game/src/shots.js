// Screenshot scenes: the autopilot plays the real game forward from a
// fresh world, steering the same virtual input a player would use, so every
// frame is what a short game really looks like. Same seed, same frame.
import { CAMP, GATHER } from './config.js';
import { nearestNode, phaseAt } from './world.js';
import { eatBerry } from './player.js';
import { spawnWolves } from './enemies.js';
import { canCraft } from './craft.js';

const SCENES = {
  // Midday, day 1: chopping the first pine, berries already in the pack.
  day: { day: 1, time: 30, need: { wood: 2, stone: 0, fiber: 0, berry: 2 }, crafts: [], pose: 'gather-tree' },
  // Night 1, fire lit: two wolves circling the campfire, torch in hand.
  cover: { day: 1, time: 105, need: { wood: 8, stone: 4, fiber: 2, berry: 4 }, crafts: ['torch', 'spikes', 'spikes'], pose: 'defend' },
  // Dusk, day 2: shelter up, spikes set, a berry eaten at the fire's edge.
  dusk: { day: 2, time: 79, need: { wood: 12, stone: 8, fiber: 2, berry: 8 }, crafts: ['torch', 'spikes', 'spikes', 'shelter'], pose: 'eat' },
  // Dawn, day 3: the second night survived, sun coming up over the vale.
  dawn: { day: 2, time: 154, need: { wood: 12, stone: 8, fiber: 2, berry: 8 }, crafts: ['torch', 'spikes', 'spikes', 'shelter'], pose: 'defend' },
  // Win: play the whole game through the third dawn. No screenshot is
  // taken from this scene; the probe watches for the win screen instead.
  win: { day: 3, time: 154, need: { wood: 12, stone: 8, fiber: 2, berry: 8 }, crafts: ['torch', 'spikes', 'spikes', 'shelter'], pose: 'defend' },
};

/** Install the scene's autopilot on the game; returns { update }. */
export function applyShot(game, name) {
  const scene = SCENES[name] || SCENES.day;
  const virtual = { move: { x: 0, y: 0 }, press: new Set(), prevPress: new Set(), aimAngle: 0, attackNow: false };
  game.input.virtual = virtual;
  let crafted = 0;
  let ate = false;

  const want = (kind) => {
    const p = game.player.pack;
    if (kind === 'wood') return scene.need.wood - p.wood;
    if (kind === 'stone') return scene.need.stone - p.stone;
    if (kind === 'fiber') return scene.need.fiber - p.fiber;
    if (kind === 'berry') return scene.need.berry - p.berry;
    return 0;
  };

  /** The kind the pack still lacks most, or null when it is stocked.
   *  Fiber counts double: a single strand gates the torch, and the torch
   *  gates the night. */
  const lacking = () => {
    const order = ['wood', 'stone', 'fiber', 'berry'];
    let best = null;
    let bestWant = 0;
    for (const k of order) {
      const w = want(k) * (k === 'fiber' ? 2 : 1);
      if (w > bestWant) {
        bestWant = w;
        best = k;
      }
    }
    return best;
  };

  const nodeKind = (kind) => (kind === 'wood' ? ['tree'] : kind === 'stone' ? ['rock'] : kind === 'fiber' ? ['grass'] : ['bush', 'mushroom']);

  const moveToward = (x, y) => {
    const dx = x - game.player.x;
    const dy = y - game.player.y;
    const d = Math.hypot(dx, dy) || 1;
    virtual.move = { x: dx / d, y: dy / d };
    virtual.aimAngle = Math.atan2(dy, dx);
  };

  const update = () => {
    const { player, world } = game;
    virtual.press = new Set();
    virtual.attackNow = false;
    const phase = phaseAt(world).name;

    // Done when the clock reaches the scene's moment.
    if (world.day >= scene.day && world.time >= scene.time) {
      if (scene.pose === 'eat' && !ate && player.pack.berry > 0) {
        eatBerry(player);
        ate = true;
      }
      if (scene.pose === 'gather-tree') {
        const tree = nearestNode(world, ['tree'], player.x, player.y, 1200);
        if (tree) {
          const d = Math.hypot(tree.x - player.x, tree.y - player.y);
          if (d < GATHER.gatherRange) {
            virtual.move = { x: 0, y: 0 };
            if (!game.gather.node) virtual.press.add('e');
            virtual.aimAngle = Math.atan2(tree.y - player.y, tree.x - player.x);
          } else {
            moveToward(tree.x, tree.y);
          }
        } else {
          moveToward(CAMP.x, CAMP.y);
        }
        // Wait for the channel to actually be mid-swing: the frame is
        // taken the moment shotDone lands, so a bare press shows no bar.
        // Give up waiting after 8s: a late frame beats a dead forager.
        if ((!game.gather.node || game.gather.progress < GATHER.gatherTime * 0.4) && world.time < scene.time + 8) return;
      }
      if (player.health <= 0) return;
      game.shotDone = true;
      virtual.move = { x: 0, y: 0 };
      return;
    }

    // Craft what the scene needs, at the fire, as soon as it is affordable.
    if (crafted < scene.crafts.length) {
      const key = scene.crafts[crafted];
      if (canCraft(player, key, game.builds)) {
        const distFire = Math.hypot(player.x - CAMP.x, player.y - CAMP.y);
        if (distFire < 130) {
          virtual.press.add(key === 'torch' ? '1' : key === 'spikes' ? '2' : '3');
          crafted += 1;
          return;
        }
        moveToward(CAMP.x, CAMP.y);
        return;
      }
    }

    // Eat before anything else when hunger is low: a fed forager heals.
    // The press alternates frames, so each berry is one clean key edge.
    // Keep a couple of berries in the pack while merely peckish, so the
    // frame still shows food; eat the last ones when truly hungry.
    if (player.pack.berry > 0 && (player.hunger < 45 || (player.hunger < 60 && player.pack.berry > 2)) && !virtual.prevPress.has('q')) {
      virtual.press.add('q');
      return;
    }

    // Dusk scene: one wolf arrives with the dark, so the threat is on
    // screen in the frame. It is a real wolf, spawned by the real spawn
    // function, and it hunts by the real rules from here on. Only on the
    // scene's own day (dusk comes twice in the run). It spawns at the
    // world edge when dusk starts, so by the frame four seconds later
    // it is mid-approach with its eyes in the firelight, not yet close
    // enough for a trap or a swing to have taken it.
    if (name === 'dusk' && phase === 'dusk' && world.day === scene.day && !game._duskWolf) {
      game._duskWolf = true;
      spawnWolves(game.wolves, world, game.rng, 1);
    }

    // Night (and dawn, while wolves are still out): stay in the firelight
    // and swing at anything that closes in.
    const wolvesOut = game.wolves.some((w) => w.hp > 0);
    if (phase === 'night' || phase === 'dusk' || (phase === 'dawn' && wolvesOut)) {
      const distFire = Math.hypot(player.x - CAMP.x, player.y - CAMP.y);
      let near = null;
      let nearD = Infinity;
      for (const w of game.wolves) {
        if (w.hp <= 0) continue;
        const d = Math.hypot(w.x - player.x, w.y - player.y);
        if (d < nearD) {
          nearD = d;
          near = w;
        }
      }
      if (near && nearD < 110) {
        virtual.aimAngle = Math.atan2(near.y - player.y, near.x - player.x);
        virtual.attackNow = true;
        virtual.move = { x: 0, y: 0 };
        return;
      }
      if (distFire > 110) {
        moveToward(CAMP.x, CAMP.y);
        return;
      }
      virtual.move = { x: 0, y: 0 };
      if (near) virtual.aimAngle = Math.atan2(near.y - player.y, near.x - player.x);
      return;
    }

    // Day: gather what the pack still lacks, nearest first. Hunger comes
    // first: a forager who chases wood while starving dies at dusk.
    const kind = (player.hunger < 70 && player.pack.berry < 4) ? 'berry' : lacking();
    if (!kind) {
      // Stocked: drift back to the fire and wait for the moment.
      moveToward(CAMP.x + 40, CAMP.y + 30);
      return;
    }
    const node = nearestNode(world, nodeKind(kind), player.x, player.y, 1200);
    if (!node) {
      moveToward(CAMP.x, CAMP.y);
      return;
    }
    const d = Math.hypot(node.x - player.x, node.y - player.y);
    if (d < GATHER.gatherRange - 6) {
      virtual.move = { x: 0, y: 0 };
      virtual.aimAngle = Math.atan2(node.y - player.y, node.x - player.x);
      // 'e' is an edge: hold it and the next channel never starts, so a
      // forager who gathered one mushroom freezes pressing at air. Press
      // it only to open a channel; a running channel continues on its own.
      if (!game.gather.node) virtual.press.add('e');
    } else {
      moveToward(node.x, node.y);
    }
  };

  return { update };
}
