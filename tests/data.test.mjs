import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURIOSITIES,
  SCENE_BOUNDS,
  VIDEO_DURATION,
  itemForDate,
  itemIndexForDate,
  sceneIndexAt,
  addDaysKey,
  diffDays,
  isValidDateKey,
  getItem,
  SUBJECTS,
} from '../src/data/curiosities.js';

test('il catalogo ha almeno 30 curiosità con id unici', () => {
  assert.ok(CURIOSITIES.length >= 30, `attese almeno 30 curiosità, trovate ${CURIOSITIES.length}`);
  const ids = new Set(CURIOSITIES.map((c) => c.id));
  assert.equal(ids.size, CURIOSITIES.length, 'gli id devono essere unici');
});

test('ogni curiosità è completa e il video dura esattamente 30 secondi', () => {
  assert.equal(SCENE_BOUNDS[0], 0);
  assert.equal(SCENE_BOUNDS[SCENE_BOUNDS.length - 1], VIDEO_DURATION);
  assert.equal(VIDEO_DURATION, 30);

  for (const c of CURIOSITIES) {
    assert.ok(c.title && c.subject && c.hook && c.emoji, `campi base mancanti in ${c.id}`);
    assert.ok(SUBJECTS[c.subject], `materia sconosciuta in ${c.id}: ${c.subject}`);
    assert.ok(Array.isArray(c.summary) && c.summary.length >= 3, `spiegazione troppo corta in ${c.id}`);
    assert.equal(c.scenes.length, SCENE_BOUNDS.length - 1, `scene errate in ${c.id}`);
    for (const scene of c.scenes) {
      assert.ok(scene.text.length > 5 && scene.visual.length > 0, `scena incompleta in ${c.id}`);
    }
    assert.ok(c.fact.length > 20, `curiosità extra mancante in ${c.id}`);
    assert.ok(c.school.length > 20, `collegamento scolastico mancante in ${c.id}`);
    assert.ok(Array.isArray(c.glossary) && c.glossary.length >= 2, `glossario insufficiente in ${c.id}`);
    assert.equal(c.quiz.options.length, 3, `quiz con opzioni errate in ${c.id}`);
    assert.ok(Number.isInteger(c.quiz.correct) && c.quiz.correct >= 0 && c.quiz.correct <= 2, `risposta corretta errata in ${c.id}`);
    assert.ok(c.quiz.explain.length > 10, `spiegazione quiz mancante in ${c.id}`);
  }
});

test('la curiosità del giorno ruota ogni giorno e torna all’inizio dopo il ciclo', () => {
  const anchor = '2026-12-23';
  const first = itemForDate(anchor);
  assert.equal(first.id, 'dentifricio');
  assert.equal(itemIndexForDate(anchor), 0);

  const next = addDaysKey(anchor, 1);
  assert.notEqual(itemForDate(next).id, first.id);
  assert.equal(itemIndexForDate(next), 1);

  const last = addDaysKey(anchor, CURIOSITIES.length - 1);
  assert.equal(itemIndexForDate(last), CURIOSITIES.length - 1);
  const wrapped = addDaysKey(anchor, CURIOSITIES.length);
  assert.equal(itemIndexForDate(wrapped), 0);

  // anche prima della data di riferimento la rotazione resta valida
  const before = addDaysKey(anchor, -1);
  assert.equal(itemIndexForDate(before), CURIOSITIES.length - 1);
  assert.ok(itemForDate(before));
});

test('utility per date e scene funzionano', () => {
  assert.equal(diffDays('2026-12-23', '2026-12-24'), 1);
  assert.equal(addDaysKey('2026-12-31', 1), '2027-01-01');
  assert.ok(isValidDateKey('2026-02-28'));
  assert.equal(isValidDateKey('2026-02-31'), false);
  assert.equal(isValidDateKey('ciao'), false);

  assert.equal(sceneIndexAt(0), 0);
  assert.equal(sceneIndexAt(4.99), 0);
  assert.equal(sceneIndexAt(5), 1);
  assert.equal(sceneIndexAt(19.9), 2);
  assert.equal(sceneIndexAt(20), 3);
  assert.equal(sceneIndexAt(27), 4);
  assert.equal(sceneIndexAt(29.99), 4);
  assert.equal(sceneIndexAt(30), 4);
  assert.equal(getItem('dentifricio').subject, 'Chimica');
  assert.equal(getItem('inesistente'), null);
});
