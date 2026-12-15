import test from 'node:test';
import assert from 'node:assert/strict';
import { generatePuzzle, seededRandom } from '../src/sudoku.js';
import {
  createGame, enterDigit, hasProgress, isComplete, conflicts,
  serializeGame, restoreGame, isRelated,
} from '../src/game.js';

const generated = generatePuzzle(40, seededRandom(23));
const initial = () => createGame(generated);
const emptyIndex = generated.puzzle.indexOf(0);

test('givens cannot be entered or erased, and invalid input cannot change the board', () => {
  const game = initial();
  const given = game.puzzle.findIndex(Boolean);
  assert.equal(enterDigit(game, given, 0), game);
  assert.equal(enterDigit(game, given, game.puzzle[given] % 9 + 1), game);
  for (const [index, value] of [[-1, 1], [81, 1], [emptyIndex, 10], [emptyIndex, '1']]) {
    assert.equal(enterDigit(game, index, value), game);
  }
});

test('input, erase, restart and completion preserve the original puzzle', () => {
  const original = initial();
  const changed = enterDigit(original, emptyIndex, original.solution[emptyIndex]);
  assert.equal(hasProgress(original), false);
  assert.equal(hasProgress(changed), true);
  assert.equal(original.entries[emptyIndex], 0);
  assert.equal(isComplete(changed), false);
  assert.deepEqual(enterDigit(changed, emptyIndex, 0).entries, original.entries);
  assert.deepEqual(createGame(changed), original);
  let solved = original;
  for (let i = 0; i < 81; i++) solved = enterDigit(solved, i, solved.solution[i]);
  assert.equal(isComplete(solved), true);
  assert.deepEqual(solved.puzzle, original.puzzle);
  assert.equal(isComplete(enterDigit(solved, emptyIndex, 0)), false);
});

test('conflicts use rows, columns and boxes, not the hidden answer', () => {
  assert.equal(isRelated(0, 8), true);
  assert.equal(isRelated(0, 72), true);
  assert.equal(isRelated(0, 20), true);
  assert.equal(isRelated(0, 40), false);
  const game = initial();
  const relatedGiven = game.puzzle.findIndex((value, i) => value && isRelated(emptyIndex, i));
  const conflicting = enterDigit(game, emptyIndex, game.puzzle[relatedGiven]);
  assert.equal(conflicts(conflicting, emptyIndex), true);
  assert.equal(conflicts(game, emptyIndex), false);
});

test('save/restore retains entries, selection and next-puzzle slider independently', () => {
  const game = { ...enterDigit(initial(), emptyIndex, 7), selected: emptyIndex };
  assert.deepEqual(restoreGame(serializeGame(game, 55)), { game, seedCount: 55 });
});

test('corrupt, ambiguous and incompatible saves are rejected explicitly', () => {
  const saved = JSON.parse(serializeGame(initial(), 40));
  assert.throws(() => restoreGame('not json'));
  assert.throws(() => restoreGame('null'));
  for (const change of [
    (s) => { s.version = 2; },
    (s) => { s.seedCount = 39; },
    (s) => { s.game.selected = 90; },
    (s) => { s.game.solution[0] = 0; },
    (s) => { s.game.puzzle.fill(0); },
    (s) => { s.game.entries[s.game.puzzle.findIndex(Boolean)] = 0; },
    (s) => { s.game.entries[emptyIndex] = 11; },
  ]) {
    const copy = structuredClone(saved);
    change(copy);
    assert.throws(() => restoreGame(JSON.stringify(copy)));
  }
});
