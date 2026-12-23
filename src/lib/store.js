import bcrypt from 'bcryptjs';

// Account locali al dispositivo. La password non viene mai salvata in chiaro:
// bcrypt genera un salt casuale e salva solo l'hash (formato $2b$10$...).
const USERS_KEY = 'c30s.users.v1';
const SESSION_KEY = 'c30s.session.v1';
const DATA_PREFIX = 'c30s.data.';
const GUEST = 'guest';
const BCRYPT_ROUNDS = 10;

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function emptyData() {
  return { favorites: [], watched: {}, quizzes: {}, days: {} };
}

function normalizeData(raw) {
  const base = emptyData();
  if (!raw || typeof raw !== 'object') return base;
  return {
    favorites: Array.isArray(raw.favorites) ? [...new Set(raw.favorites)] : [],
    watched: raw.watched && typeof raw.watched === 'object' ? { ...raw.watched } : {},
    quizzes: raw.quizzes && typeof raw.quizzes === 'object' ? { ...raw.quizzes } : {},
    days: raw.days && typeof raw.days === 'object' ? { ...raw.days } : {},
  };
}

export function getUsers() {
  const users = readJSON(USERS_KEY, []);
  return Array.isArray(users) ? users : [];
}

export function getCurrentUser() {
  const session = readJSON(SESSION_KEY, null);
  if (!session || !session.username) return null;
  const found = getUsers().find((u) => u.username === session.username);
  return found || null;
}

function publicUser(user) {
  if (!user) return null;
  return { username: user.username, name: user.name, createdAt: user.createdAt };
}

function setSession(username) {
  writeJSON(SESSION_KEY, { username, since: new Date().toISOString() });
}

function dataKey() {
  const user = getCurrentUser();
  return `${DATA_PREFIX}${user ? user.username : GUEST}`;
}

export function getData() {
  return normalizeData(readJSON(dataKey(), emptyData()));
}

export function updateData(mutator) {
  const data = getData();
  const result = mutator(data);
  writeJSON(dataKey(), data);
  return result === undefined ? data : result;
}

function normalizeUsername(username) {
  return String(username || '').trim().toLowerCase();
}

export function validateRegistration({ name, username, password }) {
  const cleanName = String(name || '').trim();
  const cleanUser = normalizeUsername(username);
  if (cleanName.length < 2 || cleanName.length > 40) {
    return 'Inserisci un nome tra 2 e 40 caratteri.';
  }
  if (!/^[a-z0-9._-]{3,20}$/.test(cleanUser)) {
    return 'Il nome utente deve avere 3–20 caratteri: lettere, numeri, punto, trattino o underscore.';
  }
  if (String(password || '').length < 8) {
    return 'La password deve avere almeno 8 caratteri.';
  }
  if (String(password || '').length > 100) {
    return 'La password è troppo lunga (massimo 100 caratteri).';
  }
  if (getUsers().some((u) => u.username === cleanUser)) {
    return 'Questo nome utente esiste già su questo dispositivo.';
  }
  return null;
}

export async function register({ name, username, password }) {
  const error = validateRegistration({ name, username, password });
  if (error) throw new Error(error);
  const cleanName = String(name).trim();
  const cleanUser = normalizeUsername(username);
  // bcrypt genera automaticamente un salt casuale e lo include nell'hash.
  const hash = await bcrypt.hash(String(password), BCRYPT_ROUNDS);
  const users = getUsers();
  users.push({
    username: cleanUser,
    name: cleanName,
    hash,
    createdAt: new Date().toISOString(),
  });
  writeJSON(USERS_KEY, users);
  setSession(cleanUser);
  mergeGuestIntoUser(cleanUser);
  return publicUser(getCurrentUser());
}

export async function login({ username, password }) {
  const cleanUser = normalizeUsername(username);
  const user = getUsers().find((u) => u.username === cleanUser);
  // Confronto con bcrypt: estrae salt e costo dall'hash salvato.
  const ok = user ? await bcrypt.compare(String(password || ''), user.hash) : false;
  if (!ok) throw new Error('Nome utente o password non corretti.');
  setSession(cleanUser);
  mergeGuestIntoUser(cleanUser);
  return publicUser(getCurrentUser());
}

export function logout() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    /* storage non disponibile */
  }
}

function mergeGuestIntoUser(username) {
  const guest = normalizeData(readJSON(`${DATA_PREFIX}${GUEST}`, emptyData()));
  const user = normalizeData(readJSON(`${DATA_PREFIX}${username}`, emptyData()));
  const merged = {
    favorites: [...new Set([...guest.favorites, ...user.favorites])],
    watched: { ...guest.watched, ...user.watched },
    quizzes: { ...guest.quizzes, ...user.quizzes },
    days: { ...guest.days },
  };
  for (const [day, info] of Object.entries(user.days || {})) {
    const old = merged.days[day] || { watched: 0, quiz: 0 };
    merged.days[day] = {
      watched: Math.max(old.watched || 0, info.watched || 0),
      quiz: Math.max(old.quiz || 0, info.quiz || 0),
    };
  }
  writeJSON(`${DATA_PREFIX}${username}`, merged);
  writeJSON(`${DATA_PREFIX}${GUEST}`, emptyData());
}

export function toggleFavorite(itemId, dateKey) {
  return updateData((data) => {
    const i = data.favorites.indexOf(itemId);
    let added;
    if (i >= 0) {
      data.favorites.splice(i, 1);
      added = false;
    } else {
      data.favorites.unshift(itemId);
      added = true;
    }
    if (added) bumpDay(data, dateKey, 'favorites');
    return added;
  });
}

function bumpDay(data, dateKey, field) {
  if (!dateKey) return;
  if (!data.days[dateKey]) data.days[dateKey] = { watched: 0, quiz: 0, favorites: 0 };
  if (data.days[dateKey][field] === undefined) data.days[dateKey][field] = 0;
  data.days[dateKey][field] += 1;
}

export function markWatched(itemId, dateKey) {
  return updateData((data) => {
    if (data.watched[itemId]) return false;
    data.watched[itemId] = dateKey || new Date().toISOString().slice(0, 10);
    bumpDay(data, dateKey, 'watched');
    return true;
  });
}

export function saveQuizResult(itemId, correct, chosen, dateKey) {
  return updateData((data) => {
    const previous = data.quizzes[itemId];
    data.quizzes[itemId] = {
      correct: Boolean(correct),
      chosen,
      date: dateKey || new Date().toISOString().slice(0, 10),
      attempts: (previous?.attempts || 0) + 1,
    };
    bumpDay(data, dateKey, 'quiz');
    return data.quizzes[itemId];
  });
}

export function getStats(data = getData()) {
  const watchedCount = Object.keys(data.watched || {}).length;
  const quizEntries = Object.values(data.quizzes || {});
  const quizDone = quizEntries.length;
  const quizCorrect = quizEntries.filter((q) => q.correct).length;
  const favorites = data.favorites.length;
  const points = quizCorrect * 10 + watchedCount * 2;
  const daysActive = Object.values(data.days || {}).filter((d) => (d.watched || 0) > 0).length;
  return {
    watchedCount,
    quizDone,
    quizCorrect,
    favorites,
    points,
    daysActive,
    streak: computeStreak(data),
  };
}

export function computeStreak(data, referenceDate = new Date()) {
  const keyOf = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const hasWatch = (k) => (data.days?.[k]?.watched || 0) > 0;
  const cursor = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  if (!hasWatch(keyOf(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
    if (!hasWatch(keyOf(cursor))) return 0;
  }
  let streak = 0;
  while (hasWatch(keyOf(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

// Esporta bcrypt per i test automatici dell'hash.
export const __bcrypt = bcrypt;
