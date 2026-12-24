# monorepo

A Bun workspace with one layer package and two Hamur apps on html (`@hamur/adapter-html`) that use it.

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/monorepo).

The [Monorepo recipe](https://server.hamur.dev/recipes/monorepo) walks through how it is wired, run, typed and deployed.

| Folder                     | What                                                                                                                                                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/base/`           | the layer `@acme/base`: its `hamur.config.ts`, a default layout, the `Card` component, the handler `/api/health` and `@hamur/seo` with a `robots.txt` that disallows `/drafts/` |
| `apps/web/`                | `use: [base()]`: its own pages, the base layout, `Card` on `/`                                                                                                                  |
| `apps/admin/`              | `use: [theme(), base(), seo({ … })]`: its own pages, the local layer `layers/theme/` and a `robots.txt` that disallows `/`                                                      |
| `apps/admin/layers/theme/` | a layer in the app's folder whose default layout replaces the base one, in admin only                                                                                           |

## What it shows

- **A layer from a package.** `packages/base/package.json` exports its config as the package's default (`"."`) and its `app/` files under `./app/*`. The apps import it by name, `import base from "@acme/base"`, and a page imports the component by path, `@acme/base/app/components/card.ts`. The layer's root is the folder of its `package.json`, so Hamur finds its `app/` and `server/` through the workspace link in `node_modules`.
- **Two apps share it.** Both apps answer `/api/health` from `packages/base/server/index.ts`, and both render the `Card`. A change to the layer is a change to both apps.
- **A local layer.** `apps/admin/layers/theme/` has no `package.json`, so its root is the folder of its `hamur.config.ts`. Admin imports it by path and lists it before `base()`: the order of `use` is the priority order, so the theme's `app/layouts/default.ts` wins over the base one. The web app does not list it and keeps the base layout.
- **The app's call wins.** The base layer calls `seo()` with `robots.groups`, and admin calls `seo()` again with its own `robots.groups`. The calls of one module are merged with the app's first, so admin's `/robots.txt` disallows `/` while web's keeps `/drafts/`.

## The wiring

The workspace root lists `packages/*` and `apps/*` and holds the dependencies every part needs: `hamur`, `@hamur/adapter-html`, `@hamur/seo`. `bun install` puts them in the root `node_modules`, which the apps and the layer all read, and links `@acme/base` there because both apps depend on `"@acme/base": "workspace:*"`.

Inside this repository the folder is one member of the repository's own workspace, and Bun reads no `workspaces` below the root, so `apps/` and `packages/` are not installed here. `tests/examples.slow.test.ts` copies the folder out, links the packages and `@acme/base` the way `bun install` does, builds both apps and checks what they answer.

## Run it

Copy this folder outside the repository, then in it:

```sh
bun install
bun run build   # both apps, each into its .output/
```

Then run `bun run dev` in `apps/web/` (http://localhost:3000) and in `apps/admin/` (http://localhost:3001).
