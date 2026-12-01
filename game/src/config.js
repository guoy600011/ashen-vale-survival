// Ashen Vale — every number that tunes the game lives here, so one file
// decides how a day feels. The vale is one clearing with a campfire at its
// heart; days are for gathering, nights are for wolves.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };
export const CAMP = { x: 1200, y: 800, fireRadius: 200 };

// A full day, in seconds of play. Dawn is short; the night is the long part.
export const PHASE = {
  day: 75,
  dusk: 12,
  night: 60,
  dawn: 8,
};
export const DAYS_TO_WIN = 3;

export const PLAYER = {
  speed: 175,
  radius: 16,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger drains about half a bar a day; berries are the answer.
  hungerDrain: 0.38,
  starveDamage: 2.0,
  regenRate: 1.5,
  regenDelay: 5,
  attackRange: 70,
  attackArc: 1.9,
  attackCooldown: 0.45,
  attackDamage: 1,
};

export const WOLF = {
  speed: 118,
  chargeSpeed: 152,
  chargeRange: 280,
  radius: 15,
  hp: 3,
  biteDamage: 12,
  biteCooldown: 1.0,
  // Wolves will not step into firelight unless the night is late and they
  // are hungry: from day 3 they push 60 px into the glow.
  fireShy: 200,
  hungryPush: 60,
  torchShy: 130,
};

export const GATHER = {
  treeWood: 3,
  treeChops: 3,
  rockStone: 3,
  rockChops: 3,
  bushBerries: 4,
  bushRegrow: 1,
  grassFiber: 2,
  gatherRange: 78,
  gatherTime: 0.55,
};

export const CRAFT = {
  torch: { wood: 2, fiber: 1, label: 'Torch' },
  spikes: { wood: 3, stone: 2, label: 'Spike trap' },
  shelter: { wood: 8, stone: 4, label: 'Shelter' },
};
export const SPIKE_DAMAGE = 25;
export const BERRY_HUNGER = 26;
export const SHELTER_DAWN_HEAL = 25;
export const TORCH_LIGHT = 150;
