# `@hamur/adapter-qwik`

The Qwik 2 adapter. Experimental: a minor release may change it. Pages, layouts, the app root and the error page are `component$`s in `.tsx` or `.jsx` files; Qwik's own optimizer compiles them inside Hamur's build, and the browser resumes from the server's HTML. The package is in progress: it builds an app, renders it on the server, resumes it in the browser and navigates; its routing, data, state, head, request, error, client-part and Markdown components and hooks below are published.

```sh
bun add hamur @hamur/adapter-qwik @qwik.dev/core@2.0.0-rc.6
```

```ts
// hamur.config.ts
import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "qwik" }))
```

The only peer is `@qwik.dev/core`, pinned to the one release candidate the adapter is tested on, `2.0.0-rc.6`. The package has no dependency. [`examples/qwik-basic`](https://github.com/productdevbook/hamur/tree/main/examples/qwik-basic) is a small app to clone: a layout, a page with `reads`, a handler with a route and a counter that resumes.

## Entries

### `@hamur/adapter-qwik/adapter`

Experimental: a minor release may change it. The adapter object Hamur loads for `framework: "qwik"`: name `qwik`, extensions `.tsx` and `.jsx`, `jsx: { runtime: "automatic", importSource: "@qwik.dev/core" }` for the generated `tsconfig.json`, and `resumes: true`. In a production build with no client plugin, no `reports`, `webmcp` or `serverIslands` option and an `app.history` other than `"hash"`, a page the server rendered loads no JavaScript before its `load` event, unless it holds an [`Island`](#island-islandprops), and Hamur's client starts on the first hover, focus or click of a link. Once the page has loaded, the browser is idle (`requestIdleCallback` with a 3 s timeout, or a 1 ms timeout where the browser has none) and no file of the page finished in the last 500 ms, so that what the page loads after `load` (the content its visible tasks fetch, for example) comes first, the document fetches as `modulepreload` links, without running any of them: first the client entry, the files it imports statically, the module of the app's plugins, middleware and error page that the entry imports when it starts, with its static imports, which hold nothing of Qwik, and the chunk graph as a `preload` link with `as="fetch"`; then, from the chunk graph, the render segments of the page on screen, its route and the pages above it, the app root and its layout, with what they import statically. Each link carries `app.crossOrigin`, its `integrity` under `build.sri` (but the chunk graph's, whose `fetch` checks it) and the request's nonce, and Hamur's client takes the chunk graph the idle walk read, so the first click waits only for the segments of the page it opens. A segment is fetched only when a binding the page imports leads to it: a component a barrel file re-exports with `export *` comes only when the page imports that component by name. The document fetches nothing once a hover, focus or click on a link came before the browser was idle (a walk the idle callback began still finishes), and nothing at all under data-saver (`navigator.connection.saveData`), on a `2g` connection, with `prefers-reduced-data: reduce` or with `app.link.prefetch: false`; such a visitor loads both at the first link event. An error or not-found document fetches only the client runtime. When Hamur's client starts, the adapter links the chunks of the app root's `hamur-update` listener, which every navigation waits for, so they load beside the target's data rather than after it. Any other production build loads Hamur's client on load, still without loading the page's modules. `hamur dev` loads the page's modules on load (`@hamur/adapter-qwik/dev`).

Before anything compiles, each build checks the installed Qwik and fails with one of these:

| When                                                         | Message                                                                                                                                                                            |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@qwik.dev/core` is another version                          | `@hamur/adapter-qwik supports @qwik.dev/core 2.0.0-rc.6: 2.0.0-rc.5 is installed in <rootDir>. Install it with: bun add @qwik.dev/core@2.0.0-rc.6`                                 |
| `@builder.io/qwik` is in `dependencies` or `devDependencies` | `@hamur/adapter-qwik supports Qwik 2 (@qwik.dev/core); @builder.io/qwik is Qwik 1. Move the components with bunx @qwik.dev/core@2.0.0-rc.6 migrate-v2 and remove @builder.io/qwik` |

The build runs the optimizer once per file, as the step `hamur-qwik-optimize`, on the files under `app/` (and each layer's), the Markdown page modules, every `.qwik.mjs` file under `node_modules` (the form a Qwik library publishes) and Qwik's own `dist` files. An app module with no `$(` and no `$<` is left as it is. In a production client build each `$` function becomes a segment module of its own, served from memory and given a chunk of its own; the server build keeps them in their file. It fails with:

| When                                                                          | Message                                                                                                                                                                      |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the optimizer reports an error                                                | `app/pages/bad.tsx: error C02: Reference to identifier 'local' can not be used inside a Qrl($) scope because it's a function`                                                |
| a page, layout, app root or error page does not default-export a `component$` | `app/pages/about.tsx: the default export of a Qwik page must be a component$ (found: function)`                                                                              |
| a client file calls `server$`                                                 | `app/components/x.tsx: server$ is Qwik Router's; call a handler through #server instead`                                                                                     |
| a segment of the client graph is in no chunk                                  | `@hamur/adapter-qwik: segment s_cZx5H06Te28 of app/pages/index.tsx is in no client chunk`                                                                                    |
| `build.clientBundle` is `"single"` or `"inline"` in a production build        | `@hamur/adapter-qwik: build.clientBundle "single" cannot build a Qwik app: each segment is a chunk of its own, loaded on its first event. Set build.clientBundle to "split"` |

An optimizer warning is logged in the same form with `warning`.

### `@hamur/adapter-qwik/server`

Experimental: a minor release may change it. The server entry. It sets `globalThis.__QWIK_MANIFEST__` to the client build's symbol mapping before the first render. `render` streams the app into a `hamur-app` container inside the app's root element: the app root, the layout and the pages, each level placed by the `Outlet` of the level above. `hamur-app` is a custom element, which a browser lays out as an inline box, so every document holds `<style>hamur-app{display:contents}</style>` in its head, written through the head with the request's nonce under `server.csp`: the container is no box of its own, and a layout's `main` is a child of the app's root element for CSS. Qwik's loader is written inline once, in the document's head and never in the page's content (Qwik itself would write it at a flush point of the stream, inside a long page), every script of the document carries the request's nonce, and a `Pending` streams its value out of order. The container's base is the prefix of the client build's files: `app.cdnURL` or `HAMUR_APP_CDN_URL` when there is one, else `app.baseURL`, then `app.buildAssetsDir`; a `HAMUR_APP_CDN_URL` that is not an absolute `http:` or `https:` URL fails the render as it fails the server's start.

- On a hash document (`server.csp` with hashes) the page renders to a string and the hash of each inline script Qwik runs joins the policy, the loader's included.
- On a page with `meta.scripts: false` the document has no `<script>`: Qwik's loader is left out and every script is removed, so the `q-e:` attributes stay and do nothing. Qwik's own `Catch` that caught an error, or its own `Pending`, needs its inline script there, and the page fails with `Qwik's Catch or Pending on the script-free page /static needs its inline script, which the page does not send; use ErrorBoundary or Await of @hamur/adapter-qwik`.
- `renderComponent` renders a component alone in a `hamur-component` container with no script, under the same rule: `Qwik's Catch or Pending in a component rendered alone needs its inline script, which such output does not send; use ErrorBoundary or Await of @hamur/adapter-qwik`.

Qwik's server keeps a few `MessagePort`s open after a render, so a script that renders a Qwik page once and waits for its event loop to empty (a mail sender run with `bun`) never exits: end it with `process.exit()`.

### `@hamur/adapter-qwik/client`

Experimental: a minor release may change it. The browser entry. It imports nothing of Qwik: the document resumes through Qwik's loader on its first event, so `hydrate` renders nothing. `mount`, for a page rendered in the browser only, loads Qwik, Qwik's loader and the app's root, and renders the app into the root element. `update`, on a navigation, hands the new tree, route and data to the app's root through the `hamur-update` document event, which Qwik's loader resumes the container for, and resolves once Qwik has rendered them; a level whose entry did not change keeps its component and its state. Each change of the navigator's state reaches the app through the `hamur-navigation` event. When it starts and after each render it binds the `LoadingIndicator`, `RouteAnnouncer` and `Announcer` elements of the root to Hamur's stores.

### `@hamur/adapter-qwik/dev`

Experimental: a minor release may change it. `registerSymbols(symbols: Record<string, unknown>): void` holds the segments of a module that `hamur dev` compiled, by the symbol name their QRL carries; a symbol keeps the first segment registered for it, so a module Bun evaluates again in a live page does not replace the segments the page runs with.

Under `hamur dev` Bun's dev bundler gives a segment no URL of its own, so each `$` function stays in its file, the optimizer step appends a `registerSymbols` call with every segment of the file (Qwik's own core included) under its dev symbol, `<name>_<hash>` such as `pages_component_button_q_e_click_Pb0PikIx7P0`, and the server writes `<app.baseURL>_hamur/qwik/<symbol>.js` for each. The dev server answers that URL with a module that waits for the page's modules to register the symbol; a symbol no module of the page registers fails after 10 seconds with `Qwik symbol run_qrl_run_2xRpqnukrhk is not in a module this page loaded` in the console. A production client has none of this.

- An edit of a Qwik file, or of a module it imports, reloads the page; a CSS edit updates the page without a reload.
- An optimizer error shows in Bun's error overlay in the line of the table above, and saving the fix reloads the page.
- Bun's dev bundler gives a module that imports itself a `null` namespace while it evaluates, and Qwik's compiled core imports its own helpers, so the step points those imports at the core's own bindings. A Qwik core whose helper is imported but not exported fails with `@hamur/adapter-qwik: node_modules/@qwik.dev/core/dist/core.qwik.mjs imports _noopQrlDEV from itself and does not export it`.

### `@hamur/adapter-qwik/diagnostics`

Internal: an app never imports it, and any release may change it. `DIAGNOSTICS`, the table of the adapter's own diagnostic codes: one row (`title`, `message`, `cause`, `fix`) for each code of its block. `hamur` reads it from the installed package when it shows one of these codes.

### `@hamur/adapter-qwik/manifest`

Experimental: a minor release may change it. `manifest: { manifestHash: string; mapping: Record<string, string> }`, the `symbol → chunk` mapping of the client build, which the build writes; `manifestHash` is the first 8 hex characters of the SHA-256 of the sorted mapping. `publicPath: string`, the prefix of the client build's files as the build wrote it (empty under `hamur dev`). Imported outside a Hamur build it throws.

### `@hamur/adapter-qwik`

Experimental: a minor release may change it. The components and hooks entry.

Every hook is called in a `component$`'s body. What changes is a read-only store or a `Readonly<Signal<T>>`, and every function the adapter hands a component is a QRL, so a `$` that captures it still serializes. A function an app hands the adapter is a QRL too: `useSearch($((search) => …))`.

@include samples/qwik/docs-routing.tsx

### `Outlet`, `OutletProps`

A `component$` that renders the next level of the page's tree: a layout's page, or a parent page's child. `name` renders the first level of that slot's tree instead (a folder `@<name>` beside the page), and nothing when the page has no such slot (a warning under `hamur dev`). `context` is what `useOutletContext()` returns below it.

@include samples/qwik/docs-layout.tsx

### `useOutletContext`

`useOutletContext<T>(): T`, the `context` of the nearest `Outlet` above the component; `undefined` when it has none.

### `Link`, `LinkProps`

A `component$` that renders `<a href>` with `<Slot />` as its content and no handler of its own: Hamur's document listener navigates on a click and prefetches on hover, so a click loads none of `Link`'s code, and a click before the client started starts it. `to` is an app path or a named route (`{ name, params, query, hash }`), and the props are those of the other adapters: `replace`, `prefetch`, `prefetchOn`, `prefetchDelay`, `relative`, `mask`, `unmaskOnReload`, `viewTransition`, `activeClass`, `exactActiveClass`, `pendingClass`, `ariaCurrentValue`, `external`, `noRel`, `prefetchedClass`, `scroll` and `keepFocus`, with `app.link` as their defaults; any other prop is an attribute of the anchor. `state`, `onBeforeNavigate`, `query` and a function as the content are not taken: each is a function or a value the browser would need before the first event.

### `useLinkStatus`

`useLinkStatus(): { readonly pending: boolean }`, a read-only store: inside a `Link`'s content, `pending` is true while a navigation to that link is in flight; false anywhere else.

### `Navigate`, `NavigateProps`

A `component$` that navigates to `to` (`replace` to replace the entry, `state` to store a serializable object with it, read by the target as `useRoute().state`) once it is on screen. On the server it throws the redirect, so the document answers with a `302` to `to`, which carries no state: the target of a first request has `useRoute().state` `{}`.

### `Form`, `FormProps`

Renders `<form data-hamur-form>` around its content with no handler of its own, through a `component$` that gets the server function's id instead of the function, which Qwik cannot serialize. Without `action`, or with an app path or a named route, it is a `get` form that Hamur's submit listener sends through the navigator; `replace`, `reset`, `reloadDocument`, `refresh`, `restore`, `scroll`, `keepFocus`, `viewTransition` and `encType` write the attributes of the other adapters. `action={fn}`, a handler imported from `#server`, posts the form to the page with `?_fn=<id>`, which the server answers as a post without JavaScript.

### `useAction`, `useForm`, `QwikAction`, `QwikActionOptions`, `QwikForm`

Both take a handler of `#server` inside `$()`, since the page's state cannot hold the function: `useAction($(signUp))`, `useForm($(signUp))`. `useAction(handler, options?): QwikAction<I, O>` is a read-only store `{ state, pending, error, failure }` with `run(input)` and `reset()` as QRLs, and the options of the other adapters (`QwikActionOptions<O>`: `initial`, `instance`, `refresh`, `onSuccess`, `onError`) with the two callbacks as QRLs. `run` on a page whose client has not started starts it first.

`useForm(handler): QwikForm<I, O>` is `{ fields, pending, result, for(key) }`. Read it in the component that calls it, as it renders: the field helpers are functions, which a `$` cannot capture and a prop of a `component$` cannot carry.

@include samples/qwik/docs-actions.tsx

A `Form action={fn}` posts the document, so the page that answers it has the result in both, `pending` follows the calls of `run` alone, and a page that several forms can post to shows the result of the last post.

### `useRoute`

`useRoute(name?): Readonly<RouteValue>`, a store of the route the component renders under: read `route.path` in the render, or track it in a task with `track(() => route.path)`. In a slot that shows another route, it is that route.

### `useRouter`, `QwikRouter`, `navigateTo`

`useRouter(): QwikRouter`, a store of `navigate`, `replace`, `back`, `forward`, `prefetch` and `refresh` as QRLs, and `revalidation` (`"loading"` while `refresh()` runs). A call on a page whose client has not started yet starts it first. `navigateTo` of `hamur/app` is exported too, for a `$` that imports it.

### `useNavigation`, `QwikNavigation`

`useNavigation(): Readonly<QwikNavigation>`, a read-only store of the navigator's state: `state`, `pending`, `to`, `requested`, `revalidation` and `type`. The store copies `pending` on every change, so a Qwik app always counts as showing the pending state: a navigation that turns pending holds its commit for `app.navigation.pendingMinMs`, whether a component reads `pending` or not.

### `useResolvedPath`

`useResolvedPath(to, { relative? }): Readonly<Signal<string>>`, the app path a `Link` with that `to` and `relative` goes to from the route the component renders under.

### `useLayout`, `useLayoutSegments`, `useLayoutSegment`

`useLayout()` is a signal of the layout the page renders in and its props, `{ name: false, props: {} }` without one. `useLayoutSegments()` is a signal of the path segments below the level the component renders in, outermost first; `useLayoutSegment()` of the first of them, or `null`. With the name of a slot of that level, `useLayoutSegments("team")`, they are the segments of the path that slot shows.

### `useMarkdownPage`, `MarkdownPage`

`useMarkdownPage(): Readonly<{ value: MarkdownPage | undefined }>` is a read-only store of the `markdownPage` of the Markdown or MDX page on screen, `{ frontmatter, headings, toc }`, for a layout or template that renders a table of contents. `value` is `undefined` on a page that is neither, and follows client navigations; read `value` in the render, or track it in `useTask$`. Outside an app it throws `useMarkdownPage() must be called inside a Hamur app`. `MarkdownPage` stands for `{ frontmatter: Record<string, unknown>; headings: MdHeading[]; toc: TocLink[] }`.

### `useMatches`

`useMatches()` is a signal of `route.matched`, outermost first, each with its `params` and the `data` of its reads by name.

### `useSearch`, `QwikSetSearch`

`useSearch(select?)` gives `{ value, set }`: `value` is a signal of the page's validated search, or of what `select`, a QRL, makes of it; `set(next, { replace? })` is a QRL that navigates to the page with the search `next` (or `next(prev)`), replacing the entry unless `replace: false`.

### `useBlocker`, `usePreventNavigate`, `QwikBlocker`, `QwikBlockerOptions`

`useBlocker(shouldBlock | { shouldBlock, beforeUnload? })` takes `shouldBlock` as a QRL and returns a read-only store `{ state, location, proceed, reset }`, `proceed` and `reset` as QRLs: while `shouldBlock` returns true, a navigation waits in `blocked` until `proceed()` or `reset()`, and leaving the document asks the browser's own dialog unless `beforeUnload` is `false`. `usePreventNavigate(fn)` takes a QRL that returns `true` to stop a navigation. On a page the server rendered, both register when the document is ready and start the app's client to do so, so a page that uses them loads Hamur's client on load. A component that uses either and is rendered in the browser, after a client navigation, shows once its blocker is registered, so a back or a link click on it is never let through unguarded.

### `LoadingIndicator`, `LoadingIndicatorProps`

A `component$` that renders the bar of the navigation in flight: `color`, `errorColor`, `height`, `duration` and `throttle`. Hamur's client paints it from its start, with no Qwik code. `estimatedProgress` of the other adapters is not taken.

### `RouteAnnouncer`, `RouteAnnouncerProps`, `Announcer`

`RouteAnnouncer` renders the live region that announces each client navigation (`politeness`, `class`, `style`); the first one rendered speaks and the others render an inert element. `Announcer` renders the two regions of the page announcer. Hamur's client writes their text, with no Qwik code.

### `ClientOnly`, `DevOnly`, `useHydrated`, `useId`

`ClientOnly` is a `component$` that renders `fallback` on the server and until the browser ran a visible task of it, then its content (`<Slot />`). Qwik renders the content a `component$` has not placed on the server too, into a hidden `<q:template>`, so code in it still runs there; a component that cannot run on the server belongs in a `.client` file, which renders nothing on the server. `DevOnly` renders its content under `hamur dev` and `fallback` in a build; a build removes the content of each `<DevOnly>` imported from `@hamur/adapter-qwik` before it compiles the file, so neither the document nor any output file holds it. `useHydrated(): Readonly<Signal<boolean>>` is `false` on the server and in the markup the server wrote, and `true` once the browser ran a visible task of the component. `useId()` is Qwik's own.

@include samples/qwik/docs-parts.tsx

### `Await`, `AwaitProps`, `useDeferred`

`Await` is a function over Qwik's `Pending` with `value` (the promise, usually that of a lazy read), `fallback` and its content as children; it is not a `component$`, since Qwik renders and waits for the content of a `component$` that is not yet placed, before the first byte. The server writes `fallback`, streams on, and writes the content out of order once `value` settles; a `value` that already settled, as in an answer sent whole (a bot, `stream: false`), renders the content in place with no `fallback`. A rejected `value` throws into the nearest `ErrorBoundary`. `useDeferred(promise): Readonly<Signal<Awaited<T>>>` is an async `useComputed$` over `promise`: read its `.value` in a component rendered inside `Await`. On a page with `meta.scripts: false` `Await` writes no `Pending`: it awaits `value` in the render and writes the content in place, with no fallback and no script. Qwik's own `Pending` on such a page is refused with the message of the server entry above.

### `Island`, `IslandProps`

`Island` renders an [island of another library](/islands-and-streaming#islands-of-other-libraries), a file of `app/islands/<library>/` for a library in `experimental.islandLibraries`, inside a Qwik page:

```tsx
import { component$ } from "@qwik.dev/core"
import { Island } from "@hamur/adapter-qwik"
import Chart from "#app/islands/react/Chart"

export default component$(() => <Island component={Chart} props={{ points: [1, 2, 3] }} on="visible" />)
```

| Prop        | Type                      | Meaning                                                                                                        |
| ----------- | ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `component` | `IslandComponent`         | the island's import, without an extension                                                                      |
| `props`     | `Record<string, unknown>` | values the payload's serializer takes                                                                          |
| `on`        | `IslandOn`                | when the island hydrates, `"only"` to mount it in the browser alone, or a module's directive; default `"load"` |

The server writes the island's HTML in an element Qwik does not resume into (`q:container="html"`), and the island hydrates with its own library. New `props` from the page reach the island, starting Qwik as any change of a signal does; another `on` or `component` makes a new island. After a client navigation the islands of the next page mount in the browser.

The document of a page that holds such an island loads one more module script, which waits on each island's directive with no Qwik code and before any Qwik event. The first island to hydrate starts Hamur's client, as islands share the page's state, head and router; Qwik itself still loads on its first event. A page without one is unchanged and loads no script.

`Island` takes no children and no `fallback`, which other adapters render on the server into the island's element: here the element's content is not Qwik's, and Qwik could not resume content of its own there. For the same reason an `on="only"` island is empty until it mounts. It takes no `persist`, which keeps an island across the swaps between island pages; Qwik has no island pages.

### `Time`, `TimeProps`

A `component$` rendering `<time>` with the `datetime` attribute, `data-locale` and `data-time-zone`, and the date formatted in the request's locale (`datetime`, `locale`, `timeZone`, the `Intl.DateTimeFormat` options, `relative` and `relativeInterval`). A `relative` text starts its timer in the browser. Any other prop is an attribute of `<time>`.

### `@hamur/adapter-qwik/markdown`, `MarkdownRenderer`, `MarkdownRendererProps`

Experimental: a minor release may change it. `MarkdownRenderer({ value, components?, raw? })` renders a Markdown AST (a node, a list of nodes or a document, which renders its `ast`) as Qwik elements; an app path link is a `Link`, and a component node is the file `app/components/content/<PascalName>.tsx` of its name, which the component that calls it waits for, or its component in `components`, which wins and is keyed by the kebab-case Markdown name (`alert`, `my-card`) or by `Prose<Tag>` for a prose component; `components: false` uses none. A component gets the node's props as written, its content as children and each named slot as a child with `q:slot="<name>"`, which its `<Slot name="<name>" />` shows. `raw` writes the inner HTML of `html` nodes; without it they are left out. It is a plain function you call in a `component$`: a function in `components` or `raw` cannot be a prop Qwik serializes.

A Markdown page (`app/pages/**/*.md`) default-exports a `component$` that calls `useHead` with its title and description and renders its AST; the files of `app/components/content/` it names are its components, and a component that is a `component$` resumes like any other. An SVG file imported with `?component` is a `component$` of its sanitised markup that takes `title`, `class` and the other attributes of `<svg>`, and gives each copy its own ids.

An MDX page (`app/pages/**/*.mdx`) compiles to JSX that the same optimizer step compiles as it does a `.tsx` file, so it default-exports a `component$` that calls `useHead` with its title and description and renders the compiled `MDXContent`. A `component$` it imports, a spread (`{...properties.x}`) and the components of `app/mdx-components.tsx` (or `.jsx`) work as in a `.tsx` page: a `component$` in `useMDXComponents()` that replaces `pre` resumes, with its signals and `useVisibleTask$`. A rehype plugin that sets `style` on an element sees CSS-case keys (`background-color`).

### `@hamur/adapter-qwik/markdown-tree`

Experimental: a minor release may change it. `MarkdownTree` and `MarkdownTreeProps`, the renderer below `MarkdownRenderer`; see [the entry of every adapter](/api-reference/adapter#hamuradapter-librarymarkdown-tree).

### `@hamur/adapter-qwik/component/server`, `@hamur/adapter-qwik/component/client`

Experimental: a minor release may change it. The modules a server-only component (`app/components/**/<Name>.server.tsx`) and a client-only component (`<Name>.client.tsx`) resolve to. On the server a server-only component renders inline inside `<hamur-component name uid>`; in the browser its wrapper keeps the server's HTML, also when the parent renders again with the same props, and requests `/_hamur/components/<Name>` for a new props text. A client-only component renders nothing on the server; the page carries its name and its props, which must be serializable, with no children. In the browser it loads its file's chunk once the document is ready, whatever is on screen, and shows the `fallback` of the `ClientOnly` above meanwhile; a page with one therefore loads Qwik on load, and a page without one loads nothing before its first event.

### `transitionName`

`transitionName(name): { style }` with the element's `view-transition-name`; spread it on the element.

### `useData`

`useData(reads): Readonly<Signal<DataOf<R>>>` is the data of the page's [`reads`](/data), which a resumed page has with no request. Export `reads` from the module of the page or the layout, as its `component$` imports it from there. The page's state holds the data, so a handler it reads returns what Qwik serializes.

@include samples/qwik/docs-data.tsx

### `read`, `param`, `searchParam`, `Read`, `Reads`, `ReadSource`, `ReadInput`, `ReadContext`, `DataOf`

These are the names of [`hamur/app`](/api-reference/app#reads).

### `useAsyncData`, `useFetch`, `QwikAsyncData`, `QwikAsyncDataOptions`, `QwikFetchOptions`

`useAsyncData(key, handler, options?)` takes `handler` as a QRL, called with `{ signal, runtimeConfig }`, and gives a read-only store `{ data, error, status, pending, refresh, clear }` of the app's async data entry `key`, `refresh` and `clear` as QRLs. The server awaits the handler before the component's render ends, and its value reaches the page's state and the payload. `useFetch(url, options?)` is the same over a `$fetch` of `url`, keyed by the URL and the request unless `key` is given. The options are those of the other adapters with `default` and `transform` as QRLs; `lazy` is kept on the entry, but the server still waits for it, as a resumed page has no client to receive it later. With `server: false` the browser runs the handler once the document is ready, so such a page loads Qwik on load. A `refresh()` on a page whose client has not started starts it first. In the browser the store follows the key of the latest render, and a component that mounts for an entry already settled runs the handler again, as in the other adapters. `router.refresh()` runs it again too.

### `useState`

`useState(key, init?)` or `useState(stateKey)` is a `Signal<T>` of the app state `key`, which every component reading the key shares. A write in the browser reaches Hamur's state, starting the app's client first on a resumed page; once the client started, a change made elsewhere (`clearState`, the state a reload carried over) reaches the signal.

### `useCookie`, `QwikCookieOptions`

`useCookie(name, options?)` is a `Signal` of the cookie `name`, shared by every component reading it; a write in the browser sets the cookie and `undefined` deletes it, and once the client started a change made elsewhere (`refreshCookie`, another tab) reaches the signal. The options are those of `useCookie` of `hamur/app` without `encode` and `decode`: the value is JSON, as a write in the browser has no function to call.

### `useHead`, `useSeoMeta`, `useHeadSafe`

`useHead(input)` adds `input`, or what a function returns, to the page's head; the function is read again on each render of the component. On the server the entry joins the document's head when the component renders before the first byte; the page carries the server's entries to the browser's head, which then follows each render and drops an entry when its component leaves. `titleTemplate` is a string with `%s`, as `app.head`'s is: the page carries the head as JSON, which a function cannot be, so a function given anyway throws in the render with `@hamur/adapter-qwik: useHead({ titleTemplate }) got a function, which the page cannot carry to the browser; use a string with %s`. `useSeoMeta` takes the meta names of `hamur/app` (`title`, `description`, `ogImage`, …); `useHeadSafe` keeps only the tags and attributes that cannot run code.

A script of its own is one more entry. The import `./copy.ts?script` is a `PageScript`, and a resumed page writes its tag in `<head>`, which starts it when the document is parsed ([A script of your own](/head#a-script-of-your-own)):

```tsx
import { component$ } from "@qwik.dev/core"
import { useHead } from "@hamur/adapter-qwik"
import copy from "./copy.ts?script"

export default component$(() => {
  useHead({ script: [copy] })
  return <button data-copy="">Copy</button>
})
```

### `HeadTitle`, `HeadMeta`, `HeadLink`, `HeadScript`, `HeadStyle`, `HtmlAttrs`, `BodyAttrs`

`component$`s that render nothing and add their props to the head: `HeadTitle` takes `title` and `template`, `HtmlAttrs` and `BodyAttrs` the attributes of `<html>` and `<body>`, the others the attributes of their tag.

### `useRequestEvent`, `useRequestHeaders`, `useRequestHeader`, `useRequestURL`, `useRequestFetch`

The request functions of `hamur/app`, read from the render: on the server the request's event, headers, URL and a `$fetch` that forwards its cookie; in the browser `undefined`, `{}`, the page's URL and the plain `$fetch`.

### `useApp`

`useApp()` is the app context (`AppContext` of `hamur/app`) of the render, as in every library: on the server the request's, in the browser the started client's.

### `usePreviewMode`

`usePreviewMode()` is the function of `hamur/app` without the `app` argument, read from the render: `{ enabled, state }`, enabled by the payload's `draft` or by `?preview=true` on the first URL.

### `setResponseStatus`, `useResponseHeader`, `HttpStatusCode`, `HttpHeader`

`setResponseStatus(status, text?)` and `useResponseHeader(name)` (`[value, set]`) set the server's answer while it has not started, and do nothing in the browser. `HttpStatusCode` (`code`, `text`) and `HttpHeader` (`name`, `value`) do the same from the render and render nothing.

A streamed answer starts at Qwik's first write, unless the render then waits on a `useAsyncData` or `useFetch` entry that is not `lazy`: the answer is held, with what Qwik wrote, until a write finds no such entry running, so the status, head and caught errors that follow the data still set it, in a layout and its page alike. A catch-all page whose entry is missing calls `setResponseStatus(404)` or throws `createError({ status: 404 })` after the await and answers 404. A write while the entries the hold began for still run shows that the render does not wait on them (one a plugin started), and starts the answer. What the render sets after Qwik already wrote with no entry running, such as after 20,000 characters it writes before reaching the await, comes too late for the status. A page that waits on no async data answers at the first write; one whose entry never settles answers nothing until a route rule's `timeout` ends it with 504.

### `ErrorBoundary`, `ErrorBoundaryProps`, `ErrorBoundaryFallbackProps`

`<ErrorBoundary fallback={Fallback}>` shows the `component$` `fallback` in place of its children when one of them throws in a render, a task or an event, on the server and in the browser, through Qwik's `Catch`. The fallback gets `error` and `reset`, a QRL that renders the children again. On the server `error` is masked as the error page masks it, and a boundary that catches before the first byte answers with its error's status (a `createError` status, else `500`); on a page with `meta.scripts: false` the fallback renders in place with no script.

A page's own `_error` is its route boundary: a render error of the page, or of a level below a layout that has one, shows it in the layout with the error's status, and `clearError`, a QRL, is its `clearError` prop: it also renders the level's page again, so Retry shows the page once it no longer throws and the `_error` again when it still does. An error no boundary shows answers the core's error page with its status before the first byte; after it, the error shows in place, as the status is already sent.

### `useError`, `clearError`

`useError(): Readonly<Signal<ErrorPageProps | undefined>>`, the error the component renders under: a route boundary's, or the error page's; `undefined` elsewhere. `clearError(options?)` is `clearError` of `hamur/app` as a QRL, which starts the app's client first on a resumed page.

### Publishing a Qwik library

`scripts/release.ts` compiles the `component$` files of a package that peers on `@qwik.dev/core` with the optimizer in `lib` mode and the `inline` strategy to `dist/<name>.qwik.mjs`, and the published source of each re-exports that file, so an app's build splits it again into its own chunks.
