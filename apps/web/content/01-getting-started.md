# Getting started

Make a Hamur app with two pages and a server endpoint in five minutes.

## What you need

Install [Bun](https://bun.sh) 1.4.4 or newer. Hamur uses it to run and build your app.

## Create an app

This makes a React app in the folder `my-app` and installs its packages:

@include samples/init.sh

`--framework` also takes `vue`, `preact`, `svelte`, `solid`, `angular` and `html`.

## Run the dev server

@include samples/dev.sh

Open `http://localhost:3000`. You see a page with the title "my-app" and a button that counts your clicks.

## Change the first page

Open `app/pages/index.tsx`, change `<h1>my-app</h1>` to `<h1>Hello, Hamur</h1>` and save. The browser shows the new title right away.

## Add a second page

Every file in `app/pages/` is a page, and its name is the URL. Create `app/pages/contact.tsx`:

@include samples/my-app/app/pages/contact.tsx

Open `http://localhost:3000/contact` to see it.

## Add a handler

A handler is a function that runs on the server. Create `server/time.ts`:

@include samples/my-app/server/time.ts

Then export it from `server/index.ts`, next to the one the app came with:

@include samples/my-app/server/index.ts

`http://localhost:3000/api/time` now answers with the time as JSON.

To show it on the first page, replace `app/pages/index.tsx` with this:

@include samples/my-app/app/pages/index.tsx

The page shows the server's time. Reload it and the time changes.

## Build and preview

Stop the dev server with Ctrl+C, then build the app and run the build:

@include samples/build-preview.sh

`http://localhost:3000` shows the same app, now built for production. The build is in `.output/`.

## Where to go next

- [Routing](/routing): pages with parameters, layouts and links.
- [Data](/data): load data from your handlers.
- [Styling](/styling): add CSS to your pages.
- [Deploy](/deploy): put the app online.
- [CLI](/cli): every command, and the other starters of `hamur init`.
