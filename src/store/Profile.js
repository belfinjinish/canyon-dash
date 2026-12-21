import { CATEGORIES, DEFAULTS, findItem } from './catalog.js';

/**
 * Saves from before clothing was split into slots used an "outfit"
 * category; those outfits live on as tops with the same ids.
 */
const RENAMED = Object.freeze({ outfit: 'top' });

function migrateKey(key) {
  const [category, id] = String(key).split(':');
  return `${RENAMED[category] ?? category}:${id}`;
}

/**
 * The player's wallet and wardrobe: points banked from runs, items bought,
 * and what is equipped in each slot. Pure logic, so it is unit-tested.
 */
export class Profile {
  /** @param {{points?: number, owned?: string[], equipped?: Record<string, string>}} data */
  constructor(data = {}) {
    this.points = Number.isFinite(data.points) && data.points > 0 ? Math.floor(data.points) : 0;
    // Owned ids are stored as "category:id"; unknown items are dropped
    this.owned = new Set(
      (Array.isArray(data.owned) ? data.owned : []).map(migrateKey).filter((key) => {
        const [category, id] = key.split(':');
        return findItem(category, id) !== null;
      }),
    );
    const eq = { ...(data.equipped ?? {}) };
    for (const [from, to] of Object.entries(RENAMED)) if (eq[to] === undefined) eq[to] = eq[from];
    this.equipped = {};
    for (const category of Object.keys(CATEGORIES)) {
      this.equipped[category] = this.owns(category, eq[category]) ? eq[category] : DEFAULTS[category];
    }
  }

  /** Free items are always owned. */
  owns(category, id) {
    const item = findItem(category, id);
    return item !== null && (item.price === 0 || this.owned.has(`${category}:${id}`));
  }

  addPoints(amount) {
    if (Number.isFinite(amount) && amount > 0) this.points += Math.floor(amount);
  }

  /** Spends points on something other than an item (a revive). @returns {boolean} */
  spend(amount) {
    if (!Number.isFinite(amount) || amount <= 0 || this.points < amount) return false;
    this.points -= Math.floor(amount);
    return true;
  }

  /** @returns {'bought'|'owned'|'short'|'unknown'} */
  buy(category, id) {
    const item = findItem(category, id);
    if (!item) return 'unknown';
    if (this.owns(category, id)) return 'owned';
    if (this.points < item.price) return 'short';
    this.points -= item.price;
    this.owned.add(`${category}:${id}`);
    return 'bought';
  }

  /** @returns {boolean} true if the item is now equipped */
  equip(category, id) {
    if (!this.owns(category, id)) return false;
    this.equipped[category] = id;
    return true;
  }

  toJSON() {
    return { points: this.points, owned: [...this.owned], equipped: { ...this.equipped } };
  }
}
