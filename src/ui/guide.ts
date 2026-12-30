import { notation } from '../engine/notation';
import type { Game } from '../engine/game';
import type { Move } from '../engine/position';
import { aboutOpening } from '../learn/about';
import { splitName } from '../learn/book';
import type { Book } from '../learn/book';
import { openingOf } from '../learn/narrator';
import { sayMove } from '../learn/words';

const SHORT_LIST = 4;

/** Below the board: what the opening is about, and the known next moves. It follows the game. */
export class GuideView {
  readonly el = document.createElement('section');
  private next = document.createElement('div');
  private about = document.createElement('div');
  private showAll = false;

  /** @param onMove Plays a move that was picked from the list. */
  constructor(private onMove: (move: Move) => void) {
    this.el.id = 'guide';
    this.el.setAttribute('aria-label', 'Opening guide');
    this.next.className = 'next';
    this.about.className = 'about';
    this.el.append(this.about, this.next);
  }

  hide(): void {
    this.el.hidden = true;
  }

  /** @param mayPlay Whether the person may play the next move. */
  show(game: Game, book: Book | null, mayPlay: boolean): void {
    this.el.hidden = false;
    this.showAll = false;
    this.showAbout(book ? openingOf(game.moves, book).names : []);
    this.showNext(game, book, mayPlay);
  }

  private showNext(game: Game, book: Book | null, mayPlay: boolean): void {
    this.next.replaceChildren();
    if (!book || game.result) return;
    const { name } = openingOf(game.moves, book);
    const known = book.moves(game.position, game.legal).sort((a, b) => b.weight - a.weight);
    this.next.append(element('h2', 'Known next moves'));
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

  private showAbout(names: string[]): void {
    this.about.replaceChildren();
    const about = aboutOpening(names);
    if (!about) return;
    const { name, idea, white, black } = about;
    this.about.append(
      element('h2', name),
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
