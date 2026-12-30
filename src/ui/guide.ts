import { notation } from '../engine/notation';
import type { Game } from '../engine/game';
import type { Move } from '../engine/position';
import { splitName } from '../learn/book';
import type { Book } from '../learn/book';
import { openingOf } from '../learn/narrator';
import { Wiki, wikiAddress } from '../learn/wiki';
import type { WikiPage } from '../learn/wiki';
import { sayMove } from '../learn/words';

/** Waits for a pause, so that quick moves do not each ask for a page. */
const WIKI_DELAY = 350;
const SHORT_LIST = 4;

/** Below the board: the known next moves, and the page of the opening book. It follows the game. */
export class GuideView {
  readonly el = document.createElement('section');
  private next = document.createElement('div');
  private page = document.createElement('div');
  private wiki = new Wiki();
  private timer: number | undefined;
  private asking: AbortController | undefined;
  private showAll = false;
  private shown = '';
  private retry = () => {};

  /** @param onMove Plays a move that was picked from the list. */
  constructor(private onMove: (move: Move) => void) {
    this.el.id = 'guide';
    this.el.setAttribute('aria-label', 'Opening guide');
    this.next.className = 'next';
    this.page.className = 'wiki';
    this.el.append(this.next, this.page);
    window.addEventListener('online', () => this.retry());
  }

  hide(): void {
    this.el.hidden = true;
    clearTimeout(this.timer);
    this.asking?.abort();
    this.shown = '';
  }

  /** @param mayPlay Whether the person may play the next move. */
  show(game: Game, book: Book | null, mayPlay: boolean): void {
    this.el.hidden = false;
    this.showAll = false;
    this.showNext(game, book, mayPlay);
    const path = game.notation.join(' ');
    if (path === this.shown && this.page.childNodes.length) return;
    this.shown = path;
    this.askWiki([...game.notation]);
  }

  private showNext(game: Game, book: Book | null, mayPlay: boolean): void {
    this.next.replaceChildren();
    if (!book || game.result) return;
    const { name } = openingOf(game.moves, book);
    const known = book.moves(game.position, game.legal).sort((a, b) => b.weight - a.weight);
    if (name) this.next.append(element('p', name, 'full-name'));
    this.next.append(element('h2', 'Known next moves'));
    if (!known.length) {
      this.next.append(element('p', 'None. The named openings end before this position, so play on by the basics: center, pieces out, safe king.'));
      return;
    }
    this.next.append(element('p', 'The more named lines go through a move, the more openings it leads to.', 'credit'));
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

  private askWiki(moves: string[]): void {
    clearTimeout(this.timer);
    this.asking?.abort();
    this.retry = () => {};
    if (!moves.length) {
      this.showPage([element('p', 'Play a move, and its page from the opening book appears here.')]);
      return;
    }
    const asking = this.asking = new AbortController();
    this.page.setAttribute('aria-busy', 'true');
    this.timer = window.setTimeout(async () => {
      try {
        const page = await this.wiki.read(moves, asking.signal);
        if (!asking.signal.aborted) this.showPage(page ? this.write(page, moves) : [element('p', 'The book has no page for these moves.')]);
      } catch {
        if (asking.signal.aborted) return;
        this.retry = () => this.askWiki(moves);
        const again = element('button', 'Try again', 'more');
        again.type = 'button';
        again.addEventListener('click', () => this.retry());
        this.showPage([element('p', 'The opening book could not be reached. It needs the internet, and it can be busy. Pages you have read before still open.'), again]);
      }
    }, WIKI_DELAY);
  }

  private showPage(content: Node[]): void {
    this.page.removeAttribute('aria-busy');
    this.page.replaceChildren(element('h2', 'From the opening book'), ...content);
  }

  private write(page: WikiPage, moves: string[]): Node[] {
    const content: Node[] = [];
    if (page.plies < moves.length) {
      const last = `${((page.plies - 1) >> 1) + 1}${page.plies % 2 ? '.' : '...'} ${moves[page.plies - 1]}`;
      content.push(element('p', `The book has no page for the latest moves. This is its page for ${last}.`, 'behind'));
    }
    const text = cleanPage(page.html);
    content.push(...(text.length ? text : [element('p', 'This page has only a table so far.')]));
    const credit = element('p', 'Text from ', 'credit');
    credit.append(
      link('Chess Opening Theory', wikiAddress(page.title)), ' by its authors on Wikibooks, under ',
      link('CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/'), '. Tables and links are left out.',
    );
    content.push(credit);
    return content;
  }
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function link(text: string, href: string): HTMLAnchorElement {
  const a = element('a', text);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

const BLOCKS = new Set(['P', 'UL', 'OL', 'LI', 'DL', 'DT', 'DD', 'BLOCKQUOTE']);
const INLINE = new Set(['B', 'STRONG', 'I', 'EM', 'SUB', 'SUP', 'BR']);
/** Left out with everything in them. */
const DROPPED = new Set(['TABLE', 'STYLE', 'SCRIPT', 'FIGURE', 'IMG', 'TEMPLATE', 'NOSCRIPT', 'IFRAME', 'OBJECT', 'SVG', 'MATH']);
/** Sections that are tables, links or notes for the book's own authors. */
const SKIPPED = /^(theory tables?|statistics|all possible .*|external links|references|notes|see also|contributing.*)$/i;

/** Copies the text of a page with a few plain tags and no attributes, so nothing in it can run. */
function cleanPage(html: string): HTMLElement[] {
  const source = new DOMParser().parseFromString(html, 'text/html').body;
  const blocks: HTMLElement[] = [];
  let skipping = 0;
  for (const child of source.children) {
    const level = Number(child.tagName.match(/^H([1-6])$/)?.[1] ?? 0);
    if (level) {
      const title = child.textContent!.trim();
      if (skipping && level > skipping) continue;
      skipping = SKIPPED.test(title) ? level : 0;
      // The first heading repeats the moves.
      if (!skipping && level > 1 && title) blocks.push(element('h3', title));
      continue;
    }
    if (skipping || !BLOCKS.has(child.tagName)) continue;
    const copy = copyOf(child) as HTMLElement;
    const text = copy.textContent!.trim();
    if (text && !text.startsWith('When contributing to this Wikibook')) blocks.push(copy);
  }
  // A heading with nothing below it says nothing.
  return blocks.filter((el, i) => el.tagName !== 'H3' || (blocks[i + 1] && blocks[i + 1].tagName !== 'H3'));
}

function copyOf(node: Node): Node {
  if (!(node instanceof Element)) return document.createTextNode(node.nodeType === Node.TEXT_NODE ? node.textContent! : '');
  if (DROPPED.has(node.tagName.toUpperCase())) return document.createTextNode('');
  const kept = BLOCKS.has(node.tagName) || INLINE.has(node.tagName);
  const copy = kept ? document.createElement(node.tagName) : document.createDocumentFragment();
  copy.append(...[...node.childNodes].map(copyOf));
  return copy;
}
