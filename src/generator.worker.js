import { generatePuzzle, seededRandom } from './sudoku.js';

self.onmessage = ({ data }) => {
  try {
    self.postMessage({ result: generatePuzzle(data.givens, seededRandom(data.seed)) });
  } catch (error) {
    self.postMessage({ error: error.message });
  }
};
