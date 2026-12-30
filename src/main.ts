import '@fontsource-variable/atkinson-hyperlegible-next';
import './style.css';
import { plainMove, sameMove } from './ai/answer';
import { Computer } from './ai/computer';
import type { PlainMove } from './ai/answer';
import type { Level } from './ai/search';
import { Game } from './engine/game';
import { BLACK, WHITE, other, typeOf } from './engine/position';
import type { Color, Move } from './engine/position';
import { Book } from './learn/book';
import { Coach } from './learn/coach';
import type { Hint, Learning, Speech } from './learn/coach';
import { ENDGAMES, LESSONS, OPENINGS } from './learn/lessons';
import type { Lesson, Phase } from './learn/lessons';
import { narrate } from './learn/narrator';
import type { Narration } from './learn/narrator';
import { sayMove } from './learn/words';
import { BoardView } from './ui/board';
import { CAT } from './ui/cat';
import wordmark from './ui/art/wordmark.webp';
import { GuideView } from './ui/guide';
import { PIECE_NAMES, pieceArt } from './ui/pieces';

const TURN_BOARD_KEY = 'chesshire.turnBoard';
const GUIDE_KEY = 'chesshire.guide';
const SETUP_KEY = 'chesshire.setup';
const GAME_KEY = 'chesshire.game';
/** Lets the move finish before the board turns. */
const TURN_DELAY = 550;

const sideName = (c: Color) => (c === WHITE ? 'White' : 'Black');
const DRAWS = {
  stalemate: 'Draw by stalemate',
  material: 'Draw, not enough pieces to checkmate',
  repetition: 'Draw, same position three times',
  'fifty-moves': 'Draw by the fifty-move rule',
};

type Setup = {
  mode: 'standard' | 'learn' | 'explore';
  opponent: 'computer' | 'friend';
  level: Level;
  side: 'white' | 'random' | 'black';
  phase: Phase;
  opening: string;
  endgame: string;
  /** Whether to go through the steps, in an opening and in an endgame. */
  replies: 'steps' | 'free';
  help: 'steps' | 'free';
};
const LEVEL_NAMES: Record<Level, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
const DEFAULT_SETUP: Setup = {
  mode: 'standard', opponent: 'computer', level: 'easy', side: 'white',
  phase: 'opening', opening: OPENINGS[0].id, endgame: ENDGAMES[0].id, replies: 'steps', help: 'steps',
};

const choice = (name: keyof Setup, legend: string, options: [value: string, label: string][]) => `
  <fieldset>
    <legend>${legend}</legend>
    <div class="segments">${options.map(([value, label]) => `
      <label><input type="radio" name="${name}" value="${value}" required /><span>${label}</span></label>`).join('')}
    </div>
  </fieldset>`;

const lessonOptions = (lessons: Lesson[]) =>
  lessons.map(({ id, name }) => `<option value="${id}">${name}</option>`).join('');

document.querySelector('#app')!.innerHTML = `
  <header>
    <h1>${CAT}<img class="wordmark" src="${wordmark}" alt="Chesshire" /></h1>
    <button type="button" class="button" id="new-game">New game</button>
  </header>
  <div id="message">
    <div role="status">
      <p id="status"></p>
      <p id="speech" hidden></p>
    </div>
  </div>
  <section class="side" id="top"></section>
  <div id="board"></div>
  <section class="side" id="bottom"></section>
  <section class="moves" aria-label="Moves">
    <ol id="moves" tabindex="0" aria-label="Moves so far"></ol>
    <button type="button" class="button" id="hint" hidden>Hint</button>
    <button type="button" class="button" id="undo">Undo</button>
  </section>
  <div class="options">
    <label class="switch" id="guide-option">
      <input type="checkbox" role="switch" id="guide-on" />
      <span>The Cat explains the opening</span>
    </label>
    <label class="switch" id="turn-option">
      <input type="checkbox" role="switch" id="turn-board" />
      <span>Turn the board after each move</span>
    </label>
  </div>
  <dialog id="promotion" aria-labelledby="promotion-title">
    <h2 id="promotion-title">Promote your pawn</h2>
    <div class="choices"></div>
  </dialog>
  <dialog id="setup" aria-labelledby="setup-title">
    <form method="dialog">
      <h2 id="setup-title">New game</h2>
      ${choice('mode', 'Mode', [['standard', 'Standard chess'], ['learn', 'Learn with the Cat'], ['explore', 'Explore openings']])}
      <div data-show="learn">
        ${choice('phase', 'Part of the game', [['opening', 'Opening'], ['middlegame', 'Middle'], ['endgame', 'Endgame']])}
      </div>
      <div data-show="opening middlegame">
        <label class="field"><span id="opening-label">Opening</span>
          <select name="opening">
            <optgroup label="You play White">${lessonOptions(OPENINGS.filter((l) => l.side === WHITE))}</optgroup>
            <optgroup label="You play Black">${lessonOptions(OPENINGS.filter((l) => l.side === BLACK))}</optgroup>
          </select>
        </label>
      </div>
      <div data-show="endgame">
        <label class="field"><span>Endgame</span>
          <select name="endgame">${lessonOptions(ENDGAMES)}</select>
        </label>
      </div>
      <p id="about" data-show="learn explore"></p>
      <div data-show="opening">
        ${choice('replies', 'The Cat', [['steps', 'Follows the lesson'], ['free', 'Surprises me']])}
      </div>
      <div data-show="endgame">
        ${choice('help', 'Help', [['steps', 'Show me each move'], ['free', 'Let me try']])}
      </div>
      <div data-show="standard">
        ${choice('opponent', 'Play against', [['computer', 'Computer'], ['friend', 'Friend on this screen']])}
      </div>
      <div data-show="computer opening middlegame">
        ${choice('level', 'Level', Object.entries(LEVEL_NAMES))}
      </div>
      <div data-show="computer">
        ${choice('side', 'Your pieces', [['white', 'White'], ['random', 'Random'], ['black', 'Black']])}
      </div>
      <p id="setup-warning">Starting a new game ends the one on the board.</p>
      <div class="actions">
        <button type="submit" class="button" value="cancel" formnovalidate id="keep">Keep playing</button>
        <button type="submit" class="button primary" value="start" id="start" autofocus>Start game</button>
      </div>
    </form>
  </dialog>`;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const promotion = $<HTMLDialogElement>('#promotion');
const setupDialog = $<HTMLDialogElement>('#setup');
const setupForm = setupDialog.querySelector('form')!;
const turnBoard = $<HTMLInputElement>('#turn-board');
const guideOn = $<HTMLInputElement>('#guide-on');

let game = new Game();
let turnTimer: number | undefined;
/** The person's color and the level in a game against the computer, or null for two people. */
type Versus = { you: Color; level: Level } | null;
let versus: Versus = null;
let computerFailed = false;
/** Set in the learning mode, where the computer is the Cat. */
let coach: Coach | null = null;
let book: Book | null = null;
let speech: Speech | null = null;
/** What the free board shows in place of the Cat's words. */
let narration: Narration | null = null;
let hint: Hint | null = null;
let hintWanted = false;
/** True on the free board, where one person moves both sides to look at openings. */
let exploring = false;

const board = new BoardView((moves) => {
  if (moves.length === 1) play(moves[0]);
  else askPromotion(moves);
}, mayPlay, (sq) => guide.select(sq));
$('#board').append(board.el);

const guide = new GuideView(play);
$('#app').append(guide.el);

function mayPlay(): boolean {
  return !versus || game.turn === versus.you;
}

/** Whether the Cat and the guide follow this game. A lesson's endgame has no opening. */
function guided(): boolean {
  return coach ? coach.learning.phase !== 'endgame' : exploring || guideOn.checked;
}

function showGuide(): void {
  $('#app').classList.toggle('guided', guided());
  if (!guided()) {
    guide.hide();
    return;
  }
  if (!book) loadBook();
  guide.show(game, book, mayPlay(), narration);
}

const computer = new Computer(
  (reply) => play(game.legal.find((m) => sameMove(m, reply))!),
  () => {
    computerFailed = true;
    showStatus();
  },
);

/** Works out hints while the person thinks. */
const adviser = new Computer(
  (reply) => {
    hint = coach!.hint(game, reply);
    showSpeech();
  },
  () => {
    if (speech) speech.mayAsk = false;
    showSpeech();
  },
);

/** Lets the Cat comment on the position, once the person has something to do. */
function coachTurn(): void {
  adviser.stop();
  hint = null;
  hintWanted = false;
  narration = exploring ? narrate(game, book, null) : null;
  if (narration) speech = null;
  else if (!coach) speech = guided() ? narrate(game, book, versus && versus.you) : null;
  else if (game.turn === coach.you || game.result) {
    speech = coach.speak(game, book);
    hintWanted = speech.suggest;
    hint = coach.stepHint(game);
    if (!hint && !game.result) adviser.think('hard', game, coach.hintsAmong(game, book));
  } else if (speech) {
    // The words stay up while the Cat moves, but the arrows no longer fit the board.
    speech = { ...speech, arrows: [], suggest: false, mayAsk: false };
  }
  showSpeech();
  showGuide();
}

function showSpeech(): void {
  const box = $('#speech');
  box.hidden = !speech;
  $('#hint').hidden = !coach;
  $('#app').classList.toggle('learning', !!speech);
  $('#app').classList.toggle('exploring', !!narration);
  board.point(narration?.arrows ?? []);
  if (narration) {
    if (!game.result) $('#status').textContent = narration.title;
    box.textContent = narration.branch ?? '';
    box.hidden = false;
  }
  if (!speech) return;
  if (!game.result && !computerFailed) $('#status').textContent = speech.title;
  const asked = hintWanted && hint;
  const advice = asked ? { move: sayMove(hint!.move), why: hint!.why } : speech.advice;
  // A hint that was asked for takes the place of older words, to keep the bubble short.
  const parts: (string | Node)[] = asked && !speech.suggest ? [] : [speech.note];
  speech.said?.forEach(({ move, why }, i) => {
    const name = document.createElement('strong');
    name.textContent = `${move}.`;
    parts.splice(i * 3, 0, name, ` ${why}`, document.createElement('br'));
  });
  if (advice) {
    const move = document.createElement('strong');
    move.textContent = `${advice.move}.`;
    parts.push(' ', asked ? 'Try this: ' : '', move, ` ${advice.why}`);
  } else if (speech.mayAsk && hint?.pattern && !coach!.stepHint(game)) {
    parts.push(` You have ${hint.pattern} here. Look for it, or press Hint.`);
  }
  box.replaceChildren(...parts);
  board.point(asked ? [[hint!.move.from, hint!.move.to]] : speech.arrows);
  $<HTMLButtonElement>('#hint').disabled = !speech.mayAsk || hintWanted;
}

function play(move: Move): void {
  game.play(move);
  board.played(move);
  showStatus();
  coachTurn();
  saveGame();
  if (versus) askComputer();
  else if (turnsBoard() && !game.result) scheduleTurn(TURN_DELAY);
}

/** How many moves an undo takes back, so that it is the person's turn again. */
function undoCount(): number {
  const available = game.moves.length - (coach?.floor ?? 0);
  if (!versus) return Math.min(1, available);
  const count = game.turn === versus.you ? 2 : 1;
  return available >= count ? count : 0;
}

function undo(): void {
  computer.stop();
  computerFailed = false;
  for (let left = undoCount(); left > 0; left--) board.undone(game.undo()!);
  showStatus();
  coachTurn();
  saveGame();
  if (turnsBoard()) scheduleTurn(TURN_DELAY);
}

function askComputer(): void {
  if (!versus || game.turn === versus.you || game.result) return;
  const { play: known, among } = coach?.catMove(game, book) ?? {};
  // A single move to choose from needs no thought, and still takes a moment to arrive.
  computer.think(versus.level, game, known ? [known] : among);
}

function askPromotion(moves: Move[]): void {
  const choices = promotion.querySelector('.choices')!;
  choices.replaceChildren(
    ...moves.map((move) => {
      const type = typeOf(move.promotion);
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = `${pieceArt(type | game.turn)}<span>${PIECE_NAMES[type]}</span>`;
      button.addEventListener('click', () => {
        promotion.close();
        play(move);
      });
      return button;
    }),
  );
  promotion.showModal();
}

/** The board only turns between two people. */
const turnsBoard = () => turnBoard.checked && !versus && !exploring;

function scheduleTurn(delay: number): void {
  clearTimeout(turnTimer);
  turnTimer = window.setTimeout(() => {
    setBottom(turnsBoard() ? game.turn : WHITE);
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
  showMoves();
}

function showMoves(): void {
  const list = $('#moves');
  const rows: string[] = [];
  const blackFirst = game.fen?.includes(' b ');
  const texts = blackFirst && game.notation.length ? ['…', ...game.notation] : game.notation;
  texts.forEach((text, i) => {
    if (i % 2 === 0) rows.push(`<b>${i / 2 + 1}.</b>`);
    const latest = i === texts.length - 1 ? ' class="latest"' : '';
    rows[rows.length - 1] += ` <span${latest}>${text}</span>`;
  });
  list.innerHTML = rows.map((row) => `<li>${row}</li>`).join('');
  // Phones scroll the list sideways and wide screens scroll it down.
  list.scrollTo(list.scrollWidth, list.scrollHeight);
  $<HTMLButtonElement>('#undo').disabled = undoCount() === 0;
}

function playerName(color: Color): string {
  if (!versus) return sideName(color);
  if (color === versus.you) return 'You';
  if (coach?.learning.phase === 'endgame') return 'The Cat';
  return `${coach ? 'The Cat' : 'Computer'}, ${versus.level}`;
}

function showSides(): void {
  for (const [id, color] of [['#top', other(bottom)], ['#bottom', bottom]] as const) {
    const taken = game.captured(other(color));
    const side = $(id);
    side.classList.toggle('active', !game.result && game.turn === color);
    const isComputer = !!versus && color !== versus.you;
    side.classList.toggle('thinking', isComputer && !game.result && game.turn === color && !computerFailed);
    side.innerHTML = `<h2>${isComputer ? CAT : ''}${playerName(color)}</h2><div class="taken">${taken.map(pieceArt).join('')}</div>`;
    const names = taken.map((p) => PIECE_NAMES[typeOf(p)]).join(', ');
    const list = side.querySelector('.taken')!;
    if (names) {
      list.setAttribute('role', 'img');
      list.setAttribute('aria-label', `Captured: ${names}`);
    }
  }
}

function newGame(setup: Setup): void {
  const { mode, phase, opponent, level, side } = setup;
  if (mode === 'learn') {
    const endgame = phase === 'endgame';
    const free = (endgame ? setup.help : setup.replies) === 'free';
    const next = Coach.start(phase, endgame ? setup.endgame : setup.opening, phase !== 'middlegame' && free);
    // In an endgame the Cat defends as well as it can, or there is nothing to learn.
    begin(next.newGame(), { you: next.you, level: endgame ? 'hard' : level }, next);
    saveGame();
    return;
  }
  if (mode === 'explore') {
    begin(new Game(), null, null, true);
    saveGame();
    return;
  }
  const you = side === 'white' || (side === 'random' && Math.random() < 0.5) ? WHITE : BLACK;
  begin(new Game(), opponent === 'computer' ? { you, level } : null);
  saveGame();
}

function begin(next: Game, against: Versus, lesson: Coach | null = null, explore = false): void {
  clearTimeout(turnTimer);
  computer.stop();
  computerFailed = false;
  versus = against;
  coach = lesson;
  exploring = explore;
  if (coach && !book) loadBook();
  game = next;
  board.load(game);
  setBottom(versus ? versus.you : turnsBoard() ? game.turn : WHITE);
  $('#turn-option').hidden = !!versus || exploring;
  $('#guide-option').hidden = !!coach || exploring;
  showStatus();
  coachTurn();
  askComputer();
}

let loadingBook = false;
/** The list of opening names is large, so only a game that needs it fetches it. */
async function loadBook(): Promise<void> {
  if (loadingBook) return;
  loadingBook = true;
  try {
    const { default: text } = await import('./learn/openings.txt?raw');
    if (book) return;
    book = new Book(text);
    // The Cat may have spoken without it.
    if (!coach || (game.turn === coach.you && !hintWanted)) coachTurn();
    else showGuide();
  } catch { /* the lessons still work, without names for other openings */ }
  loadingBook = false;
}

function readSetup(): Setup {
  return Object.fromEntries(new FormData(setupForm)) as Setup;
}

function showSetupOptions(): void {
  const { mode, opponent, phase, opening, endgame } = readSetup();
  const shown = mode === 'learn' ? ['learn', phase] : mode === 'explore' ? ['explore'] : ['standard', opponent];
  for (const el of setupForm.querySelectorAll<HTMLElement>('[data-show]')) {
    el.hidden = !el.dataset.show!.split(' ').some((name) => shown.includes(name));
  }
  $('#opening-label').textContent = phase === 'middlegame' ? 'Start after the opening' : 'Opening';
  const lesson = LESSONS[phase].find(({ id }) => id === (phase === 'endgame' ? endgame : opening))!;
  $('#about').textContent = mode === 'explore'
    ? 'Move the pieces for both sides. After each move you see the name of the opening, what each side wants, and the known next moves.'
    : phase === 'middlegame'
    ? 'The opening is already played. The Cat points out forks, pins and other patterns as they appear.'
    : lesson.about;
  $('#start').textContent = mode === 'learn' ? 'Start lesson' : mode === 'explore' ? 'Start exploring' : 'Start game';
}

function saveGame(): void {
  save(GAME_KEY, JSON.stringify({ moves: game.moves.map(plainMove), versus, learning: coach?.learning, exploring }));
}

/** Puts the saved game back on the board. False if there is none worth keeping. */
function resumeGame(): boolean {
  try {
    const saved = JSON.parse(load(GAME_KEY) ?? '{}') as {
      moves?: PlainMove[]; versus?: Versus; learning?: Learning; exploring?: boolean;
    };
    if (!saved.moves?.length) return false;
    const lesson = saved.learning ? new Coach(saved.learning) : null;
    const next = new Game(lesson?.lesson.fen);
    // `play` refuses a move that is not legal, so a damaged save is never resumed.
    for (const move of saved.moves) next.play(next.legal.find((m) => sameMove(m, move))!);
    const against = saved.versus ?? null;
    if (against && !(against.level in LEVEL_NAMES && [WHITE, BLACK].includes(against.you))) return false;
    if (lesson && against?.you !== lesson.you) return false;
    begin(next, against, lesson, !!saved.exploring && !against);
    return true;
  } catch {
    return false;
  }
}

$('#undo').addEventListener('click', undo);
$('#hint').addEventListener('click', () => {
  hintWanted = true;
  showSpeech();
});
$('#new-game').addEventListener('click', () => {
  const playing = game.moves.length > 0 && !game.result;
  $('#setup-warning').hidden = !playing;
  $('#keep').textContent = playing ? 'Keep playing' : 'Cancel';
  setupDialog.returnValue = '';
  setupDialog.showModal();
  // The focus goes to the button at the end, which on a small screen scrolls the form there.
  setupForm.scrollTop = 0;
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

guideOn.checked = load(GUIDE_KEY) !== 'no';
guideOn.addEventListener('change', () => {
  save(GUIDE_KEY, guideOn.checked ? 'yes' : 'no');
  showStatus();
  coachTurn();
});

const chosen = savedSetup();
for (const [name, fallback] of Object.entries(DEFAULT_SETUP)) {
  const field = setupForm.elements.namedItem(name) as RadioNodeList | HTMLSelectElement;
  // A saved value that is no longer offered leaves the field as it was.
  field.value = fallback;
  field.value = chosen[name as keyof Setup];
  if (!field.value) field.value = fallback;
}
showSetupOptions();

if (!resumeGame()) {
  begin(new Game(), null);
  $('#new-game').click();
}

// Keeps a copy of the game on the device, so that it opens with no internet. See offline/sw.js.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* the game still works online */ });
}
