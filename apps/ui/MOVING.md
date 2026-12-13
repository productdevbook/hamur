# Moving the site to Hamur

The site (`apps/ui`) and the showcase (`apps/ui-showcase`) move from React Router and Vite to Hamur, one deploy. This file says how
each kind of thing moves, what has moved, and how the rest splits into parts that touch no file in common.

## The shape

- `apps/ui-examples` is a layer both apps extend (`extends: ["../ui-examples"]`). It holds:
  - the examples, one folder per library: `app/islands/<library>/<File>.<ext>`;
  - the web examples, `app/islands/html/<File>.html`, each the file a reader writes (its markup and a module script), and
    `<File>.ts`, the island that renders the markup and runs the script (`app/web-island.ts`); the page shows the `.html`
    (`app/web-examples.ts`);
  - the play store `app/play.ts` and each library's `app/islands/<library>/_play.ts`, and `app/play-marks.ts`, which finds
    the marks in an example's source;
  - `app/all-examples.ts`: every example as an island, imported up front, for the html showcase, whose pages render in one
    synchronous call;
  - files whose name starts with `_` (`_play.ts`, Svelte's `_ToastList.svelte`) are helpers, not islands and not examples;
  - `app/styles/`: the examples' CSS. `base.css` holds what most examples share; each other file, `<File>.css`, is the CSS of the
    docs page whose example file is `<File>` (its own examples and the ones hosted on it) and of no other page. A rule that the
    examples of more than forty pages use is in `base.css`. `app/examples.css` imports them all, for the showcase (`ui-showcase/app/plugins/examples-css.ts`);
  - the API in `server/` (its door is `server/index.ts`) and the D1 migrations in `migrations/`.
- `apps/ui` is the site: framework `react`, preset `cloudflare`, `experimental.islandLibraries: ["vue", "svelte", "solid", "angular", "html"]`, `experimental.mcp`.
  It takes the API with `export { … } from "#server/ui-examples"` in `server/index.ts`. Its `wrangler.jsonc` keeps the name, the
  routes and the D1 binding `DB`; the preset writes `main` and `assets`.
- `apps/ui-showcase` is an html app on the same layer with every library as islands, web included: `/` shows every example, `/<library>/<File>`
  one alone. It has no deploy; its `wrangler.jsonc` is for a local preview.

React examples are plain components of the site (React is its framework); the other four are islands. `virtual:docs/examples`
(`app/lib/docs-vite.ts`) gives each docs page a module of its own examples and their stylesheet, and `virtual:docs/sources/<page>` holds
their source as written, so a page loads its own examples only. `app/lib/examples.ts` loads each example with `React.lazy`, so the server
renders it in place and the browser loads only the island references a page shows. `components/Stage.tsx` renders one example, in the
library of the framework tab: the server renders React's (a prerendered page cannot know the address's `?framework=`), and choosing
another tab mounts that library's example in its place (an island hydrates when it shows, `on="visible"`). The site loads
`styles/base.css` with every page; a docs, Compare or home page links its examples' stylesheet itself (`useHead`).

## How each thing moves

**A page.** `app/routes/<name>.tsx` becomes `app/pages/<path>.tsx`; `loader` moves to `<page>.load.ts` as `load` (`satisfies Load`),
with `entries` for a page with params (`dynamicParams = false` where only the listed ones exist). `throw data(…, { status: 404 })` is
`notFound(…)` from `hamur/app`. `meta` becomes `useHead` in the page. `useLoaderData` is `useData<T>()`, `useNavigate` is
`useRouter().navigate`, `useLocation` and `useSearchParams` are `useRoute()` (`path`, `fullPath`, `query`), `Link` and `NavLink` are
`Link` from `@hamur/adapter-react` (`DocsLayout`'s `NavLink` marks `aria-current`). A `load` runs in the browser too, so it imports
no `.server` file. A page with no params and a `load` is prerendered only when `prerender.routes` in `hamur.config.ts` names it;
that file belongs to part 11, so a part names such paths in its report and part 11 adds them.

**An example** lives in `apps/ui-examples/app/islands/<library>/` and imports `play` from `./_play`; its assets are in
`apps/ui-examples/app/assets/`, imported without a query (an imported asset is always a URL). A docs page exists for every component of
`lib/pages.ts`, and one for each example entry that is not a component, which moves to its host's page (`entries` of
`pages/docs/[component].load.ts`); a compare page for every comparable component (`pages/compare/[component].load.ts`).
A piece another example renders and that cannot render alone starts with `_`.

**An Angular example** exports its class as the default (`export default class Example`); the build compiles it ahead of time, no
JIT and no template rewrite at run time. Angular has no spread, so a playable part binds what the page may set one by one, through
`play` from `./_play`: `[open]="play.value('Root', 'open')"`, `[modal]="play.value('Root', 'modal') ?? true"`,
`(openChange)="play.emit('Root', 'openChange', $event)"`, `[container]="play.value('Portal', 'container')"`,
`[attr.data-cmp-popup]="play.value('Popup', 'data-cmp-popup')"`, and `protected readonly play = play` in the class.
`play-marks.ts` strips these marks from the code the page shows.

**The per-library `play`.** The page sets a library's play props with `setPlay(library, parts)` (`app/play.ts`); every example of that
library reads them with `play('<Part>')` and renders again when they change: React through `Stage`, Vue through a `shallowRef`,
Svelte through `createSubscriber`, Solid through a signal, Angular through a `signal`. The page and the islands share the module, so
no prop crosses the island edge. The docs preview sets the Root's event handlers (`rootPlan`); Compare sets the Root's `open`,
`modal: false` and handler, the Portal's container and the Popup's mark (`tilePlay`).

**`CompareProps.container`.** An island's props go through the payload serializer, so an element cannot be one. A controlled example
that takes its container as a prop (`CompareDialog`) takes the element's `id` (`container: string`) and finds it with
`document.getElementById` when it opens; the page gives its tile's popup box an id. The site's Compare page passes the element
through the play store instead, which no serializer sees.

**A style.** An example's CSS goes in `app/styles/<File>.css` of the page that shows it (or `base.css` when most pages need it), and
`app/examples.css` lists the file; `scripts/ui/examples-css.test.ts` fails when a page's examples miss a rule. The site's own CSS stays
in `apps/ui/app` and is imported by the page or `app/app.tsx` as before.

**An endpoint.** One `route()` branch of `apps/ui-showcase/worker/index.ts` becomes a handler in `apps/ui-examples/server/<topic>.ts`:
`defineHandler({ route: '/api/<path>', method, raw: true, handler: (_, { event }) => answer(async () => …) })`, with `envOf(event).DB`
for the binding and `HttpError`, `json`, `cookie` from `server/http.ts`. Export it from the layer's `server/index.ts` and from
`apps/ui/server/index.ts` (and the showcase's).

## Moved in the foundation

The shell (`app/app.tsx` with the head and the share data, `app/error.tsx`, `DocsLayout`, `Sections`, `Search`, `links.ts`), `/`,
`/docs/<component>` and `/compare/<component>`, every example of the five libraries with its assets, and `GET /api/names`. The rest of
`apps/ui/app/routes/` is not built until its part moves it; `routes/react-router-routes.ts` is the old route list, kept for reference.
`apps/ui/tsconfig.json` lists the files Hamur builds, so it references no project until part 11 makes it a solution file.

## The parts

Each part is a branch off `feat/ui-on-hamur` in its own worktree, owns the files listed and no other, and runs `bun install` first.
A part that needs a path prerendered (`prerender.routes` in `apps/ui/hamur.config.ts`) names it in its report; part 11 adds it.
"The site's check" is:

```sh
cd apps/ui && bun run typecheck && bun run build && bun run db:local \
  && bunx wrangler dev --config .output/wrangler.json   # then open the part's pages in a browser: no console error
```

1. **Vue examples, type-correct.** `apps/ui-examples/app/islands/vue/`. Check: `cd apps/ui && bun run typecheck` reports nothing under
   `islands/vue` (vue-tsc; the folder was never type-checked before the move).
2. **React and Solid examples, type-correct.** `apps/ui-examples/app/islands/react/`, `apps/ui-examples/app/islands/solid/`. Check: the
   same, nothing under `islands/react` or `islands/solid`.
3. **Angular examples, type-correct.** `apps/ui-examples/app/islands/angular/`, and the event types of `packages/ui-angular/src/`
   whose declared `…ChangeEvent` differs from what the output emits (Carousel, Splitter, Sortable List, Tree, Masked Input, Menu,
   Transfer List). The build compiles Angular ahead of time with `strictTemplates`, so these errors fail `hamur build`. Check: `cd
   apps/ui && bun run build`, then `cd ../ui-showcase && bun run build`, which renders every example alone.
4. **Web examples as html islands.** `apps/ui-showcase/src/examples/web/` to `apps/ui-examples/app/islands/html/`,
   `apps/ui/app/lib/web.ts`, `apps/ui/scripts/og/web.ts`. Check: the site's check on `/docs/dialog?framework=web`.
5. **API.** `apps/ui-examples/server/`, `apps/ui/server/index.ts`, `apps/ui-showcase/server/index.ts`, `apps/ui-showcase/worker/`,
   `apps/ui-showcase/src/api.ts`. Check: the site's check, then each moved endpoint with `curl` against `wrangler dev`.
6. **Blog.** `apps/ui/app/routes/blog*.tsx`, `apps/ui/app/routes/blog-rss.ts`, `apps/ui/app/lib/blog*.ts`, `apps/ui/content/blog/`, and
   the `app/pages/blog*` they become. Check: the site's check on `/blog`, a post and `/blog/rss.xml`.
7. **The /ui section.** `apps/ui/app/routes/ui/`, `apps/ui/app/lib/ui-*.ts`, `apps/ui/app/ui-examples/`, `apps/ui/app/ui-themes/`,
   `apps/ui/app/components/UiExample.tsx`, the `__UI_PREVIEW__` define, and the `ui` prop of `Search` (its `/ui` entries). Check: the
   site's check on `/ui`, a component page and the search.
8. **Info pages.** The `apply`, `privacy`, `brand`, `components`, `docs-index`, `compare-index`, `not-found` and `llms` routes of
   `apps/ui/app/routes/` and the CSS only they use. Check: the site's check on each page.
9. **The showcase's own site.** `apps/ui-showcase/src/` but `examples/web/`, `api.ts` and `content/`, `apps/ui-showcase/index.html`,
   `apps/ui-showcase/vite.config.ts`, `apps/ui-showcase/tsconfig.site.json`, `apps/ui-showcase/tsconfig.solid.json`,
   `apps/ui-showcase/app/`. Check: `cd apps/ui-showcase && bun run typecheck && bun run build`.
10. **Old-tool checks.** `scripts/ui/` (`showcase-check.ts`, `showcase-docs-check.ts`, `showcase-ssr/`, `lib/site-canary.ts`,
    `docs/unused-css.ts`, `showcase-select.ts`), which read the moved folders and still drive the Vite builds. Check: `bun test
    scripts/ui/showcase-select.test.ts scripts/ui/canary.test.ts`, then `bun scripts/ui/showcase-check.ts --ssr --frameworks vue`.
11. **Deploy, workflows and the last files.** `.github/workflows/ui-*.yml`, `apps/ui/hamur.config.ts`, `apps/ui/wrangler.jsonc`,
    `apps/ui/package.json`, `apps/ui/tsconfig.json` (a solution file with the four contexts and the four island projects once
    `app/routes/` is gone), and the files no part uses any more (`app/lib/play.ts`, `app/lib/compare-svelte.svelte.ts`,
    `vite.config.ts`, `react-router.config.ts`, `tsconfig.angular.json`, `app/routes/react-router-routes.ts`). Runs last. Check: the
    site's check, then `bunx wrangler deploy --dry-run --config .output/wrangler.json`.
