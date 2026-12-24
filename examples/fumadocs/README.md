# fumadocs

A docs site on Hamur React with [Fumadocs](https://fumadocs.dev): `fumadocs-ui` for the layout, sidebar and dark mode, MDX through the Bun plugin of `fumadocs-mdx`, search at `/api/search`, and Tailwind v4 through `@hamur/css` with `@tailwindcss/postcss`. `@hamur/fumadocs` gives Fumadocs the router of Hamur.

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/fumadocs).

| URL           | What                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------- |
| `/`           | the home page, `HomeLayout`                                                                    |
| `/docs`       | `app/pages/docs/[[...slug]].tsx`: `DocsLayout` with the page tree, `DocsPage` and the MDX body |
| `/api/search` | `server/docs.ts`, the search handler of `fumadocs-core`, a raw handler                         |

The example uses `fumadocs-mdx` 15.6.5, whose Bun plugin works under `hamur build` as published; the app has no patch.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # production build into .output/
bun run preview  # serves .output/ on http://localhost:3000
```
