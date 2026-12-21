# Canyon Dash

A three-lane endless runner built with **HTML5 Canvas and modern JavaScript (ES modules)**, bundled with **Vite**. There are no game engines and no image files: every sprite is drawn in code and every sound is synthesized.

A runner sprints down a desert highway at sunset. The player weaves around cargo trailers, jumps rockfalls, slides under steel hazard barriers and collects glowing crystals starting at an easy jog and speeding up a little with every metre covered.

![Tech](https://img.shields.io/badge/JavaScript-ES2022-f7df1e) ![Vite](https://img.shields.io/badge/build-Vite-646cff) ![Tests](https://img.shields.io/badge/tests-Vitest-6e9f18) ![License](https://img.shields.io/badge/license-MIT-blue)

## Getting started

Requires [Node.js](https://nodejs.org/) 18 or newer.

```bash
npm install       # install dev tools
npm run dev       # start the dev server with hot reload → http://localhost:5173
```

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the unit tests once |
| `npm run test:watch` | Re-run tests on every change |
| `npm run lint` | Check code style and common mistakes with ESLint |

## Install it as an app

Canyon Dash is an installable web app. It works on Android, iPhone, Windows and Mac, gets a home-screen icon, opens full screen, and plays **offline** after the first visit.

- **Android, Windows and Mac (Chrome or Edge):** open the game's web address and tap **Install app** in the top corner of the title screen. The browser's own install icon in the address bar works too.
- **iPhone and iPad (Safari):** tap **Install app** for instructions, then tap **Share** and choose **Add to Home Screen**.

How it works:

- `public/manifest.webmanifest` sets the app name, icons and fullscreen mode. The icons are in `public/icons/`.
- `pwa/plugin.js` is a small Vite plugin that writes `dist/sw.js` on every build, listing every file of that build. The service worker (`pwa/sw.js`) serves those files from a cache, so the game starts without internet. A new build gets a new version, so installed copies update themselves.
- `src/ui/install.js` runs the Install button. It hides when the game is already installed, or when it's shown inside another page.
- Installing needs the game to be on its own HTTPS address, which GitHub Pages provides (see below). `tests/pwa.test.js` checks the manifest, the icons and the service worker generator.

## Deploying

`.github/workflows/deploy.yml` lints, tests and builds every push. When everything passes on `main`, it publishes `dist/` to **GitHub Pages**. To turn this on, push the repository to GitHub, open **Settings → Pages**, and set **Source** to **GitHub Actions**.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Change lane | ← → or A / D | Swipe left / right |
| Jump | ↑, W or Space | Swipe up |
| Slide / fast-fall | ↓ or S | Swipe down |
| Pause | P or Esc | Pause button |
| Music on/off | M | Music button (title screen, HUD or pause menu) |
| Revive after a crash | R or the Revive button | Revive button |

## Scoring

| Source | Points |
|---|---|
| Distance | 0.6 per metre |
| Crystal | 5 |
| Close call (passing a trailer in the next lane) | 10 |

Every source is multiplied by the **combo multiplier**. Each crystal adds to the combo and refills a 3.5-second timer; every 5 crystals in a row raise the multiplier by one, up to **×5**. If the timer runs out, the combo ends and the multiplier drops back to ×1.

The **top 5 runs** (score, distance, crystals, date) are saved in the browser's `localStorage`. Saved data is validated on load, so a corrupted entry can't break the game.

## Rooftops

Trailers and trucks don't have to be dodged. **Jump at one** and, if you're well off the ground when you reach it, your runner pulls up onto the roof (**Rooftop +20**, multiplied by your combo). Running into it from the road still ends the run.

- On a roof you can run, slide, jump (high enough to clear the next row) or hop sideways onto a neighbouring vehicle. Barriers and umbrellas pass beneath you.
- A truck's cab is lower than its cargo box, so the runner steps up as they go. A truck brakes once someone is on its roof, which gives you time to run along it.
- When the vehicle ends, you drop back to the road. A jump pressed up to 0.15 s after running off the edge still counts ("coyote time").
- `floorUnder()` and `roofAt()` in `src/systems/collision.js` decide what's underfoot. A roof only counts when your feet are already up at it, so walking into a trailer's side is still a crash. `tests/rooftops.test.js` covers the rules.

## Revive

Once per run, a crash can be undone for **1,500 store points**. A "Keep running?" panel gives you 6 seconds to decide. Reviving clears the road just ahead, slows you down a little, and protects you for 2 seconds. The offer only appears if you can afford it.

The Revive button is never focused automatically, so pressing Space to jump at the moment of a crash can't spend your points by accident.

## Daily missions

Three missions a day, picked from a pool by date, so everyone gets the same set on the same day. Progress adds up across runs, and each mission pays its bonus points once. A new set starts at local midnight.

| Mission | Reward |
|---|---|
| Collect 60 / 150 crystals | 1,000 / 2,500 |
| Run 2,000 / 5,000 m | 1,000 / 2,500 |
| Run 1,000 m on a given map | 2,000 |
| Slide 15 times · Jump 20 times | 1,000 |
| Get 5 close calls · Pick up 3 power-ups | 1,500 |
| Score 800 / 1,500 in one run | 1,500 / 3,000 |
| Reach a ×3 / ×5 multiplier | 1,500 / 3,000 |

A popup cheers the moment a mission is finished, and the reward is banked when the run ends.

## Music and sound

Each map has its own background song, made entirely in code with Web Audio. No audio files are used.

| Map | Song | Style |
|---|---|---|
| Canyon Sunset | Dust Trail | Desert western: twangy lead, galloping shaker, Phrygian-dominant scale |
| Midnight Desert | Neon Mile | Synthwave: saw pads, square arpeggios, four-on-the-floor |
| Frost Pass | Glacier | Calm: glassy bells with echo, soft pads |
| Palm Coast | Palm Breeze | Tropical: marimba lead, off-beat chord stabs |

- Songs are data in `src/audio/songs.js`: tempo, key, chords, drum and bass patterns. The melody is composed from a seed in A A' B A form, so a map always plays the same tune. `tests/songs.test.js` checks that every melody stays in key.
- `src/audio/MusicPlayer.js` plays them with a look-ahead scheduler on the audio clock.
- The title screen plays a softer mix without drums. A run brings in the full band, pausing ducks it, and the tempo rises slightly as you speed up.
- **Music** and **sound effects** have separate switches: in the top corner of the title screen, in the HUD during a run, and in the pause menu. Both settings are saved. Music starts on your first tap or key press, because browsers block audio before that.

## Power-ups

Glowing orbs sometimes float in an open lane. Run through one to pick it up. Active power-ups show under the score with a draining timer bar, and picking up the same one again resets its timer.

| Power-up | Effect | Lasts |
|---|---|---|
| Magnet | Pulls in crystals from every lane | 10 s |
| Shield | Absorbs one crash: the obstacle is smashed and the run goes on | Until hit (max 20 s) |
| Double Points | Doubles distance, crystal and close-call points | 10 s |
| Spring Shoes | Jumps go 35% higher | 10 s |

## Maps

Pick a map on the title screen (click a card, or press ← → there). Your choice is saved, and each leaderboard run remembers the map it was played on.

| Map | Look | Roadside | Its own obstacle |
| --- | --- | --- | --- |
| Canyon Sunset | Golden-hour sky, red mesas | Cacti, shrubs, rock spires, poles | **Tumbleweeds** bounce in their lane: jump them |
| Midnight Desert | Stars, a cratered moon, violet mesas | Same desert scenery, lit by moonlight | **Trucks** start driving at you when close (with a horn if you're in their lane): change lane |
| Frost Pass | Snow-capped peaks, falling snow | Snowy pines, icy rocks, poles | **Ice patches** never crash you, but you skid and can't steer for half a second. Jump them to stay in control |
| Palm Coast | Blue sky, puffy clouds, green hills | Palm trees, shrubs, stones | **Beach umbrellas** hang at head height: slide under |

Every obstacle declares how to get past it (`pass`: jump, slide, dodge or ice) in `CONFIG.OBSTACLES`, so collision code doesn't need a rule per kind. Each truck gets a row to itself with extra room in front; `tests/hazards.test.js` checks that you always get at least half a second to change lane after the previous row, at every speed.

Every map is plain data in `src/maps.js`: its obstacle (`hazard`), sky colours, sun or moon, cloud style, mountain ranges (`mesa`, `peaks` or `hills`), ground and road colours, weather, and which scenery appears and in what colours. To add a map, add one entry there. `tests/maps.test.js` checks that every scenery kind it uses can be drawn.

## Store

Every point you score is banked when a run ends. Spend them in the **Store** (title screen). Clothing is split into slots you can mix and match:

| Level | Runner | Top | Pants | Shoes | Hat |
| --- | --- | --- | --- | --- | --- |
| Free | Dash | Classic Hoodie | Dark Joggers | White Sneakers | No Hat |
| 1 | Mira · 25,000 | Ember Hoodie · 25,000 | Blue Jeans · 25,000 | Red Runners · 25,000 | Baseball Cap · 25,000 |
| 2 | Kofi · 35,000 | Ocean Track Jacket · 35,000 | Khaki Chinos · 35,000 | Black Trainers · 35,000 | Beanie · 35,000 |
| 3 | Yuki · 50,000 | Team Jersey · 45,000 | Navy Track Pants · 45,000 | Sky Blue Kicks · 45,000 | Bucket Hat · 45,000 |
| 4 | Ivy · 70,000 | Trail Jacket · 55,000 | Olive Cargo Pants · 55,000 | Trail Boots · 55,000 | Backwards Cap · 55,000 |
| 5 | Bolt (robot) · 100,000 | Night Neon Top · 75,000 | Neon Stripe Pants · 75,000 | Neon Green Kicks · 75,000 | Cowboy Hat · 75,000 |
| 6 | | Gold Rush Jacket · 100,000 | Gold Track Pants · 100,000 | Gold Kicks · 100,000 | Gold Crown · 100,000 |

Prices start at 25,000 and climb by an even percentage to 100,000 for the top item in each section (`FIRST_PRICE`, `LAST_PRICE` and `priceFor` in `catalog.js`). Select an item to try it on in the animated preview, where the runner faces the camera, then buy or equip it. Items live in `src/store/catalog.js`; points, purchases and equipped items are handled by `src/store/Profile.js` and saved in localStorage. Saved data is validated on load, so unknown or unbought items fall back to the starters, and outfits bought before the slots existed carry over as tops.

## Project structure

```
canyon-dash/
├── .github/workflows/
│   └── deploy.yml             Lint, test, build, then publish to GitHub Pages
├── pwa/
│   ├── plugin.js              Vite plugin that writes the offline service worker
│   └── sw.js                  Service worker template (offline cache)
├── public/                    Static files copied as-is into the build
│   ├── favicon.svg
│   ├── manifest.webmanifest   App name, icons, fullscreen mode
│   └── icons/                 App icons (192, 512, maskable, Apple)
├── src/
│   ├── main.js                Entry point: loads styles, boots the game
│   ├── config.js              All tunable constants (speed, physics, spawning, scoring)
│   ├── maps.js                Map themes (colours, terrain, scenery, weather)
│   ├── ui/install.js          Install button and service worker registration
│   ├── audio/
│   │   ├── songs.js           One song per map, composed from a seed
│   │   └── MusicPlayer.js     Web Audio synths and the note scheduler
│   ├── store/
│   │   ├── catalog.js         Characters and outfits for sale, and the runner "look"
│   │   └── Profile.js         Points, owned items, equipped items
│   ├── core/
│   │   ├── Game.js            State machine, update/render loop, adaptive quality
│   │   ├── Renderer.js        Canvas, 3D→2D projection, road, weather
│   │   ├── background.js      Paints each map's sky, mountains and ground (cached)
│   │   ├── AudioManager.js    Sound effects, music and audio settings (Web Audio API)
│   │   ├── InputManager.js    Keyboard and swipe controls
│   │   └── storage.js         Saved best score, runs, map and store profile (localStorage)
│   ├── objects/
│   │   ├── Player.js          Player physics (lanes, jump, slide) and drawing
│   │   ├── obstacles.js       Rockfall, steel barrier, cargo trailer
│   │   ├── gem.js             Collectible crystals (pre-rendered glow sprites)
│   │   ├── powerup.js         Power-up orbs and their icons
│   │   ├── hazards.js         Map obstacles: tumbleweed, truck, ice, umbrella
│   │   ├── scenery.js         Cacti, shrubs, sandstone spires, utility poles
│   │   └── drawEntity.js      Draws any entity by its kind
│   ├── systems/
│   │   ├── Spawner.js         Endless generation of obstacle rows, gems, scenery
│   │   ├── collision.js       Hit detection and close calls (pure functions)
│   │   ├── ScoreKeeper.js     Score, combo timer and multiplier
│   │   ├── pace.js            Running speed for the distance covered
│   │   ├── PowerUps.js        Active power-up timers and the shield
│   │   ├── missions.js        Daily missions: the day's pick and progress
│   │   └── leaderboard.js     Top-runs ranking and saved-data validation
│   ├── effects/
│   │   ├── Particles.js       Dust and spark effects
│   │   └── Popups.js          Floating "+10" / "×3" score text
│   ├── ui/
│   │   ├── Hud.js             Score display and menu screens (including the store)
│   │   └── StorePreview.js    Animated runner preview on the store screen
│   └── styles/
│       └── main.css
├── tests/
│   ├── player.test.js         Movement, jump and slide physics
│   ├── collision.test.js      Every obstacle and player-pose combination
│   ├── spawner.test.js        Generation rules (e.g. a row is never impassable)
│   ├── scoreKeeper.test.js    Combo, multiplier and bonus maths
│   ├── leaderboard.test.js    Ranking and bad-data handling
│   └── renderer.test.js       Projection and the off-camera shadow regression
├── index.html
├── package.json
├── vite.config.js
├── eslint.config.js
├── LICENSE
└── README.md
```

### Design principles
- **Game logic is separate from the DOM.** `Player`, `Spawner` and `checkCollisions` don't depend on the browser, so they run in Node and are unit-tested.
- **The random source is injectable.** `Spawner` accepts a random function, so tests use a seeded generator and failures can be reproduced.
- **No magic numbers.** Gameplay values live in `src/config.js`.

## How it works

### Pseudo-3D projection
Every object has a world position `(x, y, z)`: x is sideways, y is height and z is distance from the camera. `Renderer.project()` converts it to screen coordinates by dividing by `z`, so distant objects shrink toward the horizon:

```js
const scale = focal / z;
screenX = centerX + (x - cameraX) * scale;
screenY = horizon + (cameraHeight - y) * scale;
```

Objects are sorted far-to-near and drawn in that order (the painter's algorithm), so closer things cover farther ones.

### Game loop and states
`Game.frame()` runs once per `requestAnimationFrame`:

1. **Update**: advance distance, apply player physics, spawn rows, check collisions.
2. **Render**: background, road, all entities sorted by depth, then particles.

```
title → playing ⇄ paused
           ↓
         over → playing
```

The frame time is clamped to 50 ms, so a lag spike can't make the player skip through an obstacle.

### Endless world
`Spawner` generates obstacle **rows** ahead of the player. Each row has 1–3 obstacles and never fills every lane with trailers, so every row can be passed (this rule is covered by a test). The gap between rows grows with speed to keep reaction time fair, and anything behind the camera is removed.

### Collision detection
An obstacle hits the player when the two overlap in both **lane (x)** and **distance (z)**. After that, height decides the result:

| Obstacle | Standing | Jumping | Sliding |
|---|---|---|---|
| Rockfall | 💥 | ✅ | 💥 |
| Steel barrier | 💥 | 💥 | ✅ |
| Cargo trailer | 💥 | 💥 | 💥 |

### Performance
- The sky, sun, mesas and ground are drawn **once** to an offscreen canvas and copied each frame.
- Canvas resolution is capped at 1.5× device pixels.
- **Adaptive quality:** if frames stay slow, the render resolution drops automatically, and it recovers when performance improves.
- The HUD only updates the DOM when a value changes.
- Crystal glow is pre-rendered once into sprites and scaled with `drawImage`.

## Roadmap

- [x] Power-ups (magnet, shield, double points, spring shoes)
- [x] Score multiplier for crystal streaks
- [x] Close-call bonus, floating score popups, top-5 leaderboard
- [x] Store with characters and clothes bought with points
- [x] Daily missions
- [x] Map-specific obstacles
- [x] Music for each map, with separate music and sound switches
- [x] Revive with points
- [x] Jump onto trailers and trucks and run on their roofs
- [ ] Day/night cycle

## License

[MIT](LICENSE)
