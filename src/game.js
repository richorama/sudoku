import { countSolutions, isSolution, MIN_GIVENS, MAX_GIVENS } from './sudoku.js';

export const STORAGE_KEY = 'sudoku.game.v1';

export function createGame({ puzzle, solution }) {
  return { puzzle: [...puzzle], solution: [...solution], entries: [...puzzle], selected: 0 };
}

export function enterDigit(game, index, value) {
  if (!Number.isInteger(index) || index < 0 || index > 80
    || !Number.isInteger(value) || value < 0 || value > 9
    || game.puzzle[index] || game.entries[index] === value) return game;
  const entries = [...game.entries];
  entries[index] = value;
  return { ...game, entries };
}

export function hasProgress(game) {
  return game.entries.some((digit, index) => digit !== game.puzzle[index]);
}

export function isComplete(game) {
  return game.entries.every((digit, index) => digit === game.solution[index]);
}

export function isRelated(a, b) {
  const rowA = Math.floor(a / 9);
  const rowB = Math.floor(b / 9);
  return rowA === rowB || a % 9 === b % 9
    || (Math.floor(rowA / 3) === Math.floor(rowB / 3)
      && Math.floor((a % 9) / 3) === Math.floor((b % 9) / 3));
}

export function conflicts(game, index) {
  return game.entries[index] !== 0 && game.entries.some((value, other) =>
    other !== index && value === game.entries[index] && isRelated(index, other));
}

export function serializeGame(game, seedCount) {
  return JSON.stringify({ version: 1, game, seedCount });
}

export function restoreGame(serialized) {
  const saved = JSON.parse(serialized);
  const game = saved?.game;
  if (saved?.version !== 1 || !game || !isSolution(game.solution)
    || !Array.isArray(game.puzzle) || game.puzzle.length !== 81
    || !Array.isArray(game.entries) || game.entries.length !== 81
    || !Number.isInteger(game.selected) || game.selected < 0 || game.selected > 80
    || !Number.isInteger(saved.seedCount)
    || saved.seedCount < MIN_GIVENS || saved.seedCount > MAX_GIVENS) {
    throw new Error('The saved puzzle is not valid.');
  }
  const givens = game.puzzle.filter(Boolean).length;
  if (givens < MIN_GIVENS || givens > MAX_GIVENS
    || !game.puzzle.every((digit, i) => Number.isInteger(digit) && digit >= 0
      && digit <= 9 && (!digit || digit === game.solution[i]))
    || !game.entries.every((digit, i) => Number.isInteger(digit) && digit >= 0
      && digit <= 9 && (!game.puzzle[i] || digit === game.puzzle[i]))
    || countSolutions(game.puzzle) !== 1) {
    throw new Error('The saved puzzle is not valid.');
  }
  return { game, seedCount: saved.seedCount };
}
