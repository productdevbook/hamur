# apps/web

Hamur's documentation, built as a Hamur app on the html library (`@hamur/adapter-html`).

The sponsor data, `lib/sponsors-data.ts` with the avatars in `public/sponsors/`, is written by `bun run sponsors` (`scripts/sponsors.ts`, through `gh`), and `data/ci-run.json`, the CI run above the footer, by `scripts/ci-run.ts`, once a week in `.github/workflows/ui-status-data.yml`. Do not edit either by hand.

- `content/**/*.md` are the pages. The file name without its number prefix is the URL: `03-routing.md` is `/routing`, `14-api-reference/app.md` is `/api-reference/app`.
- `@include samples/<file>` on a line of its own puts that sample into the page as a code block. Every sample is a real file in `samples/`; `bun run check` at the repository root type-checks the TypeScript ones. `@include examples/<file>` includes a file of an app in `examples/`, for a sample that needs a library only that app installs.
- `content/12.8-scripts/` and `samples/scripts/registry/` hold one page and one sample for each built-in script of `@hamur/scripts`. `bun scripts/registry-pages.ts` at the repository root writes them from the entries and the examples in that file; do not edit them by hand. `scripts/registry-pages.test.ts` fails when one is missing or out of date.
- `content.config.ts` defines the `docs` collection of `@hamur/content`; `build/docs-loader.ts` is its loader: it reads `content/`, expands `@include` and turns the number prefixes of the file names into the order of the collection.
- `/errors/<code>` is a page for every row of the tables in `packages/hamur/src/shared/diagnostics/` and `packages/<dir>/src/diagnostics.ts`: `build/error-pages.ts` writes it from the row's title, messages, cause and fix, and the docs loader adds it to the collection. `content/errors/<code>.md`, which has no heading of its own, replaces the body under the generated heading for a code whose page carries more, such as a sample.
- `lib/nav-groups.ts` is the menu: its sections, groups and pages, which are also the sections of `llms.txt`. A new page in `content/` goes into one group there; `docs.test.ts` fails when a page is missing or listed twice.
- `app/pages/[...slug].ts` renders a doc page. `readArticle` of `lib/article.ts` takes the title and the first lines out of the Markdown, and a file of `lib/pages/` gives the pages that need more than an article their top and their bands: the modules, the presets, the reference, the migration guides, making a module and the errors. `app/pages/docs/index.ts` is the start of the docs, `docs/all.ts` every page of the menu by section, and `_not-found.ts` is also written as `404.html`.
- `/api-reference/<page>/<name>` is a page for each function that `build/function-pages.ts` lists, written from its section of the reference. It is not in the menu.
- `build/page-data.ts` adds to a page what its Markdown does not say: its source file, the area and the neighbours of an error code, the module it documents. The docs loader stores it in the collection. `lib/module-facts.ts` says what each first-party module gives an app, for the top of its page; `lib/module-facts.test.ts` compares it with the source. `build/module-samples.ts` names the samples of that page; the build fails when one is gone.
- `lib/shell.ts` writes the header, the footer, the search box and the menu of a narrow screen, `lib/ci.ts` the CI run above the footer, `lib/page.ts` the wall at the top of a page, its side menu and its table of contents, `lib/parts.ts` what several pages share, `lib/code.ts` a code block, `lib/icons.ts` and `lib/objects.ts` every icon and drawing. `app/components/content/` writes the code blocks, tables and notes of the Markdown.
- `app/styles/tokens.css` holds the colours of both themes and the fonts, `ui.css` what every page shares, `docs.css` the pages of the docs and `home.css` the home page. The first two load on every page, and the not-found page has no others: what `_not-found.ts` imports would load on every page too.
- Every page is an island page. `app/islands/Search.ts` runs the search box and loads `app/utils/search-source.ts` with its `@hamur/content` imports when the box opens; `app/islands/MovePicker.ts` picks a framework on the home page and on `/migration`.
- The rest of the browser code is page scripts (`?script`) in `app/components/`, each named in the head where its markup is rendered: `site.ts` (theme, dialogs, copy buttons, the CI run) by `app/layouts/default.ts`, the others by the page that has their markup. A page script may not import Hamur. The stored theme is set before the first paint by the head script of `hamur.config.ts` (`lib/theme.ts`).
- `app/pages/index.ts` is the home page. Its code, commands, presets, modules and figures come from the samples, the examples, the Deploy and Migration pages and `bench/README.md`: `build/home-source.ts` reads them at build and `getHome` of `server/home.ts` returns them. `lib/changelog.ts` reads `CHANGELOG.md` for `app/pages/changelog/`: the list of releases and a page for each, `/changelog/0-6-0`.
- `paths.test.ts` runs `hamur generate` and compares the routes it writes with `test/paths.txt` and the releases; a page added or removed is a line there.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # static site into .output/public/ (hamur generate)
bun run preview  # serves .output/public/ on http://localhost:3000
```

Add `--port <n>` to `dev` or `preview` for another port.
