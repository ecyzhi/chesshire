import '@fontsource/caprasimo/400.css';
import '@fontsource-variable/atkinson-hyperlegible-next';
import './style.css';
import { sameMove } from './ai/answer';
import { Computer } from './ai/computer';
import type { Level } from './ai/search';
import { Game } from './engine/game';
import { BLACK, WHITE, other, typeOf } from './engine/position';
import type { Color, Move } from './engine/position';
import { BoardView } from './ui/board';
import { PIECE_NAMES, pieceSvg } from './ui/pieces';

const TURN_BOARD_KEY = 'chesshire.turnBoard';
const SETUP_KEY = 'chesshire.setup';
/** Lets the move finish before the board turns. */
const TURN_DELAY = 550;

const sideName = (c: Color) => (c === WHITE ? 'White' : 'Black');
const DRAWS = {
  stalemate: 'Draw by stalemate',
  material: 'Draw, not enough pieces to checkmate',
  repetition: 'Draw, same position three times',
  'fifty-moves': 'Draw by the fifty-move rule',
};

type Setup = { opponent: 'computer' | 'friend'; level: Level; side: 'white' | 'random' | 'black' };
const DEFAULT_SETUP: Setup = { opponent: 'computer', level: 'easy', side: 'white' };

const choice = (name: keyof Setup, legend: string, options: [value: string, label: string][]) => `
  <fieldset>
    <legend>${legend}</legend>
    <div class="segments">${options.map(([value, label]) => `
      <label><input type="radio" name="${name}" value="${value}" required /><span>${label}</span></label>`).join('')}
    </div>
  </fieldset>`;

document.querySelector('#app')!.innerHTML = `
  <header>
    <h1>Chesshire</h1>
    <button type="button" class="button" id="new-game">New game</button>
  </header>
  <p id="status" role="status"></p>
  <section class="side" id="top"></section>
  <div id="board"></div>
  <section class="side" id="bottom"></section>
  <label class="switch" id="turn-option">
    <input type="checkbox" role="switch" id="turn-board" />
    <span>Turn the board after each move</span>
  </label>
  <dialog id="promotion" aria-labelledby="promotion-title">
    <h2 id="promotion-title">Promote your pawn</h2>
    <div class="choices"></div>
  </dialog>
  <dialog id="setup" aria-labelledby="setup-title">
    <form method="dialog">
      <h2 id="setup-title">New game</h2>
      ${choice('opponent', 'Play against', [['computer', 'Computer'], ['friend', 'Friend on this screen']])}
      <div id="computer-options">
        ${choice('level', 'Level', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']])}
        ${choice('side', 'Your pieces', [['white', 'White'], ['random', 'Random'], ['black', 'Black']])}
      </div>
      <p id="setup-warning">Starting a new game ends the one on the board.</p>
      <div class="actions">
        <button type="submit" class="button" value="cancel" formnovalidate id="keep">Keep playing</button>
        <button type="submit" class="button primary" value="start" autofocus>Start game</button>
      </div>
    </form>
  </dialog>`;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const promotion = $<HTMLDialogElement>('#promotion');
const setupDialog = $<HTMLDialogElement>('#setup');
const setupForm = setupDialog.querySelector('form')!;
const turnBoard = $<HTMLInputElement>('#turn-board');

let game = new Game();
let turnTimer: number | undefined;
/** The person's color and the level in a game against the computer, or null for two people. */
let versus: { you: Color; level: Level } | null = null;
let computerFailed = false;

const board = new BoardView((moves) => {
  if (moves.length === 1) play(moves[0]);
  else askPromotion(moves);
}, () => !versus || game.turn === versus.you);
$('#board').append(board.el);

const computer = new Computer(
  (reply) => play(game.legal.find((m) => sameMove(m, reply))!),
  () => {
    computerFailed = true;
    showStatus();
  },
);

function play(move: Move): void {
  game.play(move);
  board.played(move);
  showStatus();
  if (versus) askComputer();
  else if (turnBoard.checked && !game.result) scheduleTurn(TURN_DELAY);
}

function askComputer(): void {
  if (versus && game.turn !== versus.you && !game.result) computer.think(versus.level, game.moves);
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
  const checked = game.position.inCheck();
  const yours = turn === versus?.you;
  if (result?.kind === 'checkmate') {
    const winner = !versus ? `${sideName(result.winner)} wins`
      : result.winner === versus.you ? 'you win' : 'the computer wins';
    status.textContent = `Checkmate, ${winner}`;
  } else if (result) status.textContent = DRAWS[result.reason];
  else if (!versus) status.textContent = `${sideName(turn)} ${checked ? 'is in check' : 'to move'}`;
  else if (yours) status.textContent = checked ? 'You are in check' : 'Your move';
  else if (computerFailed) status.textContent = 'The computer stopped. Start a new game.';
  else status.textContent = 'Computer is thinking';
  status.classList.toggle('over', !!result);
  $('#new-game').classList.toggle('primary', !!result);
  showSides();
}

function playerName(color: Color): string {
  if (!versus) return sideName(color);
  return color === versus.you ? 'You' : `Computer, ${versus.level}`;
}

function showSides(): void {
  for (const [id, color] of [['#top', other(bottom)], ['#bottom', bottom]] as const) {
    const taken = game.captured(other(color));
    const side = $(id);
    side.classList.toggle('active', !game.result && game.turn === color);
    side.innerHTML = `<h2>${playerName(color)}</h2><div class="taken">${taken.map(pieceSvg).join('')}</div>`;
    const names = taken.map((p) => PIECE_NAMES[typeOf(p)]).join(', ');
    const list = side.querySelector('.taken')!;
    if (names) {
      list.setAttribute('role', 'img');
      list.setAttribute('aria-label', `Captured: ${names}`);
    }
  }
}

function newGame({ opponent, level, side }: Setup): void {
  clearTimeout(turnTimer);
  computer.stop();
  computerFailed = false;
  const you = side === 'white' || (side === 'random' && Math.random() < 0.5) ? WHITE : BLACK;
  versus = opponent === 'computer' ? { you, level } : null;
  game = new Game();
  board.load(game);
  setBottom(versus ? you : WHITE);
  $('#turn-option').hidden = !!versus;
  showStatus();
  askComputer();
}

function readSetup(): Setup {
  return Object.fromEntries(new FormData(setupForm)) as Setup;
}

function showSetupOptions(): void {
  $('#computer-options').hidden = readSetup().opponent !== 'computer';
}

$('#new-game').addEventListener('click', () => {
  const playing = game.moves.length > 0 && !game.result;
  $('#setup-warning').hidden = !playing;
  $('#keep').textContent = playing ? 'Keep playing' : 'Cancel';
  setupDialog.returnValue = '';
  setupDialog.showModal();
});
setupForm.addEventListener('change', showSetupOptions);
setupDialog.addEventListener('close', () => {
  if (setupDialog.returnValue !== 'start') return;
  const setup = readSetup();
  save(SETUP_KEY, JSON.stringify(setup));
  newGame(setup);
});

// Storage can be blocked, for example in private browsing. Choices then last for the visit.
function save(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch { /* keep it for this visit */ }
}

function load(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function savedSetup(): Setup {
  try {
    return { ...DEFAULT_SETUP, ...JSON.parse(load(SETUP_KEY) ?? '{}') };
  } catch {
    return DEFAULT_SETUP;
  }
}

turnBoard.checked = load(TURN_BOARD_KEY) === 'yes';
turnBoard.addEventListener('change', () => {
  save(TURN_BOARD_KEY, turnBoard.checked ? 'yes' : 'no');
  if (!game.result) scheduleTurn(0);
});

for (const [name, value] of Object.entries(savedSetup())) {
  const input = setupForm.querySelector<HTMLInputElement>(`[name="${name}"][value="${value}"]`)
    ?? setupForm.querySelector<HTMLInputElement>(`[name="${name}"]`);
  if (input) input.checked = true;
}
showSetupOptions();

newGame({ ...DEFAULT_SETUP, opponent: 'friend' });
$('#new-game').click();
