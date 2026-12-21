/**
 * Map themes. Each map sets how the world looks (sky, mountains, ground,
 * road, scenery, weather) and adds one obstacle of its own (`hazard`):
 * tumbleweeds, oncoming trucks, ice patches or beach umbrellas.
 *
 * Colour notes:
 * - `sky`: gradient stops from the top of the screen down to the horizon
 * - `body`: the sun or moon; x is 0..1 across, y and r are fractions of the screen
 * - `ranges`: mountain layers, far to near (shape: mesa | peaks | hills)
 * - `glow`, `haze`, `dust` and `shadow` are "r,g,b" strings so alpha can be added
 * - `scenery`: roadside props and how often each appears (weights)
 * - `palette`: colours for each scenery kind
 */
const WOOD = Object.freeze(['#4a3324', '#6a4a34', '#3d2a1e']);

export const MAPS = Object.freeze([
  {
    id: 'canyon',
    hazard: 'tumbleweed', // each map adds one obstacle of its own
    name: 'Canyon Sunset',
    short: 'Canyon',
    blurb: 'A desert highway at golden hour. Jump the rolling tumbleweeds.',
    sky: [[0, '#1d1330'], [0.35, '#5a2a4a'], [0.7, '#c94b4b'], [0.92, '#f39a5a'], [1, '#ffd08a']],
    body: { kind: 'sun', x: 0.64, y: 0.07, r: 0.07, core: '#fff6dc', rim: '#ffc27a', glow: '255,214,140' },
    stars: 0,
    clouds: { count: 8, shape: 'streak', color: '255,170,140', alpha: [0.1, 0.22] },
    ranges: [
      { shape: 'mesa', seed: 3, base: 0.07, amp: 0.09, color: '#c97462' },
      { shape: 'mesa', seed: 7, base: 0.045, amp: 0.08, color: '#9a4651' },
      { shape: 'mesa', seed: 42, base: 0.02, amp: 0.05, color: '#5f2638' },
    ],
    ground: ['#e8ad7a', '#c7834f', '#9b5533'],
    speckle: ['rgba(110,50,30,.16)', 'rgba(255,225,190,.14)'],
    road: ['#9a7564', '#5d4442', '#33262a'],
    shoulder: '#b5764a',
    edgeLine: 'rgba(242,211,155,.85)',
    laneLine: 'rgba(246,239,230,.8)',
    haze: '240,170,120',
    dust: '235,200,160',
    shadow: '40,16,14',
    weather: null,
    scenery: { cactus: 0.4, shrub: 0.2, stone: 0.22, post: 0.18 },
    palette: {
      cactus: ['#356b43', '#5c9a62'],
      shrub: ['#6d6a3a', '#8f8a4c'],
      stone: ['#8f4a33', '#a85a3e', '#6e3527'],
      post: WOOD,
    },
  },
  {
    id: 'night',
    hazard: 'truck',
    name: 'Midnight Desert',
    short: 'Midnight',
    blurb: 'Starlight and a cold moon. Trucks drive straight at you.',
    sky: [[0, '#03040c'], [0.45, '#0c1230'], [0.8, '#232a55'], [1, '#4a3f6e']],
    body: { kind: 'moon', x: 0.3, y: 0.24, r: 0.045, core: '#f6f4ff', rim: '#c9cdf5', glow: '170,180,255' },
    stars: 170,
    clouds: { count: 4, shape: 'streak', color: '120,120,190', alpha: [0.08, 0.15] },
    ranges: [
      { shape: 'mesa', seed: 3, base: 0.07, amp: 0.09, color: '#2e2b52' },
      { shape: 'mesa', seed: 7, base: 0.045, amp: 0.08, color: '#211f3d' },
      { shape: 'mesa', seed: 42, base: 0.02, amp: 0.05, color: '#14132b' },
    ],
    ground: ['#3a3456', '#241f38', '#120f1c'],
    speckle: ['rgba(0,0,0,.22)', 'rgba(160,160,230,.08)'],
    road: ['#4a4660', '#262433', '#121117'],
    shoulder: '#2d2840',
    edgeLine: 'rgba(242,211,155,.7)',
    laneLine: 'rgba(230,232,255,.75)',
    haze: '80,70,140',
    dust: '150,140,190',
    shadow: '0,0,0',
    weather: null,
    scenery: { cactus: 0.4, shrub: 0.2, stone: 0.22, post: 0.18 },
    palette: {
      cactus: ['#1d3a2b', '#2f5a42'],
      shrub: ['#2e2f24', '#45452f'],
      stone: ['#3a2a3a', '#4b3749', '#2a1e2c'],
      post: ['#1f181c', '#30262b', '#18131a'],
    },
  },
  {
    id: 'frost',
    hazard: 'ice',
    name: 'Frost Pass',
    short: 'Frost',
    blurb: 'A mountain pass in falling snow. Ice patches make you skid.',
    sky: [[0, '#5b7fb5'], [0.5, '#9dbbe0'], [0.85, '#d6e4f2'], [1, '#f2f6fa']],
    body: { kind: 'sun', x: 0.72, y: 0.22, r: 0.045, core: '#ffffff', rim: '#fff3d8', glow: '255,250,235' },
    stars: 0,
    clouds: { count: 6, shape: 'streak', color: '255,255,255', alpha: [0.3, 0.5] },
    ranges: [
      { shape: 'peaks', seed: 5, base: 0.11, amp: 0.13, color: '#8ea6c4', snow: '#f1f6fc' },
      { shape: 'peaks', seed: 9, base: 0.07, amp: 0.09, color: '#6c86a8', snow: '#e6eef8' },
      { shape: 'peaks', seed: 21, base: 0.03, amp: 0.05, color: '#4f6886', snow: '#dde8f3' },
    ],
    ground: ['#eef3f8', '#d7e2ed', '#b7c7d8'],
    speckle: ['rgba(110,140,175,.16)', 'rgba(255,255,255,.5)'],
    road: ['#9ba2ac', '#5e646e', '#3a3f47'],
    shoulder: '#e2eaf2',
    edgeLine: 'rgba(255,255,255,.9)',
    laneLine: 'rgba(255,226,140,.85)',
    haze: '238,244,250',
    dust: '255,255,255',
    shadow: '40,60,95',
    weather: 'snow',
    scenery: { pine: 0.55, snowrock: 0.27, post: 0.18 },
    palette: {
      pine: ['#1d4636', '#2b634c', '#f1f6fc'],
      snowrock: ['#646b77', '#848c98', '#f4f8fc'],
      post: WOOD,
    },
  },
  {
    id: 'coast',
    hazard: 'umbrella',
    name: 'Palm Coast',
    short: 'Coast',
    blurb: 'Sun and sea breeze. Slide under the beach umbrellas.',
    sky: [[0, '#2a78c7'], [0.55, '#6fb6e8'], [0.9, '#c7e6f5'], [1, '#eef7f8']],
    body: { kind: 'sun', x: 0.24, y: 0.32, r: 0.05, core: '#fffdf2', rim: '#fff0b0', glow: '255,248,210' },
    stars: 0,
    clouds: { count: 7, shape: 'puff', color: '255,255,255', alpha: [0.55, 0.8] },
    ranges: [
      { shape: 'hills', seed: 4, base: 0.05, amp: 0.06, color: '#86b693' },
      { shape: 'hills', seed: 12, base: 0.03, amp: 0.05, color: '#559164' },
      { shape: 'hills', seed: 30, base: 0.012, amp: 0.03, color: '#336f49' },
    ],
    ground: ['#f4e6c0', '#ead29c', '#d5b47a'],
    speckle: ['rgba(160,120,60,.14)', 'rgba(255,255,255,.28)'],
    road: ['#a7a9ad', '#6c6f75', '#46494f'],
    shoulder: '#f0dcae',
    edgeLine: 'rgba(255,255,255,.92)',
    laneLine: 'rgba(255,255,255,.88)',
    haze: '225,242,250',
    dust: '240,222,180',
    shadow: '70,55,30',
    weather: null,
    scenery: { palm: 0.5, shrub: 0.3, stone: 0.2 },
    palette: {
      palm: ['#7a5a3a', '#9e7a52', '#2f8a4e', '#4fb06c'],
      shrub: ['#5d8a3a', '#7fae4c'],
      stone: ['#8f8273', '#aca08e', '#776b5d'],
    },
  },
]);

export const DEFAULT_MAP_ID = MAPS[0].id;

/** Finds a map by id, falling back to the default map. */
export function getMap(id) {
  return MAPS.find((m) => m.id === id) ?? MAPS[0];
}

export function isMapId(id) {
  return MAPS.some((m) => m.id === id);
}

/** CSS gradient that previews a map's sky and ground, for the map picker. */
export function previewGradient(map) {
  const sky = map.sky.map(([at, color]) => `${color} ${Math.round(at * 58)}%`);
  return `linear-gradient(180deg, ${sky.join(', ')}, ${map.ranges[2].color} 58%, ${map.ranges[2].color} 64%, ${map.ground[0]} 64%, ${map.ground[2]} 100%)`;
}
