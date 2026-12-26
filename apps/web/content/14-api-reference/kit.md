# `hamur/kit`

The module author's tools. A module's `setup` runs while the build is configured, and the functions here act on that build. They also work inside the build hooks; from `build:before` on, the ones that add pages, layouts, route middleware, app plugins, a server door, templates, type templates or imports throw, naming the function and the hook. Calling one outside `setup` and the hooks throws, except `createResolver`, `useLogger` and `defineModule`, which work anywhere. The guide is [Modules](/modules).

### `defineModule`

Returns the module as a function: calling it with its options gives the `ModuleUse` a `use` list takes. With a `schema`, the call takes the schema's input and `setup` gets its output.

```ts
function defineModule<In extends Record<string, any>, Out extends Record<string, any>>(
  definition: ModuleDefinition<Out, In> & { schema: StandardSchemaV1<In, Out> },
): HamurModule<Out, In>
function defineModule<T extends Record<string, any>>(definition: ModuleDefinition<T>): HamurModule<T>
```

@include samples/api/kit-define-module.ts

### `HamurModule`, `ModuleMeta`, `ModuleUse`

`ModuleUse<O>` is what a call of a module returns and what `use` lists: the frozen object `{ "~use": module, options }`.

`HamurModule<T>` is a function: calling it with options gives a `ModuleUse`. It has `meta`, `defaults`, `hooks`, `routeRuleKeys` (the route rule keys the module owns, see [`HamurModuleRouteRules`](#hamurmodulerouterules-routerulekey)), `use` (the calls of the modules it needs) and `setup(options, hamur)`. `setup` receives the options of every call of the module in the tree, merged with the app's calls first and the first value winning, then `defaults`; see [Options merge by module](/modules#options-merge-by-module). `ModuleMeta` has `name`, so two modules with one name run once, and `hooks`, the names of the hooks the module calls and declares on `HamurHooks`, so a config `hooks` entry naming one is not reported as an unknown hook. `defaults` is an object, or a function `(hamur) => options` called once before the merge. `hooks` maps hook names to a function or an array of functions, registered just before `setup` (also for a module without `setup`) and not at all for a module skipped as a duplicate. `onInstall(hamur)` and `onUpgrade(hamur, options, previousVersion)` run in `hamur dev` only, before `setup`, the first time the module's `meta.name` is not in `<cacheDir>/modules.json` and when its `meta.version` differs from the recorded one; see [Lifecycle](/modules#lifecycle).

### `use` of a module

`use` of a module is a list of the calls of the modules it needs, `use: [image({ format: ["webp"] })]`, the same list a config has; it may also hold a layer's config. The modules of the tree install depth first: a module's `use` before it, in list order, each module once. An entry that is not a use fails with [`HAMUR_E1290`](/errors/HAMUR_E1290), and uses that form a cycle with `Uses form a cycle: a → b → a` ([`HAMUR_E1293`](/errors/HAMUR_E1293)). A module's call in `use` gives options that the app's own call may override: the first value wins, the app's calls before any module's. There is no version range, no `optional` and no `overrides`; a range is the `peerDependencies` of the package, and an optional need is `hasModule(name)` in `setup`.

`schema` of a module is a Standard Schema. After the options merge and before `onInstall`, `onUpgrade` and `setup`, `await schema["~standard"].validate(options)` runs; the `value` of a success is what `onUpgrade` and `setup` get, so a schema's defaults and transforms apply, and `useInstalledModules()` lists it as `options`. Each issue is one line of the build error: `Invalid options for module "sitemap" (hamur.config.ts): sitemap.hostname: <issue message>`, the path being `meta.name` followed by the issue's `path` joined with `.`, and the files in parentheses the configs whose calls gave the options. A module without `schema` gets the merged options as they are.

`ModuleMeta` also has `version`, the module's semver (else the `version` of its package), and `compatibility: { hamur?, frameworks?, presets? }`, checked before any `setup`. A `frameworks` miss fails the build with `Module "x" supports vue; this app uses react`, and a `presets` miss with `Module "x" supports the bun, node presets; this build uses cloudflare` (`hamur build` only; `hamur dev` runs on Bun whatever the preset). A `hamur` range miss warns `Module "x" needs hamur ^2.0.0; this is 1.25.0`.

### `installModule`, `hasModule`, `getModuleVersion`

`installModule(use)` installs a module at once from a `setup` and resolves after its `setup`: it takes the call of a module, `installModule(seo({ sitemap: true }))`, and runs the same load and compatibility steps, with the call's options over the module's `defaults`. A module already installed is a no-op logged at `debug`; the options of the call do not change a module that is in the tree. A module that is not called fails with `installModule(sitemap): sitemap is a module, not a use of one; call it: installModule(sitemap())` ([`HAMUR_E1485`](/errors/HAMUR_E1485)). Outside `setup` it throws `hamur/kit: installModule() needs the config unfrozen; call it in setup`. A fixed need belongs in the module's `use`. `hasModule(name)` is `true` for a module of the tree or installed under `meta.name` or its package name. `getModuleVersion(name)` returns `meta.version`, else the version of the module's package, else `undefined`. `hamur info` prints each installed module under `Modules:` as `name version`.

```ts
function installModule(module: ModuleEntry, inline?: Record<string, unknown>): Promise<void>
function hasModule(name: string): boolean
function getModuleVersion(name: string): string | undefined
```

@include samples/api/kit-module-dependencies.ts

### Nuxt kit functions with no Hamur twin

The kit keeps Nuxt's names where the job is the same (`installModule`, `hasModule`, `getModuleVersion`, `setGlobalHead`, `tryUseHamur`, `getLayerDirectories`) and does not load a Nuxt module. A second name for a job the kit already does is not added; these Nuxt functions are missing for that reason, and each row names the Hamur call that does the job.

| Not added                                                                                                        | Use                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `extendRouteRules(pattern, rule, { override })`                                                                  | `addRouteRules({ [pattern]: rule })`, the app's rule winning                                                                                                                                                                  |
| `addPrerenderRoutes(paths)`                                                                                      | `hooks: { "prerender:routes": (routes) => void routes.add("/x") }`, or `prerender.routes`                                                                                                                                     |
| `addImports`, `addServerImports`, `addServerImportsDir`, `addImportsSources`, `addComponent`, `addComponentsDir` | none: the app imports the name from the module's package entry                                                                                                                                                                |
| `addServerTemplate`                                                                                              | `addTemplate({ …, server: true })`                                                                                                                                                                                            |
| `addServerScanDir`, `addServerHandler`, `addServerPlugin`                                                        | `addServer(file)`                                                                                                                                                                                                             |
| `injectScript(stage, content)`                                                                                   | `setGlobalHead({ script: [{ innerHTML }] })` for an inline head script, which gets the CSP nonce and hash; `addAppPlugin({ src, mode: "client" })` for client code. The run-time `injectScript` of `hamur/app` keeps its name |
| `resolvePath`, `findPath`, `resolveFiles`                                                                        | `createResolver(base).resolvePath(id)`, and `new Bun.Glob(pattern).scan(dir)` with `isIgnored`                                                                                                                                |
| `useModuleOptions`                                                                                               | `useRuntimeConfig().public.<name>`, see [Options at run time](/modules#options-at-run-time)                                                                                                                                   |
| `checkCompatibility`                                                                                             | `meta.compatibility` of `defineModule`                                                                                                                                                                                        |
| `addRenderer`                                                                                                    | `addAdapter`: what a module registers is an adapter                                                                                                                                                                           |
| `mergeConfig`                                                                                                    | `overrides` of `loadHamur`                                                                                                                                                                                                    |

### `HamurModuleRouteRules`, `RouteRuleKey`

A module owns a top-level route rule key, a **module rule key**, in two parts. It types the key by adding a member to `HamurModuleRouteRules`, an empty interface in the core, and it checks the key with a row of `routeRuleKeys` on `defineModule`. `RouteRule` is Hamur's keys and these, each optional, with no other key: `routeRules`, a page's `meta.rules` and `addRouteRules` then type-check the key, and `getRouteRules(event).audit` is `boolean | undefined`. `routeRuleKeys` takes only names that `HamurModuleRouteRules` has. Write the member without `?` in a file the module's package entry reaches, so the app's `.hamur/types` bring it in; a module whose server code reads the key keeps the augmentation in a file its server entry reaches as well. An app's own rule key is one of a module it writes, a file called in `use`. Both types are the ones `hamur` exports.

```ts
interface HamurModuleRouteRules {}
interface RouteRuleKey {
  check?(value: unknown, path: string, problems: string[]): void
}
```

`check` is called for each value that is not `undefined`, with `path` the key's place in the table (`routeRules["/x"].audit`, `routeRules["/x"][1].audit` for an entry of a list), and pushes one line per problem, each starting with `path`. The build reads the rows of every module after the module list is final and before any `defaults`, `schema` or `setup`, so a rule a module adds in `setup` is checked by the row of a module that runs after it. A row's problem fails the build as Hamur's own checks do: `Invalid config (hamur.config.ts):` and the line for `routeRules`, `<line> (from addRouteRules)` for `addRouteRules`, `<line> (from meta.rules of app/pages/x.tsx)` for a page. A key that is neither Hamur's nor in the `routeRuleKeys` of an installed module fails the same way: `routeRules["/x"] has no key "audti"; did you mean "audit"?`. Reading the rows fails the build, before any `setup`, with `Module "audit" declares route rule key "cache", which Hamur owns` for one of Hamur's keys, `when` or `appMiddleware`; `Route rule key "audit" is declared by modules "audit" and "logs"` for a key two modules declare; `Module "audit" declares route rule key "audit-log"; a rule key is a camelCase name`; and `Module "audit" routeRuleKeys.audit must be an object with an optional check function (got 3)`.

@include samples/modules/audit.ts

### `createResolver`, `Resolver`

`createResolver(base)` takes a directory, a file path or `import.meta.url`. `resolve(...paths)` joins paths onto that directory; `resolvePath(id)` resolves a module id the way Bun does from there. An `id` that starts with `#` maps through the `imports` of the `package.json` nearest to that directory first. A failure throws `hamur/kit: resolvePath "<id>" cannot be resolved from <dir>: <Bun's message>`.

```ts
function createResolver(base: string): Resolver
interface Resolver {
  resolve(...paths: string[]): string
  resolvePath(id: string): string
}
```

@include samples/api/kit-resolver.ts

### `readImageMeta`

`readImageMeta(bytes, extension, shown?)` gives `{ width, height, format, animated? }` of a PNG, JPEG, GIF, WebP, AVIF or SVG file from its header, without decoding it. `extension` is `png`, `jpg`, `jpeg`, `gif`, `webp`, `avif` or `svg`, in any case. `format` is `"png"`, `"jpeg"`, `"gif"`, `"webp"`, `"avif"` or `"svg"`. A JPEG whose EXIF orientation is 5 to 8 has its width and height swapped, an AVIF with a 90 or 270 degree `irot` too, so the size is the one shown. `animated` is `true` for a GIF with more than one frame and a WebP with the animation flag.

It needs no module context and works anywhere. A file that is not what its extension says throws an error that starts with `shown` (default `"image"`), such as `public/hero.png: not a PNG file (no IHDR chunk)`; an SVG with neither a size in pixels nor a `viewBox` throws `SVG has no size in pixels and no viewBox`. The type of the value without `src` is the [`ImageMeta`](/api-reference/hamur#imagemeta) of a `?meta` import.

```ts
function readImageMeta(bytes: Uint8Array, extension: string, shown?: string): Omit<ImageMeta, "src">
```

```ts
import { readImageMeta } from "hamur/kit"

const bytes = new Uint8Array(await Bun.file("public/hero.jpg").arrayBuffer())
const { width, height, format } = readImageMeta(bytes, "jpg", "public/hero.jpg")
```

### `mask`

`mask(source, { jsx, keepStrings? })` gives `source` with every comment, string, template text, regular expression body and, with `jsx`, JSX text and attribute string replaced by spaces. Newlines and the quote characters stay, so an offset in the result is an offset in `source`, and a bracket or an identifier found in the result is code. `${…}` of a template and `{…}` of JSX stay code. `keepStrings: true` blanks the comments only. `jsx` says whether the file may hold JSX: `false` for `.ts`, `.mts` and `.cts`. It needs no module context and works anywhere.

```ts
function mask(source: string, options: { jsx: boolean; keepStrings?: boolean }): string
```

```ts
import { mask } from "hamur/kit"

const code = mask(await Bun.file("server/todos.ts").text(), { jsx: false })
const calls = [...code.matchAll(/\.sql\s*</g)].length
```

### `useHamur`, `tryUseHamur`, `HamurContext`

Returns the build context of the module that is running `setup`: `options` is the resolved config and `hooks` the build hooks. It is also the second argument of `setup`.

```ts
function useHamur(): HamurContext
function tryUseHamur(): HamurContext | undefined
```

`tryUseHamur()` returns the same context, or `undefined` outside a module and the hooks; it never throws. `HamurContext` is the type of that value, for a helper that takes the context as an argument.

`notFoundReadParams` holds the values `param("name")` takes in the [reads](/api-reference/app#reads) of the layout around `app/pages/_not-found.<ext>`, by the path the URL starts with: `{ "/": { locale: "en" }, "/fr": { locale: "fr" } }`. `"/"` stands for every URL and a longer path wins. A module sets it in `setup`; a param nothing gives makes such a URL show the error page with a 404.

`trace` records the build's steps on a wall clock, the record `hamur build --trace` writes to `.output/trace.json` ([CLI](/cli#the-build-trace)) and `report.json` reads its `phases` from. `trace.step(name, run, args?)` runs `run` as one step and gives back what it returns, a promise as it is; the step ends when the promise settles, and with `failed: true` when it throws. Name a module's own step after the module, so it reads apart from Hamur's:

@include samples/api/kit-trace.ts

@include samples/api/kit-logger.ts

### `isEnvRef`, `readEnvValues`

```ts
function isEnvRef(value: unknown): value is EnvRef
function readEnvValues(
  hamur: Pick<HamurContext, "options" | "env">,
  source?: Record<string, string | undefined>, // default process.env
): Promise<Record<string, unknown>>
```

`isEnvRef` is `true` for what `env("NAME")` returns: a plain object whose one key is `~env`, holding the name. It is how a module's build code tells an option written `env("NAME")` from a literal. `readEnvValues` reads and validates every entry of `app/env.ts` from `source`, as the server does at start, for build code that needs the value of a reference, such as a database connection a module opens while the site builds. An invalid value throws the same `Invalid environment variables:` error as the server.

### `useMarkdownParser`

```ts
function useMarkdownParser(): (source: string, options?: ParseMarkdownOptions) => Promise<MarkdownDocument>
```

`parseMarkdown` as the build runs it for Markdown pages: each code block goes to the `markdown:highlight` hook, then to Hamur's tokenizer ([Highlighting](/api-reference/markdown#highlighting)), and a highlighted line beyond its block logs a `[markdown]` warning. Call it in `setup`; the function it returns reads the hooks at each call, so a hook added later counts. `@hamur/content` parses its collection entries with it.

### `markdownComponentFiles`

```ts
function markdownComponentFiles(hamur: HamurContext): Promise<Array<{ name: string; file: string }>>
```

The components a Markdown document of the app can name: each file `app/components/content/<PascalName>.<ext>` of the app and its layers, the app's first, with its Markdown name (`MyCard.tsx` → `my-card`). The `Prose<Tag>` files and the schemas `<PascalName>.props.<ext>` are not in it. For a module that lists the components an editor may insert.

### `addHighlightLanguage`, `HighlightToken`

```ts
function addHighlightLanguage(language: {
  name: string
  aliases?: string[]
  tokenize(code: string): HighlightToken[][]
}): void
interface HighlightToken {
  kind?:
    | "keyword"
    | "string"
    | "number"
    | "comment"
    | "function"
    | "type"
    | "variable"
    | "property"
    | "operator"
    | "punctuation"
    | "tag"
    | "attribute"
    | "regexp"
    | "constant"
    | "builtin"
    | "meta"
  text: string
}
```

Adds a language to the build's tokenizer ([Highlighting](/api-reference/markdown#highlighting)): a fence in `name` or one of `aliases` (any case) is coloured by `tokenize`, which returns one array of tokens for each line of the code, so the code split at `"\n"` and the lines joined with `"\n"` are the same text; a token without `kind` is plain text. Call it in `setup`; the language is read at each block. A name or alias that a language already has fails with `hamur/kit: addHighlightLanguage "ts" is already registered by an existing language`. The `bun` preset's run-time `parseMarkdown` does not know a module's language.

### `useLogger`, `Logger`, `LogFields`

The build logger's child for a module: every line starts with `[tag]` (`[hamur]` without a tag), fields follow as ` key=value`, and an error's stack goes on the next lines. `info` and below print on stdout, `warn` and above on stderr. `HAMUR_LOG_FORMAT=json` prints one JSON line per record instead, `HAMUR_LOG_LEVEL` sets the level (default `info`) and `--debug` sets `debug`. Values under keys such as `password`, `token`, `secret` or `authorization` print as `[redacted]`.

```ts
function useLogger(tag?: string): Logger
type LogFields = Record<string, unknown>
interface Logger {
  readonly level: "trace" | "debug" | "info" | "warn" | "error" | "fatal" | "silent";
  trace(msg: string, fields?: LogFields): void;   // also (error: unknown, msg?: string, fields?: LogFields)
  debug: …; info: …; warn: …; error: …; fatal: …;
  child(bindings: LogFields): Logger;
  enabled(level: "trace" | "debug" | "info" | "warn" | "error" | "fatal"): boolean;
}
```

### `createRedactor`, `Redactor`, `REDACTED`

The logger's key redaction as a function, for a module that shows config or options and must hide the same keys: `test(key)` is true when the key, in lower case without `-` and `_`, is on the built-in list (`authorization`, `cookie`, `password`, `secret`, `token`, `apikey`, `privatekey`, `sessionid`, `csrf` and the others of the logger) or on `extra`, or ends with `password`, `secret`, `token` or `apikey`. `fields(value)` returns the value with each such key's value replaced by `REDACTED` (`"[redacted]"`) wherever a log line would write it: in plain objects, class instances, arrays, what a `toJSON` returns, and the `data` and `cause` of an error. It is a copy when something was replaced. An object deeper than 6 levels becomes `"[depth]"`, a cycle `"[circular]"` and an object that throws when read `"[unreadable]"`. `error(value)` does the same to a thrown value. Pass `useHamur().options.server.logRedact` as `extra` to follow the app's own list.

```ts
function createRedactor(extra?: readonly string[]): Redactor
interface Redactor {
  test(key: string): boolean
  fields(fields: LogFields): LogFields
  error(error: unknown): unknown
}
const REDACTED: "[redacted]"
```

### `diagnostic`, `DiagnosticError`, `DiagnosticCode`, `DiagnosticRow`, `DiagnosticText`, `DiagnosticValues`

For Hamur's own packages (`@hamur/*` and the adapters): the diagnostic codes of every Hamur error and warning. `diagnostic(text, values)` takes a code's text constant, `{ code, message }`, and returns `<code> <message>; see <docs URL>/errors/<code>` with each `{name}` of the message replaced by `values.name`, the whole line, as a build file and a run-time file write it alike; `diagnostic(code, text)` returns `<code> <text>; see <docs URL>/errors/<code>`, the line a warning writes; `diagnostic(code, values)` returns the `message` of the code's row in Hamur's table with each `{name}` replaced by `values.name`, the text an error or a warning passes on. Both forms with values throw `diagnostic <code> needs "<name>"` when a value is missing. `new DiagnosticError(text, values, { at })` and `new DiagnosticError(code, text, { at })` throw `[<at>: ]<code> <text>; see <docs URL>/errors/<code>` and keep `code`, `text` and `at`, so a test or a tool matches `error.code`, not the message; `code` is any code of the form `HAMUR_E<digits>` or `HAMUR_W<digits>`, so a package's code, which Hamur's table does not list, is typed by its constant. `DiagnosticCode` is a key of Hamur's table, the codes of `hamur` itself (0001 – 3999); a package's code written as a string is a type error, and `bun run check` refuses a code outside the package's own numbers. An app's own errors have no code.

A first-party package's codes are rows of its own table, `src/diagnostics.ts`, typed with `DiagnosticRow` imported as a type, and exported as `@hamur/<dir>/diagnostics`; `hamur`'s CLI reads it for the title and fix of the package's codes. A source of the package imports the module of the code it writes, `src/diagnostics/HAMUR_<code>.ts`, which `bun scripts/check-diagnostics.ts --write` writes from the row: a `DiagnosticText`. `DiagnosticValues<Text>` is the object of the values the constant's message names.

```ts
function diagnostic<Text extends DiagnosticText>(text: Text, values: DiagnosticValues<Text>): string
function diagnostic(code: DiagnosticCode, text: string): string
function diagnostic(code: DiagnosticCode, values: Readonly<Record<string, string | number>>): string
class DiagnosticError extends Error {
  readonly code: DiagnosticText["code"]
  readonly text: string
  readonly at?: string
  constructor(text: DiagnosticText, values: DiagnosticValues<DiagnosticText>, options?: ErrorOptions & { at?: string })
  constructor(code: DiagnosticCode, text: string, options?: ErrorOptions & { at?: string })
}
type DiagnosticCode = "HAMUR_E0001" | "HAMUR_E0002" // and every other code of `hamur` itself
interface DiagnosticRow {
  readonly title: string
  readonly message?: string
  readonly usage?: true
  readonly cause: string
  readonly fix: string
  readonly retired?: true
}
interface DiagnosticText {
  readonly code: `HAMUR_${"E" | "W"}${string}`
  readonly message: string
}
type DiagnosticValues<Text> = { readonly [name: string]: string | number } // one key per {name} of Text's message
```

```ts
import type { DiagnosticRow } from "hamur/kit"

export const DIAGNOSTICS = {
  HAMUR_E4610: {
    title: "An Angular inject function or component of Hamur is used outside a Hamur app",
    message: "{name} must be used inside a Hamur app",
    cause: "…",
    fix: "…",
  },
} as const satisfies Record<string, DiagnosticRow>
```

```ts
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E4610 } from "./diagnostics/HAMUR_E4610.ts"

throw new DiagnosticError(HAMUR_E4610, { name: "injectRoute()" })
// HAMUR_E4610 injectRoute() must be used inside a Hamur app; see https://server.hamur.dev/errors/HAMUR_E4610
```

### `writeAppKey`, `WriteAppKeyResult`

Gives `<rootDir>/.env` a new app key (`hamur create-key --env` runs it). A line that sets `HAMUR_KEY` to a value, also with `export`, spaces or quotes, is left alone and nothing changes (`status: "present"`); an empty `HAMUR_KEY=` line is filled in place; otherwise `HAMUR_KEY=<key>` is appended and the file is created when missing (`status: "written"`, with the `key`). It preserves LF and CRLF line endings and does not touch `process.env`. Build-time code only.

```ts
function writeAppKey(rootDir: string): WriteAppKeyResult
interface WriteAppKeyResult {
  status: "written" | "present"
  file: string
  key?: string
}
```

### `addPage`, `extendPages`, `PageInput`

`addPage` adds a route. `PageInput` is a route record: `name`, `path`, `file`, optional `children` of the same shape. `extendPages` receives the scanned route list and may change it, once the pages directory was scanned.

```ts
function addPage(page: PageInput): void
function extendPages(fn: (routes: RouteRecord[]) => void | Promise<void>): void
```

@include samples/api/kit-pages.ts

### `route`, `index`, `group`, `prefix`

Helpers for `app/routes.ts`, the optional route table in code. Its default export receives the routes of the pages directories, after every module's `pages:extend`, and returns the routes the app serves: typegen, the manifest and the router read that list as they read scanned routes.

```ts
function route(path: string, file: string, children?: RouteRecord[]): RouteRecord
function index(file: string): RouteRecord
function group(file: string, children: RouteRecord[]): RouteRecord
function prefix(path: string, children: RouteRecord[]): RouteRecord[]
```

```ts
// app/routes.ts
import { group, index, prefix, route, type RouteRecord } from "hamur/kit"

export default (scanned: RouteRecord[]): RouteRecord[] => [
  ...scanned,
  index("screens/home.tsx"),
  route("users", "screens/users.tsx", [index("screens/users-list.tsx"), route(":id", "screens/user.tsx")]),
  group("screens/(shell).tsx", [route("settings", "screens/settings.tsx")]),
  ...prefix("/v2", [route("about", "screens/about.tsx")]),
]
```

- A file is relative to the `app/` folder (`srcDir`) or absolute.
- A path without a leading `/` is below the parent route's path, or below `/` at the top. `index(file)` is the route at its parent's path. `prefix(path, children)` puts `path` before every path of `children`, those with a leading `/` too, and returns copies, so `[...scanned, ...prefix("/en", scanned)]` serves both.
- Names follow the path as a page file's do: `route("/blog/:slug", …)` is `blog-slug`, an `index` below `users` is `users-index`, and `prefix("/en", …)` names `blog` as `en-blog`.
- `group(file, children)` is a pathless layout, like a `(group).tsx` beside a `(group)/` folder: it renders `Outlet`, adds nothing to the paths of its routes, is named `(<file name>)` (`admin-(shell)` below `/admin`), and adds the file name to their `groups`.
- A record the function returns is checked as a scanned one, and the build fails with `app/routes.ts:` before the message: `app/routes.ts: Duplicate route /about: …/app/pages/about.tsx and …/app/screens/about.tsx`, an invalid pattern, a duplicate name, or `app/routes.ts: the route /gone renders app/screens/gone.tsx, which does not exist`. A default export that is not a function, or a result that is not an array, fails the build too.
- A record built here, or added with `addPage`, takes the literal `meta.hydrate` and `meta.ssr` of its file, so `hydrate: "full"` opts it out of [`app.hydrate: "islands"`](/api-reference/configuration-details#apphydrate). `hydrate` on the record wins over the file.
- Error, not-found, pending and template files and `_meta.ts` folder configs come from the pages directories; a record built here has none unless it sets `error`, `notFound`, `pending`, `template` or `folderConfig` itself.
- Under `hamur dev` an edit of `app/routes.ts` scans again and reloads the browser.

### `addLayout`

Registers a layout by name. A layout of the same name in `app/layouts/` wins.

```ts
function addLayout(layout: { name: string; file: string }): void
```

### `addRouteMiddleware`

Adds a module's route middleware for every route: it runs on every navigation, before the middleware added at run time and the pages' `meta.middleware`, in the order the modules added them. A middleware for some pages is exported from the module's package and imported by the page that passes it in `meta.middleware`. The reads of a page start before it when its default export is `defineRouteMiddleware(fn, { readsWait: false })` ([`defineRouteMiddleware`](/api-reference/app#defineroutemiddleware-routemiddlewareoptions)). A `name`, or an entry without `global: true`, throws `hamur/kit: addRouteMiddleware takes { path, global: true }; export a middleware for some pages from the module's package and import it in the page`.

```ts
function addRouteMiddleware(entry: { path: string; global: true }): void
```

### `addAppPlugin`

Adds an app plugin file. It runs before the app's own plugins. `mode` limits it to `"client"` or `"server"`; the default is `"all"`. `payload` lists the `app.modulePayload` keys the plugin reads in the browser: an island page's payload carries only these keys of the plugins that run there (and `authz`), so the rest of the module data stays on the server.

`islands` tells how an island reads what the plugin sets up, and an island page then runs the plugin only when one of its islands can. `files` are absolute paths of the files every public reader of the plugin's provide goes through (`@hamur/i18n` names the file behind `useI18n`): the build reads from the client bundle which islands import one of them, through any number of imports, dynamic ones and packages included, and a page that renders such an island runs the plugin. `links: true` says the plugin adds a [link resolver](/api-reference/app#addlinkresolver-linkresolver-hamurlinkprops): the plugin runs on a page where an island renders a `Link` or `NavLink` on the server, and on a page with an `on="only"` island of a library that reads the app. A page with a [server island](/islands-and-streaming#server-islands) runs every plugin with `files` or `links`, since the islands its answer brings are not known when the page renders. `islands: {}` keeps the plugin off every island page. Without `islands` the plugin runs on every island page, as every file of `app/plugins/` does. A fully hydrated page runs every plugin.

It returns the plugin's `file`, the name an island page's payload and `app:rendered`'s `islandPlugins` give it: the path from the app's root, or `<package>/<path>` for a plugin in a package (`@hamur/i18n/src/runtime/plugin.ts`). `islands` that is not `{ files?, links? }`, an entry of `files` that is not the absolute path of a file, and a `links` that is not a boolean throw [HAMUR_E1279](/errors/HAMUR_E1279); `islands` on a `mode: "server"` plugin throws [HAMUR_E1367](/errors/HAMUR_E1367).

```ts
function addAppPlugin(
  plugin:
    | string
    | {
        src: string
        mode?: "client" | "server" | "all"
        payload?: string[]
        islands?: { files?: string[]; links?: boolean }
      },
): string
```

### `addServer`

Adds the module's door: a `.ts` file read like `server/index.ts`, its re-exports and `export default defineServer(…)` included. Client code under `root` (default the file's folder) reads it as `#server`, and the app takes a handler with `export { x } from "#server/<meta.name>"`. The module's `plugins`, `middleware` and `handlerMiddleware` run before the layers' and the app's, in module order; `handlerMiddleware` governs the door's own handlers. A relative path is resolved from the app's root. A module without `meta.name` fails with `addServer(file) needs meta.name in defineModule`, and a second call with `hamur/kit: addServer door of module "x" is already registered by <file>; list its handlers in that file`.

```ts
function addServer(file: string, options?: { root?: string }): void
```

@include samples/api/kit-runtime.ts

```ts
setup() {
  const { resolve } = createResolver(import.meta.url);
  addServer(resolve("./runtime/server.ts"), { root: resolve("./runtime") });
}
```

A value from module options reaches a door through `addTemplate`: the build reads a door as text and runs nothing, so a `route` is a literal in a generated file. Write the door and its definitions with `write: true` to a folder of their own in the build directory, and pass the door's path. Their `getContents` runs before the scan, so it reads `options`, not the routes.

```ts
setup(options, hamur) {
  addTemplate({ filename: "feed/q.ts", write: true, getContents: () => `import { defineHandler } from "hamur/server";\nexport const feed = defineHandler({ route: ${JSON.stringify(options.path)}, handler: () => "ok" });\n` });
  addTemplate({ filename: "feed/server.ts", write: true, getContents: () => `export { feed } from "./q.ts";\n` });
  addServer(join(hamur.options.buildDir, "feed/server.ts"));
}
```

### `addIslandDirective`

Adds an island directive (`islands`): `entry`, an absolute path or a package specifier resolved from the app root, default-exports `(load: () => Promise<void>, options: unknown, el: Element) => void` and calls `load` when the island should hydrate; `load` imports the island's chunk and hydrates it, once. An `Island` with `on="hover"` or `on={{ hover: options }}` uses it, and `options` is the value the page gave, through the payload's serializer. The directive's module is its own client chunk, preloaded only by pages whose islands use it, and typegen adds the name to the `on` union with the type of the entry's `options` parameter. `name` matches `/^[a-z][a-z0-9-]*$/` (`hamur/kit: addIslandDirective name "Hover" must match /^[a-z][a-z0-9-]*$/`); a built-in name (`load`, `idle`, `visible`, `interaction`, `media`, `time`, `only`, `never`) fails with `hamur/kit: addIslandDirective name "idle" is reserved by the built-in directives`; two modules adding one name fail with `hamur/kit: addIslandDirective name "hover" is already registered by @acme/a`; a relative `entry` fails with `hamur/kit: addIslandDirective entry "./swipe.ts" must be an absolute path or a package specifier`, and one that does not resolve with `hamur/kit: addIslandDirective entry "x" of "swipe" cannot be resolved from <rootDir>: <Bun's message>`. An `on` naming a directive no module adds fails the render: `Island Counter has on="hover"; use load, idle, visible, interaction, only, { media } or { time }`. An adding call: from `build:before` on it throws as the others do.

```ts
function addIslandDirective(directive: { name: string; entry: string }): void
```

```ts
// modules/hover/runtime/hover.ts
export default function hover(load: () => Promise<void>, _options: unknown, el: Element): void {
  el.addEventListener("mouseenter", () => void load(), { once: true });
}

// modules/hover/module.ts
setup() {
  addIslandDirective({ name: "hover", entry: createResolver(import.meta.url).resolve("./runtime/hover.ts") });
}
```

### `addTask`

Adds a task to the app's: `file` is an absolute `.ts` path whose default export is `defineTask(…)`, read as a `server/tasks` file is, and `name` follows the task name rule (segments of `A-Z`, `a-z`, `0-9`, `_` and `-`, joined by `:`). A name the app or a layer already has fails the build: `Task "db:migrate" is defined twice: module @hamur/db and server/tasks/db/migrate.ts`.

```ts
function addTask(task: { name: string; file: string }): void
```

### `addAppEvents`

Declares the [app events](/events) a module emits: `file` is an absolute `.ts`, `.js` or `.mjs` path whose default export is `defineAppEvents({ … })` of `hamur/server`. `createContext` reads it as it reads `server/events.ts` (the names written out, the name rule, the same errors with the module's file shown) and lists it in `hamur.appEvents.files` after the app's and the layers' files, in `modules` order. From then on the event is the app's: the app's listeners name it in `on`, the module's server code emits it with `emitAppEvent`, and typegen writes it into `HamurAppEvents`. A module names its events with its own prefix (`cms.published`), and one with no dependencies writes its schemas as Standard Schema objects by hand. Called in `setup` or in a hook the module registered, `modules:done` among them, the file is that module's; `hamur dev` reads it again when it is saved, with the app's listeners and typegen, inside the app's folder or outside it.

A name the module declares is declared by no other file: `server/events.ts: app event "orders.shipped" is declared by the module "orders" (node_modules/orders/events.ts) already; the events of a module are declared once` ([HAMUR_E1490](/errors/HAMUR_E1490)), with the second module's file shown first when two modules declare one name. A relative path throws `hamur/kit: addAppEvents file "./events.ts" must be an absolute .ts, .js or .mjs path`, a file added twice `hamur/kit: addAppEvents file "/app/modules/orders/events.ts" is added twice`, and a file that does not exist fails `createContext` with `/app/modules/orders/events.ts: addAppEvents() names a file that does not exist` ([HAMUR_E1489](/errors/HAMUR_E1489)). An adding call: from `build:before` on it throws as the others do.

@include samples/modules/orders.ts

```ts
function addAppEvents(file: string): void
```

### `addTool`

Adds a module's WebMCP tool to the `#hamur/webmcp` list. `src` is an absolute `.ts`, `.js` or `.mjs` path of a file whose default export is `defineTool(…)`; the tool's name is `name`, else the `name` inside `defineTool`, else the file name, and follows the rule of `app/tools` names. The app wins over layers and layers over modules, and modules go in `use` order: a tool whose name is taken is dropped and the build logs once `WebMCP tool "search" from module "x" is shadowed by app/tools/search.ts`. With `experimental.webmcp` off the call does nothing and logs nothing. An adding call: from `build:before` on it throws as the others do.

```ts
function addTool(tool: { name?: string; src: string }): void
```

### `addServerAssets`

Mounts a directory of the module read-only as `useStorage("assets:<name>")` in the server. The files are data: a build inlines each file up to 1 MB in the server bundle and copies a larger one to `.output/server/assets/<name>/` (on cloudflare every file is inlined), and `hamur dev` reads the directory live. `name` matches `/^[a-z0-9][a-z0-9-]*$/`; `dir` is absolute or relative to the app's root and must exist. `server` is the app's own `server/assets`, so `addServerAssets({ name: "server", … })` fails with `hamur/kit: addServerAssets name "server" is reserved by the app's server/assets`; a missing directory fails with `hamur/kit: addServerAssets dir "<path>" does not exist` and a name added twice with `hamur/kit: addServerAssets name "icons" is already registered by an earlier call`. An adding call: from `build:before` on it throws as the others do.

```ts
function addServerAssets(options: { name: string; dir: string }): void
```

```ts
setup() {
  addServerAssets({ name: "icons", dir: createResolver(import.meta.url).resolve("./icons") });
}
```

### `addServerGraphQL`

Adds a module's GraphQL schema and resolvers to the app's, while `server.graphql` is on (nothing with it off). `schema` is an absolute path to a `.graphql` file, which may be a `write: true` template under `.hamur/`; `resolvers` is an absolute `.ts` path whose default export is `defineResolvers({ … })`. The build reads the app's `server/graphql/` files first, then each module's in call order. A module's `type Query { … }` (and `Mutation`, `Subscription`) extends the app's, or is the root when nothing defined it before, so it works with or without the app's own `server/graphql/`. Any other type or root field defined twice fails the build naming both files: `.hamur/content/content.graphql: type "Blog" is also defined in server/graphql/posts.graphql`. A relative or non-`.graphql` schema fails with `hamur/kit: addServerGraphQL schema "x.graphql" must be an absolute .graphql path`, a resolvers path with `hamur/kit: addServerGraphQL resolvers "r.ts" must be an absolute .ts path`, and a schema added twice with `hamur/kit: addServerGraphQL schema "<path>" is already registered by an earlier call`. An adding call: from `build:before` on it throws as the others do.

```ts
function addServerGraphQL(options: { schema: string; resolvers: string }): void
```

### `hasStorageMount`

True when the build mounts the storage `name` on its preset: a `storage.<name>` key of the config, `data` (every preset gives it a default), or `session` where the preset gives the session store a default (`fs` under `hamur dev` and on bun, node and static; `cloudflare-kv` on cloudflare when the app's wrangler config declares a `kv_namespaces` entry with binding `SESSION`; none on vercel and netlify). A module checks a mount name its options give with it, at `build:before` or later, when the config is final. `@hamur/auth` checks `auth.session.storage` with it.

```ts
function hasStorageMount(name: string): boolean
```

```ts
hamur.hooks.hook("build:before", () => {
  if (!hasStorageMount("session"))
    throw new Error(`my-module needs storage.session on the ${hamur.options.preset} preset`)
})
```

### `driverLabel`

What a message calls the driver of a storage mount: the built-in name of a mount made by `hamur/storage` (`redis`), else the `driver` as the config wrote it, a path from the app root (`./server/drivers/mine.ts`, `../shared/driver.ts` outside it) or a package specifier. `rootDir` is the app's root, `hamur.options.rootDir`.

```ts
function driverLabel(mount: { driver: string; builtIn?: string }, rootDir: string): string
```

### `getLayerDirectories`, `LayerDirectories`

The directories of the app and of each layer in the tree of `use`, highest priority first, the app first. Every path is absolute and ends in `/`. `name` is the layer's name and is absent for the app. `appPages` holds one path for each entry of `dir.pages`; `app` is the `srcDir`, and a layer's own `srcDir` changes `app` and the four `app*` entries. `shared` is `<root>/shared/`. It works anywhere a module runs.

```ts
interface LayerDirectories {
  name?: string
  root: string
  app: string
  appPages: string[]
  appLayouts: string
  appMiddleware: string
  appPlugins: string
  server: string
  public: string
  shared: string
}
function getLayerDirectories(): LayerDirectories[]
```

```ts
const [app, ...layers] = getLayerDirectories()
for (const layer of layers) console.log(layer.name, layer.public)
```

### `isIgnored`

True when the scans skip `path`, absolute or from the app's root: a name that starts with `ignorePrefix` (`_` by default; `_error`, `_not-found`, `_pending`, `_template` and `_meta` never count), a dot name, a test or `.d.ts` file, or a match of the `ignore` globs or of a `.hamurignore` of the app or a layer. A trailing `/` marks a folder, which a `.hamurignore` line ending in `/` needs. A path outside the app and its layers is not ignored. It works anywhere a module runs, after the config is final.

```ts
function isIgnored(path: string): boolean
```

```ts
hamur.hooks.hook("pages:extend", (routes) => {
  for (const route of routes) if (isIgnored(route.file)) throw new Error(`${route.file} is an ignored path`)
})
```

### `presetFeatures`, `PresetFeatures`, `PresetFeatureLevel`

The features of preset `name`, as `PresetFeatures`, for the running build's config; pass `hamur.options.preset`. A name the build does not list throws `Unknown preset "x"`. Each of `websockets`, `pubsub`, `streaming`, `metrics`, `imageTransforms`, `envSecrets` and `durableObjects` is a `PresetFeatureLevel`, `"stable"`, `"experimental"` or `"unsupported"`, and `hamur build` compares them with what the app uses: an `unsupported` feature fails the build for `websockets`, `pubsub`, `durableObjects` and `imageTransforms` (`WebSockets are not supported by the netlify preset (server/x.ts#chat)`) and warns for `streaming`, `metrics` and `envSecrets`; an `experimental` one warns. `imageTransforms` is `stable` on `bun` and `bun-compile`, `unsupported` on every other preset. `imageService` is the platform image service `provider: "auto"` picks (`"vercel"` on `vercel`, `"netlify"` on `netlify`), absent elsewhere. `@hamur/image` reads them to decide where the `hamur` provider transforms and which service `auto` is. It works anywhere, in `setup` or a hook.

```ts
function presetFeatures(name: string): PresetFeatures
interface PresetFeatures {
  websockets: PresetFeatureLevel
  pubsub: PresetFeatureLevel
  streaming: PresetFeatureLevel
  metrics: PresetFeatureLevel
  imageTransforms: PresetFeatureLevel
  envSecrets: PresetFeatureLevel
  durableObjects: PresetFeatureLevel
  imageService?: "vercel" | "netlify"
}
type PresetFeatureLevel = "stable" | "experimental" | "unsupported"
```

### `runtimeName`, `runsOn`

`runtimeName(preset)` is the `runtime` of the preset `preset`, the `event.runtime.name` of the built app; a name no preset has is returned as it is. Every preset that writes files only has the runtime `"static"`: `static`, `vercel-static`, `netlify-static`, `cloudflare-static`, `cloudflare-pages-static`, `zeabur-static`, `github-pages`, `gitlab-pages`, and a preset of your own with `runtime: "static"`. A module that acts on a static build asks `runtimeName(hamur.options.preset) === "static"` and never compares the preset's name. `runsOn(presets, preset)` is true when `presets` lists `preset`, or lists `"static"` or `"bun"` and `runtimeName(preset)` is that one, so `bun-compile` runs where `bun` does and `vercel-static` where `static` does. Both work anywhere, in `setup` or a hook.

```ts
function runtimeName(preset: string): string
function runsOn(presets: string[], preset: string): boolean
```

### `accessFingerprint`

The SHA-256, in hex, of which patterns of `routeRules` a `basicAuth` or an `ipRestriction` protects. A module that stores something built from the pages a visitor may read keeps it beside that, and builds again when the app's is another. It changes when a pattern gets, loses or opens (`false`) such a rule, and not with a password or an address range. Call it in a template's `getContents`, when the rules of the config, the pages and every module are merged.

```ts
function accessFingerprint(hamur: HamurContext): string
```

```ts
addTemplate({
  filename: "reports/access",
  getContents: (hamur) => `export const access = ${JSON.stringify(accessFingerprint(hamur))}`,
})
```

### `runsScheduledTasks`

True when the preset `name` runs `scheduledTasks`: `bun`, `bun-compile`, `node` and its host aliases, `vercel`, `netlify` and `cloudflare`. On any other preset, `cloudflare-pages` and every static one among them, `hamur build` fails when `scheduledTasks` has an entry (`scheduledTasks is not supported on the "cloudflare-pages" preset: Pages has no cron triggers; use the cloudflare preset`), so a module that schedules a task of its own asks first; pass `hamur.options.preset`. A name no preset has is false. It works anywhere, in `setup` or a hook.

```ts
function runsScheduledTasks(name: string): boolean
```

```ts
if (runsScheduledTasks(hamur.options.preset)) hamur.options.scheduledTasks["@hourly"] = "digest:send"
```

### `definePreset`, `Preset`, `PresetContext`

Writes a preset of your own: the default export of a file or package that `preset` in the config, or `--preset`, names (`"./presets/my-host.ts"`, resolved from the project root, or a package name). It returns the preset with `publicDir` defaulting to `"public"` and `serveStatic` to `false`, and throws when a field is missing or wrong: `Preset "my-host" has no entry`, `Preset "my-host" lifetime must be "process" or "request" (got "forever")`. Loaded through `preset`, the error names the path or package instead (`Preset "./presets/my-host.ts" has no entry`), a file that does not load fails with `Preset "./presets/my-host.ts" failed to load: <reason>`, and a preset named like a built-in one is refused. A name that is no preset, path or package keeps the build's `Unknown preset "x"` error. A preset of your own is never chosen from the environment, so `detect` is refused. The built-in presets go through `definePreset` too.

`name` is what `hamur.json` and the build messages call it. `runtime` is `event.runtime.name`. `serverTarget` is the `Bun.build` target of the server. `entry` is the absolute path of a module (a relative one is refused: `Preset "my-host" entry must be an absolute path (got "./entry.ts"); use fileURLToPath(new URL("./entry.ts", import.meta.url))`) whose default export takes the app handler (`{ fetch(request, platform?) }`) and the server options and returns what `.output/server/index.mjs` default-exports. The prerender does not call it: it asks the app handler itself, so an entry whose export is only the platform's function prerenders too. `lifetime` says whether the process outlives an answer: `"request"` flushes logs and spans after each request. `startup` says when the server plugins run: `"load"` at module load, `"request"` at the first request. `ownsProcess: true` lets a bad environment end the process with exit code 1 at start. `features` is `PresetFeatures` or a function of the resolved config that returns them. `serverSourcemap` (default `{ default: "none", ships: true }`) says what `build.sourcemap.server` writes when the app leaves it unset and whether your deployed output can hold the server's maps; with `ships: false`, an app that asks for them gets none and `HAMUR_W2124`, and a `serverSourcemap` that is not `{ default: "none" | "linked", ships: boolean }` fails with `Preset "my-host" serverSourcemap must be { default: "none" | "linked", ships: boolean } or a function of the config`. All seven keys (`websockets`, `pubsub`, `streaming`, `metrics`, `imageTransforms`, `envSecrets`, `durableObjects`) are required; a missing one fails with `Preset "my-host" has no features.pubsub`. `serveStatic: true` makes the server answer `.output/public/` itself. `prerender: { crawl }` makes the build prerender every page. `preview` is the command `hamur preview` prints. `deploy` is what `hamur deploy` runs: `cli` is the program it looks for on `PATH` and `production` and `preview` are its arguments, run in the project root; a preset without it has no deploy command. `limits` is what the platform takes of `.output/server/` (and of `.output/public/` where `serveStatic` is true): `serverBytes` is the limit, `measure` says whether the build adds up the file sizes (`"raw"`) or the gzip size of each file (`"gzip"`), `mapsCounted` (default `true`) says whether the platform counts the `.map` files (`true` adds them to the size, `false` leaves them out), and `source` is the platform's page that states it. After the build writes the output, one over the limit warns `HAMUR_W2087 The server output is 262.5 MiB; my-host takes at most 250 MiB (https://example.com/limits). Largest files: server/index.mjs (200.0 MiB), …` with the five largest files. A preset without `limits` is never measured; a `limits` that is not `{ serverBytes, measure, mapsCounted?, source }` throws `Preset "my-host" limits must be { serverBytes, measure, mapsCounted?, source }: …`.

`finalize(ctx)` runs after the build and the prerender. `ctx` is the build's `HamurContext` itself, with `serverEntry` (the absolute path of `.output/server/index.mjs`), `publicFiles` (every file below `.output/public/`, relative to it, sorted), `prerendered` (the `PrerenderedPage`s the prerender wrote), the `routeRules` it already has and `functions`, one `{ hash, setting, patterns }` per distinct `function` route rule setting, its patterns most specific first.

```ts
function definePreset(
  preset: Omit<Preset, "publicDir" | "serveStatic"> & Partial<Pick<Preset, "publicDir" | "serveStatic">>,
): Preset
interface Preset {
  name: string
  runtime: string
  serverTarget: "bun" | "node" | "browser"
  lifetime: "process" | "request"
  startup: "load" | "request"
  ownsProcess: boolean
  entry: string
  publicDir: string
  serveStatic: boolean
  prerender?: { crawl: boolean }
  features: PresetFeatures | ((options: ResolvedConfig) => PresetFeatures)
  serverSourcemap?: ServerSourcemap | ((options: ResolvedConfig) => ServerSourcemap)
  finalize?(ctx: PresetContext): Promise<void>
  preview?: string
  deploy?: { cli: string; production: string[]; preview: string[] }
  limits?: { serverBytes: number; measure: "raw" | "gzip"; mapsCounted?: boolean; source: string }
  cdnCacheHeader?: string
  cdnTagHeader?: string
}
interface ServerSourcemap {
  default: "none" | "linked"
  ships: boolean
}
interface PresetContext extends HamurContext {
  serverEntry: string
  publicFiles: string[]
  prerendered: PrerenderedPage[]
  functions: Array<{ hash: string; setting: NonNullable<RouteRule["function"]>; patterns: string[] }>
}
```

@include samples/api/kit-define-preset.ts

### `addTemplate`, `addTypeTemplate`, `TemplateInput`, `TypeContext`, `VirtualModule`

`addTemplate` adds a virtual module with a `filename` and `getContents(hamur, module)`. Its id is exactly `#hamur/<filename>`, extension included, and the contents are loaded by that extension: `.ts`, `.mts` and `.cts` as TypeScript, `.tsx`, `.jsx`, `.json` and `.css` as themselves, anything else as JavaScript. A `.css` template is dropped from the server bundle. `write: true` also writes it to the build directory, and `hamur dev` rewrites it after files are added or removed. `server: true` makes the template importable from server code only: a client file that imports `#hamur/<filename>` fails the build with `#hamur/<filename> is a server template; import it from server code only (<importer>)`. It returns the template. `addTypeTemplate` adds a `.d.ts` file that is written to `types/` in the build directory and referenced from its `hamur.d.ts`. `context` lists the tsconfig contexts that see it (`"app"`, `"server"`, `"shared"`, `"node"`; default all four); a template that leaves out `"app"` is written to `types-templates/` instead, so `app/` files do not see it. Any other name throws `hamur/kit: addTypeTemplate context must list "app", "server", "shared" or "node" (got "client")`.

`module` is the `VirtualModule` the text is made for: its `id`, the `path` its imports resolve from (`<buildDir>/virtual/<target>/<filename>` with the loader's extension, `<rootDir>/node_modules/.hamur/virtual/<target>/…` when `buildDir` lies outside `rootDir`, or `<buildDir>/<filename>` for the `write: true` copy) and `importPath(file)`, the specifier of `file` from there. Write every import of a file as `module.importPath(file)`: Bun resolves the module's relative and bare specifiers from the folder of `path`, as for a file of the app, and a path relative to it keeps the output the same in any directory. A production build warns once per template that imports a file by its absolute path: `#hamur/blob/drivers imports "/work/a/node_modules/@hamur/blob/src/drivers/s3.ts" by its absolute path, so the output depends on the build directory: write module.importPath(file) in its getContents`.

```ts
function addTemplate(template: TemplateInput): TemplateInput
interface TemplateInput {
  filename: string
  getContents(hamur: HamurContext, module: VirtualModule): string | Promise<string>
  write?: boolean
  server?: boolean
}
interface VirtualModule {
  id: string
  path: string
  importPath(file: string): string
}
function addTypeTemplate(
  template: { filename: string; getContents(hamur: HamurContext): string | Promise<string> },
  options?: { context?: Array<"app" | "server" | "shared" | "node"> },
): void
```

### `importPath`

`importPath(from, file)` is the specifier that imports `file` from the module at `from`: the path from `from`'s directory, with `./` before a path that does not start with `.` and `/` on every platform, both sides read through their real paths. A template's `module.importPath(file)` is `importPath(module.path, file)`.

```ts
function importPath(from: string, file: string): string
```

```ts
importPath("/work/app/.hamur/virtual/server/blob/drivers.ts", "/work/app/node_modules/@hamur/blob/src/drivers/s3.ts")
// "../../../../node_modules/@hamur/blob/src/drivers/s3.ts"
```

### `slashPath`

`slashPath(path)` writes `path` with `/` between its segments, so a file named relative to the root reads the same on every platform in a message, a generated file or a key: `app\pages\index.tsx` on Windows becomes `app/pages/index.tsx`. Hamur's own messages, the route table, `.hamur/` types and an adapter's hot module keys and `data-hamur-src` go through it. A path the user opens, such as an absolute file in a stack frame, stays native.

```ts
function slashPath(path: string): string
```

```ts
import { relative } from "node:path"
import { slashPath } from "hamur/kit"

slashPath(relative(rootDir, file)) // "app/pages/index.tsx" on every platform
```

### `setGlobalHead`

`setGlobalHead(input)` merges head tags under `app.head`: a scalar the app set (`title`, `titleTemplate`, `base`, each `htmlAttrs` and `bodyAttrs` key) keeps the app's value, and the array entries (`meta`, `link`, `script`, `style`, `noscript`) go before the app's, so the head manager's keyed slots let the app's tag win. An inline `script` with `innerHTML` carries the CSP nonce and hash like the app's own. It is for `setup` only and throw `hamur/kit: <function>() needs the config unfrozen; call it in setup` later.

```ts
function setGlobalHead(input: ConfigHead): void
```

@include samples/api/kit-global-head.ts

### `updateTemplates`

Recomputes the templates that `filter` accepts (all by default) and rewrites their `write: true` files in the build directory. The virtual modules read their contents on every load. It works in `setup` and in any hook.

```ts
function updateTemplates(options?: { filter?: (template: { filename: string }) => boolean }): Promise<void>
```

### `createRouteRules`, `RouteRules`, `RouteRuleMatch`, `RouteRule`

The matcher the server uses for `routeRules`, for a module that must decide a path as the server does. `caseSensitive` is `hamur.options.app.caseSensitive`: with `false` a key matches a path in any case. `createRouteRules(rules, caseSensitive)` throws a `TypeError` for a pattern that does not start with `/`, uses `**` before its last segment, names a param twice, mixes text and a param in one segment or has a `:name(<regex>)` constraint that is not a valid regular expression, and for a key whose method is not one upper-case method and one space. `match(path, request?)` returns the merged `rule` (the most specific pattern wins, objects merge by key) and each matching key in `matches`, least specific first, with what its `**` matched (`rest`) and its `params`: the key's `:name` params as the request sent them, and the named groups of the conditions of the entry that applied; `request` gives the method that method keys (`"GET /feed"`) and the headers, cookies, query and host that the conditions of an entry list read, and without it the match is a `GET` with none of them, as at build. `variants(path)` lists every merged rule a `GET` of `path` can get, one per choice of entry (or of none) in each matching key with conditions. `prerenderPaths()` lists the patterns without wildcards, of keys without a method or with `GET`, whose merged rule has `prerender: true`.

```ts
function createRouteRules(rules: Record<string, RouteRule | RuleEntry[]>, caseSensitive: boolean): RouteRules
interface RouteRules {
  match(
    path: string,
    request?: {
      method?: string
      headers?: Headers
      cookies?: Record<string, string>
      query?: URLSearchParams
      host?: string
    },
  ): RouteRuleMatch
  variants(path: string): RouteRule[]
  prerenderPaths(): string[]
}
```

### `addBunPlugin`

Adds a `Bun.build` plugin to the client build, the server build, or both (the default). `include` and `exclude` gate the plugin's `onLoad` by `args.path` and its `onResolve` by `args.importer` (`#hamur/…` when a virtual module of Hamur imports), `exclude` winning, and `onStart`, `onEnd` and `onBeforeParse` are not filtered. On `onLoad`, when the plugin's `filter`, `include` and `exclude` share their flags and hold no back reference or named group, the three are composed into the one filter Bun tests, so a file `exclude` names never crosses into JavaScript; otherwise, and always for `onResolve`, they are tested after Bun has called the plugin, which costs that call: a call that fails them returns `undefined` before the plugin's callback runs. A module that answers a few specifiers writes `addImportHook` instead. `apply: "build"` keeps the plugin out of both dev bundlers, `apply: "dev"` out of `hamur build`. The call checks: `hamur/kit: addBunPlugin include must be a RegExp (got "src")` (and the same for `exclude`), `hamur/kit: addBunPlugin apply must be "dev" or "build" (got "serve")`. In `hamur dev`, the client bundler gets every plugin added for the client; the server build always drops `.css` files before a plugin can load them.

```ts
function addBunPlugin(
  plugin: BunPlugin,
  options?: {
    client?: boolean
    server?: boolean
    include?: RegExp
    exclude?: RegExp
    apply?: "dev" | "build"
  },
): void
```

### `addImportHook`, `ImportHook`, `ImportTargets`

Adds one `onResolve` given as data to the client build, the server build, or both (`target`, default `"both"`; worker builds are `"client"`). `filter.id` is a `RegExp`, `{ files }` (absolute paths: the build writes every specifier that can name one of them, from the files' names and the `imports` keys of the app's and the layers' `package.json`), or an array of them; Bun tests it on the specifier before anything runs in JavaScript. `filter.kind` (Bun's import kinds) and `filter.importer` (`include`, `exclude`, `exclude` winning) are tested after Bun has called the hook, and `resolve` runs only when they pass; its result, or the next hook's when it returns `undefined`, is the answer. Consecutive hooks whose patterns share their flags and hold no back reference or named group are merged with core's into one `onResolve`, keeping their order. Each call Bun makes into JavaScript costs about 21 µs of Bun's time before any code runs, so a pattern names only the specifiers the hook may answer. With `--trace`, the `bun` steps of the build trace carry each hook's `[matched, ran, answered]` as `args.hooks` and every plugin's calls as `args.crossings`; with `--debug`, a hook that matched at least 1,000 specifiers and answered under 1 % of them prints `Import hook "<name>": 190,201 crossings, 12 answered; filter.id matches specifiers it does not answer`. The call checks: `hamur/kit: addImportHook name "Fix" must match /^[a-z0-9@][a-z0-9@/:._-]*$/`, `hamur/kit: addImportHook name "hamur:x" is reserved`, `hamur/kit: addImportHook "x" is added twice`, `hamur/kit: addImportHook "x" filter.id must be a RegExp, { files: string[] } or an array of them (got "src")`, `hamur/kit: addImportHook "x" filter.id must not have the g or y flag (got /a/g)`, `hamur/kit: addImportHook "x" filter.id.files must hold absolute paths (got "app/a.ts")`, `hamur/kit: addImportHook "x" filter.id matches every specifier (/.*/): name the specifiers it may answer; filter.importer and filter.kind are tested only after Bun has called it` (a pattern that matches each of `react`, `react/jsx-runtime`, `./a`, `../b/c.ts`, `/abs/x.js`, `C:\x.ts`, `#app/x`, `@scope/pkg`, `node:fs`, `pkg/x?raw`, `~/x` and `a.css`), `hamur/kit: addImportHook "x" filter.kind must list import kinds (…) (got "import")`, `hamur/kit: addImportHook "x" filter.importer must be { include?: RegExp; exclude?: RegExp } (got /x/)` and `hamur/kit: addImportHook "x" resolve must be a function (got undefined)`.

```ts
interface ImportHook {
  name: string
  target?: "client" | "server" | "both"
  filter: {
    id: RegExp | ImportTargets | ReadonlyArray<RegExp | ImportTargets>
    importer?: { include?: RegExp; exclude?: RegExp }
    kind?: readonly Bun.ImportKind[]
  }
  resolve(args: Bun.OnResolveArgs): Bun.OnResolveResult | undefined | Promise<Bun.OnResolveResult | undefined>
}
interface ImportTargets {
  files: readonly string[]
}
function addImportHook(hook: ImportHook): void
```

### `setStylePreprocessor`

Sets the one function that compiles a `scss`, `sass`, `less`, `styl` or `stylus` style block of a component, which the vue and svelte adapters read as `AdapterBuildContext.preprocessStyle`; without a call it is absent and an adapter that meets such a block fails the build. `@hamur/css` is the module that calls it. A second call throws `hamur/kit: a style preprocessor is set twice, by "@hamur/css" and "<module>"`, naming both modules. From `build:before` on it throws.

```ts
function setStylePreprocessor(
  preprocess: (input: {
    lang: string
    code: string
    file: string
  }) => Promise<{ code: string; dependencies: string[] }>,
): void
```

### `setLogSink`

Replaces the default log sink of the build logger and of the server logger with the sink `src` makes. `src` is an absolute path or a package specifier, and the file default-exports `defineLogSink(…)` of `hamur/server` (see [`defineLogSink`](/api-reference/server)). The build logger switches when the `setup` that called `setLogSink` returns, so its earlier records went to the console; the server imports `src` through the virtual module `#hamur/log-sink` and installs the sink at start. Redaction runs before the sink, and sinks added with `addLogSink` still get every record. A second call throws `hamur/kit: the log sink is set twice, by module "a" (logs/a.ts) and module "b" (logs/b.ts)`, a relative `src` throws `hamur/kit: setLogSink src "./sink.ts" must be an absolute path or a package specifier`, and a file without a function as default export fails the build with `<src> cannot be the log sink: it must default-export defineLogSink(…)`. From `build:before` on it throws. `hamur dev` switches its build logger the same way; the dev server's own logger is unchanged.

```ts
function setLogSink(src: string): void
```

### `addTenantSource`

Adds the app's tenant source: `path` is an absolute `.ts`, `.js` or `.mjs` server file whose default export is `defineTenantSource(…)` of `hamur/server` (see [`defineTenantSource`](/api-reference/server)). The server imports it through the virtual module `#hamur/tenant-source`. With a source the build applies every rule it applies for a non-empty `site.tenants`: a tenant's request never takes a prerendered file, and each tenant keeps its own cache entries. An app has one source: a second call fails the build with `site.tenants: a tenant source is already added by @hamur/cms; an app has one` (the first adder's name), and on the static preset the build fails with `site.tenants: a tenant source needs a server preset; the static preset serves every host with site.url`. A relative path throws `hamur/kit: addTenantSource path "./tenants.ts" must be an absolute .ts, .js or .mjs path`. From `build:before` on it throws.

```ts
function addTenantSource(path: string): void
```

### `addPolicies`

Adds a module's folder of [policies](/authorization#policies-of-a-module), with the schema and the entity sources of the module's own actions. `dir` is an absolute path, and the folder holds:

| File                                | Holds                                                                                                                                    |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `*.cedarschema`, at least one       | entity types and actions inside one namespace, `namespace Cms { … }`, or below it, `namespace Cms::Media { … }`                          |
| `<name>.cedar`, `<name>/**/*.cedar` | the policies; `<name>` is the namespace in lower case, and their action scope names actions of the namespace                             |
| `entities.ts` (`.js`, `.mjs`)       | `defineEntities({ principal, sources })` with the full names of the types as keys, `"Cms::User"`; `links` belong to the app's file alone |

The namespace is the module's: the app, its layers and other modules declare nothing in it, compared without case, and the module declares nothing outside it. A name in its schema is looked up in the namespace and among Cedar's built-ins, never among the app's types, so the app may have a `User` beside `Cms::User`. In code the action is `Cms::publish`, as in `authorize(event, "Cms::publish", { type: "Cms::Entry", id })`, and the check acts as what the module's `principal(event)` returns.

Every schema and every policy joins one set. A file of the app or a layer at the same path below `server/policies/` as a `.cedar` file of the module replaces that file, which is how an app edits a shipped policy; nothing replaces the module's schema or its `entities.ts`.

`lists` names the pairs of action and entity type the module's code passes to [`authorizedWhere`](/api-reference/server#authorizedwhere). The build then checks every policy that can apply to one, the app's too, for an SQL form: `Cedar policy "hr" (hr.cedar:2) uses resource.labels.containsAll(…), which has no SQL form; @hamur/cms lists "Cms::Entry" for "Cms::readDrafts" in SQL, so compare one attribute at a time with ==, !=, in, has or like, or a list of values with contains` ([HAMUR_E1264](/errors/HAMUR_E1264)).

A folder that breaks a rule fails the build with its place ([HAMUR_E1256](/errors/HAMUR_E1256), [HAMUR_E1257](/errors/HAMUR_E1257), [HAMUR_E1258](/errors/HAMUR_E1258), [HAMUR_E1262](/errors/HAMUR_E1262), [HAMUR_E1263](/errors/HAMUR_E1263), [HAMUR_E1491](/errors/HAMUR_E1491)). A relative path throws `hamur/kit: addPolicies dir "./policies" must be an absolute path`. Call it in `setup` or in `modules:done`: in `pages:extend`, `server:extend`, `templates:extend` and `prepare:types`, and from `build:before` on, it throws ([HAMUR_E1268](/errors/HAMUR_E1268)), since the build and `createAuthorizer` have read the policies.

```ts
function addPolicies(dir: string, options?: { lists?: ReadonlyArray<{ action: string; type: string }> }): void
```

### `servesTenants`

True when the app has tenants to serve: `site.tenants` lists one, or a module added a tenant source with `addTenantSource`. A module that needs a tenant column in its tables checks it with this at `build:before` or later, when the config is final, and not with `site.tenants` alone. `@hamur/auth` checks the `tenant_id` column of its access token table with it.

```ts
function servesTenants(hamur: HamurContext): boolean
```

### `addAdapter`

Registers the adapter of framework id `name`: the default export of `from`, an absolute path or a package specifier, so an app with `framework: "lit"` builds without an `@hamur/adapter-lit` package. A package `from` resolves from the directory of the calling module's file first, then from the app root, and its package name is where the build looks for the adapter's keyed composables (`useState`, `useAsyncData`, `useLazyAsyncData`) and `useServerHead` calls; an adapter given by path has no package, so its composables need an explicit key. The core loads it after the last module's `setup`, before `modules:done`, with the checks of a first-party adapter: its `contract` equals `ADAPTER_CONTRACT` (see [`hamur/adapter`](/api-reference/adapter#adaptercontract)), its `name` equals `framework`, and its `peers` are installed. An app on such an adapter sets `framework` itself, since detection runs before modules and counts only `@hamur/adapter-<library>` packages. During `setup` only: later it throws `hamur/kit: addAdapter() needs the config unfrozen; call it in setup`. A first-party name throws `hamur/kit: addAdapter name "react" is a first-party adapter; install @hamur/adapter-react`, except `qwik` while `@hamur/adapter-qwik` is not published; a name two modules add, or one module adds twice, `hamur/kit: addAdapter "lit" is already registered by module "a"`, and a relative `from` `hamur/kit: addAdapter from "./lit.ts" must be an absolute path or a package specifier`.

```ts
function addAdapter(options: { name: string; from: string }): void
```

### `addTransform`, `TransformOptions`, `TransformContext`, `TransformResult`, `SourceMapV3`

Adds a source transform to the transform chain of the client, server and dev builds: it gets each module's code after the module's loader (a `.vue` or `.svelte` file after its compiler, any other file as read from disk) and returns the new code, `{ code, map?, loader? }`, or `null`/`undefined` to keep it. The chain runs `enforce: "pre"` transforms, transforms without `enforce`, the call-site rewrites, then `enforce: "post"` transforms, each group in call order. Without `filter.id` a transform sees script files and compiled `.vue`/`.svelte` files outside `node_modules`; `filter.id` is tested on `ctx.id` before the file is read and `filter.code` on the code before `transform` runs. `ctx.id` is the absolute path, or `<namespace>:<path>` for a module of another plugin namespace; `ctx.loader` is the language of the code now (`"ts"` for vue's output); `target` (default `"both"`) keeps the transform to one side. A returned `loader` must be one of Bun's (`transform "md" returned loader "mdx"; use one of Bun's loaders (js, jsx, ts, tsx, css, json, text, …)`). A `map` (`SourceMapV3` or its JSON) is composed with the incoming inline map and the other transforms' maps into one inline map; code without a map is taken as line-preserving. Name the map's `sources` from the folder of the module's file (`["page.vue"]`) and give their text in `sourcesContent`: a production build with [`build.sourcemap`](/build-output#buildsourcemap) follows the inline map to them. A throw fails the build with `transform "<name>" failed on <file>: <message>`, the error as `cause`. The call checks: `hamur/kit: addTransform name "My Transform" must match /^[a-z0-9@][a-z0-9@/:._-]*$/`, `hamur/kit: addTransform name "hamur:x" is reserved`, `hamur/kit: addTransform "md" is already registered by an earlier call`, and `filter.id`/`filter.code` are `RegExp`s, `enforce` `"pre"` or `"post"`, `target` `"client"`, `"server"` or `"both"`, and `version` a function. `hamur dev` caches each module's result by its code; `version(id)` is part of that key for module `id`, so a transform whose output depends on more than the code (a file it reads) returns a value that changes with it and the module is transformed again. An adding call: from `build:before` on it throws.

```ts
function addTransform(options: TransformOptions): void

interface TransformOptions {
  name: string
  filter?: { id?: RegExp; code?: RegExp }
  target?: "client" | "server" | "both"
  enforce?: "pre" | "post"
  version?(id: string): number | string
  transform(code: string, ctx: TransformContext): TransformResult | Promise<TransformResult>
}
interface TransformContext {
  id: string
  loader: Bun.Loader
  target: "client" | "server"
  dev: boolean
}
type TransformResult =
  string | { code: string; map?: SourceMapV3 | string | null; loader?: Bun.Loader } | null | undefined
interface SourceMapV3 {
  version: 3
  sources: string[]
  sourcesContent?: Array<string | null>
  sourceRoot?: string
  names?: string[]
  file?: string
  mappings: string
}
```

### `HamurHooks`, `TsConfigFile`, `Manifest`

The map of build hook names to their functions, the type behind `hamur.hooks` and behind `hooks` in the config, `TsConfigFile`, what `prepare:types` gets for each context, and `Manifest`, the client manifest (`entry`, `css`, `routes` and the other asset tables) that `build:manifest` gets to change before the server build reads it. `hamur` exports the first two; the [`hamur`](/api-reference/hamur#hamurhooks-tsconfigfile) page lists the hooks.

Each asset record of `Manifest` (`app`, `plugins`, `root`, a route, layout, boundary, template, not-found, pending or folder config, and an island chunk) is `{ js, css }`, where `js` lists the URLs of the record's own client JS files, not the files they import. `chunks` holds the imports once for the whole build: `urls`, every client JS file a record names and every file those import statically, in the order of their chunk specifiers, so a file renamed by an edit keeps its position, and `imports`, by position in `urls`, the positions of the files each one imports statically, direct imports only. The client entry is in neither. `entry` is `""` when no document loads it: with `app.scripts: false`, and in an app whose pages are all [island pages](/islands-and-streaming#islands), where `unshipped` is a hash of the scripts the build left out, which keeps them part of the build id. `handlers` lists the ids of the `#server` handlers that code without a script hands to a form or to another function: island pages, server-only pages and components, and the scripts left out. A document preloads a record's files with their static imports, walked from `chunks`, dependencies first and each once. A URL that a `build:manifest` hook adds to a record's `js` is preloaded as it is, with no imports.

### `DevChange`

The argument of the `dev:change` hook. `hamur` exports the same type; its fields and rules are on the [`hamur`](/api-reference/hamur#devchange) page.

### `PrerenderPage`, `PrerenderedPage`, `PrerenderRun`

The argument of the `prerender:page` hook, the items of the list `prerender:done` gets and its second argument.

```ts
interface PrerenderPage {
  path: string
  status: number
  headers: Headers
  body: string | Uint8Array
  readonly links: readonly string[]
  prerenderRoutes(...paths: string[]): void
}

interface PrerenderedPage {
  path: string
  status: number
  file: string
}

interface PrerenderRun {
  checkOnly: boolean
  checkNext: boolean
  failed: ReadonlyArray<{ path: string; status: number; from?: string }>
  exists(path: string, options?: { pages?: boolean }): Promise<boolean>
  linksReported: boolean
}
```

`prerender:page` runs once for each page file before it is written, with the final answer of the built server: the CSP hash `<meta>` and the integrity attributes are already in it. Assign `body` to change what is written; it is a `string` for text, JSON, XML and JavaScript answers and a `Uint8Array` for any other, read from disk when a hook first asks for it, so look at `headers` before `body`: the file may be a large video. A hook that adds an inline script or style to a page under `server.csp` in hash mode must add the hash itself. `links` are the same-origin `<a href>` paths of an HTML page. `prerenderRoutes` queues paths as a crawled link, so `prerender.ignore` and `prerender: false` apply, even with `prerender.crawl` off. A page whose file `public/` already has is kept and the hook does not run for it; `_payload.json`, `200.html` and `404.html` are not passed to it. A redirect page is passed with the redirect's status. `prerender:done` runs once on every `hamur build`, `[]` when nothing was prerendered, with `file` relative to `.output/public/`, sorted by `path`. It is not called in `hamur dev`.

`prerender:done` gets a `PrerenderRun` as its second argument, for a module that checks links. `failed` lists the crawled paths the server answered with 400 or more and the page that linked to each; `exists(path)` tells whether something answers the path: a page route, a `GET` server route, a `redirect`, `rewrite` or `proxy` route rule, or a public file (of `public/`, of a module, or written by the build). `exists(path, { pages: false })` leaves the page routes out, and on a static preset the server routes too, for a path that must be a file. `hamur build --check-links` runs the hook a second time after the build, over a crawl of every static route that writes nothing (`prerender:page` runs, no file is written, and what `emitPublicAsset` is given in that run is dropped), with `checkOnly: true`; the first run then has `checkNext: true`, and a module that reports links waits for the second. A hook that reported the links sets `linksReported`; if none did, the core prints the `failed` paths itself as `[hamur] link checker: …` findings of the rule `broken` and fails the build only under `prerender.failOnError`.

### `RouteRecord`

One scanned route: `name`, `path`, `file`, `groups` (the group folders of the page file without parentheses, outermost first, set only when it is in one), `matchers` (param name to matcher name, set when the file name has `[id=integer]`), `readParams` (values `param("name")` takes in the [reads](/api-reference/app#reads) of the page, its `children`, its slot pages and its layout, set by a module on the records it copies or adds; a param of the path with the same name wins, and `useRoute().params` and a link never see them), `pathless: true` on the record of a `(group).<ext>` file, which renders `Outlet` for the routes of its folder and is matched only through them, `slots` on a page with `@<slot>/` folders beside its folder (each `{ routes, default?, intercepts }`: the slot's records with their full paths, its `default.<ext>`, and its intercepting routes), `title` (the page's `meta.title`, read at build and set only when it is a string literal, so a module gets a page's title without loading its module), `hydrate` (the page's literal `meta.hydrate`), `islands: true` on an island page, set by the build after `pages:extend` and `app/routes.ts` from the nearest `hydrate` of the chain and `app.hydrate`, `reads`, `waits` and `known` (what the build read of the page's [reads](/api-reference/app#reads), set after `pages:extend` and `app/routes.ts`), and `children` of the same shape. It is the item type of the list that `extendPages` and the `pages:extend` hook receive.

### `Hooks`

The type of `hamur.hooks` on the context: `hook(name, fn)` and `hookOnce(name, fn)` register a function and return a function that removes it, `callHook` and `callHookParallel` call the registered functions, and `removeHook(name, fn)` removes one. `hamur/app` exports the same type.

### `updateRuntimeConfig`

Merges a patch over `runtimeConfig`: a key in the patch wins over the same key in the app's config. An `env("NAME")` in the patch is resolved at server start, as one in the config is.

```ts
function updateRuntimeConfig(patch: Record<string, unknown>): void
```

### `addRouteRules`

Adds route rules from a module, for rules it can only decide once the routes are known. The build reads `hamur.routeRules`: per pattern the config's rule merged over the modules' rules in call order, so the app's value wins; `hamur.options.routeRules` stays the config's. Rules added in `setup`, `modules:done` or `templates:extend` stay; rules added in `pages:extend` or `server:extend` belong to that scan, and `hamur dev` drops them before it calls those hooks again, so a removed route takes its rule along. A route record's `fn.handlerImport` (`{ from, name }`, when the definition's `handler` is one call of a named import) tells a `server:extend` hook which helper a route runs. Each rule is checked as the config's are, and from `build:before` on the call throws.

```ts
function addRouteRules(rules: Record<string, RouteRule>): void
```

### `addPublicAssets`

Serves a directory of the module below `baseURL`, on every preset. `hamur build` copies its files into `.output/public/<baseURL>` before the public files are compressed and listed in the public asset table, and `hamur dev` reads the directory live. `baseURL` defaults to `"/"`, starts and ends with `/` and is below `app.baseURL`. `dir` is absolute or relative to the app's root and must exist: `hamur/kit: addPublicAssets dir "<path>" does not exist`. Files whose path has a segment starting with `.` are not served, as in `public/`. `maxAge` (a non-negative integer, seconds) adds the route rule `{ "<baseURL>**": { headers: { "cache-control": "public, max-age=<maxAge>, immutable" } } }` through `addRouteRules`, so it reaches the files wherever route rule headers do (`_headers`, `vercel.json`, the server). An adding call: from `build:before` on it throws as the others do.

```ts
function addPublicAssets(options: { dir: string; baseURL?: string; maxAge?: number }): void
```

```ts
setup() {
  addPublicAssets({ dir: createResolver(import.meta.url).resolve("./fonts"), baseURL: "/_fonts/", maxAge: 31536000 });
}
```

### `emitPublicAsset`

Writes one file at a fixed public path below `app.baseURL`; a string is written as UTF-8. Call it from `setup` or any build hook through `prerender:done`, so a module can write what depends on the pages (an index, image variants); a later call throws `hamur/kit: emitPublicAsset() was called in the "close" hook, after the public files were written; call it by prerender:done`. The file is compressed and listed in the public asset table like a `public/` file, and `hamur dev` serves it from memory (a call in `setup`, or in a hook that runs before `dev:ready`). The same path twice with the same bytes is one file; with other bytes it throws `hamur/kit: emitPublicAsset "/_fonts/a.woff2" was emitted twice with different bytes`. A path that `public/`, an `addPublicAssets` directory or another emit also gives fails the build and names both: `public file /_fonts/a.woff2 comes from public/_fonts/a.woff2 and from emitPublicAsset (module fonts)`. The module name is shown for a call made in `setup`.

```ts
function emitPublicAsset(path: string, data: string | Uint8Array): void
```

```ts
hamur.hooks.hook("prerender:done", (pages) => {
  emitPublicAsset("/search-index.json", JSON.stringify(pages.map((page) => page.path)))
})
```

### `emitFile`

Writes a file named by its content and returns its URL. The file is `<stem>-<first 8 hex of SHA-256>.<ext>` below `<app.baseURL><app.buildAssetsDir>`, the form of the files the build writes for imported assets, so it is served immutable; equal bytes give one file and one URL. `name` needs an extension: `hamur/kit: emitFile name "font" needs an extension`. Callable when `emitPublicAsset` is, and a file written in dev has the same URL.

```ts
function emitFile(file: { name: string; source: string | Uint8Array }): Promise<string>
```

```ts
const url = await emitFile({ name: "inter.woff2", source: bytes })
// "/_hamur/inter-1a2b3c4d.woff2"
```

### `addDevServerHandler`

Answers requests in `hamur dev` only: a mock API, a dev page of the module, a proxy to a local tool. `route` starts with `/` (`hamur/kit: addDevServerHandler route "mock" must start with "/"`) and is a path prefix below `app.baseURL`, matched on a segment boundary: `/__devtools/` and `/__devtools` match `/__devtools` and `/__devtools/a`, not `/__devtoolsy`. The dev server runs the handlers after the host and origin checks and before imported assets, public files, server routes and pages: first those of `devServer.handlers` in the config, then those of modules in the order of the calls. The first handler whose route matches and that returns a `Response` answers; `undefined` passes the request on. A handler that throws answers 500 (with the dev overlay for an HTML request) and logs `[hamur] dev handler /__devtools/ (module devtools) threw: <message>`. Nothing of a handler reaches `hamur build` or the built server, which answers its routes as any unknown path. An adding call: from `build:before` on it throws as the others do.

```ts
type DevHandler = (request: Request) => Response | undefined | Promise<Response | undefined>
function addDevServerHandler(options: { route: string; handler: DevHandler }): void
```

```ts
setup() {
  addDevServerHandler({ route: "/__devtools/", handler: () => new Response("devtools") });
}
```

### `DevHandler`

The handler type `addDevServerHandler` takes and a `devServer.handlers` file default-exports: it gets the request (a clone when it has a body) and returns a `Response` to answer or `undefined` to pass the request on.

```ts
type DevHandler = (request: Request) => Response | undefined | Promise<Response | undefined>
```

### `useDevChannel`, `DevChannel`, `DevClient`, `HamurDevEvents`

The module-to-page message path of `hamur dev`, in `setup` and in any hook. `send(event, data)` goes to every page that loaded the dev client, and `send(event, data, "devtools")` goes instead to the sockets of open devtools panels (`@hamur/devtools`), which pages never get; `on(event, handler)` receives what a page sends with `sendDevEvent` from `hamur/app`, and `client.send` answers that page only. `on` returns the function that stops it. Event names are `<module>:<event>` in lowercase (`hamur/kit: dev event "update" must be named "<module>:<event>"`); `hamur:`, `bun:` and `vite:` are reserved (`hamur/kit: dev event "hamur:reload" is reserved`). `data` must survive `JSON.stringify` (`hamur/kit: useDevChannel().send("content:update"): data is not JSON (<reason>)`). A page message over 1 MiB is dropped and logs `[hamur] a dev event over 1 MiB from a page was dropped (content:update)`. Outside `hamur dev`, in a build or `hamur typegen`, `send` does nothing and `on` never calls. It does not use `import.meta.hot`, which stays Bun's. A module types its events by adding to `HamurDevEvents`; an event without an entry takes `unknown`.

```ts
interface DevChannel {
  send<K extends string>(
    event: K,
    data: K extends keyof HamurDevEvents ? HamurDevEvents[K] : unknown,
    to?: "pages" | "devtools",
  ): void
  on<K extends string>(
    event: K,
    handler: (data: K extends keyof HamurDevEvents ? HamurDevEvents[K] : unknown, client: DevClient) => void,
  ): () => void
}
interface DevClient {
  send<K extends string>(event: K, data: K extends keyof HamurDevEvents ? HamurDevEvents[K] : unknown): void
}
interface HamurDevEvents {}
function useDevChannel(): DevChannel
```

```ts
declare module "hamur" {
  interface HamurDevEvents { "content:update": { file: string } }
}

hooks: { "dev:change": (change) => useDevChannel().send("content:update", { file: change.relative }) }
```

### `addDevtoolsTab`, `DevtoolsIcon`, `DevtoolsView`

Adds a tab to the devtools panel of `@hamur/devtools`, listed after the built-in tabs in the order of the calls. `name` matches `/^[a-z][a-z0-9-]*$/` and is unique across tabs; `icon` is SVG markup or one or two characters. `view` is `{ type: "iframe", src }`, with `src` a path below `app.baseURL` or an `http(s)` URL, or `{ type: "module", entry }`, with `entry` an absolute path, a path relative to the app's root or a package specifier whose default export is `defineDevtoolsApp` from `hamur/app`; the panel bundles it. In a build and in `hamur typegen` the call checks its arguments and records nothing; without `@hamur/devtools` it records and nothing reads the record, so a module needs no branch. An adding call: from `build:before` on it throws as the others do. A call outside a module's `setup` is recorded as `hamur.config.ts`.

Errors: `hamur/kit: addDevtoolsTab name "Pages" must match /^[a-z][a-z0-9-]*$/`, `hamur/kit: addDevtoolsTab name "x" is already registered by <module>`, `hamur/kit: addDevtoolsTab "x" needs a title`, `hamur/kit: addDevtoolsTab icon of "x" must be SVG markup or at most 2 characters`, `hamur/kit: addDevtoolsTab view of tab "x" must be { type: "iframe", src } or { type: "module", entry }` and `hamur/kit: addDevtoolsTab entry "./x.ts" of "x" cannot be resolved from <rootDir>: <Bun's message>`.

```ts
type DevtoolsIcon = string
type DevtoolsView = { type: "iframe"; src: string } | { type: "module"; entry: string }
function addDevtoolsTab(tab: { name: string; title: string; icon: DevtoolsIcon; view: DevtoolsView }): void
```

### `addDevtoolsApp`

Adds a devtools app: a button on the devtools toolbar whose `entry` (as a tab's `view.entry`) draws on the page. A click imports the entry and calls its `init` with a full-viewport canvas in the toolbar's shadow root; the next click calls the function `init` returned and empties the canvas. The keys, rules and errors are a tab's, with `addDevtoolsApp` in the messages and names unique across apps.

```ts
function addDevtoolsApp(app: { name: string; title: string; icon: DevtoolsIcon; entry: string }): void
```

### `extendDevtoolsRpc`

Registers a function that a devtools tab or app calls with `ctx.rpc(name, args)`. It runs in the `hamur dev` runner with the module's context (`useHamur()` works inside it), takes the JSON body of `POST <app.baseURL>_hamur/devtools/api/rpc/<name>` as `args` and nothing else of the request, and its result must survive `JSON.stringify`. `name` is `<module>:<function>`; `hamur:`, `bun:` and `vite:` are reserved. A function pushes to open devtools views with `useDevChannel().send(event, data, "devtools")`.

Errors: `hamur/kit: extendDevtoolsRpc name "ping" must be named "<module>:<function>"`, `hamur/kit: extendDevtoolsRpc name "hamur:ping" is reserved by Hamur's dev prefixes`, `hamur/kit: extendDevtoolsRpc name "my-module:ping" is already registered by <module>` and `hamur/kit: extendDevtoolsRpc "my-module:ping" needs a function`.

```ts
function extendDevtoolsRpc<A = unknown, R = unknown>(name: string, fn: (args: A) => R | Promise<R>): void
```

```ts
setup() {
  addDevtoolsTab({ name: "notes", title: "Notes", icon: "N", view: { type: "module", entry: "@acme/notes/devtools" } });
  extendDevtoolsRpc("notes:count", () => countNotes());
}
```

### `useDevtoolsRegistry`, `DevtoolsRegistry`

What the three calls above recorded, for `@hamur/devtools` to read in its `setup`: tabs and apps in the order of the calls with the module that made each, entries resolved to absolute paths, and the RPC functions by name. It is empty outside `hamur dev`. Each read of `tabs` or `apps` is a frozen copy of the calls made so far, so a view taken in `setup` also sees the modules set up after it; `rpc` has `get` only. `call` runs the function in its module's context, which overlapping calls do not disturb. `processes` reaches the `startDevProcess` processes once `hamur dev` has started them: `list()` is empty before that and outside `hamur dev`, and `restart` and `kill` resolve `false` for a name no call registered.

```ts
interface DevtoolsRegistry {
  readonly tabs: ReadonlyArray<{ name: string; title: string; icon: DevtoolsIcon; view: DevtoolsView; module: string }>
  readonly apps: ReadonlyArray<{ name: string; title: string; icon: DevtoolsIcon; entry: string; module: string }>
  readonly rpc: { get(name: string): { call(args: unknown): Promise<unknown>; module: string } | undefined }
  readonly processes: {
    list(): DevProcessInfo[]
    restart(name: string): Promise<boolean>
    kill(name: string): Promise<boolean>
  }
}
function useDevtoolsRegistry(): DevtoolsRegistry
```

### `startDevProcess`, `DevProcessInfo`

Runs a program next to `hamur dev`, such as a watcher a module needs: it starts right after `dev:ready` with `cwd` (absolute or relative to the app's root, default the root) and `env` over the runner's environment. Each line of its stdout and stderr prints as `[<name>] <line>` and is kept, the last 1000 of both streams, for the devtools Terminals tab, which restarts and kills it. An exit logs `[hamur] dev process <name> exited with code <n>` and the process is not started again on its own; a command that cannot start logs `[hamur] dev process <name> could not start: <message>` and shows as failed. Restart and kill send `SIGTERM`, then `SIGKILL` after 3 s, and a restart spawns only once the old process has exited. When `hamur dev` stops or restarts, every process gets the same signals; a restarted runner starts them again. It works without `@hamur/devtools`. In a build and in `hamur typegen` the call checks its arguments and records nothing. An adding call.

Errors: `hamur/kit: startDevProcess name "Watch" must match /^[a-z][a-z0-9-]*$/`, `hamur/kit: startDevProcess name "x" is already registered by <module>`, `hamur/kit: startDevProcess "x" needs a command`, `hamur/kit: startDevProcess "x" args must be an array of strings`, `hamur/kit: startDevProcess "x" cwd must be a non-empty string` and `hamur/kit: startDevProcess "x" env must be an object of strings`.

```ts
function startDevProcess(process: {
  name: string
  command: string
  args?: string[]
  cwd?: string
  env?: Record<string, string>
}): void
interface DevProcessInfo {
  name: string
  module: string
  command: string
  args: string[]
  status: "running" | "exited" | "failed"
  code?: number
  lines: string[]
  stderr: number[]
}
```

`DevProcessInfo` is one row of the Terminals tab's `api/processes`: `lines` oldest first, `stderr` the indexes of the lines that came from stderr.

```ts
setup() {
  startDevProcess({ name: "codegen", command: "bun", args: ["run", "codegen", "--watch"] });
}
```

### `useDevRouteTable`, `DevRouteTable`

The table that `<baseURL>_hamur/routes` answers in `hamur dev` and `hamur routes --format json` gives as its `result`, read from the build's pages, server routes and route rules without running any app code. Pages are listed depth-first in the order the router tries them; an i18n route copy is folded into its page's `copies`, `layout` is the one the route rules set, and `middleware` lists the files modules add for every route (`addRouteMiddleware({ path, global: true })`); the middleware a page imports is not listed, since only running the page shows it. `reads` lists every [read](/api-reference/app#reads) a visit to the page runs, its layout's first and those of the slot pages it may show last, with `level` (the name of the route that declares it, or `layout:<name>`), its file, `start` (`"click"` or `"page"`) and, for `"page"`, the `reason`; in `input` a param is `{ "~p": name }` and a query key `{ "~s": name }`. It needs an active context, so call it from a hook or an `extendDevtoolsRpc` function.

```ts
interface DevRouteTable {
  pages: Array<{
    name: string
    path: string
    file: string
    parent?: string
    layout?: string
    middleware: string[]
    loader?: string
    reads?: Array<{
      level: string
      name: string
      file: string
      handler: string
      input?: unknown
      lazy?: true
      start: "click" | "page"
      reason?: string
    }>
    rules: RouteRule
    copies?: Array<{ locale: string; path: string }>
  }>
  serverRoutes: Array<{ method: string; path: string; name: string; file: string; module?: string; rules: RouteRule }>
  routeRules: Record<string, RouteRule>
}
function useDevRouteTable(): Promise<DevRouteTable>
```

### `matchDevRoute`, `DevRouteMatch`

Runs `path` (below `app.baseURL`) through the router's own matcher, with the app's param matchers, and resolves with the chain of pages it picked, outermost first, and the params it read, or `undefined` when no page matches. It needs an active context.

```ts
interface DevRouteMatch {
  path: string
  chain: Array<{ name: string; path: string; file: string }>
  params: Record<string, string | string[]>
}
function matchDevRoute(path: string): Promise<DevRouteMatch | undefined>
```

### `useDevServerConfig`, `DevServerConfig`

What the SSR process that serves in `hamur dev` resolved: the runtime config, public and private, with its `env("NAME")` references resolved and any `setDevRuntimeConfig` edits applied. It resolves `undefined` in a build, in `hamur typegen`, and while no server process serves (the first build has not finished or failed). Private values are in the answer: a module that shows them hides them itself, as `@hamur/devtools` does. It needs an active context.

```ts
interface DevServerConfig {
  runtimeConfig: { public: Record<string, unknown>; [key: string]: unknown }
}
function useDevServerConfig(): Promise<DevServerConfig | undefined>
```

### `useDevServerRoutes`, `DevServerRoutes`

What the SSR process that serves in `hamur dev` reads from its server routes and the build cannot: the names of its server middleware, and each handler's `schema.body` as JSON Schema (the one the OpenAPI document makes, with its `$ref`s inlined), keyed `<METHOD> <path>` (`*` for a handler of every method). A handler that has no `schema.body`, or whose document cannot be made, has no key. It resolves `undefined` in a build, in `hamur typegen`, and while no server process serves. It needs an active context.

```ts
interface DevServerRoutes {
  middleware: string[]
  bodySchemas: Record<string, Record<string, unknown>>
}
function useDevServerRoutes(): Promise<DevServerRoutes | undefined>
```

### `useDevHooks`, `DevHook`

Every build hook the `hamur dev` runner called and every server hook the SSR process that serves called, each with its call count and the milliseconds the calls took together (a hook that calls another includes it), most time first. App hooks are counted in the page and are not listed. It resolves `[]` in a build and while no server process serves. It needs an active context. The devtools Timeline's Hooks view reads it.

```ts
interface DevHook {
  hook: string
  kind: "build" | "server"
  calls: number
  totalMs: number
}
function useDevHooks(): Promise<DevHook[]>
```

### `useDevSpans`, `DevSpan`

The server spans of one trace among the newest 1000 that the SSR processes of `hamur dev` recorded, oldest start first. While `devServer.timing` is on and `server.tracing` is not set to `false`, the dev server traces every request with no exporter and no outgoing `traceparent`; a request that arrives with a `traceparent` keeps its trace id, which is how the Timeline finds a read's request. It returns `[]` in a build and for an unknown trace. It needs an active context. `DevSpan` is the `ReadonlySpan` of `hamur/server`.

```ts
type DevSpan = ReadonlySpan
function useDevSpans(trace: string): DevSpan[]
```

### `useDevTaskRuns`, `cancelDevTaskRun`, `TaskRunRecord`

The task runs of every SSR process of `hamur dev`, as the runner keeps them: every `pending` and `running` run and the newest 200 settled ones, newest `createdAt` first. A record carries the run's `id`, task `name`, `trigger` (`run`, `http`, `schedule`, `start`, `enqueue` or `queue`), `status` (`pending`, `running`, `done`, `failed` or `cancelled`), `createdAt`, `startsAt` while pending, `startedAt`, `duration`, the payload text (cut at 4096 characters) with its `payloadSize` in bytes, the `result` text and the `error`. `useDevTaskRuns` returns `[]` in a build and under `hamur preview`. `cancelDevTaskRun` drops a pending in-process `enqueue` run in the SSR process that holds it, a retired generation included, and resolves `true`; it resolves `false` for an unknown or settled run and for one that started first, and rejects with `The server process did not answer the cancel within 5 s` when that process stays silent. Both need an active context. The devtools Tasks tab reads them; the records keep payloads, results and error text unredacted, so they stay in the runner.

```ts
interface TaskRunRecord {
  id: string
  name: string
  trigger: "run" | "http" | "schedule" | "start" | "enqueue" | "queue"
  status: "pending" | "running" | "done" | "failed" | "cancelled"
  createdAt: number
  startsAt?: number
  startedAt?: number
  duration?: number
  cron?: string
  payload?: string
  payloadSize: number
  result?: string
  error?: { message: string; status?: number; stack?: string }
}
function useDevTaskRuns(): TaskRunRecord[]
function cancelDevTaskRun(id: string): Promise<boolean>
```

### `runDevAnalyze`, `DevAnalyzeReport`, `DevAnalyzeRoute`

Runs one production client build with a metafile in a temporary folder, with its own context, so `.output/`, `.hamur/` and the dev build stay as they are, and answers the chunks and each page's first-load JavaScript. `client` is the `client` target of `hamur build --analyze=json` (chunk, package and module sizes, raw and gzip); `routes` lists each page route's first-load files with their raw and gzip bytes. It resolves `undefined` outside `hamur dev`. It needs an active context. The devtools Analyze tab calls it and saves each result under `<cacheDir>/analyze/`.

```ts
interface DevAnalyzeRoute {
  path: string
  name?: string
  bytes: number
  gzip: number
  files: string[]
}
interface DevAnalyzeReport {
  client: {
    bytes: number
    gzip: number
    chunks: Array<{
      file: string
      bytes: number
      gzip: number
      key?: string
      packages: Array<{ name: string; bytes: number; modules: Array<{ path: string; bytes: number }> }>
    }>
  }
  routes: DevAnalyzeRoute[]
}
function runDevAnalyze(): Promise<DevAnalyzeReport | undefined>
```

### `renderAnalyzeTreemap`

The inline SVG treemap of `hamur build --analyze=html` for the `client` of a report: chunk, then package, then module, by raw size, with a `<title>` on each block. The block colors read the custom properties `--c`, `--p` and `--m` (the lightness of each level) from the page that shows it.

```ts
function renderAnalyzeTreemap(client: DevAnalyzeReport["client"]): string
```

### `useInstalledModules`, `InstalledModule`

The modules that ran, in install order, one per `meta.name`. `name` is the module's `meta.name`; `entry` and `file` are the specifier and the path of the module's file, when it has one; `version` is `meta.version` or the version of its package; `options` are the options its `setup` received, merged from every call and `defaults`; `duration` is the milliseconds from its `defaults` to the end of its `setup`. It needs an active context. The devtools Modules tab reads it and redacts the options.

```ts
interface InstalledModule {
  readonly name: string
  readonly entry?: string
  readonly file?: string
  readonly version?: string
  readonly options: Readonly<Record<string, unknown>>
  readonly duration: number
}
function useInstalledModules(): InstalledModule[]
```

### `useAppPlugins`, `AppPluginInfo`

The app plugins in `hamur.plugins`, in the order they run. `name` is what the `hamur:plugin:<name>` measure of `devServer.timing` calls the plugin, `file` its absolute path, `order` its position in the list. It needs an active context. The devtools Plugins tab reads it.

```ts
interface AppPluginInfo {
  readonly name: string
  readonly file: string
  readonly mode: "client" | "server" | "all"
  readonly order: number
}
function useAppPlugins(): AppPluginInfo[]
```

### `useDevPublicAssets`, `DevPublicAsset`

Every public file the app serves below `app.baseURL`: the files of `public/`, the files of each `addPublicAssets` directory and the assets `emitPublicAsset` and `emitFile` wrote so far, sorted by `path` (which starts with `/`). A file on disk carries its absolute `file`, an emitted asset its `bytes`; a module's asset carries the `module` that added it when the call ran in its `setup`. One path from two sources rejects with the build's collision message (`public file /a.png comes from public/a.png and from emitPublicAsset (module fonts)`). It needs an active context. The devtools Assets tab reads it.

```ts
interface DevPublicAsset {
  path: string
  source: "public" | "dir" | "emitted"
  file?: string
  bytes?: Uint8Array
  module?: string
}
function useDevPublicAssets(): Promise<DevPublicAsset[]>
```

### `setDevRuntimeConfig`

Sets one value of `runtimeConfig.public` in `hamur dev` memory: the runner keeps the edit, starts a new SSR process that reads it and resolves once that process (or a newer one) serves, so the next page load's `useRuntimeConfig().public` returns it. Edits wait for each other: one server rebuild at a time, and the edits made while one runs share the next. When the process does not start, the call rejects and the previous edits are restored in their original order. Every server process started after it keeps the edit until `hamur dev` restarts, which restores the config file's value. `path` is a dot path that starts with `public.`; `value` is JSON.

Errors: `hamur/kit: setDevRuntimeConfig path "apiSecret" must name a key of runtimeConfig.public, as "public.<key>"`, `hamur/kit: setDevRuntimeConfig path "public.__proto__.a" may not hold the key "__proto__"`, `hamur/kit: setDevRuntimeConfig("public.greeting"): value is not JSON (<reason>)`, `hamur/kit: setDevRuntimeConfig("public.greeting"): value may not hold the key "__proto__"` (also `constructor` and `prototype`, at any depth) and, outside `hamur dev`, `hamur/kit: setDevRuntimeConfig works in hamur dev only`; a server process that does not start rejects with `The server process did not start with the edited runtime config; the terminal says why`.

```ts
function setDevRuntimeConfig(path: string, value: unknown): Promise<void>
```

### `resetDevRuntimeConfig`

Drops every `setDevRuntimeConfig` edit and resolves once an SSR process with the config file's values serves; with no edits it resolves at once. It waits for edits as they wait for each other, and a process that does not start keeps the edits and rejects with the same message. Outside `hamur dev` it throws `hamur/kit: resetDevRuntimeConfig works in hamur dev only`.

```ts
function resetDevRuntimeConfig(): Promise<void>
```

### `useServerPlugins`, `ServerPlugins`

The server plugins the build read from the `plugins` array literal of every `defineServer` door, without a new scan and without running user code. It needs an active context, so call it from a hook or an `extendDevtoolsRpc` function. The result is frozen. `count` is `undefined` when a door writes `plugins` as anything but an array literal. `files` has one entry per `plugins` item, in order: the file its first identifier is imported from (the door's own file when it is not imported) and the `module` whose door lists it; it is empty for a door whose `count` is `undefined`.

```ts
interface ServerPlugins {
  readonly count: number | undefined
  readonly files: ReadonlyArray<{ readonly file: string; readonly module?: string }>
}
function useServerPlugins(): ServerPlugins
```

### `addWatchDir`

Makes a directory outside the app one that `hamur dev` watches, for files a module reads by itself. `files` are globs from `dir` for the files that count, where one that starts with `!` leaves files out (`["guide/**/*.md", "!guide/draft/**"]`); `*` and `**` enter no folder that starts with a dot, and without `files` every file counts. A file that counts, added, changed or removed, calls the [`dev:change`](/api-reference/hamur#devchange) hook, with `relative` from the app's root (`../docs/a.md`), and nothing restarts; `addWatchFile` is the call that restarts. `dir` is absolute or relative to the app's root. Below `dir`, `node_modules`, `.git`, `.hamur`, `.output`, `.data` and the output, build and cache directories are neither watched nor an input of the cache; temporary files are ignored, and [`devServer.watch.poll`](/dev-server#watching-with-polling) holds there too. A directory the watcher covers already, such as one inside the app, gets no second watch, and `dev:change` is called there for every file.

`hamur build --watch` builds again on a change there, and with [`build.cache`](/build-output#buildcache-and-cachedir) an added, edited or removed file that counts is a miss, also in a directory inside the app. A folder there that cannot be read is a miss too. Give `files` where `dir` holds more than the module reads: each file that counts is hashed. `@hamur/content` calls it for the `cwd` of each source and the `base` of each `glob()` loader, with their globs. An adding call.

A directory outside the app that is not there at the start logs once `addWatchDir: ../docs is not a directory; its files are seen once it is there` ([HAMUR_W1492](/errors/HAMUR_W1492)); one that is made later, or removed and made again, is watched within a second, with no restart. A folder that cannot be read logs once `../docs/private cannot be watched (EACCES), so its changes are not seen` ([HAMUR_W1493](/errors/HAMUR_W1493)) and the rest is watched.

Errors: `hamur/kit: addWatchDir dir must be a non-empty string (got undefined)`, `hamur/kit: addWatchDir "../docs" files must be an array of non-empty strings`.

```ts
function addWatchDir(dir: string, options?: { files?: string[] }): void
```

@include samples/api/kit-watch-dir.ts

### `addWatchFile`

`hamur dev` restarts when the file changes, as for an edit of `hamur.config.ts`, and logs `[hamur] <path> changed; restarting`. `path` is absolute or relative to the app's root; a file outside the app's directories is watched through its folder. `hamur build` does not watch it, but with [`build.cache`](/build-output#buildcache-and-cachedir) the file is an input: a change of it is a miss.

```ts
function addWatchFile(path: string): void
```

@include samples/api/kit-templates.ts

### `loadHamurConfig`, `ResolvedConfig`

`loadHamurConfig(options?)` loads `hamur.config.*` of `rootDir` (default the working directory) with its layers, `.env` files and `overrides`, and returns the merged, validated and frozen config. No module runs, so what a module would change in `options` is not in it. It needs no module context and runs on Bun only, as do the functions below. [`ResolvedConfig`](/api-reference/hamur#hamurconfig-resolvedconfig-configcontext) is the type `hamur` exports.

```ts
function loadHamurConfig(options?: {
  rootDir?: string
  dev?: boolean
  mode?: string
  dotenv?: string
  overrides?: HamurConfig
}): Promise<ResolvedConfig>
```

### `loadHamur`

`loadHamur(options?)` creates the build context that `hamur build` and `hamur dev` create: the config loaded, the modules run, the pages and server routes scanned. `overrides` win over the config file, so `overrides: { preset: "node" }` is `--preset node`. It does not set `NODE_ENV`; `hamur build` sets it to `production` before it calls this.

```ts
function loadHamur(options?: {
  rootDir?: string
  dev?: boolean
  mode?: string
  dotenv?: string
  overrides?: HamurConfig
  debug?: boolean
}): Promise<HamurContext>
```

### `buildHamur`, `BuildOutputs`

`buildHamur(hamur, options?)` runs the production build of `hamur build`, the prerender included, into `.output/`, then calls the `close` hook, also when the build fails; it then rejects with the build's error. `force` skips the build cache, `analyze` writes the report of `--analyze`, and `checkLinks` crawls the static routes after the build as `--check-links`. `BuildOutputs` has the client and server `Bun.BuildOutput`, `analyzed`, the files the report wrote, and `report`, the route report `hamur build` prints; the same object is in `.output/report.json`, which every build writes. An `analyze` other than `"text"`, `"html"` or `"json"` rejects with `hamur/kit: buildHamur() analyze must be "text", "html" or "json" (got "pdf")`.

```ts
function buildHamur(
  hamur: HamurContext,
  options?: { force?: boolean; analyze?: "text" | "html" | "json"; checkLinks?: boolean },
): Promise<BuildOutputs>
```

### `createDevServer`

`createDevServer(options?)` starts the dev server of `hamur dev`, its restarts on a config change included, and resolves once it serves. `url` is the `Local:` URL; `port: 0` picks a free port, which a restart keeps. `close()` resolves once the dev server and every server process it started have stopped; a dev server that has not stopped 5 s after `close()` is killed. A start that fails rejects with the error's message, such as `Port 3000 is in use; pick another with --port`, also when it follows a restart requested before the server first served. The dev server runs in a process of its own and reads `overrides` as JSON, apart from the modules of `overrides.use`: a function, a `RegExp`, a `Map`, a `Set`, another class instance without `toJSON` or a number that is not finite rejects before the start with [`HAMUR_E1279`](/errors/HAMUR_E1279), naming each path. Put such a value in `hamur.config.ts`. It never ends the calling process, and it does not listen for `SIGINT` or `SIGTERM`: the caller closes it.

```ts
function createDevServer(options?: {
  rootDir?: string
  port?: number
  host?: string
  overrides?: HamurConfig
}): Promise<{ url: string; close(): Promise<void> }>
```

### `createDevMiddleware`, `DevMiddleware`, `DevMiddlewareOptions`

`createDevMiddleware(options?)` runs the dev server of `hamur dev` inside a `Bun.serve` of your own, such as an existing API that should also serve the app's pages in development. It resolves once the server code is built, with the parts your server plugs in: spread `routes` (the dev bundler's `/_hamur/shell` route) into your `routes`, call `fetch(request, server)` from your `fetch`, and pass `websocket` as your `websocket`. `fetch` resolves a `Response` when Hamur answered, `null` when it upgraded the request to a WebSocket (return nothing then), and `undefined` when the request is not Hamur's, so your server answers it. Hamur's requests are its pages, server routes, `public/` files, imported assets and every `/_hamur/*` path under `app.baseURL`; a path none of them matches is yours, and Hamur's own 404 is not sent for it. `websocket` acts only on the sockets `fetch` upgraded, whose `ws.data.hamur` is `true`. `close()` ends the server processes, the file watchers and the dev processes, and `fetch` resolves `undefined` after it; your server is yours to stop.

Bun reads the dev bundler's plugins only from the config file it starts with, so `createDevMiddleware` writes `.hamur/dev/bunfig.toml` and your server starts as `bun --config=.hamur/dev/bunfig.toml server.ts`, or as `bun server.ts` when the `bunfig.toml` of the folder it starts in already lists that file's plugins and defines and has a `cssTarget`. Started without it, or when the file had to change, it rejects with `createDevMiddleware needs Bun to start with the generated config: run bun --config=.hamur/dev/bunfig.toml <file>`. A change to `hamur.config.*`, `.env` or a module file does not restart your server: `fetch` then answers `503` with `The Hamur config changed; restart the host`. Bun only.

```ts
function createDevMiddleware(options?: DevMiddlewareOptions): Promise<DevMiddleware>

interface DevMiddlewareOptions {
  rootDir?: string
  overrides?: HamurConfig
}

interface DevMiddleware {
  routes: Record<string, Bun.HTMLBundle>
  fetch(request: Request, server: Bun.Server<unknown>): Promise<Response | null | undefined>
  websocket: Bun.WebSocketHandler<unknown>
  close(): Promise<void>
}
```

@include samples/api/kit-dev-middleware.ts

### `previewHamur`

`previewHamur(options?)` runs `hamur preview` for `rootDir` in a child process with `NODE_ENV=production`, so it serves the build on disk and loads none of its modules into your process, and resolves once it serves. `close()` stops the child, and so does the end of your process. A preset that `hamur preview` does not run locally rejects with the platform command to use instead; a start that fails rejects with the command's error message. A port that is not an integer from 0 to 65535 rejects with `hamur/kit: previewHamur() port must be an integer from 0 to 65535 (got 1.5)`, and `createDevServer` the same with its own name.

```ts
function previewHamur(options?: {
  rootDir?: string
  port?: number
  host?: string
}): Promise<{ url: string; close(): Promise<void> }>
```

@include samples/api/kit-programmatic.ts
