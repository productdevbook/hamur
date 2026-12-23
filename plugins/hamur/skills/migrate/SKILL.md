---
name: migrate
description: Move an existing app to Hamur, the full-stack web framework (npm package `hamur`), from Nuxt, Next.js, React Router or Remix, TanStack Start, SvelteKit, SolidStart, Fresh, Astro, Vike, a Vite single-page app or any other framework. Use when the user asks to migrate, port or move a project to Hamur.
---

# Move an app to Hamur

This is someone's real project. At every moment the old app must be one `git switch` away.

- Work on a new branch. Commit the files you changed by name, after each step.
- Never run `git stash`, `git reset`, `git clean` or a forced checkout, and never push, deploy, or run migrations or seeds against a database that holds the user's data. A URL that needs tables and a user cannot be compared without them: start a throwaway database for it (a local container is enough), point the app at it, and remove it after.
- Never delete or overwrite a file that git does not track, such as `.env` or a local database.
- Delete nothing of the old app before step 6, but the packages that cannot be installed beside Hamur (step 3). Code that is not moved yet waits in `old/`.
- Never swap a package for a first-party module in passing: the old app must stay one `git switch` away, and a swap changes code that works. A package the report lists with "it runs without" stays installed until step 6.

## 1. Look

Run `git status`. If there are uncommitted changes, show them, ask the user to commit them, and wait. If there is no git repository, ask for one with a first commit.

Read from the code:

- the framework, the UI library and their versions, and the package manager (its lockfile)
- where the app deploys: `vercel.json`, `wrangler.*`, `netlify.toml`, `Dockerfile`, the old config, CI
- every URL it answers: pages, endpoints, redirects, feeds, the sitemap
- where people edit its content: a CMS service, an admin of its own, or Markdown in git
- the checks it has: typecheck, tests, lint

If the old app starts here, start it and save the status, the redirect target and the `<title>` of its URLs in a file outside the repository. You compare with it later. A server that only serves the build may not run the redirects of the old app, as `gatsby serve` does not: take those from the code and the host's config. Hamur needs Bun 1.5.0 or newer (`bun --version`). A built server runs on Bun, or on Node 26 or newer: look which Node the `Dockerfile`, the host and CI use.

## 2. Ask once

Ask only what the code did not tell you, in one message, each question with the answer you would assume:

- What to move first, if the app is too large for one go. Parts can go live one by one: a `proxy` route rule sends the other URLs to the old deployment (`docs/route-rules.md`).
- Where it will deploy, if nothing in the repository says so. If it deploys on a Node older than 26: whether to raise Node or to run the server on Bun.
- What must stay as it is: endpoints that a mobile app, a webhook or another service calls, a login that must survive, a service that cannot change.

If nothing is open, say the plan in a few lines and start. Hamur runs React, Vue, Preact, Svelte, Solid, Qwik, Angular and plain HTML; with another UI library, stop and ask. An app whose pages are templates of the server (EJS, Pug, Handlebars) has no UI library: it moves to plain HTML, and its pages must escape each value they print.

## 3. Set up

Create the branch, then install `hamur`, `@hamur/adapter-<library>` and the versions of the UI library it needs in one command, with the app's package manager. `npm view @hamur/adapter-<library> peerDependencies` prints those versions.

An old framework that needs an older version of the library cannot stay installed beside them, and npm stops with `ERESOLVE`. Then remove it and its plugins first, and tell the user that the old app runs only on its own branch from here on. Do not install with `--force` or `--legacy-peer-deps`. This is so for two:

- Gatsby 5: it needs React 18, and Hamur React 19.3.1 or newer. Remove `gatsby` and each `gatsby-*` package.
- SolidStart: it needs Solid 1, and Hamur Solid 2. The guide of SolidStart has the commands.

In a Fresh app, move the `node_modules` that Deno made out of the project before the install. With it in place two copies of Preact are loaded and every page is empty.

Commit.

The docs of this version are now in `node_modules/hamur/docs/`; every `docs/…` path here is in that folder. Read `docs/agents/hamur.md`, then `docs/migration.md`: its table names the guide of each framework, and the codemod if there is one. Read the guide. Where a guide starts with `bun remove`, leave that for step 6, unless the packages cannot stay.

**With a codemod**, run it before you write any file of the new app:

1. `bunx hamur migrate <from>` writes only `hamur-migration.md`, the list of what the app uses and what replaces it. Read it and commit it; the next command refuses uncommitted changes. A `manual` row that names a module and says "it runs without" stays as it is. One that says "it needs" cannot run on Hamur: replace it in the part that moves its feature, after you read the page of the module.
2. `bunx hamur migrate <from> --write --dry-run` shows the rewrite: each file it rewrites, each file it **moves** (images and fonts too, copied byte for byte) and each file it **deletes**, such as the old framework's entry files. Read the deletes before the next step; nothing is deleted without `--write`.
3. `bunx hamur migrate <from> --write` does it. Commit this alone, so `git` can bring back a deleted file. The new `hamur-migration.md` lists what is left, and a move it refused because the target exists. If the new `hamur.config.ts` imports a module, install it now: no `hamur` command runs with a config that does not load.

**Without a guide** (a Vite single-page app, Express, Gatsby, …), make the list yourself from `docs/directory-structure.md`, `docs/routing.md`, `docs/data.md`, `docs/handlers.md` and `docs/server.md`: each route becomes a page, each endpoint a handler with a `route`, each thing the server puts into a page a handler that the page calls. A single-page app can start with `ssr: false` (`docs/rendering-modes.md`). A backend in another language keeps running; handlers call it. Once `hamur` is installed, run `bunx hamur module replaces --format json` and read each row's `note` and the page of its module before you replace the package.

**Then, for every app:**

1. `git mv` what is left of the old framework's code and config to the same path below `old/`: routes, `src/`, its config file, its `tsconfig.json`, and of a Vite app also `index.html`, `tsconfig.app.json` and `tsconfig.node.json`. A `server/` of the old app goes there too, since Hamur reads that folder. What the codemod wrote or moved stays, with the files it imports, and so do `public/`, the database files and their migrations, scripts and CI. Source files in `static/` move to `public/` with `git mv static public`. In a Gatsby app `public/` is the build output: move that one out of the repository first, or an old `public/index.html` answers instead of the page, and remove `public` from `.gitignore`. The code that opens the database moves into `server/` (step 5). From now on `old/` is the list of what is left to move. If the codemod left more pages broken than you can fix in one part, put those into `old/` too.
2. `bunx hamur init <a new folder outside the repository> --framework <library>` writes a fresh app. Take over what yours lacks: the `scripts` (not `test` when the app has no tests), `imports` and `devDependencies` of `package.json`, `tsconfig.json`, `hamur.config.ts`, the lines of `.gitignore`. Never run `init` in the app itself.
3. Run the install again, so that everything `package.json` and `hamur.config.ts` name is there.
4. `bunx hamur agents` writes the Hamur rules into `AGENTS.md`.
5. Add `.hamur`, `.output` and `old` to what the app's linter and formatter ignore.

## 4. Move it part by part

In this order: config and environment, the layout with its styles, one page from its data to its screen, the other pages, forms and other writes, endpoints, login and request middleware, tests, CI and deploy files. `postinstall` is `hamur typegen` and `hamur` runs on Bun, so a CI job that installs with npm or pnpm needs Bun first (`oven-sh/setup-bun` on GitHub Actions) or its install fails. An app on Nuxt UI needs the files of `docs/nuxt-ui.md`.

For each part, `git mv` its files out of `old/` and rewrite them with the guide's tables. Then run:

```sh
bunx hamur typecheck
bunx hamur build
bunx hamur preview --check
```

Link types know only the pages that exist: a link to a page that has not moved yet fails `typecheck`. So the page of the third part and the other pages are one part when they link to each other. `preview --check` requests only `/` and the prerendered pages, so a green check says nothing about the others. Run the app's tests and its linter too. Then start `bunx hamur preview` in the background, request the URLs of the part, and stop it: status, redirect and title are those you saved. Commit. Do not start the next part on a red check, and do not make one green with `any`, `@ts-ignore` or a deleted test.

When you do not know a name, search `node_modules/hamur/docs/`. Never carry a name over from the old framework because it looks right. When Hamur does not do what its docs say, the skill `report` of this plugin reports it; then go on with a workaround.

## 5. What goes wrong most

- **Secrets in the browser.** Files in `app/` and `shared/` run in the browser too. Never import a value from `server/` there; `import type` is fine, and handlers come from `#server`. The build refuses the rest. Do not get past it by copying the value into `app/`, `shared/` or the public config: write a handler.
- **Server code outside `server/`.** Only files in `server/`, `.server.ts` files, and files that import `hamur/server-only` are refused when client code imports them. A database module that stays in `lib/` has no guard: move it to `server/` (and change the paths in `drizzle.config.ts` and the like), or put `import "hamur/server-only"` at its top.
- **A package that picks its web build under Bun.** A call can fail that worked on Node, as Stripe's `webhooks.constructEvent` does; use the async variant (`constructEventAsync`) and test a real webhook.
- **Too much data.** Whatever a handler returns is sent to the browser. A Server Component could read a whole row and show one field; a handler must return only that field.
- **Open handlers.** Anyone can call a handler that a page uses. The old middleware or layout that guarded the page does not guard it: check the user in the handler (`docs/sessions-and-security.md`).
- **Form posts from another site.** A browser that posts a form from another site, as an identity provider's callback does, gets a 403 `Cross-origin request blocked`. A server that calls an endpoint is not refused. List the site's origin on the route it posts to: `routeRules: { "/callback": { originCheck: { allow: ["https://…"] } } }` (`docs/sessions-and-security.md`).
- **Copied types.** Do not write types for what a handler returns, and do not make a `shared/types.ts`. They are inferred (`docs/typescript.md`).
- **Environment variables** keep their value but may change their name (`docs/environment.md`). Write down each new name: the host needs it before the first deploy.

## 6. Finish

When every URL of step 1 answers as before, tell the user:

- what moved, and every difference a visitor or another service can notice
- the new environment variables and the deploy steps
- what is left to delete: `old/`, `hamur-migration.md`, the old framework's packages
- when people edit the content in a CMS service or an admin of the app's own: that Hamur has a CMS with an admin, `@hamur/cms` (`docs/cms.md`), which keeps pages, posts and media in the app's own database. Say it once; moving to it is a project of its own, after this one
- the packages that stay beside a first-party module (`bunx hamur module replaces` lists them); the skill `improve` offers to swap them

Ask before you delete. After a yes, delete it in one commit and run the checks again. The user merges and deploys. The skill `improve` of this plugin then replaces what Hamur already does.
