# Moving the site to Hamur

The site (`apps/ui`) and the showcase (`apps/ui-showcase`) move from React Router and Vite to Hamur, one deploy. This file says how
each kind of thing moves, what has moved, and how the rest splits into parts that touch no file in common.

## The shape

- `apps/ui-examples` is a layer both apps extend (`extends: ["../ui-examples"]`). It holds:
  - the examples, one folder per library: `app/islands/<library>/<File>.<ext>`;
  - the play store `app/play.ts` and each library's `app/islands/<library>/_play.ts`;
  - `app/examples.ts`: the islands of Vue, Svelte, Solid and Angular by file name, and every example's source (`?raw`);
  - `app/react-islands.ts`: the React examples as islands, for an app whose framework is not React (the showcase);
  - `app/examples.css`, made global by `app/plugins/examples-css.ts`;
  - the API in `server/` (its door is `server/index.ts`) and the D1 migrations in `migrations/`.
- `apps/ui` is the site: framework `react`, preset `cloudflare`, `experimental.islandLibraries: ["vue", "svelte", "solid", "angular"]`.
  It takes the API with `export { … } from "#server/ui-examples"` in `server/index.ts`. Its `wrangler.jsonc` keeps the name, the
  routes and the D1 binding `DB`; the preset writes `main` and `assets`.
- `apps/ui-showcase` is an html app on the same layer with all five libraries as islands: `/` shows every example, `/<library>/<File>`
  one alone. It has no deploy; its `wrangler.jsonc` is for a local preview.

React examples are plain components of the site (React is its framework); `app/lib/examples.ts` loads them with `React.lazy`. The
other four are islands. `components/Stage.tsx` renders one example in all five libraries on the server and shows the one of the
framework tab; a hidden library hydrates when its tab shows it (`on="visible"`).

## How each thing moves

**A page.** `app/routes/<name>.tsx` becomes `app/pages/<path>.tsx`; `loader` moves to `<page>.load.ts` as `load` (`satisfies Load`),
with `entries` for a page with params (`dynamicParams = false` where only the listed ones exist). `throw data(…, { status: 404 })` is
`notFound(…)` from `hamur/app`. `meta` becomes `useHead` in the page. `useLoaderData` is `useData<T>()`, `useNavigate` is
`useRouter().navigate`, `useLocation` and `useSearchParams` are `useRoute()` (`path`, `fullPath`, `query`), `Link` and `NavLink` are
`Link` from `@hamur/adapter-react` (`DocsLayout`'s `NavLink` marks `aria-current`). A `load` runs in the browser too, so it imports
no `.server` file. A page with no params and a `load` is prerendered only when `prerender.routes` in `hamur.config.ts` names it;
that file belongs to part 11, so a part names such paths in its report and part 11 adds them.

**An example.** `git mv apps/ui-showcase/src/examples/<library>/<File>.<ext> apps/ui-examples/app/islands/<library>/`. Its
`import { play } from '../play'` becomes `from './_play'`. A docs page exists for every component whose React example is in the
layer (`entries` of `pages/docs/[component].load.ts` and `pages/compare/[component].load.ts`), so a component moves with all its
files: the main one and every extra on its page (`Dialog*`), in all five libraries.

**An Angular example** exports its class as the default (`export default class Example`); the build compiles it ahead of time, no
JIT and no template rewrite at run time. Angular has no spread, so a playable part binds what the page may set one by one, through
`play` from `./_play`: `[open]="play.value('Root', 'open')"`, `[modal]="play.value('Root', 'modal') ?? true"`,
`(openChange)="play.emit('Root', 'openChange', $event)"`, `[container]="play.value('Portal', 'container')"`,
`[attr.data-cmp-popup]="play.value('Popup', 'data-cmp-popup')"`, and `protected readonly play = play` in the class.
`play-source.ts` strips these marks from the code the page shows.

**The per-library `play`.** The page sets a library's play props with `setPlay(library, parts)` (`app/play.ts`); every example of that
library reads them with `play('<Part>')` and renders again when they change: React through `Stage`, Vue through a `shallowRef`,
Svelte through `createSubscriber`, Solid through a signal, Angular through a `signal`. The page and the islands share the module, so
no prop crosses the island edge. The docs preview sets the Root's event handlers (`rootPlan`); Compare sets the Root's `open`,
`modal: false` and handler, the Portal's container and the Popup's mark (`tilePlay`).

**`CompareProps.container`.** An island's props go through the payload serializer, so an element cannot be one. A controlled example
that takes its container as a prop (`CompareDialog`) takes the element's `id` (`container: string`) and finds it with
`document.getElementById` when it opens; the page gives its tile's popup box an id. The site's Compare page passes the element
through the play store instead, which no serializer sees.

**A style.** The examples' stylesheet is the layer's `app/examples.css` (global through the layer plugin); the site's own CSS stays
in `apps/ui/app` and is imported by the page or `app/app.tsx` as before.

**An endpoint.** One `route()` branch of `apps/ui-showcase/worker/index.ts` becomes a handler in `apps/ui-examples/server/<topic>.ts`:
`defineHandler({ route: '/api/<path>', method, raw: true, handler: (_, { event }) => answer(async () => …) })`, with `envOf(event).DB`
for the binding and `HttpError`, `json`, `cookie` from `server/http.ts`. Export it from the layer's `server/index.ts` and from
`apps/ui/server/index.ts` (and the showcase's).

## Moved in the foundation

The shell (`app/app.tsx` with the head and the share data, `app/error.tsx`, `DocsLayout`, `Sections`, `Search`, `links.ts`), `/`,
`/docs/<component>` and `/compare/<component>` for Dialog, Switch, Slider and Tabs (their examples and extras in five libraries), and
`GET /api/names`. The rest of `apps/ui/app/routes/` is not built until its part moves it; `routes/react-router-routes.ts` is the old
route list, kept for reference. Not used any more and left for their part to delete: `app/lib/play.ts`, `app/lib/compare-svelte.svelte.ts`,
`vite.config.ts`, `react-router.config.ts`, `tsconfig.angular.json`, `apps/ui-showcase/src/{main.ts,mount*.ts,pages,…}`,
`apps/ui-showcase/vite.config.ts`, `apps/ui-showcase/worker/`.

## The parts

Each part owns the files listed and no other; a shared file changes only in the part named for it.

1. **Examples, React.** `apps/ui-examples/app/islands/react/`, `apps/ui-showcase/src/examples/react/`.
2. **Examples, Vue.** The same two folders for `vue`.
3. **Examples, Svelte.** For `svelte`.
4. **Examples, Solid.** For `solid`.
5. **Examples, Angular.** For `angular`, with the default export and the play bindings above.
   Parts 1–5 move a component in step: one part per component group (Overlays, Forms, …) across the five folders is the other way
   to cut it, never both.
6. **Web examples (html islands).** `apps/ui-showcase/src/examples/web/` to `apps/ui-examples/app/islands/html/`, `apps/ui/app/lib/web.ts`.
7. **API.** `apps/ui-examples/server/`, `apps/ui/server/index.ts`, `apps/ui-showcase/server/index.ts`, `apps/ui-showcase/worker/`.
8. **Blog.** `apps/ui/app/routes/blog*.tsx`, `blog-rss.ts`, `apps/ui/app/lib/blog*.ts`, `apps/ui/content/blog/`.
9. **The /ui section.** `apps/ui/app/routes/ui/`, `apps/ui/app/lib/ui-*.ts`, the `__UI_PREVIEW__` define.
10. **Info pages.** `apply`, `privacy`, `brand`, `components`, `docs-index`, `compare-index`, `not-found`, `llms` routes and their CSS.
11. **Deploy, workflows and checks.** `.github/workflows/ui-*.yml`, `scripts/ui/` (`showcase-check.ts`, `showcase-docs-check.ts`,
    `showcase-ssr/`, `lib/site-canary.ts`, `docs/unused-css.ts` still read `apps/ui-showcase/src/examples`), `apps/ui/hamur.config.ts`
    (`prerender.routes`), `apps/ui/wrangler.jsonc`, and the files the foundation left unused.
