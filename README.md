# Chesshire

A chess game for the browser, designed for phones first. Two people can play standard chess on one screen. An AI opponent and a mode with its own twist are planned.

## Develop

Needs Node 22 or later.

```sh
npm install
npm run dev     # play it locally
npm test        # chess rules
npm run build   # type check and build into dist/
```

- `src/engine` has the chess rules. It does not touch the page, so it can also run in a web worker.
- `src/ui` has the board and the piece artwork.

Every push to `main` is tested and then published to GitHub Pages by `.github/workflows/site.yml`. In the repository's Pages settings, **Source** must be **GitHub Actions**.
