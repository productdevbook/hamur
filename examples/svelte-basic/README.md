# svelte-basic

A small Hamur app on Svelte (`@hamur/adapter-svelte`): pages in `app/pages/` (`.svelte` files), a default layout with links, a page that gets its data from a handler with `useAsyncData`, and a handler with a route.

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/svelte-basic).

| URL           | What                                                                                                                                                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/`           | the home page, with a counter and the current route path                                                                                                                        |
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

`useHead` takes a getter here (`useHead(() => ({ ... }))`), because the data is reactive and the title must follow it.

`bun run typecheck` writes the types with `hamur typegen`, then runs `tsc` and `svelte-check`, so the `.svelte` files are checked too. They need `typescript` 6, the newest version `svelte-check` loads, so this example lists its own `typescript` `~6.0.3`.
