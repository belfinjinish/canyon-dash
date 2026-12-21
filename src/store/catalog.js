/**
 * Everything the store sells. Points come from runs: each run's score is
 * added to the player's balance (see Profile).
 *
 * The runner is always seen from behind, so every item is designed to read
 * from that angle: hair styles and skin for characters; colours, sleeve
 * stripes and back prints for outfits.
 */

/** Prices climb from FIRST_PRICE for level 1 to LAST_PRICE for the top item. */
export const FIRST_PRICE = 25_000;
export const LAST_PRICE = 100_000;
const PRICE_ROUNDING = 5_000;

/**
 * Price of the item at `level` (0 = free starter) in a list of `count` items.
 * Each step is the same percentage rise, rounded to a tidy number.
 */
export function priceFor(level, count) {
  if (level <= 0) return 0;
  const paid = count - 1;
  if (paid <= 1) return LAST_PRICE;
  const t = (level - 1) / (paid - 1);
  const raw = FIRST_PRICE * (LAST_PRICE / FIRST_PRICE) ** t;
  return Math.round(raw / PRICE_ROUNDING) * PRICE_ROUNDING;
}

/** Fills in each item's price from its position in the list. */
function priced(items) {
  return Object.freeze(items.map((item, level) => Object.freeze({ ...item, price: priceFor(level, items.length) })));
}

/**
 * Characters set skin and hair.
 * hair styles: short | buzz | ponytail | bob | buns | robot
 */
export const CHARACTERS = priced([
  { id: 'dash', name: 'Dash', blurb: 'The original. Short hair, steady pace.', skin: '#a8714f', hair: '#2a1c18', hairStyle: 'short', eyes: '#5a3a22', lips: '#9c5c4c' },
  { id: 'mira', name: 'Mira', blurb: 'Auburn ponytail that swings with every stride.', skin: '#e0b08c', hair: '#8a3b1e', hairStyle: 'ponytail', accent: '#ffd27a', eyes: '#4f7a3a', lips: '#c4766a', lashes: true, brow: '#6a2d18' },
  { id: 'kofi', name: 'Kofi', blurb: 'Fresh buzz cut, built for speed.', skin: '#6b4430', hair: '#15100e', hairStyle: 'buzz', eyes: '#2b1a12', lips: '#6e3e32', stubble: true },
  { id: 'yuki', name: 'Yuki', blurb: 'Sharp black bob and a bright headband.', skin: '#f0c9a8', hair: '#121214', hairStyle: 'bob', accent: '#ff4f6d', eyes: '#3a2618', lips: '#cf8277', lashes: true },
  { id: 'ivy', name: 'Ivy', blurb: 'Twin space buns in deep violet.', skin: '#c68e6a', hair: '#4b2a6b', hairStyle: 'buns', eyes: '#7a5a2a', lips: '#a8615a', lashes: true, brow: '#2e1a20' },
  { id: 'bolt', name: 'Bolt', blurb: 'A chrome running bot with a glowing visor ring.', skin: '#9aa4ad', hair: '#c9d1d8', hairStyle: 'robot', accent: '#4ff0ff' },
]);

// Clothing is split into slots that mix and match: top, pants, shoes, hat.
// Each slot has a free starter, then one item per price level.

/** Tops. trim: side panels and sleeve stripes; number: printed on the back. */
export const TOPS = priced([
  { id: 'classic', name: 'Classic Hoodie', blurb: 'Clean white hoodie.', hoodie: '#e3e7ea', hoodieShade: '#b4bcc4' },
  { id: 'ember', name: 'Ember Hoodie', blurb: 'Sunset orange you can see from a mile away.', hoodie: '#ff6a3d', hoodieShade: '#c94f28' },
  { id: 'ocean', name: 'Ocean Track Jacket', blurb: 'Navy track jacket with white racing stripes.', hoodie: '#1f4e8c', hoodieShade: '#173b6b', trim: '#ffffff' },
  { id: 'jersey', name: 'Team Jersey', blurb: 'Game-day red with your number on the back.', hoodie: '#c8102e', hoodieShade: '#9b0c23', number: '23', print: '#ffffff' },
  { id: 'trail', name: 'Trail Jacket', blurb: 'Olive shell built for rough roads.', hoodie: '#5b6b3a', hoodieShade: '#48552d' },
  { id: 'neon', name: 'Night Neon Top', blurb: 'All black with glowing green stripes.', hoodie: '#1a1c22', hoodieShade: '#0e0f13', trim: '#39ff88' },
  { id: 'gold', name: 'Gold Rush Jacket', blurb: 'A solid gold track jacket. You earned it.', hoodie: '#e6b422', hoodieShade: '#b88a12', trim: '#fff3c4' },
]);

/** Pants. trim: a stripe down each leg. */
export const PANTS = priced([
  { id: 'joggers', name: 'Dark Joggers', blurb: 'Comfy charcoal joggers.', pants: '#262930', pantsLight: '#3a3e47' },
  { id: 'jeans', name: 'Blue Jeans', blurb: 'Classic denim, broken in just right.', pants: '#34548a', pantsLight: '#4d6fa8' },
  { id: 'chinos', name: 'Khaki Chinos', blurb: 'Smart sand-coloured chinos.', pants: '#b49c6c', pantsLight: '#c9b386' },
  { id: 'track', name: 'Navy Track Pants', blurb: 'Track pants with a white side stripe.', pants: '#1f4e8c', pantsLight: '#2a63ad', trim: '#ffffff' },
  { id: 'cargo', name: 'Olive Cargo Pants', blurb: 'Rugged cargos with room for snacks.', pants: '#4d5a34', pantsLight: '#606e44' },
  { id: 'neon', name: 'Neon Stripe Pants', blurb: 'Black with a glowing green stripe.', pants: '#1a1c22', pantsLight: '#2a2d35', trim: '#39ff88' },
  { id: 'gold', name: 'Gold Track Pants', blurb: 'Matches the jacket. Obviously.', pants: '#e6b422', pantsLight: '#f3cd52', trim: '#fff3c4' },
]);

/** Shoes. sole: shows when a heel kicks up. */
export const SHOES = priced([
  { id: 'white', name: 'White Sneakers', blurb: 'Clean white with an orange sole.', shoe: '#f4f4f2', sole: '#ff6a3d' },
  { id: 'red', name: 'Red Runners', blurb: 'Bright red racing flats.', shoe: '#d7263d', sole: '#ffffff' },
  { id: 'black', name: 'Black Trainers', blurb: 'Stealthy all-black trainers.', shoe: '#1d1f24', sole: '#f4f4f2' },
  { id: 'sky', name: 'Sky Blue Kicks', blurb: 'Light as air.', shoe: '#3fa9f5', sole: '#ffffff' },
  { id: 'boots', name: 'Trail Boots', blurb: 'Leather boots with a grippy sole.', shoe: '#6b4a2a', sole: '#2a1c18' },
  { id: 'neon', name: 'Neon Green Kicks', blurb: 'You can hear them glowing.', shoe: '#39ff88', sole: '#1a1c22' },
  { id: 'gold', name: 'Gold Kicks', blurb: 'Solid gold. Surprisingly light.', shoe: '#e6b422', sole: '#ffffff' },
]);

/** Hats. style: none | cap | beanie | bucket | backcap | cowboy | crown */
export const HATS = priced([
  { id: 'none', name: 'No Hat', blurb: 'Let the hair do the talking.', style: 'none', color: '#3a3e47' },
  { id: 'cap', name: 'Baseball Cap', blurb: 'Red cap, visor forward.', style: 'cap', color: '#c8102e', shade: '#9b0c23' },
  { id: 'beanie', name: 'Beanie', blurb: 'Knitted mustard beanie with a pom-pom.', style: 'beanie', color: '#e0a030', shade: '#b97f1c', accent: '#f4efe4' },
  { id: 'bucket', name: 'Bucket Hat', blurb: 'Soft khaki bucket hat for sunny days.', style: 'bucket', color: '#c9b386', shade: '#a8915f' },
  { id: 'backcap', name: 'Backwards Cap', blurb: 'Black cap, worn backwards. Obviously.', style: 'backcap', color: '#1d1f24', shade: '#0f1013' },
  { id: 'cowboy', name: 'Cowboy Hat', blurb: 'Wide brim for desert highways.', style: 'cowboy', color: '#8a5a2b', shade: '#6a4320', accent: '#2a1c18' },
  { id: 'crown', name: 'Gold Crown', blurb: 'Royalty of the road.', style: 'crown', color: '#f2c230', shade: '#c4931a', accent: '#e8344e' },
]);

export const CATEGORIES = Object.freeze({ character: CHARACTERS, top: TOPS, pants: PANTS, shoes: SHOES, hat: HATS });

/** The free starter in every category. */
export const DEFAULTS = Object.freeze(
  Object.fromEntries(Object.entries(CATEGORIES).map(([key, list]) => [key, list[0].id])),
);

/** @param {keyof typeof CATEGORIES} category */
export function findItem(category, id) {
  if (!Object.hasOwn(CATEGORIES, category)) return null;
  return CATEGORIES[category].find((item) => item.id === id) ?? null;
}

/** Darkens a #rrggbb colour by factor f (0..1). */
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.round(v * f);
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

/**
 * Everything the runner drawing needs, from what is equipped in each slot.
 * Missing or unknown ids fall back to the free starters.
 * @param {Partial<Record<keyof typeof CATEGORIES, string>>} equipped
 */
export function buildLook(equipped = {}) {
  const pick = (cat) => findItem(cat, equipped[cat]) ?? CATEGORIES[cat][0];
  const ch = pick('character');
  const top = pick('top');
  const pants = pick('pants');
  const shoes = pick('shoes');
  const hat = pick('hat');
  return Object.freeze({
    skin: ch.skin,
    hair: ch.hair,
    hairStyle: ch.hairStyle,
    accent: ch.accent ?? '#ff6a3d',
    eyes: ch.eyes ?? '#4a2f1d',
    lips: ch.lips ?? '#a35d4f',
    lipsDark: shade(ch.lips ?? '#a35d4f', 0.78),
    brow: ch.brow ?? ch.hair,
    lashes: ch.lashes ?? false,
    stubble: ch.stubble ?? false,
    hoodie: top.hoodie,
    hoodieShade: top.hoodieShade,
    trim: top.trim ?? null,
    number: top.number ?? null,
    print: top.print ?? '#ffffff',
    pants: pants.pants,
    pantsLight: pants.pantsLight,
    pantsTrim: pants.trim ?? null,
    shoe: shoes.shoe,
    sole: shoes.sole,
    hat: hat.style === 'none' ? null : { style: hat.style, color: hat.color, shade: hat.shade, accent: hat.accent ?? '#ffffff' },
  });
}
