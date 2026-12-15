import './style.css';
import {
  STORAGE_KEY, createGame, enterDigit, hasProgress, isComplete,
  isRelated, conflicts, serializeGame, restoreGame,
} from './game.js';

const $ = (selector) => document.querySelector(selector);
const board = $('#board');
const slider = $('#seed-count');
const status = $('#status');
const errorMessage = $('#error');
const dialog = $('#confirm-dialog');
let game;
let busy = false;
let seedCount = Number(slider.value);
let pendingAction;
let storageFailed = false;

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function save() {
  if (!game) return;
  try {
    localStorage.setItem(STORAGE_KEY, serializeGame(game, seedCount));
    storageFailed = false;
    $('#save-note').textContent = 'Saved on this device';
  } catch (error) {
    storageFailed = true;
    $('#save-note').textContent = 'Not saved';
    showError(`Your browser could not save this game. Keep this tab open. (${error.name})`);
  }
}

const cells = Array.from({ length: 81 }, (_, index) => {
  if (index % 9 === 0) {
    const row = document.createElement('div');
    row.setAttribute('role', 'row');
    board.append(row);
  }
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.className = 'cell';
  cell.setAttribute('role', 'gridcell');
  cell.tabIndex = index === 0 ? 0 : -1;
  cell.dataset.index = index;
  cell.addEventListener('click', () => select(index));
  cell.addEventListener('focus', () => {
    if (game && game.selected !== index) select(index);
  });
  board.lastElementChild.append(cell);
  return cell;
});

for (let digit = 1; digit <= 9; digit++) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'number';
  button.textContent = digit;
  button.setAttribute('aria-label', `Enter ${digit}`);
  button.addEventListener('click', () => input(digit));
  $('#number-pad').append(button);
}

function renderPrint() {
  const body = $('#print-board tbody');
  body.replaceChildren();
  for (let row = 0; row < 9; row++) {
    const tr = document.createElement('tr');
    for (let column = 0; column < 9; column++) {
      const td = document.createElement('td');
      const digit = game.puzzle[row * 9 + column];
      td.textContent = digit || '';
      tr.append(td);
    }
    body.append(tr);
  }
}

function render() {
  if (!game) return;
  const complete = isComplete(game);
  const selectedDigit = game.entries[game.selected];
  board.classList.toggle('complete', complete);
  cells.forEach((cell, index) => {
    const value = game.entries[index];
    const given = Boolean(game.puzzle[index]);
    const conflict = conflicts(game, index);
    cell.textContent = value || '';
    cell.classList.toggle('given', given);
    cell.classList.toggle('selected', index === game.selected);
    cell.classList.toggle('related', index !== game.selected && isRelated(index, game.selected));
    cell.classList.toggle('matching', Boolean(value) && value === selectedDigit);
    cell.classList.toggle('conflict', conflict);
    cell.setAttribute('aria-selected', String(index === game.selected));
    cell.setAttribute('aria-readonly', String(given));
    cell.setAttribute('aria-invalid', String(conflict));
    cell.setAttribute('aria-label',
      `Row ${Math.floor(index / 9) + 1}, column ${index % 9 + 1}, ${value || 'empty'}${given ? ', given' : ''}${conflict ? ', conflict' : ''}`);
    cell.tabIndex = index === game.selected ? 0 : -1;
    cell.disabled = busy;
  });
  status.textContent = busy ? 'Making your puzzle…' : complete ? 'Beautifully done! Puzzle complete.' : 'Choose a square';
  $('#erase').disabled = busy || Boolean(game.puzzle[game.selected]) || !game.entries[game.selected];
}

function select(index, focus = false) {
  if (!game || busy) return;
  game = { ...game, selected: index };
  render();
  save();
  if (focus) cells[index].focus({ preventScroll: true });
}

function input(value) {
  if (!game || busy) return;
  const next = enterDigit(game, game.selected, value);
  if (next === game) return;
  game = next;
  save();
  render();
}

function setBusy(value) {
  busy = value;
  board.setAttribute('aria-busy', String(value));
  for (const button of document.querySelectorAll('.tools button, #print')) {
    button.disabled = value || (!game && button.id !== 'new-game');
  }
  if (!game) cells.forEach((cell) => { cell.disabled = true; });
  slider.disabled = value;
  render();
}

async function newPuzzle({ preserveError = false } = {}) {
  setBusy(true);
  // Keep the old game until a verified replacement arrives.
  try {
    const result = await new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./generator.worker.js', import.meta.url), { type: 'module' });
      const finish = (error, puzzle) => {
        clearTimeout(timeout);
        worker.terminate();
        if (error) reject(error);
        else resolve(puzzle);
      };
      const timeout = setTimeout(() => finish(new Error('Puzzle generation took too long. Please try again.')), 12000);
      worker.onmessage = ({ data }) => finish(data.error ? new Error(data.error) : null, data.result);
      worker.onerror = () => finish(new Error('The puzzle could not load. Please try again.'));
      worker.postMessage({ givens: seedCount, seed: crypto.getRandomValues(new Uint32Array(1))[0] });
    });
    game = createGame(result);
    errorMessage.hidden = !storageFailed && !preserveError;
    renderPrint();
    save();
  } catch (error) {
    showError(error.message);
    if (!game) status.textContent = 'No puzzle loaded. Try New puzzle.';
  } finally {
    setBusy(false);
  }
}

function confirmAction(action) {
  if (!game || !hasProgress(game)) {
    if (action === 'new') void newPuzzle();
    else restart();
    return;
  }
  pendingAction = action;
  $('#confirm-title').textContent = action === 'new' ? 'Start a new puzzle?' : 'Restart this puzzle?';
  $('#confirm-action').textContent = action === 'new' ? 'New puzzle' : 'Restart';
  dialog.returnValue = 'cancel';
  dialog.showModal();
}

function restart() {
  game = createGame(game);
  save();
  render();
}

dialog.addEventListener('close', () => {
  const action = pendingAction;
  pendingAction = undefined;
  if (dialog.returnValue !== 'confirm') return;
  if (action === 'new') void newPuzzle();
  else restart();
});

$('#new-game').addEventListener('click', () => confirmAction('new'));
$('#restart').addEventListener('click', () => confirmAction('restart'));
$('#erase').addEventListener('click', () => input(0));
$('#print').addEventListener('click', () => window.print());
slider.addEventListener('input', () => {
  seedCount = Number(slider.value);
  $('#seed-output').value = seedCount;
  save();
});

board.addEventListener('keydown', (event) => {
  if (!game || busy || event.ctrlKey || event.metaKey || event.altKey) return;
  const index = game.selected;
  let next = index;
  if (event.key === 'ArrowLeft') next = index % 9 ? index - 1 : index;
  else if (event.key === 'ArrowRight') next = index % 9 < 8 ? index + 1 : index;
  else if (event.key === 'ArrowUp') next = index >= 9 ? index - 9 : index;
  else if (event.key === 'ArrowDown') next = index < 72 ? index + 9 : index;
  else if (event.key === 'Home') next = event.shiftKey ? 0 : index - index % 9;
  else if (event.key === 'End') next = event.shiftKey ? 80 : index + 8 - index % 9;
  else if (/^[1-9]$/.test(event.key)) input(Number(event.key));
  else if (['Backspace', 'Delete', '0'].includes(event.key)) input(0);
  else return;
  event.preventDefault();
  if (next !== index) select(next, true);
});

window.addEventListener('beforeunload', (event) => {
  if (game && hasProgress(game) && (!isComplete(game) || storageFailed)) {
    event.preventDefault();
    event.returnValue = '';
  }
});

try {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    ({ game, seedCount } = restoreGame(stored));
    slider.value = seedCount;
    $('#seed-output').value = seedCount;
    renderPrint();
    setBusy(false);
    save();
  }
} catch (error) {
  showError(`Your saved game could not be restored. A fresh puzzle will be made. (${error.name})`);
}
if (!game) void newPuzzle({ preserveError: !errorMessage.hidden });
