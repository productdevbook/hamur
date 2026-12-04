# render-modes

One app per UI library, `react/`, `preact/`, `vue/`, `svelte/`, `solid/` and `html/`, with a page for each rendering mode of the [rendering modes](../../apps/web/content/04.5-rendering-modes.md) guide. The pages are the same in every library; each one is written in that library's own form.

| URL                   | Mode                                                                                | Set by                                                                                  |
| --------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `/`                   | SSR                                                                                 | the default                                                                             |
| `/streamed`           | streamed SSR, with a deferred value shown through `Await`                           | the default; `meta.rules: { stream: true }` in vue, which streams only when a page asks |
| `/spa`                | SPA                                                                                 | `meta.ssr = false`                                                                      |
| `/data-only`          | `"data-only"`, the loads run on the server and the page renders in the browser      | `meta.ssr = "data-only"`                                                                |
| `/script-free`        | script-free, no JavaScript in the document                                          | `meta.scripts = false`                                                                  |
| `/prerendered`        | prerendered, written as a file at build                                             | `meta.rules: { prerender: true }`                                                       |
| `/cached`             | cached, the answer is kept for 60 seconds                                           | `meta.rules: { swr: 60 }`                                                               |
| `/island`             | island page, only the counter hydrates                                              | `meta.hydrate = "islands"` and `app/islands/Counter`                                    |
| `/server-only`        | server-only page, never hydrated                                                    | `meta.serverOnly = true`                                                                |
| `/server-island`      | a server island in its own request                                                  | `app/server-islands/Cart` and `ServerIsland`                                            |
| `/shell` (react only) | partial prerendering: a stored shell, then the deferred value and the server island | `meta.rules: { prerender: "shell" }`                                                    |

Island pages, server islands and the shell need `experimental.islands`, which each `hamur.config.ts` sets. Server islands seal their props with the app key, so run the built server with `HAMUR_KEY` set; `hamur create-key` prints one. Only react builds `/shell`: the other adapters' `Await` does not yet write a held value as its fallback, and the build refuses the rule for them.

## Build it

`tests/examples.test.ts` builds all six apps in CI, with the adapters and their libraries linked in, and checks what each page answers. These folders have no `package.json`, so the workspace does not install them. To run one by hand, copy its folder outside the repository, add `hamur`, the adapter and the library of the app as dependencies, run `bun install`, then `bunx hamur dev`.
