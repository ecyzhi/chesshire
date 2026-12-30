# Chesshire

A chess game for the browser, designed for phones first. Play standard chess against the computer at three levels, or against a friend on the same screen. You can undo moves, and the browser saves the game you are in.

After the first visit it also opens and plays with no internet, and it can be added to a phone's home screen.

**Learn with the Cat** teaches the three parts of a game with normal chess rules:

- **Opening:** ten openings, move by move, with the reason for each move. The Cat can also stray from the lesson, name the opening you are now in, and suggest what to do.
- **Middle:** a game that starts after an opening. The Cat names forks, pins, skewers, discovered attacks and back-rank mates as they appear.
- **Endgame:** five known endings to practise from a set position.

**Explore openings** is a free board where you move both sides. After each move the name of the opening shows above the board. Below it are what the move does, what the opening is about and the known next moves. The same guide follows standard games, where a switch turns it off, and the opening and middle lessons.

## Develop

Needs Node 22 or later.

```sh
npm install
npm run dev     # play it locally
npm test        # chess rules
npm run build   # type check and build into dist/
```

- `src/engine` has the chess rules. It does not touch the page, so it can also run in a web worker.
- `src/ai` has the computer player. It runs in a web worker, and its levels are set in `search.ts`.
- `src/learn` has the learning mode. The lessons are in `lessons.ts`, and `coach.ts` decides what the Cat says. `openings.txt` comes from the [Lichess opening list](https://github.com/lichess-org/chess-openings) (CC0); `scripts/build-openings.mjs` makes it again.
- `src/learn/narrator.ts` names the opening of any game, `src/learn/about.ts` has the explanations, and `src/ui/guide.ts` shows both.
- `src/offline/sw.js` keeps every file of the site on the device. `scripts/offline.mjs` lists the files when the site is built, so `npm run dev` has no offline copy. After a new version is published, the next visit downloads it and the visit after that shows it.
- `src/ui` has the board and the other parts of the page.
- `src/ui/art` has the artwork, cut from the Chesshire UI kit picture: the pieces, the logo, the cats, and the frames of the board, cards, panels and buttons. The frames have no text in them, and `style.css` stretches their middles with `border-image`.

Pull requests are tested by `.github/workflows/test.yml`. Every push to `main` is tested and then published to GitHub Pages by `publish.yml`. In the repository's Pages settings, **Source** must be **GitHub Actions**.
