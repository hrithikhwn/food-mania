import type { LevelData } from '../sim/level';

type Upgrade = { name: string; text: string; price: number; changes: Partial<LevelData> };

/** Bought once in the shop, then kept for every level. No level needs them to reach its goal. */
export const UPGRADES = {
  skates: { name: 'Faster wheels', text: 'You move much faster.', price: 300, changes: { walkSpeed: 640 } },
  displayCase: { name: 'Display case', text: 'Holds two spare cakes. Starts each round full.', price: 400, changes: { caseStock: ['round', 'square'] } },
  cupcakes: { name: 'Cupcakes', text: 'Each kid buys one for $10 and cheers up.', price: 500, changes: { cupcakePrice: 10 } },
  fastOven: { name: 'Hotter oven', text: 'Cakes bake in less time.', price: 600, changes: { bakeTime: 2.5 } },
  secondOven: { name: 'Second oven', text: 'Bake two cakes at once.', price: 2000, changes: { ovens: 2 } },
} satisfies Record<string, Upgrade>;

export type UpgradeId = keyof typeof UPGRADES;
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[];

export const withUpgrades = (data: LevelData, owned: UpgradeId[]): LevelData =>
  Object.assign({}, data, ...owned.map((id) => UPGRADES[id].changes));
