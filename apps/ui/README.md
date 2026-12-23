# @hamur/ui-site

The documentation site. Private; never published.

A Hamur app: framework `react`, preset `cloudflare`. The site's own UI is built with
`@hamur/ui-react`. The examples are the layer `../ui-examples` (`extends`): React examples render as
components of the page, the Vue, Svelte, Solid, Angular and web ones as islands
(`experimental.islandLibraries`). `MOVING.md` says how the site moved from React Router and Vite.

```sh
bun run dev        # hamur dev
bun run build      # .output: the worker, the prerendered pages and the assets
bun run typecheck  # hamur typecheck
bun run db:local   # applies the D1 migrations of ../ui-examples to the local database
bunx wrangler dev --config .output/wrangler.json   # the built site and its /api on workerd
```

## Deploy

The site is served on `hamur.dev`; `ui.productdevbook.com` stays a custom domain so old links keep
working. `wrangler.jsonc` keeps the worker's name, its routes and the D1 binding `DB`; the preset
writes `main` and `assets` into `.output/wrangler.json`. The API is the layer's `server/` (exported
by `server/index.ts`), the MCP server is `server/mcp.ts` at `/api/mcp`.

```sh
bun run deploy     # bun run build && wrangler deploy --config .output/wrangler.json
```

`ADMIN_TOKEN` is a secret of the worker (`wrangler secret put ADMIN_TOKEN`, unchanged by a deploy), and
`curl -H "Authorization: Bearer $ADMIN_TOKEN" https://hamur.dev/api/admin/applications`
downloads the applications as CSV; `POST /api/admin/names/<name>/hide` hides a name.

Check the site (from the repository root; without `--url` the check builds it with
`hamur build --preset bun` and serves it with `hamur preview`):

```sh
bun scripts/ui/showcase-check.ts --docs --only dialog [--shots <dir>]
bun scripts/ui/showcase-check.ts --docs --compare --only dialog [--shots <dir>]
bun scripts/ui/showcase-check.ts --docs --popups [--only select] [--browser chromium|webkit|all]
```

`--popups` opens every popup demo in the component page's preview (13 components, five
frameworks) as a reader would, and checks each popup is in the viewport and next to its trigger;
every `--docs` run does this in Chromium for the components it checks.

`--docs` checks the shell on every page it opens (the sidebar, rail and top bar for the width, the
theme on `html[data-theme]`, the search and the framework menu, the footer's Privacy link, no
sideways scroll, the navigation dialog under 1121px). It also checks `/` and its other languages every run (the blocks
in order, the language, the switch between the languages,
the theme across navigation to `/docs/dialog` and back, the prompt and its copy button); Apply at
1440 and 390 in both themes; `/components`, `/privacy`, the not-found page and the old address
forms; `/brand` at 1440, 1024 and 390 in both themes, the kit's files, and the logo's context menu
(`--only brand` runs these and no component page).

## The /ui section

The styled layer's docs, **open since 2026-11-21**: `/ui`,
`/ui/installation`, `/ui/theming`, `/ui/dark-mode`, `/ui/components` and
`/ui/components/<name>`, and the registry at `/r/<fw>/<name>.json` (with `r/shadcn-svelte/`).

- `bun run dev` always has them; `/r` is built in memory for the dev server's own origin.
- `bun run build` prerenders the pages and writes the registry to `/r/` of the assets for
  `UI_ORIGIN` (default `https://hamur.dev`).
- `UI_PREVIEW=0 bun run build` has neither, and no link to them (`app/lib/ui-gate.ts`).

Pages come from `packages/ui/registry.ts` (items whose files exist) and
`packages/ui/docs/<name>.md`. Previews are `app/ui-previews/<name>[-<example>].tsx` in React and the islands
`app/islands/<fw>/Ui<Name>[<Example>].<ext>` in the others, and import the styled layer as an app does.
Their CSS is `app/lib/ui-tailwind.css` (Tailwind CSS, fitted to the site by `ui-vite.ts`: the
theme's tokens become `--ui-*`, and `--chart-N` stays readable in the previews for Chart's
run-time `<style>`). A library a preview imports itself (`@unovis/react` for Chart) is a
devDependency of the site at the item's pinned version; the items' own imports resolve from
`packages/ui`. The framework is remembered in `localStorage` (`ui-framework`).

The styled layer has its own sidebar and wall in the one shell. Component pages with a counterpart
(`styledOf` and `headlessOf` in `app/lib/ui-plan.ts` map names such as Dropdown Menu and Menu) link
to each other, and the header's Components and Styled go to it, with the framework along as
`?framework=`. The `/ui` pages share a parent page (`app/pages/ui.tsx`) whose read gives the sidebar
its items. Without the gate none of this renders.

Every part tag of an example carries `play('<Part>')` (`apps/ui-examples/app/play.ts`);
a part's own handler goes in the mark, `{...play('Root', { onCheckedChange: setAccepted })}`.

## Layout

Every page but `/ui/create` renders inside `app/components/Shell.tsx`: the header (the logo, UI or
Server, the navigation, the search, the framework, the language, the theme, GitHub and Discord), the
area's sidebar, the page and the footer. A page's head is a `Wall` in its area's color; `Article` is
its column of prose with the rail (On this page, the page's links, the sponsors). Under 1121px the
sidebar opens from the header as a Dialog. A right click on the logo opens a ContextMenu: copy the
logo as SVG or PNG or the mark as SVG, in the theme's colors, or open `/brand`. The theme is
remembered per browser (`localStorage` `docs-theme`, set on `<html>` as `data-theme` before the first
paint); the framework is the URL's `?framework=` (`useFrameworkParam` in `app/components/links.ts`,
which also keeps the site's own links in the app).

- `app/tokens.css`: the colors in both themes, the type, the measures, the examples' `--demo-*` tokens
  mapped to them, and the resets, in a layer under the styled layer's. `app/shell.css` (`ds-`) is the
  shell, `app/ui.css` (`u-`) the parts every page uses (`app/components/parts.tsx`, `Cap.tsx`).
- `app/lib/nav.ts`: the areas, their walls and the site's own links, once.
- `app/lib/keys.ts`: the drawn keys under a live example. They come from the `## Keyboard` table of the
  component's content file; the ones the focused part answers are lit, and a press of one is a real
  key event in the example.
- `app/components/Search.tsx`: the search (⌘K or Ctrl+K), a Combobox with its input inside the
  popup: the pages by showcase group in the boards' order (`groups` in `app/lib/pages.ts`), "new"
  on `newComponents`, ✓ on the current one; ↑ ↓, Enter and Esc are the Combobox's.
- `app/components/Frame.tsx` (the bar, the phone menu, the footer), `SearchButton.tsx`, `PickSheet.tsx` and
  `app/lib/key-names.ts`: the parts of the shell that hold none of this site's data. `apps/migrate`
  imports them, `Cap.tsx`, `parts.tsx` and the CSS.
- `app/components/MoveApp.tsx`, `MoveCase.tsx` and `app/lib/move-app.css` (`ma-`): the caps and the prompt that move an
  app to Hamur Server; the table and the prompt are `apps/migrate/data`'s.
- `app/home/`: `/`, `/changelog`, `/benchmarks` and `/blog`, each in ten languages (`lang.ts`;
  `app/pages/[lang]/` has the other nine; `server/home.ts` reads their data). `copy.<language>.ts` has the
  words, `chrome.ts` types the header's and footer's. `Home.tsx` is the home page and its blocks:
  `Hero.tsx` (a live part over a whole keyboard, `board.ts`), `Lanes.tsx`, `Caps.tsx`, `Finder.tsx`,
  `Dressed.tsx`, `Fresh.tsx` and `Server.tsx`. Styles: `app/lib/home-page.css` (`hm-`), `changelog.css` (`cl-`),
  `benchmarks.css` (`bm-`) and `blog.css` (`bl-`). Posts and release notes are in English in every language.
- `scripts/og/`: the share cards, drawn by Takumi when the build has prerendered the pages (`module.ts`), so
  they never enter git. `cards.ts` draws the area's wall, the page's title in Onest and a case of keys: the
  home page's keyboard per language, the keys a component answers (the frameworks for one that answers
  none), a post's tags, the changelog, the benchmarks, and the key taken apart for `/ui`.
  `bun scripts/og/build.ts --out <dir> [id ...]` writes them to look at. Onest has no Korean, Japanese or
  Chinese: after `hero.title` of one of those changes, `bun scripts/ui/docs/display-fonts.ts` (from the
  repository root) cuts `app/assets/display-<language>.woff2` again.
- `app/pages/components.tsx`, `privacy.tsx`, `_not-found.tsx`: `/components` (a row per page with its parts, a filter by name, letter and group, a live example beside it, "Coming"; `components-page.css`), `/privacy`, and
  any other address (Did you mean, by edit distance over `pages.ts`). The error page
  (`app/error.tsx`) shows "Something went wrong" with a reload
  button for any other error.
- `app/pages/brand.tsx` (`ip-`), `app/lib/brand.ts` and `app/lib/wordmark.generated.ts`:
  `/brand`, the logo and the mark for dark, light and yellow backgrounds, the clear space and smallest
  sizes, the colors, the type, the project's images and their use. `brand.ts` is the logo's one
  source: the context menu, the page and the files draw from it. `scripts/og/brand.ts` writes
  `hamur-{logo,mark}-{dark,light,yellow}.{svg,png}` to `/brand/` when the build has prerendered the pages
  (`scripts/og/module.ts`), and `bun scripts/og/icons.ts` writes the icons of `public/` and the
  favicon of `apps/web` again after the mark changes. The wordmark is outline paths from Paper Mono 500, made by
  Takumi (`bun scripts/og/wordmark.ts` writes them again).
- `app/pages/apply.tsx`, `app/components/EarlyAccess.tsx` and `app/lib/takepart.css` (`tp-`):
  Apply, a page of its own. Ported from the showcase's `src/pages/apply.ts`: the same
  `/api/applications` call, checks, messages and `track()` event, without the name idea.
  The worker's names API is unchanged; the site no longer links to it.
- `app/pages/compare/[component].tsx` and `app/lib/compare-page.css` (`cx-`): `/compare/:component`, the
  component live in all five frameworks, each island with a controlled `open`
  (`app/lib/compare.ts`), with Sync, the events in each framework's syntax, the rendered popup,
  the example side by side, the measurements per framework from `scripts/ui/reports/` and the Root's names
  per framework; for the components with a popup (`app/lib/comparable.ts`).
  `/compare?component=<id>` opens it.
- `../ui-examples/app/play.ts`: the page sets each library's play props with `setPlay`, so Compare
  controls five examples at once (`MOVING.md`, "The per-library `play`").
- `app/pages/docs/[component].tsx`: `/docs/:component`. Its read (`getDocsPage` of
  `server/docs.ts`) runs at build time and returns only what the page shows (`app/lib/model.ts`), or the page a moved example redirects to. The
  same order for every component: on the wall the group and the framework, the title with its actions
  (`app/components/PageActions.tsx`, on `/ui/components/<name>` too: Copy page as Markdown, a menu with View as
  Markdown and Open on GitHub, previous and next), the live example
  (`app/components/LivePreview.tsx`: "<Framework> <version> renders this · mounted in N ms" measured in the
  reader's browser, the Root's state from the play marks) and its keys (`Keyboard.tsx`); then its code
  under our Tabs for the frameworks; the status card (`StatusCard.tsx`, `scripts/ui/reports/` only);
  Installation; Anatomy (`app/lib/live.ts`); Examples (each row of `## Examples` but `hero`: its live demo mounted
  once near the window, the code clamped to 148px); the API reference (`ApiTables.tsx`: a block per part,
  Prop, Type, Default in the framework's names, data attributes, CSS variables, the shared props once);
  Keyboard and accessibility; previous and next. No transform: popups portal into the document. Styles: `app/lib/component-page.css`
  (`cp-`).
- `app/pages/docs/index.tsx`, `integrations/`, `mcp.tsx` and `app/lib/docs-pages.css` (`dp-`): the docs
  start, the integrations (listed once in `app/lib/integration-pages.ts`; what each app needs is read by
  `server/integrations.ts`) and the MCP page, which asks `/api/mcp` itself.
- `/docs?component=<id>`, the showcase's address form, moves to the component; `/` moves
  `/?component=<id>` there, and `/compare?component=<id>` opens the Compare page or, for a
  component without one, its docs page.
- Analytics: Yuva, loaded on `hamur.dev` and `ui.productdevbook.com` only (`hamur.config.ts`);
  events as the showcase sent them: `apply`, `framework_switch`, `code_copy`, `compare_component`,
  `compare_sync`.
- `app/lib/`: data loaders, section builders, metrics and the Markdown export.

Every CSS class of `app/` is named by its code: `bun scripts/ui/docs/unused-css.ts` lists those that
are not (and exits 1 when there is one).

Data comes only from `scripts/ui/reports/` and the content files in `apps/ui-showcase/src/content`. A value
nobody measured reads "Not measured yet"; Memory and Speed are left out of the status card and the
Compare frameworks table for a component no framework measures. `scripts/ui/reports/docs/history.json` is not
committed: the build writes it (`scripts/ui/docs/history.ts`, the `docs-history` plugin of `hamur.config.ts`).
