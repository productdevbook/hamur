# `@hamur/adapter-qwik`

The Qwik 2 adapter. Pages, layouts, the app root and the error page are `component$`s in `.tsx` or `.jsx` files; Qwik's own optimizer compiles them inside Hamur's build, and the browser resumes from the server's HTML. The package is in progress: it builds an app, renders it on the server, resumes it in the browser and navigates; of its components and hooks only `Outlet` is published yet.

```sh
bun add hamur @hamur/adapter-qwik @qwik.dev/core@2.0.0-rc.6
```

```ts
// hamur.config.ts
export default { framework: "qwik" }
```

The only peer is `@qwik.dev/core`, pinned to the one release candidate the adapter is tested on, `2.0.0-rc.6`. The package has no dependency.

## Entries

### `@hamur/adapter-qwik/adapter`

The adapter object Hamur loads for `framework: "qwik"`: name `qwik`, extensions `.tsx` and `.jsx`, `jsx: { runtime: "automatic", importSource: "@qwik.dev/core" }` for the generated `tsconfig.json`, and `resumes: true`. In a production build with no client plugin, no `reports`, `webmcp`, `serviceWorker` or `serverIslands` option and an `app.history` other than `"hash"`, a page the server rendered loads no JavaScript before its first event, and Hamur's client starts on the first hover, focus or click of a link. Any other production build loads Hamur's client on load, still without loading the page's modules. `hamur dev` loads the page's modules on load (`@hamur/adapter-qwik/dev`).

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

The server entry. It sets `globalThis.__QWIK_MANIFEST__` to the client build's symbol mapping before the first render. `render` streams the app into a `hamur-app` container inside the app's root element: the app root, the layout and the pages, each level placed by the `Outlet` of the level above. Qwik's loader is written inline once, every script Qwik writes carries the request's nonce, and a `Pending` streams its value out of order. The container's base is the prefix of the client build's files: `app.cdnURL` or `HAMUR_APP_CDN_URL` when there is one, else `app.baseURL`, then `app.buildAssetsDir`; a `HAMUR_APP_CDN_URL` that is not an absolute `http:` or `https:` URL fails the render as it fails the server's start.

- On a hash document (`server.csp` with hashes) the page renders to a string and the hash of each inline script Qwik runs joins the policy.
- On a page with `meta.scripts: false` the document has no `<script>`: Qwik's loader is left out and every script is removed, so the `q-e:` attributes stay and do nothing. Qwik's own `Catch` that caught an error, or its own `Pending`, needs its inline script there, and the page fails with `Qwik's Catch or Pending on the script-free page /static needs its inline script, which the page does not send; use ErrorBoundary or Await of @hamur/adapter-qwik`.
- `renderComponent` renders a component alone in a `hamur-component` container with no script, under the same rule: `Qwik's Catch or Pending in a component rendered alone needs its inline script, which such output does not send; use ErrorBoundary or Await of @hamur/adapter-qwik`.

Qwik's server keeps a few `MessagePort`s open after a render, so a script that renders a Qwik page once and waits for its event loop to empty (a mail sender run with `bun`) never exits: end it with `process.exit()`.

### `@hamur/adapter-qwik/client`

The browser entry. It imports nothing of Qwik: the document resumes through Qwik's loader on its first event, so `hydrate` renders nothing. `mount`, for a page rendered in the browser only, loads Qwik, Qwik's loader and the app's root, and renders the app into the root element. `update`, on a navigation, hands the new tree, route and data to the app's root through the `hamur-update` document event, which Qwik's loader resumes the container for, and resolves once Qwik has rendered them; a level whose entry did not change keeps its component and its state. Each change of the navigator's state reaches the app through the `hamur-navigation` event.

### `@hamur/adapter-qwik/dev`

`registerSymbols(symbols: Record<string, unknown>): void` holds the segments of a module that `hamur dev` compiled, by the symbol name their QRL carries; a symbol keeps the first segment registered for it, so a module Bun evaluates again in a live page does not replace the segments the page runs with.

Under `hamur dev` Bun's dev bundler gives a segment no URL of its own, so each `$` function stays in its file, the optimizer step appends a `registerSymbols` call with every segment of the file (Qwik's own core included) under its dev symbol, `<name>_<hash>` such as `pages_component_button_q_e_click_Pb0PikIx7P0`, and the server writes `<app.baseURL>_hamur/qwik/<symbol>.js` for each. The dev server answers that URL with a module that waits for the page's modules to register the symbol; a symbol no module of the page registers fails after 10 seconds with `Qwik symbol run_qrl_run_2xRpqnukrhk is not in a module this page loaded` in the console. A production client has none of this.

- An edit of a Qwik file, or of a module it imports, reloads the page; a CSS edit updates the page without a reload.
- An optimizer error shows in Bun's error overlay in the line of the table above, and saving the fix reloads the page.
- Bun's dev bundler gives a module that imports itself a `null` namespace while it evaluates, and Qwik's compiled core imports its own helpers, so the step points those imports at the core's own bindings. A Qwik core whose helper is imported but not exported fails with `@hamur/adapter-qwik: node_modules/@qwik.dev/core/dist/core.qwik.mjs imports _noopQrlDEV from itself and does not export it`.

### `@hamur/adapter-qwik/manifest`

`manifest: { manifestHash: string; mapping: Record<string, string> }`, the `symbol → chunk` mapping of the client build, which the build writes; `manifestHash` is the first 8 hex characters of the SHA-256 of the sorted mapping. `publicPath: string`, the prefix of the client build's files as the build wrote it (empty under `hamur dev`). Imported outside a Hamur build it throws.

### `@hamur/adapter-qwik`

The components and hooks entry.

### `Outlet`

A `component$` that renders the next level of the page's tree: a layout's page, or a parent page's child.

@include samples/qwik/docs-layout.tsx

### Publishing a Qwik library

`scripts/release.ts` compiles the `component$` files of a package that peers on `@qwik.dev/core` with the optimizer in `lib` mode and the `inline` strategy to `dist/<name>.qwik.mjs`, and the published source of each re-exports that file, so an app's build splits it again into its own chunks.
