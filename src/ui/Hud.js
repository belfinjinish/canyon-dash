/**
 * HUD values and the overlay screens (title, leaderboard, pause, game over).
 */
import { getMap, previewGradient } from '../maps.js';
import { POWER_INFO } from '../systems/PowerUps.js';

const DATE_FORMAT = { day: 'numeric', month: 'short' };

export class Hud {
  constructor(doc = document) {
    this.doc = doc;
    this.$ = (id) => doc.getElementById(id);
    this.screens = {
      title: this.$('screen-title'),
      leaderboard: this.$('screen-leaderboard'),
      paused: this.$('screen-paused'),
      over: this.$('screen-over'),
      store: this.$('screen-store'),
      revive: this.$('screen-revive'),
    };
    this.scoreEl = this.$('hud-score');
    this.gemsEl = this.$('hud-gems');
    this.comboEl = this.$('hud-combo');
    this.multEl = this.$('hud-mult');
    this.comboCountEl = this.$('hud-combo-count');
    this.comboFillEl = this.$('hud-combo-fill');
    this.shown = { score: -1, gems: -1, mult: 1, combo: -1, progress: -1, powers: '' };
    this.powersEl = this.$('hud-powers');
  }

  /** Exposes the game state to CSS (e.g. the HUD hides on the title screen). */
  setState(state) {
    this.doc.body.dataset.state = state;
  }

  /** Shows one overlay screen by name, or hides them all with null. */
  show(name) {
    for (const [key, el] of Object.entries(this.screens)) el.hidden = key !== name;
    const screen = name && this.screens[name];
    // Screens that spend points never auto-focus a button: a Space tap meant as a jump mustn't press it
    if (screen && !('noAutofocus' in screen.dataset)) screen.querySelector('.btn-primary')?.focus();
    else if (screen) this.doc.activeElement?.blur?.();
  }

  // ---------- Live HUD (only touches the DOM when a value changes) ----------

  update(score, gems) {
    if (score !== this.shown.score) this.scoreEl.textContent = this.shown.score = score;
    if (gems !== this.shown.gems) this.gemsEl.textContent = this.shown.gems = gems;
  }

  updateCombo(multiplier, progress, combo) {
    const s = this.shown;
    if (combo !== s.combo) {
      this.comboEl.hidden = combo === 0;
      this.comboCountEl.textContent = `${combo} combo`;
      s.combo = combo;
    }
    if (multiplier !== s.mult) {
      this.multEl.textContent = `×${multiplier}`;
      this.comboEl.dataset.level = multiplier;
      if (multiplier > s.mult) {
        // Restart the "pop" animation
        this.multEl.classList.remove('pop');
        void this.multEl.offsetWidth;
        this.multEl.classList.add('pop');
      }
      s.mult = multiplier;
    }
    const pct = Math.round(progress * 100);
    if (pct !== s.progress) {
      this.comboFillEl.style.transform = `scaleX(${pct / 100})`;
      s.progress = pct;
    }
  }

  /** Active power-up chips with a draining bar. Rebuilt only when the set changes. */
  updatePowers(active) {
    const key = active.map((p) => p.kind).join(',');
    if (key !== this.shown.powers) {
      this.shown.powers = key;
      this.powersEl.replaceChildren(
        ...active.map(({ kind }) => {
          const li = this.doc.createElement('li');
          li.className = 'power';
          li.dataset.kind = kind;
          li.style.setProperty('--c', POWER_INFO[kind].color);
          const label = this.doc.createElement('span');
          label.className = 'power__label';
          label.textContent = POWER_INFO[kind].short;
          const bar = this.doc.createElement('span');
          bar.className = 'power__bar';
          const fill = this.doc.createElement('span');
          fill.className = 'power__fill';
          bar.append(fill);
          li.append(label, bar);
          return li;
        }),
      );
    }
    active.forEach(({ progress }, i) => {
      const fill = this.powersEl.children[i]?.lastChild?.firstChild;
      if (fill) fill.style.transform = `scaleX(${progress.toFixed(3)})`;
    });
  }

  // ---------- Screens ----------

  setBest(best) {
    this.$('title-best').textContent = best;
  }

  setPoints(points) {
    const text = points.toLocaleString();
    this.$('title-points').textContent = text;
    this.$('store-points').textContent = text;
  }

  /** Game-over screen: this run's score next to the best score. */
  showGameOver({ score, best, isNewBest, points, earned = score, missions = [], completed = [] }) {
    this.$('over-score').textContent = score;
    this.$('over-best').textContent = best;
    this.$('over-earned').textContent = earned.toLocaleString();
    this.renderMissions('over-missions', missions, completed);
    this.$('over-total').textContent = points.toLocaleString();
    this.$('over-badge').hidden = !isNewBest;
    this.show('over');
  }

  /**
   * Daily mission rows: tick, goal, reward and a progress bar.
   * @param {string[]} fresh ids completed just now (highlighted)
   */
  renderMissions(listId, missions, fresh = []) {
    const make = (tag, className, text) => {
      const el = this.doc.createElement(tag);
      el.className = className;
      if (text !== undefined) el.textContent = text;
      return el;
    };
    this.$(listId).replaceChildren(
      ...missions.map((m) => {
        const li = make('li', 'mission');
        li.classList.toggle('is-done', m.done);
        li.classList.toggle('is-new', fresh.includes(m.id));
        const bar = make('span', 'mission__bar');
        const fill = make('span', 'mission__fill');
        fill.style.transform = `scaleX(${(m.progress / m.target).toFixed(3)})`;
        bar.append(fill);
        li.append(
          make('span', 'mission__check', m.done ? '✓' : ''),
          make('span', 'mission__text', m.text),
          make('span', 'mission__reward', `+${m.reward.toLocaleString()}`),
          bar,
          make('span', 'mission__count', m.done ? 'Done' : `${m.progress.toLocaleString()} / ${m.target.toLocaleString()}`),
        );
        return li;
      }),
    );
  }

  setMissionReset(allDone, msLeft) {
    const mins = Math.max(1, Math.ceil(msLeft / 60000));
    const time = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
    this.$('missions-reset').textContent = allDone ? `All done · new in ${time}` : `New in ${time}`;
  }

  showRevive(cost, wallet) {
    this.$('revive-cost').textContent = cost.toLocaleString();
    this.$('revive-wallet').textContent = wallet.toLocaleString();
    this.$('btn-revive').textContent = `Revive · ${cost.toLocaleString()}`;
    this.setReviveTime(1);
    this.show('revive');
  }

  /** @param {number} left 1 → 0 as the decision time runs out */
  setReviveTime(left) {
    this.$('revive-fill').style.transform = `scaleX(${Math.max(0, left).toFixed(3)})`;
  }

  /**
   * Fills a list element with the top runs. Values come from saved data,
   * so they are written as text, never as HTML.
   */
  renderLeaderboard(listId, runs, highlight) {
    const list = this.$(listId);
    list.replaceChildren();
    if (!runs.length) {
      const empty = this.doc.createElement('li');
      empty.className = 'board__empty';
      empty.textContent = 'No runs yet. Set the first record.';
      list.append(empty);
      return;
    }
    runs.forEach((run, i) => {
      const li = this.doc.createElement('li');
      li.className = i === highlight ? 'board__row is-current' : 'board__row';
      const cells = [
        ['board__rank', `${i + 1}`],
        ['board__score', String(run.score)],
        ['board__meta', `${run.distance} m · ${getMap(run.map).short}`],
        ['board__date', new Date(run.at).toLocaleDateString(undefined, DATE_FORMAT)],
      ];
      for (const [cls, text] of cells) {
        const span = this.doc.createElement('span');
        span.className = cls;
        span.textContent = text;
        li.append(span);
      }
      list.append(li);
    });
  }

  /**
   * Builds the map cards on the title screen.
   * @param {object[]} maps
   * @param {string} selectedId
   * @param {(id: string) => void} onPick
   */
  renderMapPicker(maps, selectedId, onPick) {
    const picker = this.$('map-picker');
    if (!picker.childElementCount) {
      for (const map of maps) {
        const btn = this.doc.createElement('button');
        btn.type = 'button';
        btn.className = 'map-card';
        btn.dataset.map = map.id;
        btn.setAttribute('role', 'radio');
        const preview = this.doc.createElement('span');
        preview.className = 'map-card__preview';
        preview.style.background = previewGradient(map);
        const name = this.doc.createElement('span');
        name.className = 'map-card__name';
        name.textContent = map.short;
        btn.append(preview, name);
        btn.addEventListener('click', () => onPick(map.id));
        picker.append(btn);
      }
    }
    for (const btn of picker.children) {
      const selected = btn.dataset.map === selectedId;
      btn.setAttribute('aria-checked', String(selected));
      btn.tabIndex = selected ? 0 : -1;
    }
    const map = maps.find((m) => m.id === selectedId);
    this.$('map-name').textContent = map.name;
    this.$('map-blurb').textContent = map.blurb;
    this.doc.body.dataset.map = selectedId;
  }

  // ---------- Store ----------

  /** Wires the store's tabs, item list and action button once. */
  bindStore({ onTab, onSelect, onAction }) {
    for (const tab of this.doc.querySelectorAll('#screen-store .tab')) {
      tab.addEventListener('click', () => onTab(tab.dataset.tab));
    }
    this.$('store-items').addEventListener('click', (e) => {
      const btn = e.target.closest('.item');
      if (btn) onSelect(btn.dataset.id);
    });
    this.$('btn-store-action').addEventListener('click', onAction);
  }

  /**
   * @param {{tab: string, items: object[], selectedId: string, equippedId: string,
   *          owns: (id: string) => boolean, points: number, swatch: (item: object) => string}} view
   */
  renderStore({ tab, items, selectedId, equippedId, owns, points, swatch, portrait }) {
    this.setPoints(points);
    for (const el of this.doc.querySelectorAll('#screen-store .tab')) {
      el.setAttribute('aria-selected', String(el.dataset.tab === tab));
    }

    const list = this.$('store-items');
    list.replaceChildren(
      ...items.map((item) => {
        const li = this.doc.createElement('li');
        const btn = this.doc.createElement('button');
        btn.type = 'button';
        btn.className = 'item';
        btn.dataset.id = item.id;
        btn.setAttribute('aria-pressed', String(item.id === selectedId));
        let sw = portrait?.(item);
        if (!sw) {
          sw = this.doc.createElement('span');
          sw.className = 'item__swatch';
          sw.style.background = swatch(item);
        }
        const name = this.doc.createElement('span');
        name.className = 'item__name';
        name.textContent = item.name;
        const meta = this.doc.createElement('span');
        meta.className = 'item__meta';
        if (item.id === equippedId) {
          meta.textContent = 'Equipped';
          meta.dataset.status = 'equipped';
        } else if (owns(item.id)) {
          meta.textContent = 'Owned';
          meta.dataset.status = 'owned';
        } else {
          meta.textContent = `${item.price.toLocaleString()} pts`;
          meta.dataset.status = points >= item.price ? 'price' : 'locked';
        }
        btn.append(sw, name, meta);
        li.append(btn);
        return li;
      }),
    );

    const item = items.find((i) => i.id === selectedId);
    this.$('store-name').textContent = item.name;
    this.$('store-blurb').textContent = item.blurb;
    const action = this.$('btn-store-action');
    const note = this.$('store-note');
    note.textContent = '';
    if (item.id === equippedId) {
      action.textContent = 'Equipped';
      action.disabled = true;
    } else if (owns(item.id)) {
      action.textContent = 'Equip';
      action.disabled = false;
    } else {
      action.textContent = `Buy · ${item.price.toLocaleString()}`;
      action.disabled = points < item.price;
      if (action.disabled) note.textContent = `${(item.price - points).toLocaleString()} more points needed`;
    }
  }

  /** Every music / sound toggle (HUD, title, pause) calls back with 'music' or 'sound'. */
  bindAudioToggles(handler) {
    for (const btn of this.doc.querySelectorAll('[data-audio]')) {
      btn.addEventListener('click', () => handler(btn.dataset.audio));
    }
  }

  /** @param {{music: boolean, sound: boolean}} settings */
  setAudio(settings) {
    for (const btn of this.doc.querySelectorAll('[data-audio]')) {
      const on = settings[btn.dataset.audio];
      btn.classList.toggle('is-muted', !on);
      btn.setAttribute('aria-pressed', String(on));
    }
  }

  onClick(id, handler) {
    this.$(id).addEventListener('click', handler);
  }
}
