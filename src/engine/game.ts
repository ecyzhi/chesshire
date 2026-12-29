import { BLACK, Position, WHITE, colorOf } from './position';
import type { Color, Move, Piece } from './position';

export type Result =
  | { kind: 'checkmate'; winner: Color }
  | { kind: 'draw'; reason: 'stalemate' | 'material' | 'repetition' | 'fifty-moves' };

/** One game of standard chess: the position, its history and its result. */
export class Game {
  readonly position: Position;
  readonly moves: Move[] = [];
  legal: Move[];
  result: Result | null = null;
  private seen = new Map<string, number>();

  constructor(fen?: string) {
    this.position = new Position(fen);
    this.legal = this.position.legalMoves();
    this.update();
  }

  get turn(): Color {
    return this.position.turn;
  }

  /** Legal moves from a square. A promotion gives one move for each new piece. */
  movesFrom(sq: number): Move[] {
    return this.result ? [] : this.legal.filter((m) => m.from === sq);
  }

  /** Plays a move taken from `legal`. */
  play(move: Move): void {
    if (this.result || !this.legal.includes(move)) throw new Error('That move is not legal');
    this.position.make(move);
    this.moves.push(move);
    this.legal = this.position.legalMoves();
    this.update();
  }

  /** The pieces of this color that have been captured, strongest first. */
  captured(color: Color): Piece[] {
    return this.moves
      .map((m) => m.captured)
      .filter((p) => p !== 0 && colorOf(p) === color)
      .sort((a, b) => b - a);
  }

  private update(): void {
    const { position } = this;
    const key = position.repetitionKey();
    const count = (this.seen.get(key) ?? 0) + 1;
    this.seen.set(key, count);

    if (this.legal.length === 0) {
      this.result = position.inCheck()
        ? { kind: 'checkmate', winner: position.turn === WHITE ? BLACK : WHITE }
        : { kind: 'draw', reason: 'stalemate' };
    } else if (position.insufficientMaterial()) {
      this.result = { kind: 'draw', reason: 'material' };
    } else if (count >= 3) {
      this.result = { kind: 'draw', reason: 'repetition' };
    } else if (position.halfmoves >= 100) {
      this.result = { kind: 'draw', reason: 'fifty-moves' };
    }
  }
}
