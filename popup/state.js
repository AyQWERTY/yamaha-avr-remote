// ---- State ----

export const LAST_SOUND_PROGRAM_KEY = "lastSoundProgram";
export const FEATURES_CACHE_KEY = "featuresCache";
export const FEATURES_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

const DEFAULTS = {
  connected: false,
  power: null,
  mute: false,
  volume: null,
  rawVolume: null,
  maxVolume: null,
  input: null,
  nowPlaying: null,
  volStep: null,
  volDbMin: null,
  volRangeMin: null,
  toneRangeMin: null,
  toneRangeMax: null,
  subRangeMin: null,
  subRangeMax: null,
  bass: null,
  treble: null,
  subwoofer: null,
};

// Live receiver state; reset on disconnect / IP change.
export const state = { ...DEFAULTS };

export function resetState() {
  Object.assign(state, DEFAULTS);
}

// ---- Storage ----

export async function getLastSoundProgram() {
  const data = await browser.storage.local.get(LAST_SOUND_PROGRAM_KEY);
  return data[LAST_SOUND_PROGRAM_KEY] || null;
}

export async function saveLastSoundProgram(program) {
  await browser.storage.local.set({ [LAST_SOUND_PROGRAM_KEY]: program });
}

export async function getFeaturesCache() {
  const data = await browser.storage.local.get(FEATURES_CACHE_KEY);
  return data[FEATURES_CACHE_KEY] || null;
}

export async function saveFeaturesCache(cacheData) {
  await browser.storage.local.set({ [FEATURES_CACHE_KEY]: cacheData });
}
