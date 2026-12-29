import { KING, PAWN, QUEEN, colorOf, onBoard, typeOf } from '../engine/position';
import type { Move, Position } from '../engine/position';
import { VALUES, evaluate } from './evaluate';

const MATE = 30_000;
/** Any score beyond this is a forced checkmate. */
const MATE_FOUND = MATE - 1000;
const INFINITY = 32_000;
const MAX_PLY = 64;

const EXACT = 1;
const AT_LEAST = 2;
const AT_MOST = 3;

const TABLE_SIZE = 1 << 18;

export interface Limits {
  depth: number;
  milliseconds: number;
  /** Random error added to each move's score, in hundredths of a pawn. */
  noise: number;
}

/** The difficulty levels. Noise makes a level miss things the way a person does. */
export const LEVELS = {
  easy: { depth: 1, milliseconds: 1000, noise: 200 },
  medium: { depth: 2, milliseconds: 1000, noise: 100 },
  hard: { depth: 40, milliseconds: 1200, noise: 0 },
} satisfies Record<string, Limits>;
export type Level = keyof typeof LEVELS;

class OutOfTime extends Error {}

const encode = (m: Move) => m.from | (m.to << 7) | (m.promotion << 14);

/**
 * Alpha-beta search with iterative deepening. Use one instance for one move:
 * running out of time leaves the position in the middle of a line.
 */
export class Search {
  nodes = 0;
  depthReached = 0;
  private deadline = 0;
  private hashes: number[];
  private keyLow = new Int32Array(TABLE_SIZE);
  private keyHigh = new Int32Array(TABLE_SIZE);
  private scores = new Int16Array(TABLE_SIZE);
  private depths = new Int8Array(TABLE_SIZE);
  private kinds = new Uint8Array(TABLE_SIZE);
  private bestMoves = new Int32Array(TABLE_SIZE);
  private killers = new Int32Array(MAX_PLY + 2);
  private history = new Int32Array(16 * 128);

  /**
   * @param earlier Hashes of the positions already seen in the game, as pairs of
   *   low and high halves, so that the search can see a repetition coming.
   */
  constructor(
    private position: Position,
    earlier: number[] = [],
    private random: () => number = Math.random,
  ) {
    this.hashes = [...earlier];
  }

  /** @param legal The moves to choose from. */
  bestMove(limits: Limits, legal = this.position.legalMoves()): Move | null {
    if (legal.length <= 1) return legal[0] ?? null;
    this.deadline = performance.now() + limits.milliseconds;
    return limits.noise ? this.noisyMove(legal, limits) : this.deepen(legal, limits);
  }

  private deepen(moves: Move[], limits: Limits): Move {
    let best = moves[0];
    try {
      for (let depth = 1; depth <= limits.depth; depth++) {
        this.order(moves, encode(best), 0);
        let alpha = -INFINITY;
        for (const move of moves) {
          let score = -INFINITY;
          this.make(move);
          if (alpha > -INFINITY) score = -this.visit(depth - 1, -alpha - 1, -alpha, 1, true);
          if (alpha === -INFINITY || score > alpha) {
            score = -this.visit(depth - 1, -INFINITY, -alpha, 1, true);
          }
          this.unmake(move);
          if (score > alpha) {
            alpha = score;
            best = move;
          }
        }
        this.depthReached = depth;
        if (Math.abs(alpha) > MATE_FOUND) break;
      }
    } catch (error) {
      if (!(error instanceof OutOfTime)) throw error;
    }
    return best;
  }

  /** Scores every move exactly, blurs the scores, and takes the best. */
  private noisyMove(moves: Move[], { depth, noise }: Limits): Move {
    let best = moves[0];
    let bestScore = -INFINITY;
    this.order(moves, 0, 0);
    try {
      for (const move of moves) {
        this.make(move);
        let score = -this.visit(depth - 1, -INFINITY, INFINITY, 1, true);
        this.unmake(move);
        // Two draws added together, so that small errors are the common ones.
        score += (this.random() + this.random() - 1) * noise;
        if (score > bestScore) {
          bestScore = score;
          best = move;
        }
      }
    } catch (error) {
      if (!(error instanceof OutOfTime)) throw error;
    }
    return best;
  }

  private make(move: Move): void {
    this.hashes.push(this.position.hashLow, this.position.hashHigh);
    this.position.make(move);
  }

  private unmake(move: Move): void {
    this.position.unmake(move);
    this.hashes.length -= 2;
  }

  /** True if the position occurred before, which lets a player steer for a draw. */
  private repeated(): boolean {
    const { hashes, position } = this;
    const first = Math.max(0, hashes.length - position.halfmoves * 2);
    // The same side is to move every second position, and four plies is the soonest.
    for (let i = hashes.length - 8; i >= first; i -= 4) {
      if (hashes[i] === position.hashLow && hashes[i + 1] === position.hashHigh) return true;
    }
    return false;
  }

  private visit(depth: number, alpha: number, beta: number, ply: number, mayPass: boolean): number {
    const { position } = this;
    if ((++this.nodes & 1023) === 0 && performance.now() > this.deadline) throw new OutOfTime();
    if (this.repeated()) return 0;

    const checked = position.inCheck();
    if (checked && ply < MAX_PLY) depth++;
    if (depth <= 0 || ply >= MAX_PLY) return this.settle(alpha, beta, ply);

    const slot = position.hashLow & (TABLE_SIZE - 1);
    const known = this.kinds[slot] !== 0
      && this.keyLow[slot] === position.hashLow && this.keyHigh[slot] === position.hashHigh;
    if (known && this.depths[slot] >= depth) {
      let score = this.scores[slot];
      if (score > MATE_FOUND) score -= ply;
      else if (score < -MATE_FOUND) score += ply;
      const kind = this.kinds[slot];
      if (kind === EXACT || (kind === AT_LEAST && score >= beta) || (kind === AT_MOST && score <= alpha)) {
        return score;
      }
    }
    const tableMove = known ? this.bestMoves[slot] : 0;

    // If passing the turn is still good enough, a real move will be too. Not true in
    // pawn endings, where having to move can lose.
    if (mayPass && depth >= 3 && !checked && beta < MATE_FOUND && this.hasPieces()) {
      this.hashes.push(position.hashLow, position.hashHigh);
      position.makePass();
      const score = -this.visit(depth - 3, -beta, -beta + 1, ply + 1, false);
      position.unmakePass();
      this.hashes.length -= 2;
      if (score >= beta && score < MATE_FOUND) return score;
    }

    const moves = position.pseudoLegalMoves();
    this.order(moves, tableMove, ply);
    const start = alpha;
    let best = -INFINITY;
    let bestCode = 0;
    let played = 0;
    for (const move of moves) {
      this.hashes.push(position.hashLow, position.hashHigh);
      if (!position.tryMake(move)) {
        this.hashes.length -= 2;
        continue;
      }
      played++;
      const quiet = !move.captured && !move.promotion;
      let score: number;
      if (played === 1) {
        score = -this.visit(depth - 1, -beta, -alpha, ply + 1, true);
      } else {
        // Later quiet moves rarely matter, so look less deeply and re-check surprises.
        const less = quiet && !checked && depth >= 3 && played > 4 ? 1 : 0;
        score = -this.visit(depth - 1 - less, -alpha - 1, -alpha, ply + 1, true);
        if (score > alpha && (less || score < beta)) {
          score = -this.visit(depth - 1, -beta, -alpha, ply + 1, true);
        }
      }
      this.unmake(move);
      if (score > best) {
        best = score;
        bestCode = encode(move);
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) {
        if (quiet) {
          this.killers[ply] = encode(move);
          this.history[move.piece * 128 + move.to] += depth * depth;
        }
        break;
      }
    }
    if (!played) return checked ? ply - MATE : 0;
    if (position.halfmoves >= 100) return 0;

    this.keyLow[slot] = position.hashLow;
    this.keyHigh[slot] = position.hashHigh;
    this.depths[slot] = depth;
    this.bestMoves[slot] = bestCode;
    this.kinds[slot] = best >= beta ? AT_LEAST : best > start ? EXACT : AT_MOST;
    this.scores[slot] = best > MATE_FOUND ? best + ply : best < -MATE_FOUND ? best - ply : best;
    return best;
  }

  /** Plays out captures, so that a position is never judged in mid-exchange. */
  private settle(alpha: number, beta: number, ply: number): number {
    const { position } = this;
    if ((++this.nodes & 1023) === 0 && performance.now() > this.deadline) throw new OutOfTime();
    let best = evaluate(position);
    if (best >= beta || ply >= MAX_PLY * 2) return best;
    const start = best;
    if (best > alpha) alpha = best;
    const moves = position.pseudoLegalMoves().filter((m) => m.captured || m.promotion === QUEEN);
    this.order(moves, 0, MAX_PLY);
    for (const move of moves) {
      // Skip a capture that cannot bring the score near alpha.
      if (!move.promotion && start + VALUES[typeOf(move.captured)] + 200 < alpha) continue;
      if (!position.tryMake(move)) continue;
      const score = -this.settle(-beta, -alpha, ply + 1);
      position.unmake(move);
      if (score > best) best = score;
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }
    return best;
  }

  private hasPieces(): boolean {
    const { board, turn } = this.position;
    for (let sq = 0; sq < 120; sq++) {
      const p = board[sq];
      if (onBoard(sq) && p && colorOf(p) === turn && typeOf(p) !== PAWN && typeOf(p) !== KING) return true;
    }
    return false;
  }

  /** Puts the most promising moves first, which lets the search skip the rest. */
  private order(moves: Move[], first: number, ply: number): void {
    const rank = (move: Move) => {
      const code = encode(move);
      if (code === first) return 2e9;
      if (move.captured) {
        return 1e9 + VALUES[typeOf(move.captured)] * 100 - VALUES[typeOf(move.piece)] + move.promotion;
      }
      if (move.promotion) return 9e8 + move.promotion;
      if (code === this.killers[ply]) return 8e8;
      return Math.min(this.history[move.piece * 128 + move.to], 7e8);
    };
    const ranks = new Map(moves.map((m) => [m, rank(m)]));
    moves.sort((a, b) => ranks.get(b)! - ranks.get(a)!);
  }
}
