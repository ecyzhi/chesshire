import { notation } from '../engine/notation';
import type { Game } from '../engine/game';
import { squareName, typeOf } from '../engine/position';
import type { Move } from '../engine/position';
import { aboutOpening } from '../learn/about';
import { splitName } from '../learn/book';
import type { Book } from '../learn/book';
import { openingOf } from '../learn/narrator';
import type { Narration } from '../learn/narrator';
import { sayMove } from '../learn/words';
import { PIECE_NAMES } from './pieces';

const SHORT_LIST = 4;

/** Below the board: what the opening is about, and the known next moves. It follows the game. */
export class GuideView {
  readonly el = document.createElement('section');
  private next = document.createElement('div');
  private latest = document.createElement('p');
  private about = document.createElement('div');
  private showAll = false;
  /** The square of the piece that the list is about, or -1 for every piece. */
  private selected = -1;
  private showing: [game: Game, book: Book | null, mayPlay: boolean] | null = null;

  /** @param onMove Plays a move that was picked from the list. */
  constructor(private onMove: (move: Move) => void) {
    this.el.id = 'guide';
    this.el.setAttribute('aria-label', 'Opening guide');
    this.next.className = 'next';
    this.latest.className = 'latest-move';
    this.latest.setAttribute('role', 'status');
    this.about.className = 'about';
    this.el.append(this.latest, this.about, this.next);
  }

  hide(): void {
    this.el.hidden = true;
    this.showing = null;
  }

  /**
   * @param mayPlay Whether the person may play the next move.
   * @param narration What the latest move did, if nothing else on the page says it. The
   *   opening's name is then above the board.
   */
  show(game: Game, book: Book | null, mayPlay: boolean, narration: Narration | null = null): void {
    this.el.hidden = false;
    this.showAll = false;
    this.selected = -1;
    this.showing = [game, book, mayPlay];
    this.showLatest(narration);
    this.showAbout(book ? openingOf(game.moves, book).names : [], narration);
    this.showNext(...this.showing);
  }

  /** Lists only the moves of the piece on this square, or of every piece again for -1. */
  select(sq: number): void {
    this.selected = sq;
    if (this.showing) this.showNext(...this.showing);
  }

  private showNext(game: Game, book: Book | null, mayPlay: boolean): void {
    this.next.replaceChildren();
    if (!book || game.result) return;
    const { name } = openingOf(game.moves, book);
    const all = book.moves(game.position, game.legal).sort((a, b) => b.weight - a.weight);
    const piece = this.selected < 0 ? '' : PIECE_NAMES[typeOf(game.position.board[this.selected])];
    const known = piece ? all.filter(({ move }) => move.from === this.selected) : all;
    const heading = 'Known next moves';
    this.next.append(element('h2', piece ? `${heading} for the ${piece} on ${squareName(this.selected)}` : heading));
    if (all.length && !known.length) {
      const stuck = !game.movesFrom(this.selected).length;
      this.next.append(element('p', stuck ? `None. This ${piece} cannot move right now.`
        : `None. You can still move this ${piece}, but it leaves the named openings.`));
      return;
    }
    if (!known.length) {
      this.next.append(element('p', 'None. The named openings end before this position, so play on by the basics: center, pieces out, safe king.'));
      return;
    }
    this.next.append(element('p', 'The more named lines go through a move, the more openings it leads to.', 'small'));
    const list = element('ol');
    for (const { move, weight } of this.showAll ? known : known.slice(0, SHORT_LIST)) {
      game.position.make(move);
      const text = notation(move, game.legal, game.position);
      const leadsTo = book.name(game.position);
      game.position.unmake(move);
      const button = element('button');
      button.type = 'button';
      button.disabled = !mayPlay;
      const label = element('span', sayMove(move), 'move');
      const { family, branch } = splitName(leadsTo ?? '');
      const about = leadsTo && leadsTo !== name ? branch ?? family : '';
      if (about) label.append(element('small', about));
      button.append(element('b', text), label, element('span', `${weight} ${weight === 1 ? 'line' : 'lines'}`, 'lines'));
      button.addEventListener('click', () => this.onMove(move));
      const item = element('li');
      item.append(button);
      list.append(item);
    }
    this.next.append(list);
    if (known.length > SHORT_LIST && !this.showAll) {
      const more = element('button', `Show ${known.length - SHORT_LIST} more`, 'more');
      more.type = 'button';
      more.addEventListener('click', () => {
        this.showAll = true;
        this.showNext(game, book, mayPlay);
        this.next.querySelectorAll<HTMLElement>('li button')[SHORT_LIST]?.focus();
      });
      this.next.append(more);
    }
  }

  private showLatest(narration: Narration | null): void {
    this.latest.hidden = !narration;
    if (!narration) return;
    const said = narration.said?.at(-1);
    if (!said) {
      this.latest.textContent = 'Move any piece for White, then one for Black, and so on. The name of the opening appears above the board.';
      return;
    }
    const rest = [said.why, narration.outOfBook].filter(Boolean).join(' ');
    this.latest.replaceChildren(element('strong', `${said.move}.`), ` ${rest}`);
  }

  private showAbout(names: string[], narration: Narration | null): void {
    this.about.replaceChildren();
    const about = aboutOpening(names);
    if (!about) return;
    const { name, idea, white, black } = about;
    // The name is not repeated when it is above the board, unless the text is about a wider opening.
    const above = narration && [narration.title, narration.branch].filter(Boolean).join(': ');
    if (name !== above) this.about.append(element('h2', name));
    this.about.append(
      element('p', idea), element('h3', 'What White wants'), element('p', white),
      element('h3', 'What Black wants'), element('p', black),
    );
  }
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}
