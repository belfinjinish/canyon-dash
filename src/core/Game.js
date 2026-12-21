import { CONFIG as C } from '../config.js';
import { Renderer } from './Renderer.js';
import { AudioManager } from './AudioManager.js';
import { bindInput } from './InputManager.js';
import {
  loadBest,
  loadRuns,
  saveRuns,
  loadMapId,
  saveMapId,
  loadProfile,
  saveProfile,
  loadMissions,
  saveMissions,
  loadAudioSettings,
  saveAudioSettings,
} from './storage.js';
import { MissionBook, dayKey, msUntilTomorrow } from '../systems/missions.js';
import { CATEGORIES, buildLook, findItem } from '../store/catalog.js';
import { StorePreview, makePortrait } from '../ui/StorePreview.js';
import { MAPS, getMap } from '../maps.js';
import { Player } from '../objects/Player.js';
import { drawEntity } from '../objects/drawEntity.js';
import { Spawner } from '../systems/Spawner.js';
import { checkCollisions, checkCloseCalls, floorUnder, roofAt } from '../systems/collision.js';
import { ScoreKeeper } from '../systems/ScoreKeeper.js';
import { insertRun } from '../systems/leaderboard.js';
import { speedForDistance } from '../systems/pace.js';
import { PowerUps, POWER_INFO } from '../systems/PowerUps.js';
import { Particles } from '../effects/Particles.js';
import { Popups } from '../effects/Popups.js';
import { Hud } from '../ui/Hud.js';

/**
 * Game states:
 *
 *   title → playing ⇄ paused
 *              ↓
 *            over → playing (run again)
 */
export const State = Object.freeze({
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  REVIVE: 'revive', // crashed: deciding whether to spend points to continue
  OVER: 'over',
});

const CRASH_MENU_DELAY_MS = 700;
const LONG_KINDS = new Set(['cart', 'truck']); // drawn clipped while passing the camera
const NEAR_FADE = 2.2; // a passing vehicle fades out over this distance...
const NEAR_FADE_END = 1; // ...finishing when its back end is this close to the camera

/** Small CSS previews for store rows (characters get face portraits instead). */
const SWATCHES = Object.freeze({
  character: (i) => `linear-gradient(180deg, ${i.hair} 0 52%, ${i.skin} 52%)`,
  top: (i) => `linear-gradient(135deg, ${i.hoodie} 0 62%, ${i.trim ?? i.hoodieShade} 62% 72%, ${i.hoodieShade} 72%)`,
  pants: (i) => `linear-gradient(90deg, ${i.pants} 0 44%, ${i.trim ?? i.pantsLight} 44% 56%, ${i.pantsLight} 56%)`,
  shoes: (i) => `radial-gradient(ellipse 70% 45% at 50% 46%, ${i.shoe} 0 70%, transparent 72%), linear-gradient(180deg, transparent 60%, ${i.sole} 60% 72%, transparent 72%), #2a1f25`,
  hat: (i) =>
    i.style === 'none'
      ? 'linear-gradient(135deg, transparent 46%, rgba(255,255,255,.35) 46% 54%, transparent 54%), #2a1f25'
      : `radial-gradient(ellipse 60% 55% at 50% 62%, ${i.color} 0 70%, transparent 72%), linear-gradient(180deg, transparent 62%, ${i.shade} 62% 74%, transparent 74%), #2a1f25`,
});

export class Game {
  constructor(canvas) {
    this.renderer = new Renderer(canvas);
    this.audio = new AudioManager(loadAudioSettings());
    this.hud = new Hud();
    this.player = new Player();
    this.spawner = new Spawner();
    this.particles = new Particles();
    this.popups = new Popups();
    this.scorer = new ScoreKeeper();
    this.powers = new PowerUps();
    this.missions = loadMissions();
    this.run = { powers: 0, multiplier: 1, announced: new Set(), revived: false }; // per-run extras
    this.missionTimer = 0;
    this.runs = loadRuns(); // top runs, best first
    this.applyMap(getMap(loadMapId()));
    this.profile = loadProfile(); // store points and wardrobe
    this.player.setLook(this.equippedLook());
    this.storePreview = new StorePreview(document.getElementById('store-preview'));
    this.store = { open: false, tab: 'character', selected: { ...this.profile.equipped } };
    this.portraits = new Map(); // character id -> face portrait canvas

    this.state = State.TITLE;
    this.elapsed = 0; // seconds in the current run
    this.clock = 0; // seconds since load (drives animations)
    this.speed = C.START_SPEED;
    this.distance = 0;
    this.best = Math.max(loadBest(), this.runs[0]?.score ?? 0);
    this.shake = 0;
    this.runId = 0;

    this.lastTime = 0;
    this.slowFrames = 0;
    this.fastFrames = 0;
    this.frame = this.frame.bind(this);

    this.bindControls(canvas);
  }

  get score() {
    return this.scorer.score;
  }

  // ---------- Maps ----------

  applyMap(map) {
    this.map = map;
    this.renderer.setMap(map);
    this.spawner.setScenery(map.scenery);
    this.spawner.setHazard(map.hazard);
    this.particles.setDustColor(map.dust);
    this.audio.playSong(map.id);
    this.hud.renderMapPicker(MAPS, map.id, (id) => this.selectMap(id));
  }

  /** Map choice is only offered on the title screen. */
  selectMap(id) {
    if (this.state !== State.TITLE || id === this.map.id) return;
    this.applyMap(getMap(id));
    saveMapId(id);
    this.audio.lane();
  }

  cycleMap(step) {
    const i = MAPS.findIndex((m) => m.id === this.map.id);
    this.selectMap(MAPS[(i + step + MAPS.length) % MAPS.length].id);
  }

  // ---------- Store ----------

  equippedLook() {
    return buildLook(this.profile.equipped);
  }

  openStore() {
    if (this.state !== State.TITLE) return;
    this.store.open = true;
    this.store.selected = { ...this.profile.equipped };
    this.hud.show('store');
    this.refreshStore();
  }

  closeStore() {
    this.store.open = false;
    this.hud.show('title');
  }

  setStoreTab(tab) {
    if (!(tab in CATEGORIES)) return;
    this.store.tab = tab;
    this.refreshStore();
  }

  /** Selecting an item tries it on in the preview. */
  selectStoreItem(id) {
    if (!findItem(this.store.tab, id)) return;
    this.store.selected[this.store.tab] = id;
    this.audio.lane();
    this.refreshStore();
  }

  /** Buys the selected item (and wears it), or equips it if already owned. */
  storeAction() {
    const { tab, selected } = this.store;
    const id = selected[tab];
    const { profile } = this;
    if (!profile.owns(tab, id)) {
      if (profile.buy(tab, id) !== 'bought') return;
      this.audio.comboUp(3);
    } else {
      this.audio.gem();
    }
    profile.equip(tab, id);
    saveProfile(profile);
    this.player.setLook(this.equippedLook());
    this.refreshStore();
  }

  portraitFor(id) {
    if (!this.portraits.has(id)) this.portraits.set(id, makePortrait(document, buildLook({ character: id })));
    return this.portraits.get(id);
  }

  refreshStore() {
    const { tab, selected } = this.store;
    const { profile } = this;
    this.storePreview.setLook(buildLook(selected));
    this.hud.renderStore({
      tab,
      items: CATEGORIES[tab],
      selectedId: selected[tab],
      equippedId: profile.equipped[tab],
      owns: (id) => profile.owns(tab, id),
      points: profile.points,
      portrait: tab === 'character' ? (item) => this.portraitFor(item.id) : null,
      swatch: (item) => SWATCHES[tab](item),
    });
  }

  /** On the title screen itself (not the store or top runs list). */
  get onTitleMenu() {
    return this.state === State.TITLE && !this.hud.screens.title.hidden;
  }

  get isPlaying() {
    return this.state === State.PLAYING;
  }

  /** Starts the render loop (the title screen animates behind the menu). */
  start() {
    this.hud.setState(this.state);
    this.hud.setBest(this.best);
    this.hud.setPoints(this.profile.points);
    this.refreshMissions();
    this.lastTime = performance.now();
    requestAnimationFrame(this.frame);
  }

  /** Keeps a best score carried over from a page reload. */
  restoreBest(best) {
    if (best > this.best) {
      this.best = best;
      this.hud.setBest(best);
    }
  }

  // ---------- Controls ----------

  bindControls(canvas) {
    const { player, audio } = this;
    bindInput(canvas, {
      left: () => (this.onTitleMenu ? this.cycleMap(-1) : this.isPlaying && player.moveLane(-1) && audio.lane()),
      right: () => (this.onTitleMenu ? this.cycleMap(1) : this.isPlaying && player.moveLane(1) && audio.lane()),
      jump: () => this.isPlaying && player.jump() && audio.jump(),
      down: () => this.isPlaying && player.duck() && audio.slide(),
      pause: () => (this.store.open ? this.closeStore() : this.togglePause()),
      music: () => this.toggleAudio('music'),
      revive: () => this.revive(),
      start: () => this.startRun(),
      canStart: () => (this.state === State.TITLE && !this.store.open) || this.state === State.OVER,
    });

    this.hud.onClick('btn-play', () => this.startRun());
    this.hud.onClick('btn-again', () => this.startRun());
    this.hud.onClick('btn-resume', () => this.togglePause());
    this.hud.onClick('btn-pause', () => this.togglePause());
    this.hud.bindAudioToggles((kind) => this.toggleAudio(kind));
    this.hud.setAudio(audio.settings);
    // Browsers allow audio only after a gesture: start the music on the first one
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    this.hud.onClick('btn-menu', () => this.goToMenu());
    this.hud.onClick('btn-revive', () => this.revive());
    this.hud.onClick('btn-decline', () => this.declineRevive());
    this.hud.onClick('btn-quit', () => this.goToMenu());
    this.hud.onClick('btn-board', () => this.showLeaderboard());
    this.hud.onClick('btn-board-back', () => this.hud.show('title'));
    this.hud.onClick('btn-store', () => this.openStore());
    this.hud.onClick('btn-store-back', () => this.closeStore());
    this.hud.bindStore({
      onTab: (tab) => this.setStoreTab(tab),
      onSelect: (id) => this.selectStoreItem(id),
      onAction: () => this.storeAction(),
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.isPlaying) this.togglePause();
      this.audio.setHidden(document.hidden);
    });
  }

  // ---------- State transitions ----------

  setState(state) {
    this.state = state;
    this.hud.setState(state);
    // Full band in a run, ducked when paused, drums off everywhere else
    const ducked = state === State.PAUSED || state === State.REVIVE;
    this.audio.setMusicMode(state === State.PLAYING ? 'run' : ducked ? 'paused' : 'menu');
  }

  /** Back to the title screen; the runner jogs on an empty road. */
  goToMenu() {
    if (this.state === State.PAUSED) this.bankMissions(); // quitting still keeps mission progress
    this.spawner.reset();
    this.player.reset();
    this.particles.clear();
    this.popups.clear();
    this.scorer.reset();
    this.powers.reset();
    this.runId++; // cancels a pending game-over screen
    this.setState(State.TITLE);
    this.refreshMissions();
    this.hud.show('title');
  }

  startRun() {
    this.spawner.shiftProps(-this.distance); // keep scenery in place as distance resets
    this.spawner.reset();
    this.player.reset();
    this.particles.clear();
    this.popups.clear();
    this.scorer.reset();
    this.powers.reset();
    this.run = { powers: 0, multiplier: 1, announced: new Set(), revived: false };
    this.missionTimer = 0;
    this.rollMissionDay();

    this.setState(State.PLAYING);
    this.elapsed = 0;
    this.speed = C.START_SPEED;
    this.distance = 0;
    this.shake = 0;
    this.runId++;

    this.hud.show(null);
    document.activeElement?.blur?.();
    this.audio.start();
  }

  /** Music or sound effects on/off (saved). */
  toggleAudio(kind) {
    const { audio } = this;
    audio.unlock();
    if (kind === 'music') audio.setMusic(!audio.musicOn);
    else audio.setSound(!audio.soundOn);
    saveAudioSettings(audio.settings);
    this.hud.setAudio(audio.settings);
  }

  togglePause() {
    if (this.state === State.PLAYING) {
      this.setState(State.PAUSED);
      this.hud.show('paused');
    } else if (this.state === State.PAUSED) {
      this.setState(State.PLAYING);
      this.hud.show(null);
    }
  }

  showLeaderboard() {
    this.hud.renderLeaderboard('board-list', this.runs, -1);
    this.hud.show('leaderboard');
  }

  /** A crash nothing absorbed: offer a revive if it's affordable, otherwise the run ends. */
  crash() {
    this.shake = 0.5;
    this.audio.crash();
    if (!this.run.revived && this.profile.points >= C.REVIVE_COST) this.offerRevive();
    else this.endRun();
  }

  // ---------- Revive ----------

  offerRevive() {
    this.setState(State.REVIVE);
    this.reviveTimer = C.REVIVE_SECONDS;
    // Same short beat as the game-over screen, so the crash is seen first
    const runId = this.runId;
    setTimeout(() => {
      if (this.state === State.REVIVE && this.runId === runId) this.hud.showRevive(C.REVIVE_COST, this.profile.points);
    }, CRASH_MENU_DELAY_MS);
  }

  /** Counts down only while the question is on screen. */
  updateRevive(dt) {
    if (this.hud.screens.revive.hidden) return;
    this.reviveTimer -= dt;
    this.hud.setReviveTime(this.reviveTimer / C.REVIVE_SECONDS);
    if (this.reviveTimer <= 0) this.declineRevive();
  }

  revive() {
    if (this.state !== State.REVIVE || this.hud.screens.revive.hidden) return;
    if (!this.profile.spend(C.REVIVE_COST)) return this.declineRevive();
    saveProfile(this.profile);
    this.hud.setPoints(this.profile.points);
    this.run.revived = true;

    // Clear the road ahead and protect the runner for a moment
    for (const e of this.spawner.entities) {
      if (C.OBSTACLES[e.kind] && e.wz - this.distance < C.PLAYER_Z + C.REVIVE_CLEAR) e.collected = true;
    }
    this.spawner.cull(this.distance);
    this.powers.protect(C.REVIVE_GRACE);
    this.speed *= C.REVIVE_SPEED;
    this.player.slipTime = 0;

    this.setState(State.PLAYING);
    this.hud.show(null);
    this.popups.add('Back in it!', { x: this.player.x, y: this.player.y + 2.4, color: '#7ff5e0', size: 0.55 });
    this.audio.revive();
  }

  declineRevive() {
    if (this.state !== State.REVIVE) return;
    this.endRun();
  }

  endRun() {
    this.setState(State.OVER);

    const { scorer } = this;
    const score = scorer.score;
    const isNewBest = score > this.best;
    if (isNewBest) this.best = score;
    this.hud.setBest(this.best);

    // Still recorded for the "Top runs" list on the title screen
    if (score > 0) {
      const run = { score, distance: Math.floor(this.distance), gems: scorer.gems, at: Date.now(), map: this.map.id };
      ({ list: this.runs } = insertRun(this.runs, run));
      saveRuns(this.runs);
    }

    // Every point scored is banked for the store, plus any mission rewards
    const { completed, reward } = this.bankMissions(score);
    const summary = {
      score,
      best: this.best,
      isNewBest,
      points: this.profile.points,
      earned: score + reward,
      missions: this.missions.view(),
      completed: completed.map((m) => m.id),
    };

    // Short pause so the player sees the crash before the menu appears.
    const runId = this.runId;
    setTimeout(() => {
      if (this.state === State.OVER && this.runId === runId) this.hud.showGameOver(summary);
    }, CRASH_MENU_DELAY_MS);
  }

  // ---------- Daily missions ----------

  /** This run's numbers, as missions read them. */
  runStats() {
    const { scorer, player } = this;
    return {
      map: this.map.id,
      score: scorer.score,
      gems: scorer.gems,
      distance: this.distance,
      closeCalls: scorer.closeCalls,
      slides: player.slides,
      jumps: player.jumps,
      powers: this.run.powers,
      multiplier: this.run.multiplier,
    };
  }

  /** Starts a fresh set of missions once the date has changed. */
  rollMissionDay() {
    if (this.missions.day === dayKey()) return;
    this.missions = new MissionBook();
    saveMissions(this.missions);
  }

  /**
   * Records the run against the day's missions and banks score + rewards.
   * @returns {{completed: object[], reward: number}}
   */
  bankMissions(score = 0) {
    this.rollMissionDay();
    const result = this.missions.record(this.runStats());
    saveMissions(this.missions);
    this.profile.addPoints(score + result.reward);
    saveProfile(this.profile);
    this.hud.setPoints(this.profile.points);
    return result;
  }

  /** Cheers the moment a mission is finished mid-run (paid when the run ends). */
  checkMissions() {
    for (const m of this.missions.completedBy(this.runStats())) {
      if (this.run.announced.has(m.id)) continue;
      this.run.announced.add(m.id);
      this.popups.add(`Mission done +${m.reward.toLocaleString()}`, {
        x: this.player.x,
        y: this.player.y + 3,
        color: '#b5f37a',
        size: 0.5,
      });
      this.audio.mission();
    }
  }

  refreshMissions() {
    this.rollMissionDay();
    this.hud.renderMissions('title-missions', this.missions.view());
    this.hud.setMissionReset(this.missions.allDone, msUntilTomorrow());
  }

  // ---------- Update ----------

  update(dt) {
    const { player, spawner, particles } = this;

    this.elapsed += dt;
    for (const kind of this.powers.update(dt)) this.onPowerEnd(kind);
    this.scorer.boost = this.powers.has('double') ? 2 : 1;
    player.jumpBoost = this.powers.has('jump') ? C.JUMP_BOOST : 1;
    if (this.powers.has('magnet')) this.pullGems(dt);
    this.run.multiplier = Math.max(this.run.multiplier, this.scorer.multiplier);
    this.missionTimer += dt;
    if (this.missionTimer > 0.25) {
      this.missionTimer = 0;
      this.checkMissions();
    }

    // Speed creeps up with the distance covered
    const target = speedForDistance(this.distance);
    this.speed += (target - this.speed) * Math.min(1, dt * C.SPEED_EASE);
    this.audio.setTempo(1 + ((this.speed - C.START_SPEED) / (C.MAX_SPEED - C.START_SPEED)) * 0.12); // music speeds up a touch
    this.distance += this.speed * dt;
    this.scorer.addDistance(this.speed * dt);
    this.scorer.update(dt);

    const feetZ = this.distance + C.PLAYER_Z;
    // Road or roof underfoot; driving off the end of a vehicle drops you back down
    const floor = floorUnder(this.spawner.entities, player, this.distance);
    player.setFloor(floor.height, floor.entity ?? (player.climb ? player.floorEntity : null));
    if (player.update(dt, this.speed)) particles.dust(player.x, feetZ, 6, player.floor);
    if (player.isSliding && Math.random() < 0.6) {
      // Dust from the hip and from the palm dragging on the road
      const fromHand = Math.random() < 0.5;
      particles.dust(player.x + (fromHand ? player.slideSide * 0.8 : 0), feetZ - (fromHand ? 0.3 : 0), 1, player.floor);
    }

    spawner.spawnAhead(this.distance, this.elapsed, this.speed);
    spawner.recycleProps(this.distance);

    this.driveTrucks(dt);
    const { collected, powers, crashed, hit, ice, vault } = checkCollisions(spawner.entities, player, this.distance);
    if (ice) this.onIce(ice);
    if (vault) this.onVault(vault);
    for (const gem of collected) this.onGem(gem);
    for (const p of powers) this.onPower(p);
    if (crashed) {
      if (this.powers.invulnerable) {
        hit.collected = true; // still glowing from the shield: smash through
      } else if (this.powers.absorbHit()) {
        this.onShieldHit(hit);
      } else {
        this.crash();
        return;
      }
    }
    for (let i = checkCloseCalls(spawner.entities, player, this.distance).length; i > 0; i--) {
      this.onCloseCall();
    }
    spawner.cull(this.distance);
  }

  onGem(gem) {
    const { points, multiplier, levelUp } = this.scorer.collectGem();
    this.particles.sparkle(gem);
    this.popups.add(`+${points}`, { x: this.player.x, y: this.player.y + 2.1, color: '#7ff5e0' });
    if (levelUp) {
      this.popups.add(`×${multiplier}`, { x: this.player.x, y: this.player.y + 2.7, color: '#ff8a5c', size: 0.75 });
      this.audio.comboUp(multiplier);
    } else {
      this.audio.gem(this.scorer.gems);
    }
  }

  // ---------- Map hazards ----------

  /** Trucks wait until the runner is close, then drive at them (horn if in their lane). */
  driveTrucks(dt) {
    for (const e of this.spawner.entities) {
      if (e.kind !== 'truck') continue;
      if (!e.driving && e.wz - this.distance < C.TRUCK_TRIGGER) {
        e.driving = true;
        if (Math.abs(e.lane * C.LANE_WIDTH - this.player.x) < 1.5) this.audio.horn();
      }
      if (e.driving && !e.braked) e.wz -= C.TRUCK_SPEED * dt;
    }
  }

  /** Pulled up onto a trailer or truck. */
  onVault(vehicle) {
    const firstTime = !vehicle.climbed;
    if (!this.player.vault(roofAt(vehicle, this.distance))) return;
    this.player.floorEntity = vehicle;
    if (!firstTime) return; // stepping from a truck's cab up to its box isn't a new rooftop
    vehicle.climbed = true;
    vehicle.braked = true; // a runner on the roof: the truck driver stops, so there's time to run along it
    const points = this.scorer.rooftop();
    this.popups.add(`Rooftop +${points}`, { x: this.player.x, y: this.player.y + 2.6, color: '#ffd27a', size: 0.42 });
    this.audio.jump();
  }

  onIce(patch) {
    if (!this.player.isSlipping) {
      this.audio.skid();
      if (!patch.slipped) {
        patch.slipped = true;
        this.popups.add('Slippery!', { x: this.player.x, y: this.player.y + 2.3, color: '#bfe6ff', size: 0.42 });
      }
    }
    this.player.slip();
  }

  // ---------- Power-ups ----------

  onPower(p) {
    this.powers.activate(p.power);
    this.run.powers++;
    const info = POWER_INFO[p.power];
    this.popups.add(info.name, { x: this.player.x, y: this.player.y + 2.5, color: info.color, size: 0.5 });
    this.particles.sparkle({ lane: p.lane, wz: p.wz, y: p.y });
    this.audio.powerUp();
  }

  onPowerEnd(kind) {
    if (kind !== 'shield') this.audio.powerEnd();
  }

  /** The shield breaks instead of the run ending; the obstacle is smashed. */
  onShieldHit(hit) {
    hit.collected = true;
    this.shake = 0.25;
    this.audio.shieldBreak();
    for (let i = 0; i < 4; i++) this.particles.dust(hit.lane * C.LANE_WIDTH, hit.wz, 1);
    this.popups.add('Shield saved you!', { x: this.player.x, y: this.player.y + 2.4, color: POWER_INFO.shield.color, size: 0.42 });
  }

  /** Magnet: nearby crystals in any lane fly to the runner. */
  pullGems(dt) {
    const { player } = this;
    const k = Math.min(1, dt * 7);
    for (const e of this.spawner.entities) {
      if (e.kind !== 'gem' || e.collected) continue;
      const z = e.wz - this.distance;
      if (z <= 0 || z > C.MAGNET_RANGE) continue;
      e.x = (e.x ?? e.lane * C.LANE_WIDTH) + (player.x - (e.x ?? e.lane * C.LANE_WIDTH)) * k;
      e.y += (player.y + 0.9 - e.y) * k;
      e.wz -= (z - C.PLAYER_Z) * k;
    }
  }

  /** Bubble around the runner while the shield is up (flickers as it runs out). */
  drawShield(r) {
    const { powers, player } = this;
    if (!powers.has('shield') && !powers.invulnerable) return;
    const fading = powers.invulnerable || (powers.timers.shield ?? 0) < 3;
    if (fading && Math.sin(this.clock * 30) < 0) return;
    const { ctx } = r;
    const [sx, sy, s] = r.project(player.x, player.y + 0.95, C.PLAYER_Z);
    const radius = 1.15 * s;
    const g = ctx.createRadialGradient(sx, sy, radius * 0.6, sx, sy, radius);
    g.addColorStop(0, 'rgba(79,176,255,0)');
    g.addColorStop(0.85, 'rgba(79,176,255,.22)');
    g.addColorStop(1, 'rgba(150,210,255,.55)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,230,255,.7)';
    ctx.lineWidth = Math.max(1, s * 0.04);
    ctx.stroke();
  }

  onCloseCall() {
    const points = this.scorer.closeCall();
    this.popups.add(`Close call +${points}`, { x: this.player.x, y: this.player.y + 2.4, color: '#ffd27a', size: 0.4 });
    this.audio.closeCall();
  }

  /**
   * Sort position for the runner. Normally their own distance, but someone
   * on (or just above) a trailer roof must be drawn after the trailer, even
   * once its middle has passed them, or the roof would cover their feet.
   */
  playerDrawKey() {
    const { player } = this;
    let key = C.PLAYER_Z;
    for (const e of this.spawner.entities) {
      if (!LONG_KINDS.has(e.kind)) continue;
      const z = e.wz - this.distance;
      const near = Math.abs(z - C.PLAYER_Z) < e.depth / 2 + 0.5 && Math.abs(player.x - e.lane * C.LANE_WIDTH) < e.width / 2 + 0.4;
      const above = player.floorEntity === e || player.y >= roofAt(e, this.distance) - 0.3;
      if (near && above) key = Math.min(key, z - 0.01);
    }
    return key;
  }

  /** Attract mode: the runner jogs down an empty road behind the menu. */
  updateTitle(dt) {
    // Keep the "new missions in…" countdown current; roll over at midnight
    this.missionTimer += dt;
    if (this.missionTimer > 20) {
      this.missionTimer = 0;
      this.refreshMissions();
    }
    this.distance += C.TITLE_SPEED * dt;
    this.player.advanceStride(dt, C.TITLE_SPEED);
    this.spawner.recycleProps(this.distance);
  }

  // ---------- Render ----------

  render(dt) {
    const r = this.renderer;
    const { ctx, view } = r;
    view.camX = this.player.x * 0.55;

    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake * 30, (Math.random() - 0.5) * this.shake * 30);
    }

    r.drawBackground();
    r.drawRoad(this.distance);

    // Painter's algorithm: draw far things first so near things cover them.
    const items = [];
    for (const list of [this.spawner.entities, this.spawner.props]) {
      for (const e of list) {
        const z = e.wz - this.distance;
        // Long vehicles stay drawn until their back end has passed the camera
        const nearEdge = LONG_KINDS.has(e.kind) ? z + e.depth / 2 : z;
        // Flat things on the road (ice) go under everything else
        if (nearEdge > 0.9 && z < C.DRAW_DISTANCE) items.push([e.kind === 'ice' ? z + 1000 : z, e, z]);
      }
    }
    items.push([this.playerDrawKey(), this.player, C.PLAYER_Z]);
    items.sort((a, b) => b[0] - a[0]);

    const running = this.state === State.PLAYING || this.state === State.TITLE;
    for (const [, item, z] of items) {
      if (item === this.player) {
        ctx.globalAlpha = 1;
        this.player.draw(r, this.clock, running);
        if (this.state === State.PLAYING) this.drawShield(r);
      } else {
        let alpha = (C.DRAW_DISTANCE - z) / C.FOG_DEPTH; // fade in from the fog
        // Long vehicles fade out over their last stretch beside the camera
        if (LONG_KINDS.has(item.kind)) alpha = Math.min(alpha, (z + item.depth / 2 - NEAR_FADE_END) / NEAR_FADE);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        drawEntity(r, item, z, this.clock);
      }
    }
    ctx.globalAlpha = 1;

    this.particles.update(dt);
    this.particles.draw(r, this.distance);
    this.popups.update(dt);
    this.popups.draw(r);
    r.drawWeather(this.clock);

    if (this.state === State.PLAYING) {
      const pace = (this.speed - C.START_SPEED) / (C.MAX_SPEED - C.START_SPEED);
      r.drawSpeedLines(0.2 + 0.8 * pace);
    }
    ctx.restore();
  }

  // ---------- Adaptive quality ----------
  // If frames keep taking too long, render fewer pixels; recover when fast again.

  adaptQuality(frameMs) {
    if (frameMs > 200) return; // tab switch or hiccup, not a real measurement
    const { view } = this.renderer;

    if (frameMs > C.SLOW_FRAME_MS) {
      this.slowFrames++;
      this.fastFrames = 0;
    } else {
      this.fastFrames++;
      this.slowFrames = Math.max(0, this.slowFrames - 1);
    }

    if (this.slowFrames > 45 && view.quality > C.MIN_QUALITY) {
      this.renderer.setQuality(Math.max(C.MIN_QUALITY, view.quality - 0.2));
      this.slowFrames = 0;
    } else if (this.fastFrames > 600 && view.quality < 1) {
      this.renderer.setQuality(Math.min(1, view.quality + 0.1));
      this.fastFrames = 0;
    }
  }

  // ---------- Main loop ----------

  frame(now) {
    const frameMs = now - this.lastTime;
    this.lastTime = now;
    const dt = Math.min(0.05, frameMs / 1000); // clamp so a lag spike can't teleport the player
    this.clock += dt;
    // Schedule the next frame first, so one bad frame can never freeze the game.
    requestAnimationFrame(this.frame);

    try {
      this.step(frameMs, dt);
    } catch (err) {
      console.error('Canyon Dash frame error:', err);
      this.renderer.resize(); // resets the canvas state a half-drawn frame left behind
    }
  }

  step(frameMs, dt) {
    if (this.state === State.PLAYING) {
      this.adaptQuality(frameMs);
      this.update(dt);
    } else if (this.state === State.TITLE) {
      this.updateTitle(dt);
    } else if (this.state === State.REVIVE) {
      this.updateRevive(dt);
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.store.open) this.storePreview.render(dt);

    this.render(this.state === State.PAUSED || this.state === State.REVIVE ? 0 : dt);
    const { scorer } = this;
    if (this.state === State.TITLE) this.hud.update(0, 0);
    else this.hud.update(scorer.score, scorer.gems);
    this.hud.updateCombo(scorer.multiplier, scorer.comboProgress, scorer.combo);
    this.hud.updatePowers(this.state === State.TITLE ? [] : this.powers.active);
  }
}
