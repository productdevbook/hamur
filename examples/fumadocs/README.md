# fumadocs

A docs site on Hamur React with [Fumadocs](https://fumadocs.dev): `fumadocs-ui` for the layout, sidebar and dark mode, MDX through the Bun plugin of `fumadocs-mdx`, search at `/api/search`, and Tailwind v4 through `@hamur/css` with `@tailwindcss/postcss`. `@hamur/fumadocs` gives Fumadocs the router of Hamur.

| URL           | What                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------- |
| `/`           | the home page, `HomeLayout`                                                                    |
| `/docs`       | `app/pages/docs/[[...slug]].tsx`: `DocsLayout` with the page tree, `DocsPage` and the MDX body |
| `/api/search` | `server/docs.ts`, the search handler of `fumadocs-core`, a raw handler                         |

## Needs a fix of fumadocs-mdx

The example uses `fumadocs-mdx` 15.6.4. Its Bun plugin fails under `Bun.build` (`hamur build`) until [fuma-nama/fumadocs#3921](https://github.com/fuma-nama/fumadocs/pull/3921) is released: the bundler resolves no import with a query by itself, and the `import()` of the macro evaluator goes to the runtime, which does not see the plugin. Apply the change of that pull request (commit `44e14338b` of `productdevbook/fumadocs`, branch `hamur`) to `fumadocs-mdx` before `hamur build`, for example with `bun patch fumadocs-mdx`.

The repository has no `patchedDependencies` yet, so the example carries no patch, and it is not built in CI.

TODO: when fuma-nama/fumadocs#3921 is released, set `fumadocs-mdx` to that version and add the example to the build tests in `tests/examples.test.ts`.

## Run it

Install once at the repository root with `bun install`, then in this folder:

```sh
bun run dev      # dev server with hot reload on http://localhost:3000
bun run build    # production build into .output/, needs the fix above
bun run preview  # serves .output/ on http://localhost:3000
```
