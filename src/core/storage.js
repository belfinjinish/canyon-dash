import { CONFIG as C } from '../config.js';
import { sanitizeRuns } from '../systems/leaderboard.js';
import { Profile } from '../store/Profile.js';
import { MissionBook } from '../systems/missions.js';

// Storage may be unavailable (private mode, sandboxed frames), so every
// access is wrapped: the game keeps working, data just lasts for the session.

/** Best score saved by older versions, before the leaderboard existed. */
export function loadBest() {
  try {
    return Number(localStorage.getItem(C.STORAGE_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(value) {
  try {
    localStorage.setItem(C.STORAGE_KEY, String(value));
  } catch {
    // Storage unavailable.
  }
}

/** @returns {import('../store/Profile.js').Profile} */
export function loadProfile() {
  try {
    return new Profile(JSON.parse(localStorage.getItem(C.PROFILE_KEY) || '{}') ?? {});
  } catch {
    return new Profile();
  }
}

export function saveProfile(profile) {
  try {
    localStorage.setItem(C.PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Storage unavailable.
  }
}

/** Today's missions; progress saved on another day is dropped. */
export function loadMissions() {
  try {
    return new MissionBook(JSON.parse(localStorage.getItem(C.MISSIONS_KEY) || '{}'));
  } catch {
    return new MissionBook();
  }
}

export function saveMissions(book) {
  try {
    localStorage.setItem(C.MISSIONS_KEY, JSON.stringify(book));
  } catch {
    // Storage unavailable.
  }
}

/** @returns {{music: boolean, sound: boolean}} */
export function loadAudioSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(C.AUDIO_KEY) || '{}') ?? {};
    return { music: saved.music !== false, sound: saved.sound !== false };
  } catch {
    return { music: true, sound: true };
  }
}

export function saveAudioSettings(settings) {
  try {
    localStorage.setItem(C.AUDIO_KEY, JSON.stringify({ music: !!settings.music, sound: !!settings.sound }));
  } catch {
    // Storage unavailable.
  }
}

export function loadMapId() {
  try {
    return localStorage.getItem(C.MAP_KEY);
  } catch {
    return null;
  }
}

export function saveMapId(id) {
  try {
    localStorage.setItem(C.MAP_KEY, id);
  } catch {
    // Storage unavailable.
  }
}

/** @returns {import('../systems/leaderboard.js').Run[]} */
export function loadRuns() {
  try {
    return sanitizeRuns(JSON.parse(localStorage.getItem(C.LEADERBOARD_KEY) || '[]'));
  } catch {
    return [];
  }
}

export function saveRuns(runs) {
  try {
    localStorage.setItem(C.LEADERBOARD_KEY, JSON.stringify(runs));
  } catch {
    // Storage unavailable.
  }
}
