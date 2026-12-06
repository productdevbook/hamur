# `@hamur/adapter-qwik`

The Qwik 2 adapter. Pages, layouts, the app root and the error page are `component$`s in `.tsx` or `.jsx` files; Qwik's own optimizer compiles them inside Hamur's build, and the browser resumes from the server's HTML. The package is in progress: it builds an app and renders its page level, and its components and hooks are not published yet.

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

The adapter object Hamur loads for `framework: "qwik"`: name `qwik`, extensions `.tsx` and `.jsx`, `jsx: { runtime: "automatic", importSource: "@qwik.dev/core" }` for the generated `tsconfig.json`.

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

The server entry. It sets `globalThis.__QWIK_MANIFEST__` to the client build's symbol mapping before the first render, and renders the page level with `renderToStream` into a `hamur-app` container that loads Qwik's loader inline. The container's base is the prefix of the client build's files: `app.cdnURL` or `HAMUR_APP_CDN_URL` when there is one, else `app.baseURL`, then `app.buildAssetsDir`.

### `@hamur/adapter-qwik/client`

The browser entry. The document resumes on its first event, so nothing runs on load.

### `@hamur/adapter-qwik/dev`

`registerSymbols(symbols: Record<string, unknown>): void` holds the segments of a module that `hamur dev` compiled, by the symbol name their QRL carries.

### `@hamur/adapter-qwik/manifest`

`manifest: { manifestHash: string; mapping: Record<string, string> }`, the `symbol → chunk` mapping of the client build, which the build writes; `manifestHash` is the first 8 hex characters of the SHA-256 of the sorted mapping. `publicPath: string`, the prefix of the client build's files as the build wrote it (empty under `hamur dev`). Imported outside a Hamur build it throws.

### `@hamur/adapter-qwik`

The components and hooks entry; it exports nothing yet.

### Publishing a Qwik library

`scripts/release.ts` compiles the `component$` files of a package that peers on `@qwik.dev/core` with the optimizer in `lib` mode and the `inline` strategy to `dist/<name>.qwik.mjs`, and the published source of each re-exports that file, so an app's build splits it again into its own chunks.
