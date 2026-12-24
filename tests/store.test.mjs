import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';

// Finta localStorage per testare store.js in Node.
function makeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    clear: () => map.clear(),
    _map: map,
  };
}

globalThis.localStorage = makeStorage();
const store = await import('../src/lib/store.js');

test('registrazione: la password non è mai salvata in chiaro, solo come hash bcrypt con salt', async () => {
  const user = await store.register({ name: 'Matthias', username: 'Matthias', password: 'PasswordSicura123!' });
  assert.equal(user.username, 'matthias');
  assert.equal(user.name, 'Matthias');
  assert.equal(user.password, undefined);
  assert.equal(user.hash, undefined, 'lo store non deve esporre l’hash pubblico nel profilo');

  const raw = localStorage.getItem('c30s.users.v1');
  assert.ok(raw, 'utenti salvati');
  assert.ok(!raw.includes('PasswordSicura123!'), 'la password in chiaro non deve comparire nello storage');
  const saved = JSON.parse(raw)[0];
  assert.match(saved.hash, /^\$2[aby]\$\d{2}\$/, 'formato hash bcrypt con salt');
  assert.equal(saved.hash.length, 60);
  assert.equal(await bcrypt.compare('PasswordSicura123!', saved.hash), true);
  assert.equal(await bcrypt.compare('PasswordSbagliata', saved.hash), false);

  // due utenti con la stessa password devono avere hash diversi (salt casuale)
  store.logout();
  await store.register({ name: 'Altro', username: 'altro', password: 'PasswordSicura123!' });
  const users = JSON.parse(localStorage.getItem('c30s.users.v1'));
  assert.notEqual(users[0].hash, users[1].hash, 'il salt deve rendere diversi gli hash');
});

test('login: accetta la password giusta e rifiuta quella sbagliata', async () => {
  store.logout();
  await assert.rejects(() => store.login({ username: 'matthias', password: 'sbagliata' }), /non corretti/i);
  assert.equal(store.getCurrentUser(), null);

  const user = await store.login({ username: 'MATTHIAS', password: 'PasswordSicura123!' });
  assert.equal(user.username, 'matthias');
  assert.equal(store.getCurrentUser().username, 'matthias');
});

test('validazione: rifiuta password corte, nomi utente non validi e duplicati', async () => {
  await assert.rejects(() => store.register({ name: 'X', username: 'nuovo', password: 'Password123' }), /nome/i);
  await assert.rejects(() => store.register({ name: 'Nuovo', username: 'a', password: 'Password123' }), /nome utente/i);
  await assert.rejects(() => store.register({ name: 'Nuovo', username: 'nuovo', password: 'corta' }), /8 caratteri/i);
  await assert.rejects(() => store.register({ name: 'Nuovo', username: 'matthias', password: 'Password123' }), /esiste già/i);
});

test('preferiti, video, quiz e statistiche sono separati per utente', async () => {
  store.logout();
  store.updateData((data) => {
    data.favorites.push('dentifricio');
  });
  assert.deepEqual(store.getData().favorites, ['dentifricio']);

  await store.login({ username: 'matthias', password: 'PasswordSicura123!' });
  assert.deepEqual(store.getData().favorites, ['dentifricio'], 'i dati ospite vengono uniti al primo accesso');
  store.logout();
  // dopo la fusione i dati ospite sono azzerati
  assert.deepEqual(store.getData().favorites, []);

  await store.login({ username: 'matthias', password: 'PasswordSicura123!' });
  store.toggleFavorite('luna', '2026-12-23');
  assert.ok(store.getData().favorites.includes('luna'));
  assert.equal(store.toggleFavorite('luna', '2026-12-23'), false);

  assert.equal(store.markWatched('luna', '2026-12-23'), true);
  assert.equal(store.markWatched('luna', '2026-12-23'), false);

  store.saveQuizResult('luna', true, 1, '2026-12-23');
  const stats = store.getStats();
  assert.equal(stats.watchedCount, 1);
  assert.equal(stats.quizDone, 1);
  assert.equal(stats.quizCorrect, 1);
  assert.equal(stats.points, 12);
  assert.equal(store.computeStreak(store.getData(), new Date(2026, 11, 23)), 1, 'serie attiva il giorno del video');
  assert.equal(store.computeStreak(store.getData(), new Date(2026, 11, 24)), 1, 'la serie resta viva il giorno dopo');
  assert.equal(store.computeStreak(store.getData(), new Date(2026, 11, 25)), 0, 'dopo un giorno di pausa la serie si azzera');

  store.logout();
  await store.login({ username: 'altro', password: 'PasswordSicura123!' });
  assert.deepEqual(store.getData().favorites, [], 'ogni utente ha i propri dati');
});
