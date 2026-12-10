# @hamur/ui-site

The documentation site (design: `docs/design/07-docs-site.md`). Private; never published.

React 19 with React Router 8 in framework mode, on Vite 8. Every route is prerendered to static
HTML; navigation after the first page is client side. The site's own UI is built with
`@hamur/ui-react` (07 · Stack, "Dogfood"). Live examples come from `apps/ui-showcase`:
React renders them directly, Vue, Svelte, Angular and Solid mount as islands with the showcase's own
mount code.

```sh
bun run dev        # http://localhost:5210
bun run build      # build/client: index.html per route, plus its .data; 404.html
bun run preview    # serves build/client on http://127.0.0.1:5200 (no /api)
bun run typecheck  # react-router typegen && tsc
bun run db:local   # applies the showcase's D1 migrations to the local database
bun run serve      # wrangler dev --local on 8788: build/client and the worker's /api
```

## Deploy

The site is served on `hamur.dev`, in place of the showcase (owner, 2026-11-04);
`ui.productdevbook.com` stays a custom domain so old links keep working. `wrangler.jsonc` is the
showcase's deploy with the docs site's assets: the same worker name and D1 database, and the
showcase's own worker (`../ui-showcase/worker/index.ts`) and migrations, unchanged. The worker answers only `/api/*`; every other path is a file of `build/client`, served without a
trailing slash (`/docs/dialog` is `docs/dialog/index.html`), and a path with no file gets
`404.html` (a copy of the SPA fallback, made by `bun run build`) with status 404, whose router
shows the not-found page.

```sh
bun run deploy     # bun run build && wrangler deploy (needs `wrangler login`)
```

The admin endpoints are the worker's, as before: `ADMIN_TOKEN` is a secret of the worker
(`wrangler secret put ADMIN_TOKEN`, unchanged by a deploy), and
`curl -H "Authorization: Bearer $ADMIN_TOKEN" https://hamur.dev/api/admin/applications`
downloads the applications as CSV; `POST /api/admin/names/<name>/hide` hides a name.

Check the built site (from the repository root, with `preview` running):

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
sideways scroll, the navigation dialog under 820px). It also checks `/` every run (its sections,
the preview's four examples in each framework, the theme toggle across navigation to
`/docs/dialog` and back, its component links, the adapters' tests against `scripts/ui/reports/`); Apply at
1440 and 390 in both themes; `/components`, `/privacy`, the not-found page and the old address
forms; `/brand` at 1440, 1024 and 390 in both themes, the kit's files, and the logo's context menu
(`--only brand` runs these and no component page). With `bun run serve` and `--url http://localhost:8788` it also applies end to end against
the local database. `vite preview` may answer only
on `localhost`; pass `--url http://localhost:<port>` then.

Open a page as `/docs/<id>/?framework=vue`. The trailing slash matters on `vite preview`, which
otherwise serves the SPA fallback.

## The /ui section (BN-313)

The styled layer's docs (`docs/design/10-ui.md`, Docs), **open since 2026-11-21**: `/ui`,
`/ui/installation`, `/ui/theming`, `/ui/dark-mode`, `/ui/components` and
`/ui/components/<name>`, and the registry at `/r/<fw>/<name>.json` (with `r/shadcn-svelte/`).

- `bun run dev` always has them; `/r` is built in memory for the dev server's own origin.
- `bun run build` prerenders the pages and writes the registry to `build/client/r/` for
  `UI_ORIGIN` (default `https://hamur.dev`).
- `UI_PREVIEW=0 bun run build` has neither, and no link to them (`app/lib/ui-gate.ts`).

Pages come from `packages/ui/registry.ts` (items whose files exist) and
`packages/ui/docs/<name>.md`. Previews are `app/ui-examples/<fw>/<name>[-<example>].<ext>` and
import `@/components/ui/…` as an app does (`app/lib/ui-vite.ts` resolves it to `packages/ui`).
Their CSS is `app/lib/ui-tailwind.css` (Tailwind CSS, fitted to the site by `ui-vite.ts`: the
theme's tokens become `--ui-*`, and `--chart-N` stays readable in the previews for Chart's
run-time `<style>`). A library a preview imports itself (`@unovis/react` for Chart) is a
devDependency of the site at the item's pinned version; the items' own imports resolve from
`packages/ui`. The framework is remembered in `localStorage` (`ui-framework`).

Docs and UI are two sections of one shell (`app/components/Sections.tsx`): a switch under the
logo (two links, the current one `aria-current`), and each section's own sidebar groups. The URL
decides the section (`/ui/*` is UI). The switch goes to the same component in the other section
where there is one (`styledOf` and `headlessOf` in `app/lib/ui-plan.ts` map names such as
Dropdown Menu and Menu), else to that section's last page in this tab (`sessionStorage`), else its
index, and takes the framework along as `?framework=`. Component pages with a counterpart have a
cross-link under the title. The `/ui` routes share a layout route (`app/routes/ui/layout.tsx`)
whose loader gives the sidebar its items. Without the gate none of this renders.

```sh
bun scripts/ui/docs/ui-check.ts --url http://localhost:<port>        # dev server
bun scripts/ui/docs/ui-check.ts --url http://127.0.0.1:<port> --origin https://hamur.dev
                                                                  # a build on vite preview
../../packages/ui/node_modules/.bin/ngc -p tsconfig.angular.json --noEmit   # Angular previews
```

## Blog

`/blog` and `/blog/<slug>` (07 · Blog). A post is `content/blog/<slug>.md`, and adding the file
is all it takes: the index, its order, the post's page and the prerender list pick it up.

```md
---
title: The post's title
description: One or two sentences: the lede, the index row and the page's description.
date: 2026-11-11
author: who wrote it
tags: architecture, core
---

Markdown: `##` and `###` sections, lists, tables, quotes, images and code fences.
```

`app/lib/blog.server.ts` reads and renders the files in the routes' loaders (its head comment
lists the Markdown it reads); code is highlighted there with `app/lib/highlight.ts`, so the page
gets HTML. A fence's first word is the language (`ts`, `tsx`, `vue`, `svelte`, `css`; anything
else shows as plain text) and the rest of the line is the label in its bar
(` ```ts core/store.ts `). The sitemap does not list the blog yet (`scripts/ui/docs/sitemap.ts`).

## Pages

`app/lib/pages.ts` lists them: every component of `scripts/ui/reports/docs/index.json` but the showcase's
`lockedComponents` (under "Coming"). A component is its data file, its content file and its
examples; one without an example (the providers) shows usage code generated from its data. A
showcase entry that is not a component of its own (Filterable Menu) is a live example on the page
of the component whose parts it uses, and its address redirects there. After a page is added or
removed, regenerate the sitemap:

```sh
bun scripts/ui/docs/sitemap.ts          # writes public/sitemap.xml
bun scripts/ui/docs/sitemap.ts --check  # exits 1 when it is stale
```

Every part tag of an example carries `play('<Part>')` (`apps/ui-showcase/src/examples/play.ts`);
a part's own handler goes in the mark, `{...play('Root', { onCheckedChange: setAccepted })}`.

## Layout

Every route renders inside `app/components/DocsLayout.tsx`, the shell of the Home and Main3
boards of 2026-11-05: a 1440px frame with the sidebar (Overview, Handbook and Components; 260px),
the page and the right rail (the framework menu, GitHub, the theme toggle, "On this page", the
page's links and the sponsors; 340px). Under 1100px the rail's controls move to a top bar; under
820px the sidebar opens from the top bar as a Dialog. The page ends with the footer (Privacy, Brand, Fonts). A right click on the logo opens a
ContextMenu: copy the logo as SVG or PNG or the mark as SVG, in the theme's colors, or open
`/brand`. The theme is remembered per browser
(`localStorage` `docs-theme`, set on `<html>` as `data-theme` before the first paint); the
framework is the URL's `?framework=` (`useFrameworkParam` in `app/components/links.ts`, which also keeps the site's own links in the app).

- `app/shell.css`: the tokens (light and dark), Inter and Paper Mono, the shell (`ds-`), the
  search's popup, and the examples' `--demo-*` tokens mapped to the theme's, on `<html>`, so every
  route's examples and their popups use the site's fonts and colors.
- `app/components/Search.tsx`: the search (⌘K or Ctrl+K), a Combobox with its input inside the
  popup: the pages by showcase group in the boards' order (`groups` in `app/lib/pages.ts`), "new"
  on `newComponents`, ✓ on the current one; ↑ ↓, Enter and Esc are the Combobox's.
- `app/routes/home.tsx` and `app/lib/home.css`: `/` (Home board): the hero with the install line,
  the preview (the registered Switch, Slider, Tabs and Dialog examples in the chosen framework),
  the adapters with their tests from `scripts/ui/reports/docs/history.json`, the components by group and the
  principles.
- `app/routes/components.tsx`, `privacy.tsx`, `not-found.tsx` and `app/lib/info-pages.css`
  (`ip-`): `/components` (a card per page with its parts, a filter, "Coming"), `/privacy`, and
  any other address (Did you mean, by edit distance over `pages.ts`). The root's error boundary
  (`app/root.tsx`) shows the not-found page for a 404 and "Something went wrong" with a reload
  button for any other error.
- `app/routes/brand.tsx` (`ip-`), `app/lib/brand.ts` and `app/lib/wordmark.generated.ts`:
  `/brand`, the logo and the mark for dark and light backgrounds, the clear space and smallest
  sizes, the colors, the type, the project's images and their use. `brand.ts` is the logo's one
  source: the context menu, the page and the files draw from it. `scripts/og/brand.ts` writes
  `hamur-{logo,mark}-{dark,light}.{svg,png}` to `build/client/brand/` at build time, next to the
  page's prerendered `index.html`. The wordmark is outline paths from Paper Mono 500, made by
  Takumi (`bun scripts/og/wordmark.ts` writes them again).
- `app/routes/apply.tsx`, `app/components/EarlyAccess.tsx` and `app/lib/takepart.css` (`tp-`):
  Apply, a page of its own. Ported from the showcase's `src/pages/apply.ts`: the same
  `/api/applications` call, checks, messages and `track()` event, without the name idea.
  The worker's names API is unchanged; the site no longer links to it.
- `app/routes/compare.tsx` and `app/lib/compare-page.css` (`cx-`): `/compare/:component`, the
  component live in all five frameworks, each island with a controlled `open`
  (`app/lib/compare.ts`), with Sync, the events in each framework's syntax, the rendered popup,
  the example side by side, the measurements per framework from `scripts/ui/reports/` and the Root's names
  per framework; for the components with a popup (`app/lib/comparable.ts`).
  `/compare?component=<id>` opens it.
- `app/lib/play.ts`: each framework's examples get their own `play` set (resolved in
  `vite.config.ts`), so Compare controls five examples at once.
- `app/routes/docs.tsx`: `/docs/:component`. Its loader runs at build time and returns only what
  the page shows (`app/lib/model.ts`), or the page a moved example redirects to. Built to the
  docs redesign board `Main3.dc.html` (BN-334): the eyebrow (group · framework), the title with
  its actions (`app/components/PageActions.tsx`, on `/ui/components/<name>` too: Copy page as
  Markdown, a menu with View as Markdown and Open on GitHub, previous and next), the Intro's
  first sentence and Compare; the preview
  (`app/components/LivePreview.tsx`: our Tabs for the five frameworks over the stage with the
  registered example, "Rendered by <Framework> <version> · mounted in N ms" measured in the
  reader's browser, the Root's state from the play marks, the code bar with the example's file and
  its `## Animation` sheet); the status card (`StatusCard.tsx`, `scripts/ui/reports/` only, Compare
  frameworks and Recent commits as our Collapsible); Installation; Anatomy (`app/lib/live.ts`);
  Examples (each row of `## Examples` but `hero`: its live demo mounted once near the window, the
  open state read from its triggers, the code clamped to 148px); the API reference
  (`ApiTables.tsx`: a block per part, Prop, Type, Default in the framework's names, data
  attributes, CSS variables, the shared props once); Keyboard and accessibility; previous and
  next. No transform: popups portal into the document. Styles: `app/lib/component-page.css`
  (`cp-`).
- `app/routes/docs-index.tsx`: `/docs?component=<id>`, the showcase's address form; `/` moves
  `/?component=<id>` there, and `/compare?component=<id>` opens the Compare page or, for a
  component without one, its docs page.
- Analytics: Yuva, loaded on `hamur.dev` and `ui.productdevbook.com` only (`app/root.tsx`);
  events as the showcase sent them: `apply`, `framework_switch`, `code_copy`, `compare_component`,
  `compare_sync`.
- `app/lib/`: data loaders, section builders, metrics and the Markdown export.

Every CSS class of `app/` is named by its code: `bun scripts/ui/docs/unused-css.ts` lists those that
are not (and exits 1 when there is one).

Data comes only from `scripts/ui/reports/` and the content files in `apps/ui-showcase/src/content`. A value
nobody measured reads "Not measured yet".
