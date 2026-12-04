# Getting started

Hamur is a full-stack web framework for Bun. This page creates an app on the `html` library, runs it, and builds it.

## From a checkout

The packages are not on npm yet, so `bunx hamur init` and the `bun install` of a starter do not resolve. The name `hamur` on npm belongs to an unrelated package, not to this project, so never install it from the registry. Use a checkout of the repository:

1. Clone it, install, and register every public package with Bun. `bun run link` runs `bun link` in `packages/hamur` first, then in each other package that is not `"private": true`, and prints one `bun link <name>` line for each.
2. Create the app with the cloned CLI. The sample uses `react`; for another library pass `--framework <library>`. Skip the `bunx` command in the next section: the app already exists.
3. In the app, add the packages with `link:` specifiers. `bun link --save` keeps an existing version range, so use `bun add`, which rewrites the entries and installs. For another library add `@hamur/adapter-<library>@link:@hamur/adapter-<library>`.

@include samples/link-local.sh

A `file:` or `link:` dependency on a package directory (`"hamur": "link:../hamur/packages/hamur"`) stops `bun install` with `Workspace dependency "hamur" not found`: the package manifests list `hamur` as `workspace:*`, which only the checkout can resolve. Link with `bun link` as above.

Delete this once `hamur` is on npm.

## Create an app

`hamur init` writes a starter app into a directory. Run it with `bunx`, which fetches the `hamur` package. Pass the library with `--framework`: one of `react`, `vue`, `preact`, `svelte`, `solid` or `html`. The command refuses a directory that is not empty unless you add `--force`. With `--force` it overwrites the starter's files, including `package.json`, and replaces `{{name}}` only in the files it writes from the template; your other files are left alone. It refuses to write through a symbolic link.

@include samples/init.sh

The starter has a `package.json` with the scripts `dev`, `build`, `preview`, `typecheck` (`hamur typecheck`: it writes the types, then runs `tsc`, `vue-tsc` or `svelte-check` from the app's own `node_modules`, so `.vue` and `.svelte` files are checked, with TypeScript 6 as the `typescript` of those two starters), `test` (`bun test`) and `postinstall` (`hamur typegen`), a `tsconfig.json` that references the four generated contexts (see [Modules](/modules#types)), a `hamur.config.ts`, a `test/app.test.ts` that builds the app with `setup()` from `hamur/test` and asserts that `/` answers 200, and the `app/` and `server/` folders described in [Directory structure](/directory-structure).

### Starters, templates and the install

That starter is the `basic` template, the default of `--template`. It is part of `hamur` and makes no request. `--template` takes three other kinds of value:

- `list` prints each template with its description and the libraries it is written for, and makes no request.
- A **starter** name: `blog`, `docs`, `api`, `graphql`, `i18n`, `realtime` or `saas`. `init` downloads the `@hamur/starters` package of the same version as `hamur` from the registry (`npm_config_registry`, else `https://registry.npmjs.org`) and writes the folder for your `--framework`. A library the starter is not written for fails: `Starter "blog" has no vue version; it supports react, html`.
- A **template archive**: `github:<owner>/<repo>[/<path>][#<ref>]` (or `gh:`), `gitlab:<owner>/<repo>[/<path>][#<ref>]`, or the `https:` URL of a `.tar.gz`. It is downloaded with a 60 s, 100 MB limit and unpacked to at most 500 MB and 50 000 files; `HAMUR_LAYER_AUTH` is sent as a bearer token to GitHub and GitLab only. `init` prints the URL it downloads. An archive with an absolute path, a `..` segment, a drive letter or a `.git` folder, or a symbolic or hard link inside the template's folder, fails before anything is written, for example `Template archive "gh:acme/site#v2" has an unsafe path "../x"`. A template is code you run next, so read it first.

Starters and archives are written as `basic` is: `{{name}}` becomes the app's name in every text file, `_gitignore` becomes `.gitignore`, and `--force` replaces only the files the template has.

`--package-manager bun|npm|pnpm|yarn` sets the install command in the printed next steps; the default is the tool that ran the command (`npm create`, `pnpm create`, `yarn create`, `bun create`), else `bun`. `--install` runs that install in the new app. `--git-init` runs `git init` there; inside an existing repository it prints `Already inside a git repository; skipped git init`, and without `git` on `PATH`, `git not found; skipped git init`.

@include samples/init-template.sh

### Answer questions instead

`bun create hamur my-app` runs `hamur init` of the same version through `bunx`, so Bun must be installed; `npm create hamur` and `pnpm create hamur` run the same script and print `create-hamur needs Bun; install it from https://bun.sh` when `bunx` is missing. Every argument goes to `hamur init`. Without `--framework`, in a terminal, `init` asks for the library, the starter, the package manager, whether to install now, whether to run `git init`, and which first-party modules to add; arrow keys move, Space selects and Enter confirms, Ctrl+C or Ctrl+D leaves with exit 130 and writes nothing. A flag you pass answers its own question. `--modules seo,i18n` adds modules to the new app's `modules` and `dependencies` without a question: a first-party name or package, or a scoped package of your own; an unknown or unsupported one fails before anything is written. Without a terminal and without `--framework`, `init` exits 1 with `Missing --framework <id> (one of: react, vue, preact, svelte, solid, html)`.

@include samples/init-create.sh

## Configure it

`hamur.config.ts` default-exports the config. The only key the starter sets is the library:

@include samples/config.ts

## Run the dev server

`hamur dev` starts the dev server with hot reload on `http://localhost:3000`. Use `--port` and `--host` to change them.

@include samples/dev.sh

- When the default port is busy, the server takes the next free one, up to 10 ports on, and logs `Port 3000 is in use, using 3001`. A port you chose (`--port`, `PORT` or `devServer.port`) is never replaced: if it is busy the command exits with code 1 and prints `Port <n> is in use; pick another with --port`.
- `--host` with no value listens on `0.0.0.0`, as `--host 0.0.0.0` does. The `Local:` line then shows `localhost`, and one `Network:` line per network interface follows it.
- `hamur --help` lists the commands and `hamur --version` prints the version of `hamur`.
- `--open` opens the `Local:` address in your browser once, when the server first serves: `--open=/about` opens that path of the app, and a bare `--open` opens `/`. A restart does not open it again. `devServer.open` (`true` or a path starting with `/`) does the same from the config, and the flag wins. `BROWSER` names another opener, and `BROWSER=none` opens nothing.
- `--qr` prints a QR code of the first `Network:` address under the `Network:` lines, so a phone on the same network can open the app. It needs a listening address of `0.0.0.0` (`--host` with no value, or `devServer.host`), and fails with `--qr needs a wildcard host; pass --host or set devServer.host to "0.0.0.0"` otherwise.
- With `app.origin` or `HAMUR_ORIGIN` set, `hamur dev` also prints `Public: <origin>` and accepts requests for that origin's host. The `headers` of a matching `routeRules` entry are sent with the files in `public/` and the imported assets that `hamur dev` serves, as they are in a build.
- In a terminal, `hamur dev` logs `press h + enter to show help` and reads one shortcut per line: `r` restarts the server, `u` prints the addresses again, `o` opens the app in your browser, `c` clears the terminal, `q` quits and `h` lists them. Any other text logs `Unknown shortcut "x"; press h + enter to show help`. Shortcuts are off when `CI` is set or standard input is not a terminal; `HAMUR_DEV_SHORTCUTS=1` turns them on and `HAMUR_DEV_SHORTCUTS=0` off.
- After `Local:`, and after each restart, `hamur dev` requests its own client bundle once, so the first page you open does not wait for Bun to bundle it. `devServer.warmup` lists more paths of the app to request then, one at a time, such as `["/", "/pricing"]`: each renders on the server and runs its `load` and middleware like a visit, so list pages that only read. These requests carry `x-hamur-warmup: 1` and are left out of the request log, the metrics and the traces; one that fails logs `Warmup /pricing failed: status 500` at the `debug` level (`hamur dev --debug` or `HAMUR_LOG_LEVEL=debug`). Each entry must start with `/`: `devServer.warmup entry "pricing" must start with "/"`.
- `--inspect` starts each server process of `hamur dev` with Bun's inspector on `127.0.0.1:9229`, and `--inspect=9339` or `--inspect=0.0.0.0:9339` picks another port and address. `hamur dev` prints `[hamur] Debugger: ws://127.0.0.1:9229/hamur` after `Local:`; the path is always `/hamur`, so the address stays the same when a server file changes. A debugger attaches to that address, VS Code with `{ "type": "bun", "request": "attach", "name": "Hamur server", "url": "ws://127.0.0.1:9229/hamur" }`. On a server edit the old process finishes its requests (at most 5 s) and ends before the new one starts, so the debugger detaches; attach again to reach the new one. `--inspect-brk` also stops the first process on its first line, so `hamur dev` prints `Debugger:` first and `Local:` once the debugger lets it run; later processes start as with `--inspect`. An IPv6 address is written in brackets: `--inspect=[::1]:9229`. A busy port fails with `Inspector port 9229 is in use; pass --inspect=<port>`.
- `hamur dev` restarts when `hamur.config.*` (or the `--config` file), `bunfig.toml` or a `.env` file changes. If the new config is broken, it logs the error and waits; the server starts again at the next save of one of those files. `--clear-screen` clears the terminal before each restart's output; the first start and output that is not a terminal are left alone.

Attaching a debugger and profiling are in [Debugging](/debugging). What `hamur dev` reports while it runs (the browser console in the terminal, one line per server fetch, slow-call warnings, hydration mismatches) and the toolbar and panel of `@hamur/devtools` are in [Dev server](/dev-server) and [Devtools](/devtools).

`hamur dev --https`, or `devServer.https: true`, serves the dev server over HTTPS with a certificate Hamur makes for you: an ECDSA P-256 key and a self-signed certificate for `localhost`, `127.0.0.1`, `::1` and the `--host` value (under `--host 0.0.0.0`, each network address). They are written to `.hamur/dev/cert/key.pem` (readable by you only) and `.hamur/dev/cert/cert.pem`, valid for 30 days, and reused until a day before they expire or until the names change. `hamur dev` prints `https://` addresses and logs `[hamur] HTTPS with a self-signed certificate; the browser warns until you trust .hamur/dev/cert/cert.pem`. Hamur never adds the certificate to a trust store.

To use a key and a certificate of your own, set `devServer.https` to them; this wins over `--https`. Each of `key`, `cert` and `ca` is PEM text or a path to a PEM file, resolved from the app root; `passphrase` unlocks an encrypted key. `hamur dev` then listens with TLS and prints a `https://` address. Browsers warn about a self-signed certificate.

@include samples/dev-https-config.ts

## Write a page

Every file under `app/pages/` is a page, and its path is its URL. With the `html` library a page is a function that returns a string:

@include samples/page.ts

## Add a handler

Server code is a handler: a typed function in `server/` that pages call and, with a `route`, a URL too. The starter has one in `server/hello.ts`. A handler is reachable only when `server/index.ts` exports it, so the starter's `server/index.ts` holds `export { hello } from "./hello.ts";`.

@include samples/forms/server/hello.ts

`GET /api/hello` answers `{"message":"Hello"}`. A page reads a handler by importing it from `#server`; [Data](/data) shows the calls and [Server](/server) the file that makes a handler reachable. A page that needs a value before it renders adds a `load` file next to it, here `blog/[slug].load.ts` for `blog/[slug].ts`:

@include samples/loader.ts

## Add files with hamur add

`hamur add <template> <name>` writes one file from a template in the extension and form of your library (`.vue` with `<script setup lang="ts">`, `.svelte`, `.tsx` for react, preact and solid, `.ts` for html) and prints `Wrote <path>`. A name may hold folders; each is made.

@include samples/add.sh

The templates are `page`, `layout`, `middleware`, `plugin`, `component`, `error`, `loader`, `handler`, `layer`, `module` and `tool`; `error` takes no name, and `tool` needs `experimental.webmcp`.

- `middleware` writes `app/middleware/<name>.ts` and prints the line that imports it, for `app/pages/_meta.ts` or the page that runs it; nothing runs the file until a page or a `_meta.ts` imports it.
- `page` writes `app/pages/<name>.<ext>`; `--loader` also writes `<name>.load.ts` beside it. `loader <page>` writes only that file, for a page that exists.
- `handler` writes `server/<name>.ts` and appends `export { <name> } from "./<name>.ts";` to `server/index.ts`, which it makes when it is missing. `--route <path>` sets `route` and `--method get|post|put|patch|delete|query` sets `method`; a method other than GET and POST needs `--route`.
- `layer` writes `layers/<name>/hamur.config.ts` and `module` writes `modules/<name>.ts`; each also adds its path to `extends` or `modules` in `hamur.config.ts`. A config that is not `export default defineConfig({ … })` with an object literal is not edited, and nothing is written: add the path yourself.
- A file that exists is refused with `<path> exists; pass --force to replace it` and exit 1, and nothing is written. `--force` replaces it. Every file imports each name it uses, since nothing is auto-imported.

## Add and find modules

`hamur module add <name...>` runs in the current directory (it takes no `root`). A name is a short name of the first-party modules (`i18n` is `@hamur/i18n`; `hamur module search` lists them with the libraries each supports) or any package name. It installs all of them in one call of your package manager (from the lockfile, `bun add` without one), then adds each to `modules` in `hamur.config.ts` with the file's own quotes and indentation, or adds `modules: [...]` as the first key when there is none.

@include samples/module.sh

- `@hamur/i18n is already in modules` changes nothing. A config that is not `export default defineConfig({ ... })` is left alone and the command prints `Add "@hamur/i18n" to modules in hamur.config.ts`, exit 0.
- A first-party module that does not support your library is refused before anything changes: `@hamur/alpine supports html; this app uses react`. A name that is not a package name is refused, and `./x` says to list a local file in `modules` yourself.
- `--dry-run` prints the diffs of `hamur.config.ts` and `package.json` and changes nothing. `--no-install` writes the dependency into `package.json` and skips the install. A failed install exits 1 as `Install failed: bun add @hamur/i18n exited with 1`, with the config untouched.
- `hamur module search [query]` prints the first-party matches, then the npm packages with the keyword `hamur-module` (`npm_config_registry`, else `https://registry.npmjs.org`); without a network it prints the first-party matches and `npm search unavailable: <reason>`, exit 0. `--json` prints `{ firstParty, registry, error? }`.

## Upgrade and clean up

`hamur upgrade` moves `hamur` and every `@hamur/*` package in `dependencies`, `devDependencies` and `optionalDependencies` to one version, `^<version>`, the `latest` release unless `--to` names a version or `next`. It asks the registry (`npm_config_registry`, else `https://registry.npmjs.org`) for the versions and for the new adapter's peer ranges, and raises your library's range when its lowest version no longer fits: `react ^18.3.1` becomes `^19.3.0` when the adapter needs `^19.3.0`. Then it runs the install of your package manager (from the lockfile, `bun install` without one), removes `.hamur/` and prints one line per change and the changelog link. `package.json` keeps its indentation and key order.

@include samples/upgrade.sh

- A new major version stops with `hamur 2.0.0 is a new major; read <changelog> and run hamur upgrade --major`; pass `--major` once you have read it.
- `--dry-run` prints the diff of `package.json` and the changes, and changes nothing. `--no-install` skips the install.
- A registry that cannot be reached is `Cannot reach <registry>: <reason>`, exit 1. A failed install exits 1 and says `package.json` was changed, so run the install again.
- `hamur info` lists a `@hamur/*` package whose version is a minor or major away from `hamur`'s under `Warnings:`, with the line `@hamur/adapter-react 1.1.0 and hamur 1.2.0 are out of step; run hamur upgrade`.
- `hamur info --markdown` prints the report in a fence for an issue, with your home folder written `~`; `--copy` also copies it with `pbcopy`, `wl-copy`, `xclip` or `clip.exe`, and `--json` prints one object. `--json` cannot be combined with `--markdown` or `--copy`.
- `hamur docs [topic]` prints the URL of a docs page; `--open` opens it in the browser (`BROWSER` names the program, `none` disables it).

`hamur cleanup` removes the build, output and cache directories (`buildDir`, `outputDir` and `cacheDir`; `.hamur`, `.output` and `node_modules/.cache/hamur` by default) and prints `Removed <path>` for each, or `Nothing to clean`. `--dry-run` prints `Would remove <path>` instead. A directory outside the app or a symbolic link is refused, and then nothing is removed. When the config does not load, it says so and removes the default directories.

## Build and preview

`hamur build` writes the production build into `.output/`. The default `bun` build runs on Bun (`bun .output/server/index.mjs`); build with `--preset node` to run it with Node. `hamur preview` serves that build: it runs the server of a `bun` or `node` build and serves the files of a `static` build. `--open[=<path>]` opens the `Local:` address in your browser once. With `devServer.https` set (`true` for the self-signed dev certificate, or `{ key, cert }`), the preview of a `bun` or `static` build serves HTTPS; the `node` preset prints `The node preset serves HTTP; TLS belongs to the proxy in front of it` and serves HTTP. For `cloudflare`, `vercel` and `netlify` it prints the platform's own command instead.

@include samples/build-preview.sh

## Generate a static site

`hamur generate` builds with the `static` preset and prerenders every route it can reach by following links from `/`. The result is `.output/public/`, which any static host can serve. The starter has no `generate` script, so run it with `bunx`, which uses the app's own `hamur`.

@include samples/generate.sh

## Commands

[CLI](/cli) lists every command and flag with its exit codes. Every command takes the app's directory as its first argument, `.` by default. `--debug` prints the stack of a failing command and writes the build's virtual modules to `.hamur/virtual/`.

| Command        | Usage                                                                                                                                                                                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `init`         | `hamur init [dir] --framework <id> [--template <name                                                                                                                                                                                                                                 | list                                                                                                         | spec>] [--package-manager <name>] [--install] [--git-init] [--modules <a,b>] [--force]` |
| `add`          | `hamur add <template> <name> [root] [--force] [--route <path>] [--method <name>] [--loader]`                                                                                                                                                                                         |
| `module`       | `hamur module add <name...> [--dry-run] [--no-install]`, `hamur module search [query] [--json]`                                                                                                                                                                                      |
| `upgrade`      | `hamur upgrade [root] [--to <version                                                                                                                                                                                                                                                 | latest                                                                                                       | next>] [--major] [--dry-run] [--no-install] [--fix] [--force]`                          |
| `agents`       | `hamur agents [root] [--check]`                                                                                                                                                                                                                                                      |
| `cleanup`      | `hamur cleanup [root] [--dry-run]`                                                                                                                                                                                                                                                   |
| `dev`          | `hamur dev [root] [--port <n>] [--host <name>] [--dotenv <file>] [--mode <name>] [--open[=<path>]] [--qr] [--https] [--clear-screen] [--inspect[=<[host:]port>]] [--inspect-brk[=<[host:]port>]] [--background] [--cpu-prof] [--cpu-prof-md]`, `hamur dev status\|logs\|stop [root]` |
| `build`        | `hamur build [root] [--preset <id>] [--dotenv <file>] [--mode <name>] [--analyze[=html                                                                                                                                                                                               | json]] [--insights <file>] [--force] [--json] [--docker] [--archive] [--watch] [--cpu-prof] [--cpu-prof-md]` |
| `generate`     | `hamur generate [root] [--preset <id>] [--dotenv <file>] [--mode <name>] [--analyze[=html                                                                                                                                                                                            | json]] [--insights <file>] [--force] [--json] [--archive] [--watch] [--cpu-prof] [--cpu-prof-md]`            |
| `preview`      | `hamur preview [root] [--port <n>] [--host <name>] [--dotenv <file>] [--mode <name>] [--open[=<path>]] [--from <archive>] [--check] [--cpu-prof] [--cpu-prof-md]`                                                                                                                    |
| `deploy`       | `hamur deploy [root] [--prebuilt] [--preview] [--dry-run] [--preset <id>] [--dotenv <file>] [--mode <name>]`                                                                                                                                                                         |
| `typegen`      | `hamur typegen [root] [--mode <name>]`                                                                                                                                                                                                                                               |
| `info`         | `hamur info [root] [--json] [--markdown] [--copy]`                                                                                                                                                                                                                                   |
| `docs`         | `hamur docs [topic] [--open]`                                                                                                                                                                                                                                                        |
| `routes`       | `hamur routes [root] [--json] [--mode <name>]`                                                                                                                                                                                                                                       |
| `inspect`      | `hamur inspect <file> [root] [--target client                                                                                                                                                                                                                                        | server]`                                                                                                     |
| `create-key`   | `hamur create-key [root] [--env]`                                                                                                                                                                                                                                                    |
| `warm`         | `hamur warm <origin> [root] [--routes <file>] [--concurrency <n>]`                                                                                                                                                                                                                   |
| `down`         | `hamur down [root] [--secret <text>] [--retry-after <seconds>] [--allow <ip or CIDR>] [--message <text>] [--url <origin>]`                                                                                                                                                           |
| `up`           | `hamur up [root] [--url <origin>]`                                                                                                                                                                                                                                                   |
| `build-module` | `hamur build-module [root]`                                                                                                                                                                                                                                                          |
| `package`      | `hamur package [dir]`                                                                                                                                                                                                                                                                |

- `dev`, `build`, `generate`, `preview`, `deploy`, `typegen`, `typecheck`, `info`, `routes`, `inspect`, `task`, `down`, `up`, `warm`, `cleanup` and `db`, every command that loads the config, also take these three options:
  - `--config <file>` loads that file, resolved from the root, instead of `hamur.config.ts`: `hamur build --config hamur.staging.config.ts`. A missing file fails with `Config file not found: <absolute path>`, and the file must end in `.ts`, `.js` or `.mjs`. `hamur info` prints the file on its `Config` line.
  - `--set <key>=<value>` sets one config key over the config file, its layers and the rc files, and can be given more than once: `--set app.baseURL=/docs/ --set outputDir=out`. The value is JSON when it reads as JSON (`false`, `3000`, `"a b"`, `["/"]`) and the text as written otherwise; `key[]=value` adds one item to the array at that key. A value the config check refuses names the flag: `--set app.baseURL=https://x: app.baseURL must be a path such as "/docs/" (got "https://x")`. `rootDir`, `extends`, `dev` and the `$production`-style blocks cannot be set this way, and a key segment `__proto__`, `constructor` or `prototype` is refused.
  - `--log-level <level>` (`trace`, `debug`, `info`, `warn`, `error`, `fatal` or `silent`) sets the level of the `[hamur]` lines for this run, over `HAMUR_LOG_LEVEL`, which is over the `logLevel` key of the config (default `info`). On `dev` and `preview` it also sets `HAMUR_LOG_LEVEL` for the app's server. The `error:` line of a failing command is printed at every level. `--debug` sets the `debug` level unless `--log-level` is given, and turns on `debug: true`: one `[hamur] hook <name> <n> ms` line per build hook call, one `[hamur] template <path>` line per written template and one `[hamur] module <name> changed <keys>` line per module whose `setup` changed the options. The `debug` key turns on each kind alone: `debug: { hooks: true }`.
- `--cpu-prof` on `dev`, `build`, `generate` and `preview` runs the command under `bun --cpu-prof` and writes its CPU profiles into `.hamur/profiles/` (under `buildDir`); each one is printed at exit as `[hamur] Profile written: .hamur/profiles/<name>.cpuprofile`. Open a `.cpuprofile` in the Performance tab of Chrome DevTools or in VS Code. In `dev` each server process writes its own when it ends, and `preview` profiles the server it starts too (`node --cpu-prof` for the `node` preset). `--cpu-prof-md` also writes the markdown form beside each profile.
- An rc file holds your own settings for `hamur dev` and the logger, so they need no change to the app: `<root>/.hamurrc` for one app and `~/.hamurrc` for every app on the machine. Each line is `key.path=value`, read as `--set` reads its value; `key[]=value` adds to an array, and blank lines and lines starting with `#` are skipped. Only keys under `devServer`, `logLevel` and `debug` are allowed, since a file outside the repository must not change what a build writes: `.hamurrc:3: "ssr" cannot be set in an rc file; it holds developer settings (devServer, logLevel, debug); set it in hamur.config.ts`. The config file wins over the project rc, which wins over the home rc. `hamur info` lists the rc files it read under `rc:`.

@include samples/hamurrc.txt

- `--preset` picks the deploy target; see [Deploy](/deploy).
- `--dotenv <file>` loads environment variables from a file, resolved from the app root. It only fills variables that are not set yet, so it does not override `.env`, `.env.<mode>`, `.env.local` or the shell.
- `--mode <name>` (letters, digits, `-` and `_`) sets `import.meta.env.MODE` and reads `<root>/.env.<name>` and then `<root>/.env.<name>.local` after Bun's own `.env`, `.env.<NODE_ENV>` and `.env.local`: they replace a value from those files and never a value set in the shell, and `.env.<name>.local` wins over `.env.<name>`. Without `--mode`, `MODE` is `development` for `dev` and `production` otherwise, and no mode file is read. `NODE_ENV` is not changed by `--mode`.
- `--analyze` prints the largest modules of each client chunk after the build. `--analyze=html` writes `.hamur/analyze/client.html` and `server.html`, each one self-contained page with a treemap of chunk, package and module (raw and gzip sizes, each chunk's import map key); `--analyze=json` writes `.hamur/analyze/stats.json` with the same data. `--insights <reports.json>` with `--analyze=html` adds the chunks each route loaded, from the client reports of `server.clientReports.chunks`.
- After the file table the build prints `Routes:`, one line per page route with a mark (`∅` script-free, `◌` SPA, `○` prerendered, `◇` cached by a route rule, `λ` rendered per request; the first that holds) and its first-load JavaScript (gzip), then `Server routes:` and a legend. `--json` also writes `.output/report.json`; `--debug` prints the resolved route rules and redirects.
- `--archive` (on `build` and `generate`) also writes the output folder as `<outputDir>.tar.gz` (`.output.tar.gz`) and prints its size; it cannot be combined with `--watch`. `hamur preview --from <archive>` serves such an archive from a temporary folder that it removes on exit.
- `--docker` (on `build`) also writes a `Dockerfile` and a `.dockerignore`; see [Docker](/deploy/platforms/docker).
- `deploy` builds, then runs the preset's platform CLI that you installed (`wrangler`, `vercel`, `netlify` or `swa`): production by default, a draft with `--preview`. `--prebuilt` skips the build, `--dry-run` prints the command and runs nothing; see [`hamur deploy`](/deploy/platforms/hamur-deploy).
- `typegen` writes `.hamur/tsconfig.json` and `.hamur/types/` without building.
- `routes` prints the server routes, then the pages, in the order the router matches them, one line each with its method (or `PAGE`), pattern, name and file; `--json` prints the table that `hamur dev` serves at `/_hamur/routes`.
- `info` prints the Hamur and Bun versions, the package manager (from the nearest lockfile), the OS, the library, the preset, the modules and the resolved directories.
- `create-key` prints a new app key: base64url of 32 random bytes, one line. With `--env` it appends `HAMUR_KEY=<key>` to `<root>/.env` (created when missing) and prints `Wrote HAMUR_KEY to <root>/.env`; when `.env` already sets `HAMUR_KEY` it prints `HAMUR_KEY is already set in <root>/.env`, exits 0 and changes nothing.
- `down` puts the app in maintenance mode and `up` ends it; both need `server.maintenance` and are described in the [CLI reference](/cli).
- `warm` fills the caches after a deploy. `hamur warm https://example.com` sends `GET` for every path that `.output/hamur.json` lists under `prerendered`, `isr` and `cached` (the pages and `GET` routes without params whose route rule sets `swr`, `cache` or `isr`), below `app.baseURL`, `--concurrency` at a time (default 8), each with `accept: text/html` and `x-hamur-warm: 1`. `--routes <file>` replaces the list with the file's paths, one per line starting with `/` (blank lines and lines starting with `#` are skipped). It prints `<status> <ms> ms <path>` per path, then `Warmed <n> paths in <s> s, <f> failed`, and exits 1 when an answer is 5xx or a request fails or takes more than 30 s. `<origin>` has no path; without a build it fails with `Run hamur build first`.
- A command that takes a root reads that root's `.env`, `.env.<mode>` and `.env.local`, wherever you run it from: `hamur build apps/web` run in a monorepo uses `apps/web/.env`. The mode is `development` for `dev` and `production` for `build`, `generate` and `preview`, so `hamur dev` reads `.env.development` and never `.env.production`. A variable that is already set, in the shell for example, wins over the files.
- `build` and `generate` list the output files with their size and gzip size. Above 50 files, the files of `public/` are summed per directory (`public/blog/ (3000 files)`); `--debug` lists every file.
- A command that fails exits with code 1 and prints the message. A build error names the file, the line and the column.

Deploy targets other than a static host are in [Deploy](/deploy). [Routing](/routing) and [Data](/data) are the next pages to read.
