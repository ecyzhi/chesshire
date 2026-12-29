import '@fontsource/caprasimo/400.css';
import '@fontsource-variable/atkinson-hyperlegible-next';
import './style.css';
import { Game } from './engine/game';
import { WHITE, other, typeOf } from './engine/position';
import type { Color, Move } from './engine/position';
import { BoardView } from './ui/board';
import { PIECE_NAMES, pieceSvg } from './ui/pieces';

const TURN_BOARD_KEY = 'chesshire.turnBoard';
/** Lets the move finish before the board turns. */
const TURN_DELAY = 550;

const sideName = (c: Color) => (c === WHITE ? 'White' : 'Black');
const DRAWS = {
  stalemate: 'Draw by stalemate',
  material: 'Draw, not enough pieces to checkmate',
  repetition: 'Draw, same position three times',
  'fifty-moves': 'Draw by the fifty-move rule',
};

document.querySelector('#app')!.innerHTML = `
  <header>
    <h1>Chesshire</h1>
    <button type="button" class="button" id="new-game">New game</button>
  </header>
  <p id="status" role="status"></p>
  <section class="side" id="top"></section>
  <div id="board"></div>
  <section class="side" id="bottom"></section>
  <label class="switch">
    <input type="checkbox" role="switch" id="turn-board" />
    <span>Turn the board after each move</span>
  </label>
  <dialog id="promotion" aria-labelledby="promotion-title">
    <h2 id="promotion-title">Promote your pawn</h2>
    <div class="choices"></div>
  </dialog>
  <dialog id="confirm" aria-labelledby="confirm-title">
    <h2 id="confirm-title">Start a new game?</h2>
    <p>The game on the board will be lost.</p>
    <div class="actions">
      <button type="button" class="button" value="cancel">Keep playing</button>
      <button type="button" class="button primary" value="new">Start new game</button>
    </div>
  </dialog>`;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const promotion = $<HTMLDialogElement>('#promotion');
const confirmNew = $<HTMLDialogElement>('#confirm');
const turnBoard = $<HTMLInputElement>('#turn-board');

let game = new Game();
let turnTimer: number | undefined;

const board = new BoardView((moves) => {
  if (moves.length === 1) play(moves[0]);
  else askPromotion(moves);
});
$('#board').append(board.el);

function play(move: Move): void {
  game.play(move);
  board.played(move);
  showStatus();
  if (turnBoard.checked && !game.result) scheduleTurn(TURN_DELAY);
}

function askPromotion(moves: Move[]): void {
  const choices = promotion.querySelector('.choices')!;
  choices.replaceChildren(
    ...moves.map((move) => {
      const type = typeOf(move.promotion);
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = `${pieceSvg(type | game.turn)}<span>${PIECE_NAMES[type]}</span>`;
      button.addEventListener('click', () => {
        promotion.close();
        play(move);
      });
      return button;
    }),
  );
  promotion.showModal();
}

function scheduleTurn(delay: number): void {
  clearTimeout(turnTimer);
  turnTimer = window.setTimeout(() => {
    setBottom(turnBoard.checked ? game.turn : WHITE);
  }, delay);
}

let bottom: Color = WHITE;
function setBottom(color: Color): void {
  bottom = color;
  board.orient(color);
  showSides();
}

function showStatus(): void {
  const { result, turn } = game;
  const status = $('#status');
  if (result?.kind === 'checkmate') status.textContent = `Checkmate, ${sideName(result.winner)} wins`;
  else if (result) status.textContent = DRAWS[result.reason];
  else if (game.position.inCheck()) status.textContent = `${sideName(turn)} is in check`;
  else status.textContent = `${sideName(turn)} to move`;
  status.classList.toggle('over', !!result);
  $('#new-game').classList.toggle('primary', !!result);
  showSides();
}

function showSides(): void {
  for (const [id, color] of [['#top', other(bottom)], ['#bottom', bottom]] as const) {
    const taken = game.captured(other(color));
    const side = $(id);
    side.classList.toggle('active', !game.result && game.turn === color);
    side.innerHTML = `<h2>${sideName(color)}</h2><div class="taken">${taken.map(pieceSvg).join('')}</div>`;
    const names = taken.map((p) => PIECE_NAMES[typeOf(p)]).join(', ');
    const list = side.querySelector('.taken')!;
    if (names) {
      list.setAttribute('role', 'img');
      list.setAttribute('aria-label', `Captured: ${names}`);
    }
  }
}

function newGame(): void {
  clearTimeout(turnTimer);
  game = new Game();
  board.load(game);
  setBottom(WHITE);
  showStatus();
}

$('#new-game').addEventListener('click', () => {
  if (game.moves.length && !game.result) confirmNew.showModal();
  else newGame();
});
confirmNew.addEventListener('click', (e) => {
  const choice = (e.target as HTMLElement).closest('button')?.value;
  if (!choice) return;
  confirmNew.close();
  if (choice === 'new') newGame();
});

// Storage can be blocked, for example in private browsing. The setting then lasts for the visit.
try {
  turnBoard.checked = localStorage.getItem(TURN_BOARD_KEY) === 'yes';
} catch { /* keep the default */ }
turnBoard.addEventListener('change', () => {
  try {
    localStorage.setItem(TURN_BOARD_KEY, turnBoard.checked ? 'yes' : 'no');
  } catch { /* keep it for this visit */ }
  if (!game.result) scheduleTurn(0);
});

newGame();
