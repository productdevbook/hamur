# apps/web

Hamur's documentation, built as a Hamur app on the html library (`@hamur/adapter-html`).

The sponsor data, `lib/sponsors-data.ts` with the avatars in `public/sponsors/`, is written by `bun run sponsors` (`scripts/sponsors.ts`, through `gh`). `lib/roadmap-data.ts` is generated from the maintainers' private plan and arrives through a pull request. Do not edit either by hand.

- `content/**/*.md` are the pages. The file name without its number prefix is the URL: `03-routing.md` is `/routing`, `14-api-reference/app.md` is `/api-reference/app`.
- `@include samples/<file>` on a line of its own puts that sample into the page as a code block. Every sample is a real file in `samples/`; `bun run check` at the repository root type-checks the TypeScript ones. `@include examples/<file>` includes a file of an app in `examples/`, for a sample that needs a library only that app installs.
- `content/12.8-scripts/` and `samples/scripts/registry/` hold one page and one sample for each built-in script of `@hamur/scripts`. `bun scripts/registry-pages.ts` at the repository root writes them from the entries and the examples in that file; do not edit them by hand. `scripts/registry-pages.test.ts` fails when one is missing or out of date.
- `content.config.ts` defines the `docs` collection of `@hamur/content`; `build/docs-loader.ts` is its loader: it reads `content/`, expands `@include` and turns the number prefixes of the file names into the order of the collection.
- `/errors/<code>` is a page for every row of the tables in `packages/hamur/src/shared/diagnostics/` and `packages/<dir>/src/diagnostics.ts`: `build/error-pages.ts` writes it from the row's title, messages, cause and fix, and the docs loader adds it to the collection. `content/errors/<code>.md`, which has no heading of its own, replaces the body under the generated heading for a code whose page carries more, such as a sample.
- `lib/nav-groups.ts` is the menu: its sections, groups and pages, which are also the sections of `llms.txt`. A new page in `content/` goes into one group there; `docs.test.ts` fails when a page is missing or listed twice.
- `app/pages/[...slug].ts` renders a doc page with `useContentPage` and `ContentRenderer`; `app/components/content/ProsePre.ts` and `ProseTable.ts` write its code blocks and tables. `app/layouts/default.ts` builds the menu from `lib/nav-groups.ts`. Every page is an island page, and its one island, `app/islands/Search.ts`, runs the search box, loading `app/utils/search-source.ts` and its `@hamur/content` imports on the first open.
- The rest of the browser code is page scripts (`?script`) in `app/components/`, each named in the head where its markup is rendered: `theme-toggle.ts`, `nav-dialog.ts` and `toc.ts` by `app/layouts/default.ts`, `copy-code.ts` by `ProsePre.ts`, `module-filter.ts` by `app/pages/[...slug].ts` on `/module-list`. The stored theme is set before the first paint by the head script of `hamur.config.ts` (`lib/theme.ts`).
- `app/pages/index.ts` is the home page; it calls `getHome` of `server/home.ts` with `useAsyncData`, and the handler takes the code sample from the Getting started page. `app/pages/roadmap.ts` renders `lib/roadmap-data.ts`.
- `paths.test.ts` runs `hamur generate` and compares the routes it writes with `test/paths.txt`; a page added or removed is a line there.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # static site into .output/public/ (hamur generate)
bun run preview  # serves .output/public/ on http://localhost:3000
```

Add `--port <n>` to `dev` or `preview` for another port.
