import { describe, expect, it } from 'vitest';
import { Game } from '../src/engine/game';
import { WHITE } from '../src/engine/position';
import { notation } from '../src/engine/notation';
import { Book } from '../src/learn/book';
import { narrate, openingOf } from '../src/learn/narrator';
import openings from '../src/learn/openings.txt?raw';
import { Wiki, wikiAddress, wikiTitles } from '../src/learn/wiki';

const book = new Book(openings);

function play(text: string): Game {
  const game = new Game();
  for (const san of text.split(' ').filter(Boolean)) {
    game.play(game.legal.find((m) => {
      game.position.make(m);
      const same = notation(m, game.legal, game.position) === san;
      game.position.unmake(m);
      return same;
    })!);
  }
  return game;
}
const why = (text: string) => narrate(play(text), book, null).said!.at(-1)!.why;

describe('naming the opening', () => {
  it('follows the game from name to name', () => {
    expect(narrate(play('e4'), book, null).title).toBe("King's Pawn Game");
    expect(narrate(play('e4 c5'), book, null).title).toBe('Sicilian Defense');
    expect(narrate(play('e4 e5 Nf3 Nc6 Bc4'), book, null).title).toBe('Italian Game');
  });

  it('announces a name only when it is new', () => {
    expect(narrate(play('e4 e5 Nf3'), book, null).note).toContain("King's Knight Opening");
    expect(narrate(play('e4 e5 Nf3 Nc6'), book, null).note).toBe('');
  });

  it('says when the game leaves the known openings, once', () => {
    expect(narrate(play('e4 c5 Ke2 h5'), book, null).title).toBe('Sicilian Defense');
    const { knownTo } = openingOf(play('e4 c5 Ke2 h5 Ke1 h4').moves, book);
    const line = 'e4 c5 Ke2 h5 Ke1 h4'.split(' ');
    expect(narrate(play(line.slice(0, knownTo + 1).join(' ')), book, null).note).toContain('out of book');
    expect(narrate(play(line.slice(0, knownTo + 2).join(' ')), book, null).note).not.toContain('out of book');
  });

  it("tells the person's move and the reply against the computer", () => {
    const { said } = narrate(play('e4 e5'), book, WHITE);
    expect(said!.map(({ move }) => move)).toEqual(['Pawn to e4', 'Pawn to e5']);
  });
});

describe('telling what a move does', () => {
  it.each([
    ['e4', 'space in the center'],
    ['e4 e5 Nf3', 'into play'],
    ['e4 d5 exd5', 'Black can take back'],
    ['f3 e5 g4 Qh4#', 'Checkmate'],
    ['e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', 'tucks the king away'],
    ['e4 e5 Ke2', 'no longer castle'],
    ['e4 e5 Qh5', 'queen comes out early'],
    ['e4 e6 d4 d5 Nc3 Bb4', 'A pin'],
  ])('%s', (moves, text) => expect(why(moves)).toContain(text));
});

describe('the opening book on Wikibooks', () => {
  it('knows the names of the pages', () => {
    expect(wikiTitles(['e4', 'e5', 'Bb5+'])).toEqual([
      'Chess Opening Theory/1. e4', 'Chess Opening Theory/1. e4/1...e5', 'Chess Opening Theory/1. e4/1...e5/2. Bb5',
    ]);
    expect(wikiAddress('Chess Opening Theory/1. e4/1...e5')).toBe('https://en.wikibooks.org/wiki/Chess_Opening_Theory/1._e4/1...e5');
  });

  /** Answers like the site, with pages for these names only. */
  function site(pages: Record<string, string>) {
    const asked: string[] = [];
    const get = (async (address: string) => {
      const params = new URL(address).searchParams;
      asked.push(params.get('titles')!);
      return Response.json({ query: { pages: params.get('titles')!.split('|').map((title) => (
        title in pages ? { title, ...(params.has('prop') && { extract: pages[title] }) } : { title, missing: true })) } });
    }) as typeof fetch;
    return { asked, wiki: new Wiki(get) };
  }
  const [first, second] = wikiTitles(['e4', 'e5']);

  it('falls back to the last page there is, and asks for nothing twice', async () => {
    const { asked, wiki } = site({ [first]: 'One', [second]: 'Two' });
    expect(await wiki.read(['e4', 'e5'])).toEqual({ title: second, html: 'Two', plies: 2 });
    expect(await wiki.read(['e4', 'e5', 'a3'])).toEqual({ title: second, html: 'Two', plies: 2 });
    const count = asked.length;
    expect((await wiki.read(['e4', 'e5', 'a3', 'a6']))?.plies).toBe(2);
    expect(asked).toHaveLength(count);
    // Going back finds the earlier page.
    expect((await wiki.read(['e4']))?.html).toBe('One');
  });

  it('gives nothing for moves without a page, and fails when there is no internet', async () => {
    expect(await site({}).wiki.read(['a4'])).toBeNull();
    await expect(new Wiki(async () => { throw new TypeError('offline'); }).read(['e4'])).rejects.toThrow('offline');
  });
});
