import {
  ROOK, WHITE, colorOf, fileOf, rankOf, square, squareName, typeOf,
} from '../engine/position';
import type { Color, Move, Piece } from '../engine/position';
import type { Game } from '../engine/game';
import { GRIN_ONLY } from './cat';
import { pieceName, pieceSvg } from './pieces';

interface Shown {
  sq: number;
  el: HTMLElement;
}

/** From one square to another. */
export type Arrow = [from: number, to: number];

const DRAG_DISTANCE = 6;

/**
 * Draws a game and turns taps, drags and keys into moves. It never changes the
 * game: `onMove` gets the matching legal moves (several for a promotion).
 */
export class BoardView {
  readonly el = document.createElement('div');
  private cells: HTMLButtonElement[] = [];
  private layer = document.createElement('div');
  private arrows = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  private pointed: Arrow[] = [];
  private shown: Shown[] = [];
  private bottom: Color = WHITE;
  private selected = -1;
  private focused = square(4, 1);
  private press: { sq: number; x: number; y: number; dragging: boolean } | null = null;
  private ignoreClick = false;
  private game!: Game;

  /**
   * @param mayPlay False while the pieces must not be moved by hand.
   * @param onSelect Gets the square of the selected piece, or -1 once none is selected.
   */
  constructor(
    private onMove: (moves: Move[]) => void,
    private mayPlay: () => boolean,
    private onSelect: (sq: number) => void,
  ) {
    this.el.className = 'board';
    this.el.setAttribute('role', 'group');
    this.el.setAttribute('aria-label', 'Chessboard. Use the arrow keys to move between squares.');
    for (let i = 0; i < 64; i++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `cell ${((i >> 3) + i) & 1 ? 'dark' : 'light'}`;
      cell.addEventListener('click', () => this.click(this.squareAt(i)));
      this.cells.push(cell);
      this.el.append(cell);
    }
    this.layer.className = 'pieces';
    this.arrows.setAttribute('viewBox', '0 0 8 8');
    this.arrows.setAttribute('class', 'arrows');
    this.arrows.setAttribute('aria-hidden', 'true');
    this.el.append(this.layer, this.arrows);
    this.el.addEventListener('keydown', (e) => this.key(e));
    this.el.addEventListener('pointerdown', (e) => this.pointerDown(e));
    this.el.addEventListener('pointermove', (e) => this.pointerMove(e));
    this.el.addEventListener('pointerup', (e) => this.pointerUp(e));
    this.el.addEventListener('pointercancel', () => this.cancelDrag());
  }

  /** Shows a new game from its current position. */
  load(game: Game): void {
    this.game = game;
    this.clearInput();
    this.layer.replaceChildren();
    this.shown = [];
    for (let sq = 0; sq < 128; sq++) {
      const p = (sq & 0x88) === 0 ? game.position.board[sq] : 0;
      if (!p) continue;
      this.addPiece(p, sq);
    }
    this.render();
  }

  private addPiece(p: Piece, sq: number): void {
    const el = document.createElement('div');
    el.className = 'piece';
    el.innerHTML = pieceSvg(p);
    this.layer.append(el);
    this.shown.push({ sq, el });
  }

  /** Animates a move that has just been played in the game. */
  played(move: Move): void {
    this.clearInput();
    if (move.captured) {
      const taken = this.shown.find((s) => s.sq === move.capturedOn)!;
      this.shown = this.shown.filter((s) => s !== taken);
      taken.el.classList.add('vanish');
      taken.el.insertAdjacentHTML('beforeend', GRIN_ONLY);
      setTimeout(() => taken.el.remove(), 900);
    }
    const moved = this.shown.find((s) => s.sq === move.from)!;
    moved.sq = move.to;
    if (move.promotion) {
      moved.el.innerHTML = pieceSvg(move.promotion | colorOf(move.piece));
    }
    if (move.rook) this.shown.find((s) => s.sq === move.rook!.from)!.sq = move.rook.to;
    this.render();
  }

  /** Animates a move that has just been taken back. */
  undone(move: Move): void {
    this.clearInput();
    const moved = this.shown.find((s) => s.sq === move.to)!;
    moved.sq = move.from;
    if (move.promotion) moved.el.innerHTML = pieceSvg(move.piece);
    if (move.rook) this.shown.find((s) => s.sq === move.rook!.to)!.sq = move.rook.from;
    if (move.captured) this.addPiece(move.captured, move.capturedOn);
    this.render();
  }

  /** Puts this side at the bottom. */
  orient(bottom: Color): void {
    if (bottom === this.bottom) return;
    this.bottom = bottom;
    this.clearInput();
    this.render();
    this.renderArrows();
  }

  /** Draws arrows until the next call. */
  point(arrows: Arrow[]): void {
    this.pointed = arrows;
    this.renderArrows();
  }

  private renderArrows(): void {
    this.arrows.innerHTML = this.pointed.map(([from, to]) => {
      const a = this.place(from);
      const b = this.place(to);
      const length = Math.hypot(b.col - a.col, b.row - a.row);
      const angle = (Math.atan2(b.row - a.row, b.col - a.col) * 180) / Math.PI;
      const neck = length - 0.42;
      return `<path transform="translate(${a.col + 0.5} ${a.row + 0.5}) rotate(${angle})"
        d="M.3-.09H${neck}V-.27L${length} 0 ${neck} .27V.09H.3z"/>`;
    }).join('');
  }

  private squareAt(index: number): number {
    const col = index & 7;
    const row = index >> 3;
    return this.bottom === WHITE ? square(col, 7 - row) : square(7 - col, row);
  }

  private place(sq: number): { col: number; row: number } {
    return this.bottom === WHITE
      ? { col: fileOf(sq), row: 7 - rankOf(sq) }
      : { col: 7 - fileOf(sq), row: rankOf(sq) };
  }

  private render(): void {
    const { game } = this;
    const { board } = game.position;
    const targets = this.selected < 0 ? [] : game.movesFrom(this.selected);
    const last = game.moves.at(-1);
    const checked = game.position.inCheck() ? game.position.kingSquare(game.turn) : -1;

    this.cells.forEach((cell, i) => {
      const sq = this.squareAt(i);
      const target = targets.find((m) => m.to === sq);
      cell.classList.toggle('selected', sq === this.selected);
      cell.classList.toggle('target', !!target && !target.captured);
      cell.classList.toggle('capture', !!target && target.captured !== 0);
      cell.classList.toggle('last', !!last && (sq === last.from || sq === last.to));
      cell.classList.toggle('check', sq === checked);
      cell.dataset.square = squareName(sq);
      cell.dataset.file = i >= 56 ? squareName(sq)[0] : '';
      cell.dataset.rank = (i & 7) === 0 ? squareName(sq)[1] : '';
      cell.tabIndex = sq === this.focused ? 0 : -1;
      cell.setAttribute('aria-pressed', String(sq === this.selected));
      const contents = board[sq] ? pieceName(board[sq]) : 'empty';
      const hint = target ? (target.captured ? ', can capture here' : ', can move here') : '';
      cell.setAttribute('aria-label', `${squareName(sq)}, ${contents}${hint}`);
    });
    for (const { sq, el } of this.shown) {
      const { col, row } = this.place(sq);
      el.style.transform = `translate(${col * 100}%, ${row * 100}%)`;
    }
  }

  private select(sq: number): void {
    const changed = sq !== this.selected;
    this.selected = sq;
    if (sq >= 0) this.focused = sq;
    this.render();
    if (changed) this.onSelect(sq);
  }

  private isOwn(sq: number): boolean {
    const p = this.game.position.board[sq];
    return !this.game.result && this.mayPlay() && p !== 0 && colorOf(p) === this.game.turn;
  }

  private click(sq: number): void {
    if (this.ignoreClick) {
      this.ignoreClick = false;
      return;
    }
    this.focused = sq;
    if (this.tryMove(sq)) return;
    this.select(this.isOwn(sq) && sq !== this.selected ? sq : -1);
  }

  private tryMove(to: number): boolean {
    if (this.selected < 0) return false;
    let moves = this.game.movesFrom(this.selected).filter((m) => m.to === to);
    // Dropping the king on its own rook is a common way to castle.
    if (!moves.length && this.isOwn(to) && typeOf(this.game.position.board[to]) === ROOK) {
      moves = this.game.movesFrom(this.selected).filter((m) => m.rook?.from === to);
    }
    if (!moves.length) return false;
    this.focused = to;
    this.onMove(moves);
    return true;
  }

  private key(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      this.select(-1);
      return;
    }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    const { col, row } = this.place(this.focused);
    const x = Math.min(7, Math.max(0, col + step[0]));
    const y = Math.min(7, Math.max(0, row + step[1]));
    this.focused = this.squareAt(y * 8 + x);
    this.render();
    this.cells[y * 8 + x].focus();
  }

  private squareFromPoint(x: number, y: number): number {
    const box = this.el.getBoundingClientRect();
    const col = Math.floor(((x - box.left) / box.width) * 8);
    const row = Math.floor(((y - box.top) / box.height) * 8);
    return col < 0 || col > 7 || row < 0 || row > 7 ? -1 : this.squareAt(row * 8 + col);
  }

  private pointerDown(e: PointerEvent): void {
    this.ignoreClick = false;
    if (!e.isPrimary || e.button !== 0) return;
    const sq = this.squareFromPoint(e.clientX, e.clientY);
    if (sq >= 0 && this.isOwn(sq)) {
      this.press = { sq, x: e.clientX, y: e.clientY, dragging: false };
    }
  }

  private pointerMove(e: PointerEvent): void {
    const { press } = this;
    if (!press || !e.isPrimary) return;
    if (!press.dragging) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_DISTANCE) return;
      press.dragging = true;
      this.el.setPointerCapture(e.pointerId);
      this.select(press.sq);
    }
    const piece = this.shown.find((s) => s.sq === press.sq)!.el;
    const box = this.el.getBoundingClientRect();
    const size = box.width / 8;
    piece.classList.add('dragging');
    piece.classList.toggle('touch', e.pointerType === 'touch');
    piece.style.transform =
      `translate(${e.clientX - box.left - size / 2}px, ${e.clientY - box.top - size / 2}px)`;
  }

  private pointerUp(e: PointerEvent): void {
    if (!e.isPrimary) return;
    const dragging = this.press?.dragging;
    this.cancelDrag();
    if (!dragging) return;
    this.ignoreClick = true;
    const to = this.squareFromPoint(e.clientX, e.clientY);
    if (to < 0 || !this.tryMove(to)) this.render();
  }

  /** Puts a dragged piece back; the caller's next render decides where it goes. */
  private cancelDrag(): void {
    this.press = null;
    const el = this.layer.querySelector('.dragging');
    if (!el) return;
    el.classList.remove('dragging', 'touch');
    this.render();
  }

  private clearInput(): void {
    this.press = null;
    this.layer.querySelector('.dragging')?.classList.remove('dragging', 'touch');
    if (this.selected < 0) return;
    this.selected = -1;
    this.onSelect(-1);
  }
}
