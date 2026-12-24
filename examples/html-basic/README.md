# html-basic

A small Hamur app on html (`@hamur/adapter-html`): pages in `app/pages/` (`.ts` files), a default layout with links, a page that gets its data from a handler with `useAsyncData`, and a handler with a route. With html a page is a function that returns a string, and it must escape every value it interpolates: the pages here pass route parameters, handler data and the route path through `escapeHtml` in `app/utils/escape.ts`. Only the HTML that `Link` and `Outlet` return goes in as it is.

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/html-basic).

| URL           | What                                                                                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`           | the home page, with the current route path                                                                                                                                      |
| `/about`      | a static page                                                                                                                                                                   |
| `/blog/hello` | `blog/[slug]`: calls the `getPost` handler of `server/post.ts` with `useAsyncData` and shows its title and the time it ran; the server waits for it, so it is in the first HTML |
| `/api/hello`  | `server/hello.ts`, a handler with a `route`, exported from `server/index.ts`; it answers JSON                                                                                   |

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # production build into .output/
bun run preview  # serves .output/ on http://localhost:3000
```

Add `--port <n>` to `dev` or `preview` for another port, as in `bun run dev --port 4000`.

`useHead` takes an object here, because the data is plain values read once per render.
