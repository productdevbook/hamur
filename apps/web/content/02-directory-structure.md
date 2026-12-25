# Directory structure

Hamur reads these folders and files by name; everything else is yours. `hamur init` writes the ones it needs and you add the rest.

| Path                                                                                                     | What it holds                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/pages/`                                                                                             | Pages. A file is a route: `about.ts` is `/about`, `blog/[slug].ts` is `/blog/:slug`, `[[...path]].ts` matches every path.                                                                                                                                                                                                             |
| `app/layouts/`                                                                                           | Layouts. `default.ts` wraps every page.                                                                                                                                                                                                                                                                                               |
| `app/middleware/`                                                                                        | Route middleware that runs before a page renders.                                                                                                                                                                                                                                                                                     |
| `app/plugins/`                                                                                           | App plugins, ordered by `order` and `dependsOn` in `definePlugin`; a number prefix in a file name fails the scan. A `.client.ts` or `.server.ts` suffix limits a plugin to one side.                                                                                                                                                  |
| `app/app.ts`                                                                                             | The root component. It wraps every layout and page. The extension follows the library: `app.tsx`, `app.vue`, `app.svelte`. See [Routing](/routing).                                                                                                                                                                                   |
| `app/error.ts`                                                                                           | The error page. Without it the library's default error page is used.                                                                                                                                                                                                                                                                  |
| `app/env.ts`                                                                                             | `defineEnv({ … })`: the environment variables the app reads, validated and typed. See [Environment](/environment).                                                                                                                                                                                                                    |
| `app/components/`                                                                                        | Your components, imported by their path where they are used. See [Modules](/modules#imports).                                                                                                                                                                                                                                         |
| `app/components/content/`                                                                                | Components a Markdown page or a document you render names with `::alert` or `:badge[…]`, by file name (`alert` → `Alert.<ext>`, `my-card` → `MyCard.<ext>`). No import or registration. See [`MarkdownRenderer`](/api-reference/adapters#markdownrenderer-markdownrendererprops).                                                     |
| `app/mdx-components.<ext>`                                                                               | MDX's components provider: `useMDXComponents()` returns the components that replace an element in every `.mdx` file. See [MDX](/markdown#mdx).                                                                                                                                                                                        |
| `app/composables/`, `app/utils/`                                                                         | Plain folders for your code; a file imports what it uses from them. See [Modules](/modules#imports).                                                                                                                                                                                                                                  |
| `app/favicon.ico`, `app/icon.*`, `app/apple-icon.*`                                                      | Icon files, found by name: every document links them. `favicon.ico` is served as `/favicon.ico`; `icon.(ico\|png\|svg\|jpg\|jpeg)`, `icon<n>.*` and `apple-icon.(png\|jpg\|jpeg)`, `apple-icon<n>.*` get a hashed URL under `app.buildAssetsDir`. See [Head](/api-reference/head-details#icons).                                      |
| `app/opengraph-image.*`, `app/twitter-image.*`, the same in any folder of `app/pages/`, with `*.alt.txt` | Open Graph and Twitter image files: the image tags of the pages in that folder and below, the nearest file winning. A page file with either name fails the build. See [Head](/api-reference/head-details#open-graph-and-twitter-images).                                                                                              |
| `app/graphql/`                                                                                           | The app's own GraphQL operations, `*.graphql`. See [GraphQL](/graphql#operations-and-trusted-documents).                                                                                                                                                                                                                              |
| `server/index.ts`                                                                                        | The door of the server. Its named exports are the [handlers](/handlers) pages can call, and its default export, `defineServer({ plugins, middleware, handlerMiddleware })`, is the rest. See [Server](/server#the-one-door).                                                                                                          |
| `server/**`                                                                                              | Any other file under `server/` is yours: handler definitions, helpers, anything. Folders mean nothing, and a file is reachable only through `server/index.ts`.                                                                                                                                                                        |
| `server/utils/`                                                                                          | A plain folder for server helpers; a file imports what it uses from it. See [Modules](/modules#imports).                                                                                                                                                                                                                              |
| `server/graphql/`                                                                                        | The GraphQL schema (`*.graphql`), resolvers (`*.resolver.ts`) and `context.ts`, with `server.graphql`. See [GraphQL](/graphql).                                                                                                                                                                                                       |
| `shared/`                                                                                                | Code for both sides, imported as `#shared/…` through the `imports` of `package.json` (see [Import paths](#import-paths)).                                                                                                                                                                                                             |
| `public/`                                                                                                | Static files, copied into the build as they are, except dotfiles and dot-directories (`.env`, `.git/`), which are skipped with a warning; only `public/.well-known/` is published. An HTML file that stands for the path of a page, such as `public/index.html`, answers before the page, and the build warns. See [Assets](#assets). |
| `hamur.config.ts`                                                                                        | The config.                                                                                                                                                                                                                                                                                                                           |

`.hamur/` holds build files and `.output/` holds the build. Both are generated and belong in `.gitignore`.

## Import paths

A file imports another of the app by a relative path or through the `imports` field of `package.json`, which `hamur init` writes:

```json
{
  "imports": {
    "#app/*": "./app/*",
    "#shared/*": "./shared/*"
  }
}
```

`import Button from "#app/components/Button.tsx"` then reads `app/components/Button.tsx` from any file of the app. Bun, Node and TypeScript read the field themselves, so `bun test`, a script and the config file resolve the same import with no Hamur plugin and no generated `paths`. Add a key for any other folder (`"#lib/*": "./lib/*"`). A layer that is a package has its own `imports`, so `#app/…` inside it is the layer's own folder.

Hamur has no `~` or `@` alias and no `alias` config key. An import of `~/…` or `@/…` fails the build with the file and the line:

```text
app/pages/index.tsx:3 imports "~/components/Button"; the ~ alias was removed: write "#app/components/Button" with "#app/*" in package.json imports, or a relative path
```

and `alias` in `hamur.config.ts` fails the load with `alias was removed; add the entries to "imports" in package.json ("#name/*": "./path/*")`.

## Pages and layouts

A page and a layout with the `html` library:

@include samples/layout.ts

A page that needs data names it in `reads`, with the handlers of `server/` that give it. This is `blog/[slug].ts`. See [Data](/data).

@include samples/page-reads.ts

## Server

A handler is `defineHandler({ … })` in any file under `server/`. What a page calls, and what a URL answers, is what `server/index.ts` exports. A handler with a `route` answers that URL; this one answers `GET /api/hello`:

@include samples/api.ts

`server/index.ts` exports it with `export * from "./hello.ts";`. A file name carries no path and no method; the definition says both. Server files are TypeScript: `server/index.ts` is `.ts`, and so are the files that define handlers.

## Styles

Importing a `.scss`, `.sass`, `.less` or `.styl` file fails the build with `app/main.scss: Sass needs the @hamur/css module: install @hamur/css and sass and add css() to use in hamur.config.ts` (Less and Stylus name their own tools), unless a module plugin compiles the file. Compile the file to CSS before the build and import the `.css` file, or add a module whose plugin compiles the extension.

@include samples/compile-sass.sh

## Assets

An image, font, audio, video or PDF file that app code imports becomes a hashed **asset URL**. `import logo from "./logo.png"` gives a string such as `/_hamur/logo-49779094.png`, the same in the server HTML and in the browser, under `app.buildAssetsDir` and `app.baseURL`. The build copies the file into `.output/public/`. Files in `public/` are not imported: they are served as they are, at the path they have in the folder.

### Import queries: `?raw`, `?url` and `?inline`

A `?` suffix on an import asks for something other than the module itself. One plugin, `hamur-query`, reads it, so the value is the same in the server HTML, the browser and `hamur dev`.

@include samples/typed/app/queries.ts

- `?raw` is the file's text, read as UTF-8, for any file.
- `?url` is the asset URL a plain import gives (`/_hamur/logo-49779094.svg`, under `app.baseURL` and `app.buildAssetsDir`), for any file. For a `.css` file it is the URL of the file after Bun bundled and minified it, with `@import`s inlined and nesting lowered; the CSS is not added to the page. For a script (`.js`, `.ts`, `.tsx` and the like) it is the URL of `<name>-<hash>.js`, the script bundled by Bun as one ES module for the browser: its imports are inlined, its exports are kept, and it is minified in a build. A page can put it in an import map or `import()` it.
- `?inline` is a `data:<type>;base64,…` URL of the file, for any file that is not a script or a stylesheet. For a `.css` file it is the bundled, minified CSS text, and for a script it is the text of the built ES module that `?url` writes. If a script or CSS input changes during bundling, Hamur rebuilds it before caching the result.
- `?script` builds a `.js`, `.mjs`, `.ts` or `.mts` file as a **page script** and gives its [`PageScript`](/api-reference/app#pagescript), an entry of the head's `script`: `useHead({ script: [copy] })` writes the tag, and the module starts by itself when the browser loads it. It is browser code that runs without Hamur's client, also on a page with no other script. Its default export, when it has one, is a function with no parameters, which may return a cleanup; it runs once for every page shown. [A script of your own](/head#a-script-of-your-own) shows one.

The file of a page script holds its imports, `import()` included, and is built as client code: `import.meta.env`, `build.define` and the source maps are the client's. It imports JavaScript, TypeScript, JSON and npm packages. Hamur (`hamur/app`), server code, `node:` and `bun:` modules, components, stylesheets and assets fail the build with [HAMUR_E1480](/errors/HAMUR_E1480); a type-only import is allowed. Saving a page script in `hamur dev` reloads the page.

The generated types declare `*?raw`, `*?url` and `*?inline` as `string`, and `*?script` as `PageScript`. A script's `?url` and `?inline` are its built module, as above; `?raw` is its source text, and `?worker&url` builds a worker. `?no-inline` is not needed, since an imported asset is always a URL in Hamur. One query per import: `./a.svg?raw&url` fails the build, and so does a `with { type }` attribute next to a query, such as `app/pages/x.tsx:3:1: use either ?raw or with { type }, not both`. A query Hamur does not know, such as `?size`, is left to the plugins of your modules, and when none of them resolves it the build fails with `unknown query ?size` and the list of every query Hamur knows.

An import of a file with no loader fails instead of getting a different URL in each bundle: `app/pages/x.tsx: "./model.glb" has no loader; add "glb" to build.assetsInclude for its URL, or import it with ?raw or ?url`. List the extension in `build.assetsInclude` (`["glb"]`, without a dot) and the import is an asset URL like a PNG's, declared as `string` in the generated types. `.mov`, `.m4a`, `.opus`, `.vtt`, `.webmanifest`, `.jxl`, `.apng`, `.cur`, `.jfif`, `.pjpeg` and `.pjp` are asset extensions already. A file Bun loads itself (`.json`, `.yaml`, `.toml`, `.txt`, `.md`, `.html`) cannot be listed, and `with { type: "text" }` reads any file as text.

### `new URL("./file", import.meta.url)`

A `new URL` whose first argument is a string literal starting with `./`, `../` or a key of `package.json` `imports` (`#app/…`) and whose second is `import.meta.url` names a file the way an import does.

@include samples/typed/app/asset-url.ts

When the file exists and is not a script, the build emits it as an asset and the expression becomes `new URL("/_hamur/logo-49779094.svg", __hamurAssetBase())`. The base is the browser's `location.href` in the client. On the server it is the request's URL, else `site.url`, else `http://localhost/`, and a prerendered page uses `site.url` too, so `.href` is the same in the server HTML and after hydration; set `site.url` for a `new URL` that runs at module scope on the server or in a prerendered page. A template literal with a variable part, such as the one in `iconHref`, emits every file its pattern matches, each `${…}` standing for one path segment, and throws `Unknown asset for new URL(): ./zz.png` for a name with no file.

A call with a missing file, a script as target or an argument that is neither a string nor a template literal is left as written, with a warning such as `app/pages/x.ts:3:14: new URL("./nope.svg", import.meta.url): app/pages/nope.svg does not exist`. `new URL` inside `new Worker(…)` or `new SharedWorker(…)` is a worker, bundled as the next section says. In the server build a server-only file (`.server` files, `server/` folders) keeps Bun's handling, so `readFile(new URL("./query.sql", import.meta.url))` there still reads the file next to the source.

### Glob imports: `import.meta.glob`

`import.meta.glob(patterns, options?)` lists the files that match one or more glob patterns and imports each of them. The build expands the call, so the patterns and the options must be literals.

@include samples/typed/app/glob.ts

By default every entry is a function that loads its file on demand, and each file is its own chunk, preloaded the way a lazy page is. With `eager: true` the files are imported at once and the values are the modules themselves. The options are:

- `eager`: import the files statically. Default `false`.
- `import`: the export to pick, `"default"` or a name, instead of the whole module.
- `query`: a `?` query appended to every file, so `query: "?raw"` gives each file's text as an import of `./a.md?raw` would.
- `base`: a directory, written like a pattern, that the keys are relative to.
- `exhaustive`: do not skip `node_modules`, `.git`, dot files, or the build and output directories. Default `false`.

A pattern starts with `./` or `../` (relative to the file), `/` (relative to the project root) or a key of `package.json` `imports` (`#app/posts/*.md`); a `!` in front excludes what it matches. Keys are the paths as written, relative to the file (`./posts/a.md`, `../x.ts`), starting with `/` for a root pattern, keeping the `#…` key for an `imports` pattern (`#app/posts/a.md`), or relative to `base`. Entries are sorted by key and the file that holds the call is never listed. `node_modules` matches only when a pattern names it.

Typed: `import.meta.glob<T>` returns `Record<string, T>` with `eager: true` and `Record<string, () => Promise<T>>` otherwise; `T` defaults to `unknown` and names what one entry holds (the picked export when `import` is set). The declaration is in the generated `env.d.ts`.

In `hamur dev` the list follows the disk: adding, removing or renaming a matching file updates the list and the page within a moment, without a restart. Only the directories the patterns name are watched, and editing a listed file changes nothing in the list.

A call that is not made of literals fails the build, as do a call the build cannot read (a type argument it cannot balance, or `import.meta.glob` used without being called), a pattern that starts with none of those forms and an option that does not exist:

```text
app/pages/x.ts:3:28: import.meta.glob takes string literals
app/pages/x.ts:3:28: import.meta.glob: the call cannot be read; write import.meta.glob<Type>(patterns, options) with string literals
app/pages/x.ts:3:28: import.meta.glob patterns start with "./", "../", "/" or a package.json imports key (got "posts/*.md")
app/pages/x.ts:3:42: import.meta.glob: unknown option "as" (eager, import, query, base, exhaustive); use query: "?raw"
```

### Variable dynamic imports

``import(`./locales/${lang}.json`)`` is bundled: the build turns it into a lookup over `import.meta.glob("./locales/*.json")`, so every matching file becomes a chunk and the call loads the one `lang` names. The specifier must start with `./` or `../`, have a directory before the first `${…}` and end in an extension; each `${…}` stands for one path segment. A value with no file rejects with `Error: Unknown variable dynamic import: ./locales/zz.json`.

Any other `import()` with a computed specifier is left as written, so the browser loads it from the page's URL at run time. After the client build, and in `hamur dev` when the file is loaded, each one logs once, and only for code that reaches the client bundle:

```text
app/pages/x.ts:12:10: import() with a computed specifier is not bundled; it loads at run time from the page's URL
```

`import(/* @hamur-ignore */ name)` or `/* @vite-ignore */` silences it. The server build is not warned about.

### Web workers

A worker is bundled when it is started with a literal `new URL` or imported with `?worker`:

```ts
import Resizer from "./workers/resize.ts?worker"

const worker = new Worker(new URL("./workers/double.ts", import.meta.url), { name: "double" })
worker.onmessage = (event) => (document.title = String(event.data))
worker.postMessage(2)

const resizer = new Resizer()
```

The first argument must be `new URL("<string literal>", import.meta.url)` naming a script, and the options, when given, an object literal of literal values; any other form is left as written. `new SharedWorker(…)` and `?sharedworker` work the same way. The generated types declare a `?worker` import as a constructor of `Worker` and a `?sharedworker` import as one of `SharedWorker`. For a shared worker, `new W("one")` sets the same name as `new W({ name: "one" })`.

Every worker is a module worker: the constructor gets `{ type: "module", ...options }`, and `type: "classic"` fails the build:

```text
app/pages/x.ts:3:16: a classic worker is not supported; Hamur builds module workers, which every browser of the import-map baseline runs
```

`hamur build` builds each worker after the client, as one ES module with no chunks, the client's `minify`, `define`, plugins and conditions, `"worker"` first among them, and `import.meta.worker` defined as `true`. The file is `<hash>.js` under `app.buildAssetsDir` (16 hex characters), where the hash is that of its text, so it gets a new name only when its code changes, and only the client chunks that start it change with it. A worker that starts another worker gets the inner one built first; workers that start each other fail with `Worker cycle: app/workers/a.ts → app/workers/b.ts → app/workers/a.ts`, and a worker that imports CSS fails with `app/workers/w.ts imports app/x.css; a worker has no document to style`. Assets a worker imports are asset URLs, as in the client.

On the server, `new Worker(…)` is left as written, and a `?worker` import is a class whose constructor throws `Error: app/workers/w.ts?worker runs in the browser only`, so a page that imports one still renders there; start the worker in code that runs in the browser.

In `hamur dev` a worker is served at `/_hamur/worker/<hash of its path>.js` and built on its first request. An edit of the worker or of a file it imports reloads the page, since a running worker cannot be swapped.

`?worker&url` default-exports the worker file's URL, the same string the constructor forms use, for an `AudioWorklet.addModule` or a `new Worker(url, { type: "module" })` of your own; on the server it is an empty string. `?worker&inline` is the same constructor over a `Blob` URL of the bundled text: the text is part of the client chunk and no worker file is written, which suits a small worker that must not cost a request (in `hamur dev` the `Blob` imports the served worker, so errors and source maps behave as in any dev worker). An inline module creates its blob URL on first use and reuses it for later calls. Both forms work with `?sharedworker`, and the generated types declare them. Inside a worker started from an inline worker, a worker file's URL is the page's absolute path, which a `blob:` base cannot resolve; start nested workers from file workers.

`import.meta.worker` is `true` in a worker and `false` in the client and server builds, in `hamur build` and in `hamur dev`, so a module the page and the worker share can tell where it runs; the generated types declare it as `boolean`.

```ts
export const where = (): "worker" | "page" => (import.meta.worker ? "worker" : "page")
```

`build.worker.plugins` (default `[]`) lists Bun plugins that join each worker build after the client's plugins, so a plugin loads a file type in workers only, such as a `.glsl` file as text. A value that is not an array of Bun plugins fails at load with `build.worker.plugins must be an array of Bun plugins (got an object)`. The plugins sit before Hamur's own import guards, which refuse an import no earlier plugin resolved.

In `hamur dev` a worker's uncaught error or unhandled rejection reaches the page and opens the error overlay with the worker's source line, such as `app/workers/w.ts:3`; the worker reports it on `BroadcastChannel("hamur:overlay")` and the page maps its frames through the worker's source map.

### WebAssembly

A `.wasm` file is imported in one of four forms, each with the same meaning in the browser, on the server and in `hamur dev`:

```ts
import { add } from "./add.wasm"
import init from "./add.wasm?init"
import compiled from "./add.wasm?module"
import url from "./add.wasm?url"

add(1, 2)
const instance = await init()
WebAssembly.instantiate(compiled, {})
```

- `import { add } from "./add.wasm"` (or `import * as m`) gives the instance's exports. The module is instantiated once, with top-level await. Each import module name in the binary, such as `./env.js`, is imported as a JavaScript module resolved from the `.wasm` file's folder and passed to the instance.
- `?init` default-exports `(imports?) => Promise<WebAssembly.Instance>`, which makes a new instance on every call, with the imports you pass.
- `?module` default-exports the compiled `WebAssembly.Module`.
- `?url` is the asset URL, as for any file.

A default import of the plain form fails, since one form must mean one thing everywhere: `app/pages/x.ts: "./add.wasm" has no default export; import its exports by name, or use ?init or ?module`. A file that is not WebAssembly fails with `app/add.wasm: not a WebAssembly module (bad magic number)`, and an import module name with no file fails with `app/add.wasm imports "./env.js", which does not resolve from app/`.

In the browser the file is an asset under `app.buildAssetsDir`, compiled with `WebAssembly.compileStreaming(fetch(url))` and never inlined, whatever `build.assetsInlineLimit` is; the static server answers it as `application/wasm`. On the bun and node presets the build copies it to `.output/server/wasm/<name>-<hash>.wasm` and the server reads it from there; `hamur dev` reads the source file. On cloudflare, where a Worker cannot compile WebAssembly from bytes, the file is copied to the same folder and imported natively, which Wrangler loads as a `WebAssembly.Module`. A package in `node_modules` may write `import compiled from "./add.wasm"` there, the form Workers use, and gets the `WebAssembly.Module`; your own files use `?module`.

The generated types declare each `.wasm` file under your source folders from its exports, in `.hamur/types/files/<path>/<name>.d.wasm.ts`, so `add` is typed `(a: number, b: number) => number`: an `i32`, `f32` or `f64` is a `number`, an `i64` a `bigint`, several results a tuple, a memory a `WebAssembly.Memory`. The tsconfig gets `.hamur/types/files` in `rootDirs` and `allowArbitraryExtensions` while such a file exists. `*.wasm?init`, `*.wasm?module` and `*.wasm?url` are declared in `assets.d.ts`.

### Image size: `?meta`

`import hero from "./hero.jpg?meta"` gives `{ src, width, height, format }` instead of the URL string: `src` is the asset URL a plain import gives, and the file is emitted the same way. The size comes from the file's header at build time, so the server HTML and the browser get the same value, and nothing is decoded. `format` is `"png"`, `"jpeg"`, `"gif"`, `"webp"`, `"avif"` or `"svg"`; `animated: true` is added for a GIF with more than one frame and a WebP with the animation flag. A JPEG with EXIF orientation 5 to 8 gives its width and height swapped, as it is shown.

```ts
import hero from "./hero.jpg?meta" // { src: "/_hamur/hero-1a2b3c4d.jpg", width: 1600, height: 900, format: "jpeg" }
```

`?meta` takes PNG, JPEG, GIF, WebP, AVIF and SVG files. The generated types declare every `?meta` import as `ImageMeta` from `hamur`. One query per import: `./hero.jpg?meta&x` and `./hero.jpg?size` fail the build, and so does a `with { type: ... }` attribute on a query import. A file that is not the image its extension says fails the build with its path, such as `app/hero.png: not a PNG file (no IHDR chunk)`. For a file in `public/` or one read by a module, `readImageMeta` of [`hamur/kit`](/api-reference/kit#readimagemeta) reads the same header.

### Blur placeholder: `?placeholder`

`import blur from "./hero.jpg?placeholder"` gives a string `data:image/png;base64,…`: a ThumbHash blur of the image from `Bun.Image#placeholder()`, a PNG of at most 32 px (0.9 to 2.6 KB measured), computed at build, so the server HTML and the browser get the same value. The file itself is not emitted. Pass it to `Img` or `Picture` of `@hamur/image` as `placeholder`.

```tsx
import hero from "./hero.jpg?meta"
import blur from "./hero.jpg?placeholder"

;<Img src={hero} alt="" sizes="100vw" placeholder={blur} />
```

`?placeholder` takes PNG, JPEG, WebP and GIF files; any other type fails the build with its path, such as `app/pages/index.ts: "./hero.avif?placeholder": ?placeholder takes PNG, JPEG, WebP or GIF files`, and so does a file `Bun.Image` cannot decode. The generated types declare every `?placeholder` import as `string`; the one-query rule of `?meta` applies.

### Inline SVG: `?component`

`import Logo from "./logo.svg?component"` gives a component of your UI library that renders the SVG inline, so CSS can style it and `currentColor` reaches it. Props go on the root `<svg>` over the file's own attributes: `class` (`className` in React), `width`, `height`, `style`, `aria-*` and any other attribute. `title` becomes the first child `<title>`; without `title`, `aria-label` or `aria-labelledby` the `<svg>` gets `aria-hidden="true"`, as a decorative image should.

```tsx
import Logo from "./logo.svg?component"

;<Logo class="logo" width={32} title="Hamur" />
```

The build reads the file and keeps only what is safe to put in a page: SVG 2's elements and attributes (no `<script>`, `<foreignObject>`, `<style>`, `class` or `on*` attribute), links that are `#…`, `http:` or `https:` on `<a>`, or a PNG, JPEG, GIF or WebP `data:` URL on `<image>`, and presentation attributes and `style` properties with plain values: colours, lengths, `url(#…)`, and transform functions on a transform; `!important` is dropped. Since `<style>` and `class` go, export your SVGs with presentation attributes, as Figma does by default and Illustrator does with the "Presentation Attributes" CSS option, so `fill` and `stroke` sit on each shape. The ids in the file, and the `url(#…)` and `href="#…"` references to them, get a prefix per rendered copy from the library's SSR-stable id (`useId`, `createUniqueId`, `$props.id()`), so two logos on one page keep their own gradients, and the server HTML and the hydrated page agree. A file with its own `aria-label`, `aria-labelledby`, `aria-hidden` or `<title>` keeps it, and gets no `aria-hidden` from the component. The generated types declare `*.svg?component` as your library's component type; a plain `import logo from "./logo.svg"` still gives the URL.

### Where these are tested

- Queries and `build.assetsInclude`: `packages/hamur/src/build/query.test.ts`, `packages/hamur/src/build/assets.test.ts`, and the same values under `hamur dev` in `tests/dev.slow.test.ts`.
- `new URL`: `packages/hamur/src/build/asset-url.test.ts`, `packages/hamur/src/runtime/asset-base.test.ts`, and server HTML against the hydrated page in `tests/browser/asset-url.test.ts`.
- Globs: `packages/hamur/src/build/glob.test.ts`, the dev refresh in `tests/dev-glob.test.ts`, and every overload under `tsc` in `tests/fixtures/typegen-html/app/globs.ts`.
- Variable dynamic imports: `packages/hamur/src/build/dynamic-import.test.ts`, `tests/browser/dynamic-import.test.ts`.
- Workers: `packages/hamur/src/build/workers.test.ts`, `packages/hamur/src/dev/overlay.test.ts`, `packages/hamur/src/runtime/overlay.test.ts`, and `tests/browser/workers.test.ts` and `tests/browser/worker-options.test.ts` in a browser.
- WebAssembly: `packages/hamur/src/build/wasm.test.ts`, the types in `packages/hamur/src/build/typegen.slow.test.ts`, and `tests/browser/wasm.test.ts` in a browser.
- Data files: `packages/hamur/src/build/data-loaders.test.ts`, `tests/browser/data-imports.test.ts`.

## Importing data files

Bun reads these file types itself, and Hamur adds nothing to them: the build parses the file and inlines the value, so the server HTML, the browser and `hamur dev` get the same value. The source is [the loader list of Bun](https://bun.com/docs/bundler/loaders).

| Extension         | Bun loader      | What the import gives                                                                                                                                                                                           |
| ----------------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.json`, `.jsonc` | `json`, `jsonc` | the parsed value; the top-level keys are also named exports. `.jsonc` allows comments and trailing commas                                                                                                       |
| `.json5`          | `json5`         | the parsed value                                                                                                                                                                                                |
| `.toml`           | `toml`          | the parsed table                                                                                                                                                                                                |
| `.yaml`, `.yml`   | `yaml`          | the parsed document                                                                                                                                                                                             |
| `.xml`            | `xml`           | the object `Bun.XML.parse` returns: one key for the root element, `"@name"` keys for attributes, `"#text"` for text next to attributes or children, an array for a repeated child, and a string for every value |
| `.txt`, `.text`   | `text`          | the text, as a string                                                                                                                                                                                           |
| `.md`             | Hamur's own     | the parsed document, with its `html`, `frontmatter`, `headings` and `ast` as named exports (see below)                                                                                                          |
| `.markdown`       | `md`            | the file rendered to HTML, as a string                                                                                                                                                                          |

@include samples/typed/app/data-files.ts

A `.md` import is Hamur's parsed Markdown document: `import post, { frontmatter, headings, html, ast } from "./intro.md"`, where the default export is the document with `html` added, and `html` is its HTML. A `.markdown` import is Bun's rendered HTML as a string. Render the HTML with your library's raw-HTML form (`dangerouslySetInnerHTML`, `v-html`, `{@html}`, `innerHTML`). Only render Markdown you wrote or trust. Edit a data file under `hamur dev` and the page shows the change without a restart.

### The `with { type }` form

`with { type: "<loader>" }` picks the loader whatever the extension is, and Hamur leaves the attribute to Bun. `import source from "./intro.md" with { type: "text" }` gives the Markdown itself at run time, but TypeScript types it as the `.md` document, so use `./intro.md?raw` for a typed string, and `import settings from "./settings.data" with { type: "toml" }` parses a file with any name as TOML. One file can be imported with several types in `hamur build`; browser code under `hamur dev` takes one type per file and fails on a second with [`HAMUR_E1424`](/errors/HAMUR_E1424).

`with { type: "sqlite" }` gives a `Database`, but only when the build's target is `bun`, so Hamur fails the client build at the import, with the file, line and column:

```text
app/pages/index.ts:1:1: "../my.db" cannot be imported with { type: "sqlite" } in code the client bundle reaches; the "sqlite" loader needs target "bun", so open the database in server code
```

Open the database in server code only, such as a handler.

### Files with no loader

Bun has no `.jsonl` loader (`Bun.JSONL` is a run-time API), so `import rows from "./rows.jsonl"` fails in both builds with the message of [Assets](#assets): `app/pages/x.ts: "./rows.jsonl" has no loader; add "jsonl" to build.assetsInclude for its URL, or import it with ?raw or ?url`. Import it with `?raw` and parse the lines yourself:

@include samples/typed/app/data-files-forms.ts

### Types

`@types/bun` declares `.txt`, `.toml`, `.yaml`, `.yml`, `.jsonc`, `.json5` and `.xml` imports, and TypeScript reads `.json` itself. It declares no `.markdown`, so add the declaration to a `.d.ts` file under `app/`. Hamur declares `*.md` itself, in `.hamur/types/markdown.d.ts`, and `*.mdx` there too when the adapter compiles MDX ([MDX](/markdown#mdx)):

@include samples/typed/app/markdown.d.ts
