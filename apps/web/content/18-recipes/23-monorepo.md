# Monorepo

Goal: two Hamur apps in one Bun workspace share a layout, a component, a handler and a module's options through a layer package. The runnable sample is `examples/monorepo/`: the package `packages/base/` and the apps `apps/web/` and `apps/admin/`, all on the `html` adapter. [Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/monorepo). Copy the folder out of the Hamur repository before you install it, so that it is a workspace of its own.

1. List the packages and the apps in the root `package.json`, and put the dependencies every part needs there:

@include examples/monorepo/package.json

2. Make the shared package a [layer](/layers). Its `exports` gives the layer's config as the package's default and the files below `app/` under `./app/*`:

@include examples/monorepo/packages/base/package.json

@include examples/monorepo/packages/base/hamur.config.ts

Its `app/layouts/default.ts`, `app/components/card.ts` and `server/` folder are what the apps share: both get the default layout and answer `/api/health`.

3. Depend on the package with `workspace:*` and use its layer:

@include examples/monorepo/apps/web/package.json

@include examples/monorepo/apps/web/hamur.config.ts

A layer's component is not registered in the app: a page imports it by the package name and the file's path:

@include examples/monorepo/apps/web/app/pages/index.ts

4. Change what one app needs. `apps/admin/` lists a layer of its own folder before `base()`, so that layer's default layout replaces the shared one. It also calls `seo()` again, and the app's options win over the layer's: its `/robots.txt` disallows `/`, while the web app's disallows `/drafts/`:

@include examples/monorepo/apps/admin/hamur.config.ts

5. Install once, at the root. Bun installs the dependencies of every member and links `@acme/base` for the apps that depend on it:

```sh
bun install
```

6. Develop one app from its folder, each in its own terminal. The web app is on port 3000, and the admin app's `dev` script takes port 3001:

```sh
cd apps/web && bun run dev
cd apps/admin && bun run dev
```

7. Build both apps from the root. The root `build` script runs `hamur build` in one app and then in the other:

```sh
bun run build
```

8. Check the types in each app's folder. Each app has its own `tsconfig.json`, which extends the one [`hamur typegen`](/typescript) writes to that app's `.hamur/`, and its `typecheck` script runs typegen and then `tsc`:

```sh
cd apps/web && bun run typecheck
cd apps/admin && bun run typecheck
```

9. Deploy each app on its own. Each build writes its own `.output/`, `apps/web/.output/` and `apps/admin/.output/`, and each takes its own [preset](/deploy). To put both under one host, see [Multi-zones](/recipes/multi-zones).

See also: [Layers](/layers), [Modules](/modules), [TypeScript](/typescript), [Deploy](/deploy).
