import test from 'node:test';
import assert from 'node:assert/strict';
import { best } from './voice.js';
const v = (name, lang = 'en-US', localService = true) => ({ name, lang, localService });
test('a natural voice wins, then a soft plain one', () => {
  assert.equal(best([v('Albert'), v('Samantha'), v('Ava (Premium)')]).name, 'Ava (Premium)');
  assert.equal(best([v('Albert'), v('Samantha')]).name, 'Samantha');
});
test('voices that send words away, or speak another language, are not used', () => {
  assert.equal(best([v('Aria Natural', 'en-US', false), v('Amelie (Premium)', 'fr-CA')]), undefined);
});
