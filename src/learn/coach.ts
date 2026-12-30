import { plainMove, sameMove } from '../ai/answer';
import type { PlainMove } from '../ai/answer';
import { Game } from '../engine/game';
import { notation } from '../engine/notation';
import type { Color, Move } from '../engine/position';
import { splitName } from './book';
import type { Book } from './book';
import { LESSONS } from './lessons';
import type { Lesson, Phase } from './lessons';
import { findTactic, tacticArrows, tacticSquares } from './tactics';
import type { Tactic } from './tactics';
import { phaseOf, sayMove, sayTactic, whyMove } from './words';

/** What the person chose to learn. This is saved with the game. */
export interface Learning {
  phase: Phase;
  lesson: string;
  /**
   * True to leave the steps: the Cat strays from an opening somewhere, and an endgame
   * starts without instructions.
   */
  free: boolean;
  /** The move, counted from 0, at which the Cat strays from the opening. */
  strayAt?: number;
}

export interface Speech {
  title: string;
  /** What just happened. */
  note: string;
  /** The latest moves and what each one does. */
  said?: { move: string; why: string }[];
  /** A move to play and why. */
  advice?: { move: string; why: string };
  arrows: [from: number, to: number][];
  /** True if the Cat should work out a move to suggest without being asked. */
  suggest: boolean;
  /** True if the person may ask for a hint. */
  mayAsk: boolean;
}

export interface Hint {
  move: Move;
  why: string;
  /** What the move achieves, if that is worth looking for: "a fork" or "checkmate". */
  pattern?: string;
}

const PATTERNS: Partial<Record<Tactic['kind'], string>> = {
  fork: 'a fork', skewer: 'a skewer', discovered: 'a discovered attack',
};

/** Follows one learning game, and says what the Cat has to say about it. */
export class Coach {
  readonly lesson: Lesson;
  /** The moves of the lesson, checked against the rules. */
  readonly line: Move[];

  constructor(readonly learning: Learning) {
    const lesson = LESSONS[learning.phase]?.find((l) => l.id === learning.lesson);
    if (!lesson) throw new Error('No such lesson');
    this.lesson = lesson;
    this.line = readLine(lesson);
  }

  static start(phase: Phase, id: string, free: boolean): Coach {
    const coach = new Coach({ phase, lesson: id, free });
    if (phase === 'opening' && free) {
      const turns = coach.line.map((_, i) => i).filter((i) => i > 0 && !coach.isYours(i));
      coach.learning.strayAt = turns[Math.floor(Math.random() * turns.length)];
    }
    return coach;
  }

  /** The game at the point where the person joins in. */
  newGame(): Game {
    const game = new Game(this.lesson.fen);
    for (const move of this.line.slice(0, this.floor)) {
      game.play(game.legal.find((m) => sameMove(m, move))!);
    }
    return game;
  }

  /** How many moves were on the board at the start, which cannot be undone. */
  get floor(): number {
    return this.learning.phase === 'middlegame' ? this.line.length : 0;
  }

  get you(): Color {
    return this.lesson.side;
  }

  private isYours(ply: number): boolean {
    const whiteMoves = (ply + (this.lesson.fen?.includes(' b ') ? 1 : 0)) % 2 === 0;
    return whiteMoves === (this.you === 0);
  }

  /** How many moves follow the lesson from the start. */
  private followed(game: Game): number {
    let n = 0;
    while (n < this.line.length && game.moves[n] && sameMove(game.moves[n], this.line[n])) n++;
    return n;
  }

  /**
   * How the Cat should choose its move: a move it must play, or the ones to choose from.
   * With neither, it just plays.
   */
  catMove(game: Game, book: Book | null): { play?: PlainMove; among?: PlainMove[] } {
    const ply = game.moves.length;
    if (this.followed(game) < ply || ply >= this.line.length) return {};
    const next = this.line[ply];
    if (ply !== this.learning.strayAt) return { play: plainMove(next) };
    const others = game.legal.filter((m) => !sameMove(m, next));
    const known = book?.moves(game.position, others) ?? [];
    // Mostly another known move, and sometimes one that is in no list.
    if (known.length && Math.random() < 0.75) return { play: plainMove(pickByWeight(known)) };
    const unknown = others.filter((m) => !known.some((k) => k.move === m));
    return { among: (unknown.length ? unknown : others).map(plainMove) };
  }

  /** Common opening moves to choose a hint from, or undefined for any move. */
  hintsAmong(game: Game, book: Book | null): PlainMove[] | undefined {
    if (!book || this.learning.phase === 'endgame') return undefined;
    const known = book.moves(game.position, game.legal);
    const total = known.reduce((sum, { weight }) => sum + weight, 0);
    const common = known.filter(({ weight }) => weight >= total * 0.15 && weight >= 3);
    return common.length ? common.map(({ move }) => plainMove(move)) : undefined;
  }

  /** A hint that needs no search, because the game is still in the lesson. */
  stepHint(game: Game): Hint | null {
    const ply = game.moves.length;
    if (ply >= this.line.length || this.followed(game) < ply) return null;
    return { move: this.line[ply], why: this.lesson.steps[ply][1] };
  }

  hint(game: Game, reply: PlainMove): Hint {
    const move = game.legal.find((m) => sameMove(m, reply))!;
    const why = whyMove(game.position, move, game.moves.length);
    game.position.make(move);
    const mate = game.position.inCheck() && !game.position.legalMoves().length;
    const kind = findTactic(game.position, move)?.kind;
    game.position.unmake(move);
    return { move, why, pattern: mate ? 'checkmate in one move' : kind && PATTERNS[kind] };
  }

  /** What to say once it is the person's turn, or once the game is over. */
  speak(game: Game, book: Book | null): Speech {
    const { lesson, learning, line } = this;
    const ply = game.moves.length;
    const followed = this.followed(game);
    const speech: Speech = {
      title: this.title(game, book), note: '', arrows: [], suggest: false, mayAsk: !game.result,
    };
    if (game.result) {
      speech.note = this.ending(game);
      return speech;
    }
    if (learning.phase === 'endgame' && learning.free) {
      speech.note = ply === 0 ? `${lesson.about} ${this.goal()}` : this.remarks(game) || this.goal();
      return speech;
    }
    if (followed === ply && ply < line.length) {
      const hint = this.stepHint(game)!;
      speech.note = ply === 0 ? '' : lesson.steps[ply - 1][1];
      speech.advice = { move: sayMove(hint.move), why: hint.why };
      speech.arrows = [[hint.move.from, hint.move.to]];
      speech.mayAsk = false;
      return speech;
    }
    if (learning.phase === 'middlegame' && ply <= this.floor + 1) {
      speech.note = `We have played the ${lesson.name}, so the middlegame starts here. ${lesson.plan} I will tell you when a fork or a pin appears.`;
      return speech;
    }
    if (followed === line.length && ply <= line.length + 1) {
      speech.note = learning.phase === 'endgame'
        ? `${lesson.plan} Finish it from here.`
        : `That is the whole opening, so now it is a real game. ${lesson.plan}`;
      return speech;
    }
    if (learning.phase !== 'endgame' && ply - followed <= 2) return this.left(game, book, followed, speech);
    speech.note = this.remarks(game);
    if (!speech.note && learning.phase === 'endgame') speech.note = this.goal();
    speech.arrows = this.catTactic(game);
    if (!speech.note) speech.note = 'Your turn. Before you move, check what my last move attacks.';
    return speech;
  }

  /** The game has just left the opening's steps. */
  private left(game: Game, book: Book | null, at: number, speech: Speech): Speech {
    const { name, known } = this.opening(game, book, at + 1);
    const move = sayMove(game.moves[at]).toLowerCase();
    const { family, branch } = splitName(name ?? '');
    const called = !name || !known ? ''
      : branch ? `the ${branch}, a branch of the ${family}` : `the ${family}`;
    if (this.isYours(at)) {
      const step = sayMove(this.line[at]).toLowerCase();
      speech.note = called
        ? `The lesson move was ${step}. Yours is a known move too. It leads to ${called}. Play on, or undo to go back.`
        : `The lesson move was ${step}. Yours is off the known paths, which players call "out of book". Play on, or undo to go back.`;
      return speech;
    }
    speech.note = called
      ? `I left the lesson with ${move}. That is ${called}.`
      : `I left the lesson with ${move}. That is off the known paths, which players call "out of book". Stick to the basics: center, pieces out, safe king.`;
    speech.arrows = this.catTactic(game);
    speech.suggest = true;
    return speech;
  }

  /** The last opening name the game went through within its first moves. */
  private opening(game: Game, book: Book | null, plies: number): { name?: string; known: boolean } {
    if (!book) return { known: false };
    const replay = new Game(game.fen);
    let name: string | undefined;
    for (const move of game.moves.slice(0, plies)) {
      replay.position.make(move);
      name = book.name(replay.position) ?? name;
    }
    return { name, known: book.weight(replay.position) > 0 };
  }

  private title(game: Game, book: Book | null): string {
    const followed = this.followed(game);
    if (this.learning.phase === 'endgame' || followed === this.line.length || followed === game.moves.length) {
      return this.lesson.name;
    }
    const { name } = this.opening(game, book, game.moves.length);
    return name ? splitName(name).family : this.lesson.name;
  }

  private goal(): string {
    return this.lesson.goal === 'draw'
      ? `Your goal is a draw. ${this.lesson.plan}`
      : `Your goal is checkmate. ${this.lesson.plan}`;
  }

  /** Tactics from the last two moves, a check, and a change of phase. */
  private remarks(game: Game): string {
    const ply = game.moves.length;
    const replay = new Game(game.fen);
    const said: string[] = [];
    let before = phaseOf(replay.position, 0);
    let entered = '';
    game.moves.forEach((move, i) => {
      replay.position.make(move);
      const recent = i >= ply - 2 && i >= this.floor;
      if (this.learning.phase !== 'endgame') {
        const phase = phaseOf(replay.position, i + 1);
        // Phases only go forwards.
        if (phase !== before && phase !== 'opening' && before !== 'endgame') {
          before = phase;
          if (recent) entered = phase;
        }
      }
      const tactic = recent && findTactic(replay.position, move);
      if (tactic) {
        const yours = this.isYours(i);
        const text = sayTactic(replay.position, tactic, yours);
        // The Cat has moved since then, so the pattern may be gone.
        const stands = tacticSquares(tactic).every((sq) => replay.position.board[sq] === game.position.board[sq]);
        const [, name] = text.match(/^That is (.*?):/)!;
        said.push(!yours ? text
          : stands ? text.replace('That is', 'Your last move made')
          : `Your last move made ${name}, so I had to respond. Check what you can still take.`);
      }
    });
    if (game.position.inCheck()) {
      said.push('Your king is in check. Move it, block the check, or take the piece that gives it.');
    }
    if (entered === 'middlegame' && this.learning.phase === 'opening') {
      said.push('Most pieces are out, so this is the middlegame. Look for forks and pins.');
    } else if (entered === 'endgame') {
      said.push('Few pieces are left, so this is the endgame. Bring your king out and push a pawn that can become a queen.');
    }
    return said.join(' ');
  }

  private catTactic(game: Game): [number, number][] {
    const last = game.moves.at(-1);
    const tactic = last && findTactic(game.position, last);
    return tactic ? tacticArrows(tactic) : [];
  }

  private ending(game: Game): string {
    const { result } = game;
    const last = game.moves.at(-1)!;
    const tactic = findTactic(game.position, last);
    const won = result?.kind === 'checkmate' && result.winner === this.you;
    const pattern = tactic?.kind === 'back-rank' ? sayTactic(game.position, tactic, won) : '';
    if (this.learning.phase === 'endgame') {
      const reached = this.lesson.goal === 'draw' ? result?.kind === 'draw' || won : won;
      if (!reached) return `${this.lesson.plan} Undo a few moves, or start again.`;
      if (!this.learning.free) return `That is the ${this.lesson.name}. Now start it again and choose "Let me try".`;
      return this.lesson.goal === 'draw' ? 'You held the draw, which was the goal.' : 'You reached the goal by yourself.';
    }
    return pattern || (won ? 'Well played.' : 'Undo to try another move, or start a new game.');
  }
}

/** Turns the lesson's moves into real ones. Throws if one is not allowed. */
function readLine(lesson: Lesson): Move[] {
  const game = new Game(lesson.fen);
  for (const [text] of lesson.steps) {
    const move = game.legal.find((m) => {
      game.position.make(m);
      const same = notation(m, game.legal, game.position) === text;
      game.position.unmake(m);
      return same;
    });
    if (!move) throw new Error(`${lesson.name}: ${text} is not a legal move`);
    game.play(move);
  }
  return game.moves;
}

function pickByWeight(choices: { move: Move; weight: number }[]): Move {
  let left = Math.random() * choices.reduce((sum, { weight }) => sum + weight, 0);
  return (choices.find(({ weight }) => (left -= weight) < 0) ?? choices[0]).move;
}
