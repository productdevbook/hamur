# angular-basic

A small Hamur app on Angular (`@hamur/adapter-angular`): pages in `app/pages/` (standalone components in `.ts` files), a default layout with links, a page that gets its data from a handler with `useAsyncData`, and a handler with a route.

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/angular-basic).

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

`injectHead` takes a getter here (`injectHead(() => ({ ... }))`), because the data is a signal and the title must follow it.

The Angular compiler runs on TypeScript 6.0, and TypeScript 7 does not ship the JavaScript API it needs, so this example lists `typescript` `~6.0.3`. `bun run typecheck` writes the types with `hamur typegen`, then runs `tsc`; the build checks the templates strictly.
