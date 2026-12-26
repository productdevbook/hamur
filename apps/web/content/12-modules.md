# Modules

A module extends Hamur at build time. It can do everything you can do with files: add pages, layouts, route middleware, app plugins, a server door with its handlers, plugins and middleware, Bun plugins, generated files and types. A module lives in a package or in a file that `hamur.config.ts` imports and calls in `use`; a `modules/` folder is not scanned. Layers have [their own page](/layers), and [Plugins and hooks](/plugins-and-hooks) lists the places a module can run code.

## Write a module

A module default-exports `defineModule`. `setup` runs once, while the config loads, and may be async.

@include samples/modules/sitemap.ts

The door is read like `server/index.ts`: its named exports are handlers, its default export, if it has one, is `defineServer`.

@include samples/modules/runtime/server.ts

@include samples/modules/runtime/sitemap.ts

### The fields of `defineModule`

| Field                                                            | Is                                                                                                                                                                                                    |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `meta.name`                                                      | the label in messages, devtools and timings; two modules with one `meta.name`, such as two copies of one package, are one module; it names the module's door                                          |
| `meta.version`                                                   | the module's semver; without it Hamur reads the `version` of its package. `getModuleVersion` and the install record read it                                                                           |
| `meta.compatibility`                                             | `{ hamur?, frameworks?, presets? }`, see [Compatibility](#compatibility)                                                                                                                              |
| `meta.hooks`                                                     | the names of the build hooks the module calls itself and declares on `HamurHooks`, so a `hooks` entry of the config that names one is not reported as an unknown hook                                 |
| `defaults`                                                       | an object or a function of the build context, `(hamur) => ({ dev: hamur.options.dev })`, called once                                                                                                  |
| `schema`                                                         | a Standard Schema for the merged options, see [Option schemas](#option-schemas)                                                                                                                       |
| `use`                                                            | the modules this one needs, each called with its options, see [Dependencies](#dependencies)                                                                                                           |
| `hooks`                                                          | build hooks registered just before `setup`, also for a module without one: `hooks: { "modules:done": fn }`, each value a function or an array of them. A module listed twice registers its hooks once |
| `onInstall(hamur)`, `onUpgrade(hamur, options, previousVersion)` | first start and version change in `hamur dev`, see [Lifecycle](#lifecycle)                                                                                                                            |
| `setup(options, hamur)`                                          | adds what the module gives the app                                                                                                                                                                    |

The options `setup` receives are every call of the module in the tree, merged with the app's first ([Options merge by module](#options-merge-by-module)), over `defaults`. The call is typed by the module's own options type, so `defineConfig` checks `use: [shop({ currency: 1 })]` in the editor with no declaration to write. `defineModule` returns a function; a plain `setup(options, hamur)` function is not a module, so wrap it in `defineModule({ setup })`.

@include samples/modules/definition.ts

### Dependencies

A module that needs another lists it in its own `use`, called with the options it wants, as an app does. The dependency installs before the module, once, even when the app also lists it. The options of every call are merged, the app's first, so the options a module gives its dependency are defaults the app may change. A module cannot force an option on a dependency: one that needs a value reads it in `setup` and fails, naming it. A dependency that is optional is a `hasModule(name)` check in `setup`, and the user's list order is its order. To install a module only when an option asks for it, call `installModule(use)` in `setup` with the call of the module, `installModule(seo({ … }))`; a module that is already in the tree is left as it is, and the log says so at `debug`. `hasModule(name)` and `getModuleVersion(name)` take a `meta.name` or a package name, and see every module of the tree before any `setup` runs. A version range is the `peerDependencies` of your package, which the package manager checks.

| Module A ...                         | Write                                              |
| ------------------------------------ | -------------------------------------------------- |
| needs B to work                      | list `b()` in the `use` of A                       |
| adds to what B adds, when B is there | a `modules:done` hook that checks `hasModule("b")` |
| only checks whether B is there       | `hasModule("b")` in `setup`                        |

Two modules that need each other are a cycle; move what both need into a third module both use.

@include samples/api/kit-module-dependencies.ts

Modules and layers that use each other fail with `Uses form a cycle: a → b → a`. A module given to `installModule` without its call fails with `installModule(sitemap): sitemap is a module, not a use of one; call it: installModule(sitemap())`.

### Compatibility

`meta.compatibility` is checked before any `setup` runs. A `frameworks` or `presets` miss fails the build: `Module "x" supports vue; this app uses react`, `Module "x" supports the bun, node presets; this build uses cloudflare` (`hamur build` only; `hamur dev` runs on Bun whatever the preset). A `hamur` range the running Hamur does not meet warns: `Module "x" needs hamur ^2.0.0; this is 1.25.0`.

### Lifecycle

For one module, in this order: the module is loaded with every other, its dependencies and compatibility are checked, its options are merged and validated, its `hooks` are registered, `onInstall` or `onUpgrade` runs, then `setup`.

`onInstall` and `onUpgrade` run in `hamur dev` only, so a build on a fresh checkout never runs first-install code. Hamur records `{ "<meta.name>": "<meta.version>" }` in `<cacheDir>/modules.json` once every `setup` succeeded. `onInstall(hamur)` runs when the module's name is not in the record; `onUpgrade(hamur, options, previousVersion)` runs when the recorded version differs from `meta.version`. A module without `meta.name` or `meta.version` gets neither. A throw stops the start with `Module "x" onInstall failed: <message>` (or `onUpgrade`) and leaves the record as it was, so the next start tries again.

### Option schemas

A module that sets `schema` to a Standard Schema (a Zod, Valibot or ArkType schema, or any object with `~standard`) has its merged options validated before `onInstall`, `onUpgrade` and `setup`. The schema's output is what they get, so its defaults and transforms apply, and an issue fails the build with `Invalid options for module "sitemap" (hamur.config.ts › layers/base/hamur.config.ts): sitemap.hostname: <message>`. The files in parentheses are the ones whose calls gave the merged value, the app first.

### Options at run time

There is no function that reads a module's options in the browser or the server. `setup` copies what the run-time code needs into the runtime config with `updateRuntimeConfig`, and the code reads it with `useRuntimeConfig().public.<name>` (`useRuntimeConfig(event).<name>` for a private key on the server), where `<name>` is the key `setup` wrote, by convention `meta.name`. In the sample above, `setup` writes `public.shop.currency`, and a component reads `useRuntimeConfig().public.shop.currency`. An option the user writes as `env("NAME")` keeps the reference through the copy and is read when the server starts, as every [env reference](/environment#env-references-in-the-config) is. See [`hamur/kit`](/api-reference/kit) for the messages of every call.

## Use a module

A module is called, and `use` takes the call. Import the module in `hamur.config.ts`, call it with its options, and list the result: `sitemap({ hostname })`. TypeScript checks the options against the module's own options type, so a typo or a wrong type is an error in the editor, and a module that is not installed fails the import. Modules run in list order, each once, after the modules and layers it uses. A string, a module that is not called or a plain `setup` function fails with [`HAMUR_E0220`](/errors/HAMUR_E0220), `use[1] is a module, not a use of one; call it: sitemap()` or [`HAMUR_E1290`](/errors/HAMUR_E1290).

@include samples/modules-config.ts

A required option with no default may be left out of a call, since a layer can give some options and the app the rest: the schema, or `setup`, checks the merged value. A call takes the input type of the module's `schema` when it has one, and `setup` gets the schema's output.

### Options merge by module

Every call of one module in the tree is merged into one set of options: the app's calls first, then each layer in list order, a layer before the layers it uses, then the module's `defaults`. The first value wins, so the app overrides a layer and a layer overrides the modules it uses. Here a layer calls `sitemap` and the app calls it too, and `setup` gets the app's `hostname`:

@include samples/modules/merge-layer.ts

@include samples/modules/merge-app.ts

`@hamur/i18n` is a first-party module: see [Internationalization](/i18n). So are [`@hamur/content`](/content), which reads collections of Markdown and data files, [`@hamur/fonts`](/fonts), which self-hosts the fonts your CSS names, [`@hamur/icon`](/icons), which draws icons by name, [`@hamur/scripts`](/scripts), which loads third-party scripts and has a page for each of its [registry scripts](/scripts/registry), and [`@hamur/alpine`](/alpine), which starts Alpine.js in html apps.

## The kit

`hamur/kit` has the functions a module calls. They need the module's context and throw "hamur/kit used outside a module" when called outside `setup` and the build hooks. `createResolver`, `useLogger` and `defineModule` work anywhere.

The kit also works inside the build hooks, so a module can wait for the others with `hamur.hooks.hook("modules:done", () => addServer(...))`. A call in `pages:extend`, `server:extend` or `templates:extend` adds to that hook's list, and a `hamur dev` rescan does not add it twice. From `build:before` on, the functions that add pages, layouts, route middleware, app plugins, a server door, templates or type templates throw, naming the function and the hook, because the build has already read them; `useHamur`, `createResolver`, `useLogger` and `addBunPlugin` keep working. `updateRuntimeConfig` changes the config, which is frozen after `setup`.

| Function                                                                      | Effect                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `useHamur()`                                                                  | the build context                                                                                                                                                                                                                                                                                                                     |
| `createResolver(base)`                                                        | `resolve(...paths)` and `resolvePath(id)`; `base` is a directory, a file or `import.meta.url`                                                                                                                                                                                                                                         |
| `addPage(route)`, `extendPages(fn)`                                           | add or change routes                                                                                                                                                                                                                                                                                                                  |
| `addLayout({ name, file })`                                                   | add a layout; the app's own layout of the same name wins                                                                                                                                                                                                                                                                              |
| `addRouteMiddleware({ path, global: true })`                                  | add a route middleware that runs on every route                                                                                                                                                                                                                                                                                       |
| `addAppPlugin(src)`, `addAppPlugin({ src, mode?, payload?, islands? })`       | add an app plugin and return its `file`; `mode` is `"client"`, `"server"` or `"all"`; `payload` lists the `app.modulePayload` keys it reads in the browser, the only ones an island page ships; `islands: { files?, links? }` runs it on an island page only when an island imports one of `files` or, with `links`, renders a `Link` |
| `addServer(file, { root? })`                                                  | add the module's server door: handlers, plugins and middleware; see below                                                                                                                                                                                                                                                             |
| `addTemplate({ filename, getContents, write? })`                              | a virtual module whose id is exactly `#hamur/<filename>`, extension included, loaded by that extension (`.ts`, `.tsx`, `.jsx`, `.json`, `.css`, else JavaScript); `write` also writes `.hamur/<filename>`; `getContents(hamur, module)` writes a file's specifier as `module.importPath(file)`                                        |
| `updateTemplates({ filter? })`                                                | recompute the templates `filter` accepts and rewrite their `write` files; `hamur dev` also does it for all of them after files are added or removed                                                                                                                                                                                   |
| `addTypeTemplate({ filename, getContents })`                                  | a type file in `.hamur/types/`                                                                                                                                                                                                                                                                                                        |
| `addBunPlugin(plugin, { client?, server?, include?, exclude?, apply? })`      | a Bun plugin for one or both builds; see [Bun plugins in Hamur](/bun-plugins). `include` and `exclude` on `onLoad` join the plugin's own filter when they share its flags; on `onResolve` they test the importer after Bun has called the plugin                                                                                      |
| `addImportHook({ name, target?, filter: { id, importer?, kind? }, resolve })` | one `onResolve` as data: Bun tests `filter.id` (a `RegExp`, `{ files }` or a list) before the call, which costs about 21 µs of Bun's time; `importer` and `kind` are tested after it. The checks refuse a pattern that matches every specifier; hooks next to each other share one registration                                       |
| `addTransform({ name, filter?, target?, enforce?, transform })`               | change a module's source after its loader; see below                                                                                                                                                                                                                                                                                  |
| `addPublicAssets({ dir, baseURL?, maxAge? })`                                 | serve a directory below `baseURL` (default `"/"`); `maxAge` seconds makes it immutable                                                                                                                                                                                                                                                |
| `emitPublicAsset(path, data)`                                                 | write one file at a fixed public path, from `setup` through `prerender:done`                                                                                                                                                                                                                                                          |
| `emitFile({ name, source })`                                                  | write `<name>-<hash>.<ext>` below the build assets directory and return its URL                                                                                                                                                                                                                                                       |
| `addDevServerHandler({ route, handler })`                                     | answer a path prefix in `hamur dev` only, before the app; a build ignores it                                                                                                                                                                                                                                                          |
| `addWatchDir(dir, { files })`                                                 | watch a directory outside the app: a change there calls `dev:change` in `hamur dev`, with no restart, and is seen by `build.cache`                                                                                                                                                                                                    |
| `addWatchFile(path)`                                                          | restart `hamur dev` when the file changes                                                                                                                                                                                                                                                                                             |
| `useDevChannel()`                                                             | `send(event, data)` to every page and `on(event, handler)` for page messages in `hamur dev`; inert in a build; see [Dev channel](/dev-channel)                                                                                                                                                                                        |
| `updateRuntimeConfig(patch)`                                                  | merge into `runtimeConfig`, during `setup` only                                                                                                                                                                                                                                                                                       |
| `setGlobalHead(input)`                                                        | add head tags to every page under `app.head`: the app's scalars win, the module's array entries come first; during `setup` only                                                                                                                                                                                                       |
| `addAdapter({ name, from })`                                                  | register the adapter of a `framework` id Hamur does not publish, during `setup` only; see [Adapters](/adapters#a-third-party-adapter)                                                                                                                                                                                                 |
| `addTemplate({ filename, getContents, write?, server? })`                     | `server: true` makes `#hamur/<filename>` importable from server code only                                                                                                                                                                                                                                                             |
| `useLogger(tag)`                                                              | the build logger for a module: `[tag]` lines, levels, fields, JSON with `HAMUR_LOG_FORMAT=json`                                                                                                                                                                                                                                       |

`addServer(file, { root? })` takes one `.ts` file, read like `server/index.ts` (see [Server](/server#the-one-door)): its named exports are the module's handlers, and its default export, `defineServer`, adds the module's plugins and middleware.

- `meta.name` names the door, and a module without it fails with `addServer(file) needs meta.name in defineModule`. The app takes one of the module's handlers by re-exporting it from its own door: `export { sitemap } from "#server/sitemap"`.
- A module has one door. A second call fails with `hamur/kit: addServer door of module "sitemap" is already registered by <file>; list its handlers in that file`. A file that is not `.ts`, `.js` or `.mjs` fails with `hamur/kit: addServer file "x.json" must be a .ts, .js or .mjs file`.
- `root` (default the file's folder) holds the module's client code, whose `#server` is this door.
- A module's plugins and `middleware` join the lists in module order, before the app's; its `handlerMiddleware` governs its own handlers, with a re-exporting door's list outside it ([Handlers](/handlers#layers-and-modules)).
- A route of the door is checked with the app's. A pattern that does not parse, a route that matches the same URLs as another with different param names, or the same method and path as another route, the app's included, fails the build and names both sides. In `hamur dev` the error is printed and the previous routes keep serving.
- A path that comes from module options goes through `addTemplate`: the generated door is read like any other, so its `route` is still a literal.

A template's `getContents(hamur, module)` gets the module it is made for: `module.id`, `module.path`, where the text loads under the build directory, and `module.importPath(file)`, the specifier of `file` from there. Write `module.importPath(r.resolve("../drivers/s3.ts"))` where you would write the absolute path: Bun resolves the template's imports from its path, and the output stays the same in any directory. A production build warns once per template that imports a file by its absolute path.

The build hooks, for `hooks` in the config and for modules that use `useHamur().hooks`, are in [Plugins and hooks](/plugins-and-hooks#build-hooks).

`prerender:page` runs for each file the prerender writes, before it is written, with the rendered HTML in `page.body`. A module assigns `page.body` to change the file and calls `page.prerenderRoutes("/path")` to queue more pages. `prerender:done` runs once after the queue drains, on every `hamur build` and with an empty list when nothing was prerendered, and is the place for files that depend on every page. See [`hamur/kit`](/api-reference/kit#prerenderpage-prerenderedpage-prerenderrun).

## Transform sources

`addTransform` changes a module's code after its loader produced it: a `.vue` or `.svelte` file after its compiler, any other file as read from disk. Every transform is a step of one chain, which runs in the client and server builds and in `hamur dev`, in this order: the `enforce: "pre"` transforms, the transforms without `enforce`, the call-site rewrites (`serverOnly`, `isomorphic`, keyed composables), then the `enforce: "post"` transforms; within a group, in the order they were added. Its output is still rewritten for its side.

@include samples/modules/transform.ts

- Without `filter.id` a transform sees script files (`.js`, `.ts`, `.jsx`, `.tsx` and their `m`/`c` forms) and compiled `.vue` and `.svelte` files outside `node_modules`. With `filter.id` it sees exactly the ids the expression matches, `node_modules` included. `filter.id` is tested before the file is read, `filter.code` before `transform` runs, so a file no transform matches costs nothing.
- `transform(code, { id, loader, target, dev })` returns the new code, `{ code, map?, loader? }`, or nothing to keep the code. `loader` changes the language Bun reads, so a `.md` file returns `loader: "js"`. `target` (default `"both"`) keeps a transform to `"client"` or `"server"`.
- A `map` is composed with the compiler's map and the other transforms' into one inline map, which the `hamur dev` error overlay reads. A transform that returns code without a map is taken to keep every line where it was.
- In `hamur dev` the result is cached in memory per file, target and set of matching transforms, keyed by the incoming code, so saving a file runs the chain for that file only and a transform that depends on anything but its `code` and `ctx` is not re-run until the file changes. `hamur dev --debug` prints one line per file and build side with the transforms applied and their time: `[hamur] transforms app/pages/x.vue (client): md 1.2 ms`.
- A transform that throws fails the build with `transform "markdown-text" failed on content/intro.md: <message>`.
- `name` matches `/^[a-z0-9@][a-z0-9@/:._-]*$/`; `hamur:` names are Hamur's own and a name added twice fails. An adding call: from `build:before` on it throws.

The chain is tested in `packages/hamur/src/build/transform-chain.test.ts` (steps, order, maps, errors), `packages/hamur/src/kit/kit.test.ts` (the call's checks), `tests/transforms.test.ts` (order and loaders on a `.vue` and a `.tsx` page, in the client and server builds) and `tests/dev-transforms.test.ts` (the same under `hamur dev`, one call per edit, `--debug`). For the Bun plugins that run beside the chain, see [Bun plugins in Hamur](/bun-plugins).

## Imports

A file imports every name it uses. Hamur adds no import to a file and declares no global: your components, composables and utils are imported by their path (`#app/components/base/Button.tsx`, `#app/composables/useCart.ts`, `#shared/format.ts`, through the `imports` of `package.json`), and a module's components and composables from its package entry for your library.

@include samples/react/imports.tsx

`imports` and `components` are not config keys: a config that sets one fails to load and names the key, since every name is imported where it is used.

## Publish a module

`hamur build-module [root]` builds a module package. It bundles `src/module.ts` to `dist/module.mjs` with `packages: "external"`, so the module's own imports of `hamur/kit` and other packages stay imports, and writes every file of `src/runtime/` to `dist/runtime/` one for one: `.ts` and `.tsx` become `.js` with their relative imports pointing at the output, `.vue`, `.svelte` and other files are copied for the app's compiler. A string `./runtime/page.tsx` in `src/module.ts` names `./runtime/page.js` in `dist/module.mjs`, so `createResolver(import.meta.url).resolve("./runtime/page.tsx")` finds the file from the source and from the package. When `typescript` is installed the build also writes the `.d.ts` files; without it the build prints `typescript is not installed; dist/ has no .d.ts`.

@include samples/modules/build-module.sh

`src/module.ts` must default-export `defineModule({ … })`, else the build fails with that line. A package whose `package.json` has `dependencies` gets the warning `<name> has dependencies; first-party modules keep it empty`: list the libraries a module needs in `peerDependencies`. `meta` is part of `dist/module.mjs`; there is no separate manifest. Point `exports` at it:

@include samples/modules/package.json

## Publish a component library

`hamur package [dir]` builds `src/lib/` file for file into `dist/` and writes `exports` and `sideEffects` into `package.json`. Scripts are transpiled to `.js`, `.vue` and `.svelte` files are kept as sources for the app's compiler, and `.d.ts` files are written when `typescript` is installed. Each file directly in `src/lib/` becomes an entry with `types`, `svelte` (in a library of `.svelte` files) and `default` conditions, and `sideEffects` is `["**/*.css"]`. A library that holds `.vue` or `.svelte` files needs the library in `peerDependencies`, else the build fails with `package.json needs "vue" in peerDependencies; dist/ holds .vue files`.

Both commands rewrite relative imports in JavaScript files to point to the emitted scripts. Before clearing `dist/`, they check for two sources that would write the same file. `hamur package` also checks for duplicate export keys. Either conflict stops the command and names both sources ([HAMUR_E1510](/errors/HAMUR_E1510)). Declaration generation uses a temporary TypeScript config and leaves existing configs in place.

@include samples/modules/package.sh

Nothing registers a library's components: the app imports them by package path, `import { Badge } from "ui-lib"`, as in [Imports](#imports). A layer is published as its folder; neither command is needed for one.

## Test a module

`hamur/test` builds a small app with your module and calls it as a client does. `buildModuleFixture(rootDir, { overrides })` builds one app, in place and into a temp dir, and returns the test app; `overrides` adds the module to `use`, `use: [module()]`, and, through an extra `dir.pages` folder, a page. `forEachAdapter(rootDir, body)` does it once for each of `react`, `vue`, `preact`, `svelte`, `solid` and `html` below `rootDir`, in a `describe` named after the library, so a module with an adapter entry is checked in every library it supports.

@include samples/modules/test.ts

## Programmatic use

A script, a test runner or another tool drives Hamur without the CLI through five functions of `hamur/kit`: `loadHamurConfig`, `loadHamur`, `buildHamur`, `createDevServer` and `previewHamur`. They are what `hamur build`, `hamur dev` and `hamur preview` run, so the result is the same as the command's; the commands only add their flags, their output and the handling of `Ctrl+C`. They run on Bun and need no module. The [`hamur/kit` reference](/api-reference/kit#loadhamurconfig-resolvedconfig) has each signature.

@include samples/api/kit-programmatic.ts

## Types

`hamur typegen` writes `.hamur/tsconfig.json`, the four context files `.hamur/tsconfig.app.json` (`app/`, `shared/`), `tsconfig.server.json` (`server/`, `shared/`), `tsconfig.shared.json` (`shared/`, without Bun's types, so `Bun` there is an error) and `tsconfig.node.json` (`hamur.config.ts`), and the type files in `.hamur/types/`, without building. `hamur dev`, `hamur build` and `hamur generate` write them too. `typescript.strict` (default `true`) and `typescript.tsConfig` in the config go into the `compilerOptions` of all five (`paths` are added to the generated ones, `rootDirs` appended), the node context also includes the `addTypeTemplate` files, and a module changes one context in the `prepare:types` hook, which gets `{ app, server, shared, node }`, each `{ compilerOptions, include, exclude }`, before they are written. All four keep the DOM library for now: Hamur ships its TypeScript sources, and its server and config types reach its client code.

@include samples/typegen.sh

Your `tsconfig.json` references the four contexts, and `tsc -b` checks each of them (`tsc --noEmit -p` on it checks nothing). It also extends `.hamur/tsconfig.json`, with empty `files` and `include`, because Bun reads the aliases and JSX settings of `bun test` and `bun <script>` through `extends` and does not follow `references`. A `tsconfig.json` that only extends `.hamur/tsconfig.json`, as apps made before the contexts have, keeps working as one program, but `prepare:types` changes do not reach it; replace it with this file:

@include samples/tsconfig-app.json

The files give you typed route names and params (`HamurRoutes`), the shapes of the runtime config and app config, and typed `$fetch` calls to your own server routes: the URL is checked against your routes, and the result is the handler's return type.
