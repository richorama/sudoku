export const MIN_GIVENS = 40;
export const MAX_GIVENS = 55;
const ALL = 0b1111111110;

export function seededRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function shuffle(values, random) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function countSolutions(input) {
  if (!Array.isArray(input) || input.length !== 81) return 0;
  const board = [...input];
  const rows = new Uint16Array(9);
  const columns = new Uint16Array(9);
  const boxes = new Uint16Array(9);
  for (let i = 0; i < 81; i++) {
    const value = board[i];
    if (!Number.isInteger(value) || value < 0 || value > 9) return 0;
    if (!value) continue;
    const row = Math.floor(i / 9);
    const column = i % 9;
    const box = Math.floor(row / 3) * 3 + Math.floor(column / 3);
    const bit = 1 << value;
    if ((rows[row] | columns[column] | boxes[box]) & bit) return 0;
    rows[row] |= bit;
    columns[column] |= bit;
    boxes[box] |= bit;
  }

  let solutions = 0;
  function visit() {
    let best = -1;
    let candidates = 0;
    let smallest = 10;
    for (let i = 0; i < 81; i++) {
      if (board[i]) continue;
      const row = Math.floor(i / 9);
      const column = i % 9;
      const box = Math.floor(row / 3) * 3 + Math.floor(column / 3);
      const mask = ALL & ~(rows[row] | columns[column] | boxes[box]);
      if (!mask) return;
      let size = 0;
      for (let bits = mask; bits; bits &= bits - 1) size++;
      if (size < smallest) {
        best = i;
        candidates = mask;
        smallest = size;
        if (size === 1) break;
      }
    }
    if (best === -1) {
      solutions++;
      return;
    }
    const row = Math.floor(best / 9);
    const column = best % 9;
    const box = Math.floor(row / 3) * 3 + Math.floor(column / 3);
    for (let value = 1; value <= 9 && solutions < 2; value++) {
      const bit = 1 << value;
      if (!(candidates & bit)) continue;
      board[best] = value;
      rows[row] |= bit;
      columns[column] |= bit;
      boxes[box] |= bit;
      visit();
      board[best] = 0;
      rows[row] ^= bit;
      columns[column] ^= bit;
      boxes[box] ^= bit;
    }
  }
  visit();
  return solutions;
}

export function isSolution(board) {
  return Array.isArray(board) && board.length === 81
    && board.every((value) => Number.isInteger(value) && value >= 1 && value <= 9)
    && countSolutions(board) === 1;
}

function makeSolution(random) {
  const groups = [0, 1, 2];
  const order = () => shuffle(groups, random)
    .flatMap((group) => shuffle(groups, random).map((offset) => group * 3 + offset));
  const rows = order();
  const columns = order();
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], random);
  const transpose = random() < 0.5;
  return Array.from({ length: 81 }, (_, index) => {
    const row = rows[transpose ? index % 9 : Math.floor(index / 9)];
    const column = columns[transpose ? Math.floor(index / 9) : index % 9];
    return digits[(row * 3 + Math.floor(row / 3) + column) % 9];
  });
}

export function generatePuzzle(givens, random = Math.random) {
  if (!Number.isInteger(givens) || givens < MIN_GIVENS || givens > MAX_GIVENS) {
    throw new RangeError(`Starting digits must be between ${MIN_GIVENS} and ${MAX_GIVENS}.`);
  }
  // Bounded retries keep even an unlucky removal order from running indefinitely.
  for (let attempt = 0; attempt < 4; attempt++) {
    const solution = makeSolution(random);
    const puzzle = [...solution];
    let remaining = 81;
    for (const index of shuffle(Array.from({ length: 81 }, (_, i) => i), random)) {
      const digit = puzzle[index];
      puzzle[index] = 0;
      if (countSolutions(puzzle) === 1) remaining--;
      else puzzle[index] = digit;
      if (remaining === givens) return { puzzle, solution };
    }
  }
  throw new Error('Could not make a puzzle with that many starting digits. Please try again.');
}
