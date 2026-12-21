import { describe, expect, it } from 'vitest';
import { Profile } from '../src/store/Profile.js';
import { CATEGORIES, CHARACTERS, FIRST_PRICE, HATS, LAST_PRICE, TOPS, buildLook, findItem, priceFor } from '../src/store/catalog.js';

describe('catalog', () => {
  it('has one free starter in each category and unique ids', () => {
    for (const list of Object.values(CATEGORIES)) {
      expect(list.filter((i) => i.price === 0)).toHaveLength(1);
      expect(new Set(list.map((i) => i.id)).size).toBe(list.length);
    }
  });

  it('starts at the first price and climbs to the last', () => {
    for (const list of Object.values(CATEGORIES)) {
      expect(list[1].price).toBe(FIRST_PRICE);
      expect(list.at(-1).price).toBe(LAST_PRICE);
      for (let i = 2; i < list.length; i++) expect(list[i].price).toBeGreaterThan(list[i - 1].price);
    }
    expect([1, 2, 3, 4, 5, 6].map((l) => priceFor(l, 7))).toEqual([25_000, 35_000, 45_000, 55_000, 75_000, 100_000]);
  });

  it('builds a complete look, falling back to defaults', () => {
    const look = buildLook({ character: 'mira', top: 'jersey', pants: 'track', shoes: 'red', hat: 'cowboy' });
    expect(look.hairStyle).toBe('ponytail');
    expect(look.number).toBe('23');
    expect(look.pantsTrim).toBe('#ffffff');
    expect(look.shoe).toBe(findItem('shoes', 'red').shoe);
    expect(look.hat.style).toBe('cowboy');
    const fallback = buildLook({ character: 'nobody', top: 'nothing' });
    expect(fallback.hairStyle).toBe(CHARACTERS[0].hairStyle);
    expect(fallback.hoodie).toBe(TOPS[0].hoodie);
    expect(fallback.hat).toBeNull(); // the free "No Hat"
  });

  it('offers several distinct hat styles', () => {
    expect(new Set(HATS.map((h) => h.style)).size).toBe(HATS.length);
  });
});

describe('Profile', () => {
  it('starts with the free items equipped and no points', () => {
    const p = new Profile();
    expect(p.points).toBe(0);
    expect(p.equipped).toEqual({ character: 'dash', top: 'classic', pants: 'joggers', shoes: 'white', hat: 'none' });
    expect(p.owns('character', 'dash')).toBe(true);
    expect(p.owns('character', 'mira')).toBe(false);
  });

  it('banks points from runs', () => {
    const p = new Profile();
    p.addPoints(120.7);
    p.addPoints(-50);
    p.addPoints(NaN);
    expect(p.points).toBe(120);
  });

  it('buys only what it can afford, once', () => {
    const start = findItem('hat', 'cap').price + 1000;
    const p = new Profile({ points: start });
    expect(p.buy('character', 'kofi')).toBe('short');
    expect(p.points).toBe(start);
    expect(p.buy('hat', 'cap')).toBe('bought');
    expect(p.points).toBe(1000);
    expect(p.buy('hat', 'cap')).toBe('owned');
    expect(p.buy('hat', 'nope')).toBe('unknown');
    expect(p.buy('__proto__', 'x')).toBe('unknown');
  });

  it('equips only owned items', () => {
    const p = new Profile({ points: findItem('character', 'mira').price });
    expect(p.equip('character', 'mira')).toBe(false);
    p.buy('character', 'mira');
    expect(p.equip('character', 'mira')).toBe(true);
    expect(p.equipped.character).toBe('mira');
  });

  it('round-trips through JSON and drops tampered data', () => {
    const p = new Profile({ points: findItem('pants', 'neon').price });
    p.buy('pants', 'neon');
    p.equip('pants', 'neon');
    const restored = new Profile(JSON.parse(JSON.stringify(p)));
    expect(restored.points).toBe(0);
    expect(restored.equipped.pants).toBe('neon');

    // Equipping something never bought, or unknown ids, falls back safely
    const hacked = new Profile({ points: -5, owned: ['hat:crown', 'hat:fake', 42], equipped: { character: 'bolt', hat: 'crown' } });
    expect(hacked.points).toBe(0);
    expect(hacked.equipped.character).toBe('dash');
    expect(hacked.equipped.hat).toBe('crown'); // owned list says the crown was bought
    expect(hacked.owned.has('hat:fake')).toBe(false);
  });

  it('carries outfits from older saves over as tops', () => {
    const old = new Profile({ points: 10, owned: ['outfit:jersey'], equipped: { character: 'dash', outfit: 'jersey' } });
    expect(old.owns('top', 'jersey')).toBe(true);
    expect(old.equipped.top).toBe('jersey');
    expect(old.equipped.pants).toBe('joggers');
  });
});

describe('Profile.spend (revive)', () => {
  it('spends only what the player has', () => {
    const p = new Profile({ points: 2000 });
    expect(p.spend(1500)).toBe(true);
    expect(p.points).toBe(500);
    expect(p.spend(1500)).toBe(false);
    expect(p.points).toBe(500);
  });

  it('rejects nonsense amounts', () => {
    const p = new Profile({ points: 100 });
    for (const bad of [0, -5, NaN, Infinity]) expect(p.spend(bad)).toBe(false);
    expect(p.points).toBe(100);
  });
});
