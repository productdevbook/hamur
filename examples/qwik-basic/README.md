# qwik-basic

A small Hamur app on Qwik (`@hamur/adapter-qwik`): pages in `app/pages/` (`.tsx` files, each a `component$`), a default layout with links, a page with `reads`, and a handler with a route.

| URL           | What                                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`           | the home page, with a counter and the current route path                                                                                                                  |
| `/about`      | a static page                                                                                                                                                             |
| `/blog/hello` | `blog/[slug]`: its `reads` call a function of the page that returns the title and the time it ran, on the server for the first render and in the browser for a navigation |
| `/api/hello`  | `server/hello.ts`, a handler with a `route`, exported from `server/index.ts`; it answers JSON                                                                             |

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # production build into .output/
bun run preview  # serves .output/ on http://localhost:3000
```

Add `--port <n>` to `dev` or `preview` for another port, as in `bun run dev --port 4000`.

The counter on the home page is a `useSignal`. The server renders the page, the browser resumes it from the HTML without running the page's code first, and the first click on the button loads what it needs.

`useHead` takes a function here (`useHead(() => ({ ... }))`), because the data is a signal and the function is read again on each render, so the title follows it.
