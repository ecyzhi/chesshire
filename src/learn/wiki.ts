/**
 * The "Chess Opening Theory" book on Wikibooks, which has a page for each sequence of
 * moves. Its text is CC BY-SA 4.0, so whoever shows it must credit it and link to it.
 */
const SITE = 'https://en.wikibooks.org';
const BOOK = 'Chess Opening Theory';
/** The site refuses longer page names. */
const LONGEST = 255;
/** Pages that were read stay on the device, for later with no internet. The name must not start like the game's own store. */
const STORE = 'wikibooks-chess';
/** The site allows each visitor a limited number of requests, so a page is not asked for again before this. */
const FRESH = 30 * 24 * 60 * 60 * 1000;
const SAVED_AT = 'x-saved-at';

export interface WikiPage {
  title: string;
  /** The page as the site sends it. Not safe to put on the page as it is. */
  html: string;
  /** How many moves the page covers. The game may have gone further. */
  plies: number;
}

/** The names of the pages for a game, one for each move: ".../1. e4", ".../1. e4/1...e5". */
export function wikiTitles(notation: readonly string[]): string[] {
  let title = BOOK;
  const titles = notation.map((move, i) =>
    (title += `/${(i >> 1) + 1}${i % 2 ? '...' : '. '}${move.replace(/[+#!?]/g, '')}`));
  return titles.filter((t) => t.length <= LONGEST);
}

export const wikiAddress = (title: string) =>
  `${SITE}/wiki/${title.replaceAll(' ', '_').split('/').map(encodeURIComponent).join('/')}`;

interface Answer {
  query: {
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
    pages: { title: string; missing?: boolean; invalid?: boolean; extract?: string }[];
  };
}

export class Wiki {
  /** The text of each page that was looked for. It is empty if there is no such page. */
  private known = new Map<string, string>();

  constructor(private get: typeof fetch = (...args) => fetch(...args)) {}

  /** The page for the most moves of this game, or null if there is none. Throws when it cannot be reached. */
  async read(notation: readonly string[], signal?: AbortSignal): Promise<WikiPage | null> {
    const titles = wikiTitles(notation);
    await this.recall(titles, FRESH);
    let failure: unknown;
    try {
      await this.lookUp(titles, signal);
    } catch (error) {
      signal?.throwIfAborted();
      failure = error;
      await this.recall(titles, Infinity);
    }
    for (let i = titles.length - 1; i >= 0; i--) {
      const html = this.known.get(titles[i]);
      if (html) return { title: titles[i], html, plies: i + 1 };
    }
    if (failure) throw failure;
    return null;
  }

  /** Finds out which pages exist, and reads the last of them. */
  private async lookUp(titles: string[], signal?: AbortSignal): Promise<void> {
    // A page is only ever below another one, so nothing follows a page that is missing.
    const gap = titles.findIndex((t) => this.known.get(t) === '');
    const open = titles.slice(0, gap < 0 ? undefined : gap);
    if (!open.length || this.known.has(open.at(-1)!)) return;
    // Usually one move was added to a page that is known, so one question is enough.
    if (open.length === 1 || this.known.has(open.at(-2)!)) {
      await this.fetchPage(open.at(-1)!, signal);
      return;
    }
    // The site takes at most 50 names at once. No opening is that long.
    const asked = open.slice(0, 50);
    const { query } = await this.ask({ titles: asked.join('|') }, signal);
    const real = (title: string) => {
      const plain = query.normalized?.find(({ from }) => from === title)?.to ?? title;
      return query.redirects?.find(({ from }) => from === plain)?.to ?? plain;
    };
    const there = asked.filter((title) => {
      const page = query.pages.find((p) => p.title === real(title));
      return page && !page.missing && !page.invalid;
    });
    const last = there.at(-1);
    for (const title of asked.slice(last ? asked.indexOf(last) + 1 : 0)) this.known.set(title, '');
    if (last && !this.known.has(last)) await this.fetchPage(last, signal);
  }

  private async fetchPage(title: string, signal?: AbortSignal): Promise<void> {
    const { query } = await this.ask({ titles: title, prop: 'extracts' }, signal);
    const html = query.pages[0]?.extract ?? '';
    this.known.set(title, html);
    if (html) await this.keep(title, html);
  }

  private async ask(params: Record<string, string>, signal?: AbortSignal): Promise<Answer> {
    const query = new URLSearchParams({
      action: 'query', format: 'json', formatversion: '2', origin: '*', redirects: '1', ...params,
    });
    const response = await this.get(`${SITE}/w/api.php?${query}`, { signal, credentials: 'omit' });
    if (!response.ok) throw new Error(`Wikibooks answered ${response.status}`);
    const answer = await response.json();
    if (!answer.query?.pages) throw new Error('Wikibooks sent something else');
    return answer;
  }

  private async keep(title: string, html: string): Promise<void> {
    try {
      await (await caches.open(STORE)).put(wikiAddress(title), new Response(html, { headers: { [SAVED_AT]: `${Date.now()}` } }));
    } catch { /* storage may be full or blocked */ }
  }

  /** Takes the pages that are still on the device. */
  private async recall(titles: string[], maxAge: number): Promise<void> {
    try {
      const store = await caches.open(STORE);
      await Promise.all(titles.filter((title) => !this.known.has(title)).map(async (title) => {
        const saved = await store.match(wikiAddress(title));
        if (saved && Date.now() - Number(saved.headers.get(SAVED_AT)) < maxAge) this.known.set(title, await saved.text());
      }));
    } catch { /* nothing was kept */ }
  }
}
