import part1 from './part1.js';
import part2 from './part2.js';
import part3 from './part3.js';

export const CURIOSITIES = [...part1, ...part2, ...part3];

export const SUBJECTS = {
  Chimica: { color: '#ff7a59', color2: '#ffd166', icon: '⚗️' },
  Fisica: { color: '#4d96ff', color2: '#5ee1f0', icon: '🧲' },
  Biologia: { color: '#2ecc71', color2: '#a8e063', icon: '🧬' },
  Terra: { color: '#e0a458', color2: '#f6d365', icon: '🌍' },
  Astronomia: { color: '#7b6cff', color2: '#b39ddb', icon: '🪐' },
  Tecnologia: { color: '#b06cff', color2: '#ff8fd8', icon: '💻' },
  Psicologia: { color: '#ff6fae', color2: '#ffb199', icon: '🧠' },
  Matematica: { color: '#22b8cf', color2: '#99e9f2', icon: '🔢' },
};

export const SCENE_BOUNDS = [0, 5, 12, 20, 27, 30];
export const VIDEO_DURATION = 30;

// La curiosità n. 1 è quella del giorno di riferimento; ogni giorno si passa alla successiva.
export const ANCHOR_DATE = '2026-12-23';

export function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function todayKey() {
  return toDateKey(new Date());
}

export function isValidDateKey(key) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const d = new Date(`${key}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === key;
}

export function addDaysKey(key, days) {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function diffDays(fromKey, toKey) {
  const a = Date.parse(`${fromKey}T00:00:00Z`);
  const b = Date.parse(`${toKey}T00:00:00Z`);
  return Math.round((b - a) / 86400000);
}

export function itemIndexForDate(key) {
  const diff = diffDays(ANCHOR_DATE, key);
  const n = CURIOSITIES.length;
  return ((diff % n) + n) % n;
}

export function itemForDate(key) {
  return CURIOSITIES[itemIndexForDate(key)];
}

export function itemNumberForDate(key) {
  return itemIndexForDate(key) + 1;
}

export function sceneIndexAt(seconds) {
  const s = Math.max(0, Math.min(VIDEO_DURATION - 0.001, seconds));
  for (let i = SCENE_BOUNDS.length - 2; i >= 0; i -= 1) {
    if (s >= SCENE_BOUNDS[i]) return i;
  }
  return 0;
}

export function formatDateLong(key) {
  const d = new Date(`${key}T12:00:00`);
  const text = new Intl.DateTimeFormat('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function getItem(id) {
  return CURIOSITIES.find((c) => c.id === id) || null;
}

export function subjectInfo(subject) {
  return SUBJECTS[subject] || { color: '#7b6cff', color2: '#5ee1f0', icon: '✨' };
}
