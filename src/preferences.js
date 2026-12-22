/** Browser-local preferences and versioned, portable backups. */
import {DEFAULT_WKG, DEFAULT_RIDER_KG, validWkg, validRiderKg} from './estimate.js';
export const STORAGE_KEY = 'atlas-v1';
export const SETTINGS_VERSION = 1;
export const defaults = () => ({
  saved: [], done: [], ride: 28, jog: 10, miles: false,
  estimateMode: 'speed', targetWkg: DEFAULT_WKG, riderKg: DEFAULT_RIDER_KG,
  layer: { terrain: true, roads: true, labels: true }
});
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const idList = value => Array.isArray(value)
  && value.every(id => typeof id === 'string' && /^[a-z0-9-]+$/.test(id));
const validSpeed = value => typeof value === 'number' && Number.isFinite(value)
  && value >= 0.1 && value <= 125 * 1.609344;
const unique = list => [...new Set(list)];

// Keep the original storage key so existing completions and bookmarks survive upgrades.
export function normalisePreferences(value) {
  const result = defaults();
  if (!isObject(value)) return result;
  for (const key of ['saved', 'done']) if (idList(value[key])) result[key] = unique(value[key]);
  for (const key of ['ride', 'jog']) if (validSpeed(value[key])) result[key] = value[key];
  if (['speed','power'].includes(value.estimateMode)) result.estimateMode = value.estimateMode;
  if (validWkg(value.targetWkg)) result.targetWkg = value.targetWkg;
  if (validRiderKg(value.riderKg)) result.riderKg = value.riderKg;
  if (typeof value.miles === 'boolean') result.miles = value.miles;
  if (isObject(value.layer)) {
    for (const key of Object.keys(result.layer)) {
      if (typeof value.layer[key] === 'boolean') result.layer[key] = value.layer[key];
    }
  }
  return result;
}
export function readPreferences(storage) {
  try { return normalisePreferences(JSON.parse(storage.getItem(STORAGE_KEY))); }
  catch { return defaults(); }
}
export function writePreferences(storage, prefs) {
  storage.setItem(STORAGE_KEY, JSON.stringify(normalisePreferences(prefs)));
}
export function createBackup(prefs) {
  return JSON.stringify({
    app: 'zwift-route-explorer', version: SETTINGS_VERSION,
    exportedAt: new Date().toISOString(), preferences: normalisePreferences(prefs)
  }, null, 2);
}
export function parseBackup(text) {
  const data = JSON.parse(text);
  if (!isObject(data) || data.app !== 'zwift-route-explorer' || data.version !== SETTINGS_VERSION) {
    throw new Error('This is not a supported Route Explorer backup.');
  }
  const p = data.preferences;
  if (!isObject(p) || !idList(p.saved) || !idList(p.done)
    || !validSpeed(p.ride) || !validSpeed(p.jog) || typeof p.miles !== 'boolean'
    || (p.estimateMode !== undefined && !['speed','power'].includes(p.estimateMode))
    || (p.targetWkg !== undefined && !validWkg(p.targetWkg))
    || (p.riderKg !== undefined && !validRiderKg(p.riderKg))
    || !isObject(p.layer) || !Object.keys(defaults().layer).every(k => typeof p.layer[k] === 'boolean')) {
    throw new Error('The backup contains invalid preferences.');
  }
  return normalisePreferences(p);
}
// Merge progress to avoid erasing completions on the device receiving the backup.
export function mergeBackup(current, imported) {
  return normalisePreferences({
    ...imported,
    saved: [...current.saved, ...imported.saved],
    done: [...current.done, ...imported.done]
  });
}
