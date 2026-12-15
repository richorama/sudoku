import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generatePuzzle, seededRandom, countSolutions, isSolution, MIN_GIVENS, MAX_GIVENS,
} from '../src/sudoku.js';

function assertValidSolution(solution) {
  const expected = '123456789';
  const check = (digits) => assert.equal([...digits].sort().join(''), expected);
  for (let i = 0; i < 9; i++) {
    check(solution.slice(i * 9, i * 9 + 9));
    check(solution.filter((_, index) => index % 9 === i));
    const row = Math.floor(i / 3) * 3;
    const column = i % 3 * 3;
    check(Array.from({ length: 9 }, (_, j) =>
      solution[(row + Math.floor(j / 3)) * 9 + column + j % 3]));
  }
}

// An independent, deliberately simple solver checks the generator's own verifier.
function referenceCount(input) {
  const board = [...input];
  let count = 0;
  function visit() {
    if (count === 2) return;
    const index = board.indexOf(0);
    if (index === -1) {
      count++;
      return;
    }
    const row = Math.floor(index / 9);
    const column = index % 9;
    for (let digit = 1; digit <= 9; digit++) {
      const forbidden = board.some((value, other) =>
        value === digit && (Math.floor(other / 9) === row || other % 9 === column
          || (Math.floor(other / 27) === Math.floor(row / 3)
            && Math.floor(other % 9 / 3) === Math.floor(column / 3))));
      if (!forbidden) {
        board[index] = digit;
        visit();
        board[index] = 0;
      }
    }
  }
  visit();
  return count;
}

for (let givens = MIN_GIVENS; givens <= MAX_GIVENS; givens++) {
  test(`exactly ${givens} givens, valid solution and unique puzzle across deterministic seeds`, () => {
    for (const seed of [0, 1, 2, 19, 42, 12345, 20261215, 0xffffffff]) {
      const { puzzle, solution } = generatePuzzle(givens, seededRandom(seed));
      assert.equal(puzzle.filter(Boolean).length, givens);
      assertValidSolution(solution);
      assert.ok(puzzle.every((digit, index) => !digit || digit === solution[index]));
      assert.equal(countSolutions(puzzle), 1);
      assert.equal(referenceCount(puzzle), 1);
    }
  });
}

test('solver rejects invalid boards and stops at two for ambiguous ones without mutation', () => {
  const empty = Array(81).fill(0);
  assert.equal(countSolutions(empty), 2);
  assert.deepEqual(empty, Array(81).fill(0));
  assert.equal(countSolutions([1, 1, ...Array(79).fill(0)]), 0);
  assert.equal(countSolutions(Array(81).fill(10)), 0);
  assert.equal(countSolutions(Array(81).fill(1.5)), 0);
  assert.equal(countSolutions([]), 0);
  assert.equal(isSolution(empty), false);
  assert.equal(isSolution(Array(81).fill(1)), false);
});

test('rejects unsupported starting counts instead of silently adjusting them', () => {
  for (const count of [MIN_GIVENS - 1, MAX_GIVENS + 1, 40.5, '40', NaN]) {
    assert.throws(() => generatePuzzle(count), RangeError);
  }
});

test('determinism and variation', () => {
  const one = generatePuzzle(40, seededRandom(42));
  assert.deepEqual(generatePuzzle(40, seededRandom(42)), one);
  assert.notDeepEqual(generatePuzzle(40, seededRandom(43)).puzzle, one.puzzle);
});
