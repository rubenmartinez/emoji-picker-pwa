import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, search, MIN_QUERY_LENGTH } from '../src/search.js';

const row = (emoji, terms) => [emoji, 0, emoji, emoji, '|' + terms.map(normalize).join('|') + '|'];

const ROWS = [
  row('😀', ['grinning face', 'cara sonriendo', 'cara', 'sonrisa', 'face', 'grin']),
  row('❤️', ['red heart', 'corazón rojo', 'corazón', 'amor', 'heart', 'love']),
  row('🐱', ['cat face', 'cara de gato', 'gato', 'cat', 'pet', 'mascota']),
  row('🐈', ['cat', 'gato', 'pet', 'mascota']),
  row('🧑‍🍳', ['cook', 'cocinero', 'chef']),
  row('🍳', ['cooking', 'cocinar', 'egg', 'huevo', 'frying pan', 'sartén']),
  row('🏴', ['black flag', 'bandera negra', 'waving']),
];

const emojis = (rows) => rows.map((r) => r[0]);

test('normalize lowercases and strips accents', () => {
  assert.equal(normalize('Corazón'), 'corazon');
  assert.equal(normalize('  SARTÉN  '), 'sarten');
  assert.equal(normalize('Ñandú'), 'nandu');
});

test('queries shorter than the minimum return no results', () => {
  assert.equal(MIN_QUERY_LENGTH, 3);
  assert.deepEqual(search(ROWS, ''), []);
  assert.deepEqual(search(ROWS, 'ga'), []);
  assert.deepEqual(search(ROWS, '  ga  '), []);
});

test('search is accent-insensitive in both directions', () => {
  assert.deepEqual(emojis(search(ROWS, 'corazon')), ['❤️']);
  assert.deepEqual(emojis(search(ROWS, 'CORAZÓN')), ['❤️']);
  assert.deepEqual(emojis(search(ROWS, 'sarten')), ['🍳']);
});

test('finds emojis by Spanish and English keywords', () => {
  assert.deepEqual(emojis(search(ROWS, 'gato')).sort(), ['🐈', '🐱'].sort());
  assert.deepEqual(emojis(search(ROWS, 'cat')).sort(), ['🐈', '🐱'].sort());
});

test('multiple words must all match', () => {
  assert.deepEqual(emojis(search(ROWS, 'cara gato')), ['🐱']);
  assert.deepEqual(emojis(search(ROWS, 'gato chef')), []);
});

test('exact keyword ranks above keyword prefix', () => {
  // "cook" is an exact keyword of 🧑‍🍳 and only a prefix of "cooking" for 🍳
  assert.deepEqual(emojis(search(ROWS, 'cook')), ['🧑‍🍳', '🍳']);
});

test('keyword prefix ranks above word-inside-name prefix and substring', () => {
  assert.deepEqual(emojis(search(ROWS, 'flag')), ['🏴']);
  // "ara": substring of "cara" only
  assert.deepEqual(emojis(search(ROWS, 'ara')), ['😀', '🐱']);
  // "cara": exact keyword for 😀, word prefix in "cara de gato" for 🐱
  assert.deepEqual(emojis(search(ROWS, 'cara')), ['😀', '🐱']);
  // "face": exact keyword for 😀, word inside "cat face" for 🐱
  assert.deepEqual(emojis(search(ROWS, 'face')), ['😀', '🐱']);
});

test('ties keep the original (Unicode) order', () => {
  assert.deepEqual(emojis(search(ROWS, 'mascota')), ['🐱', '🐈']);
});
