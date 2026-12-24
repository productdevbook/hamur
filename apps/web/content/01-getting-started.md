# Getting started

Make a Hamur app with two pages and a server endpoint in five minutes. To look around first with nothing to install, open the [playground](/playground).

## What you need

Install [Bun](https://bun.sh) 1.5.0 or newer. Hamur uses it to run and build your app.

## Create an app

This makes a React app in the folder `my-app` and installs its packages:

@include samples/init.sh

`--framework` also takes `vue`, `preact`, `svelte`, `solid`, `angular`, `qwik` and `html`.

## Run the dev server

@include samples/dev.sh

Open `http://localhost:3000`. The React starter shows the heading "my-app" and a button that counts your clicks. The plain HTML starter has no counter.

In the guides, run `hamur` commands from the app folder with `bunx`, for example `bunx hamur typegen`. The scripts in `package.json` already find the local command.

## Change the first page

Open `app/pages/index.tsx`, change `<h1>my-app</h1>` to `<h1>Hello, Hamur</h1>` and save. The browser shows the new title right away.

## Add a second page

Every file in `app/pages/` is a page, and its name is the URL. Create `app/pages/contact.tsx`:

@include samples/my-app/app/pages/contact.tsx

Open `http://localhost:3000/contact` to see it.

## Add a handler

A handler is a function that runs on the server. Create `server/time.ts`:

@include samples/my-app/server/time.ts

Then export it from `server/index.ts`, next to the two the app came with:

@include samples/my-app/server/index.ts

`http://localhost:3000/api/time` now answers with the time as JSON.

To show it on the first page, replace `app/pages/index.tsx` with this:

@include samples/my-app/app/pages/index.tsx

The page shows the server's time. Reload it and the time changes.

## Build and preview

Stop the dev server with Ctrl+C, then build the app and run the build:

@include samples/build-preview.sh

`http://localhost:3000` shows the same app, now built for production. The build is in `.output/`.

## Upgrade

`hamur upgrade` moves `hamur`, its adapter and its modules to the new version, and writes that exact version for each: every package is released with `hamur`'s version and accepts only that `hamur`. When an installed package does not accept the installed `hamur`, `hamur dev`, `hamur build` and `hamur info` say so: `@hamur/adapter-react 0.0.4 and hamur 0.1.0 are out of step (it accepts hamur >=0.0.4 <0.1.0); run hamur upgrade`.

## Where to go next

- [Routing](/routing): pages with parameters, layouts and links.
- [Data](/data): load data from your handlers.
- [Styling](/styling): add CSS to your pages.
- [CMS](/cms): an admin where people write pages and posts.
- [Deploy](/deploy): put the app online.
- [CLI](/cli): every command, and the other starters of `hamur init`.
