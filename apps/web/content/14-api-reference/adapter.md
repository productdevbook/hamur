# `hamur/adapter`

What an adapter package implements. You only need these to write an adapter, as `@hamur/adapter-react` and the others do. An app does not import from here.

### `defineAdapter`

Returns the adapter unchanged. Export the result as the default export of `@hamur/adapter-<library>/adapter`, or of the file a module names in kit `addAdapter`.

```ts
function defineAdapter(adapter: Adapter): Adapter
```

@include samples/api/adapter-define.ts

### `Adapter`

| Field                        | Type                                                                                                      |                                                                                                                                                                                                                                                           |
| ---------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                       | `string`                                                                                                  | the `framework` value                                                                                                                                                                                                                                     |
| `contract`                   | `number`                                                                                                  | the `ADAPTER_CONTRACT` the adapter was written for; the core loads it only when the two are equal                                                                                                                                                         |
| `extensions`                 | `string[]`                                                                                                | page file extensions the adapter owns                                                                                                                                                                                                                     |
| `clientEntry`, `serverEntry` | `string`                                                                                                  | module specifiers of the runtime entries                                                                                                                                                                                                                  |
| `peers`                      | `string[]`                                                                                                | peer packages the app must install                                                                                                                                                                                                                        |
| `plugins`                    | `(ctx: AdapterBuildContext) => BunPlugin[]`                                                               | Compile plugins, optional. A build may set up the same plugin more than once.                                                                                                                                                                             |
| `transforms`                 | `(ctx: AdapterBuildContext) => AdapterTransform[]`                                                        | source rewrites run in the transform chain, optional                                                                                                                                                                                                      |
| `islandUses`                 | `(source: string, file: string, bindings: readonly string[]) => IslandUses \| ReadonlySet<string>`        | the islands a file of the library renders only with `on="only"`, optional; see [`onlyIslandUses`](#onlyislanduses-islandusesoptions-islanduses-keptuse)                                                                                                   |
| `hooks`                      | `ModuleHooks`                                                                                             | build hooks in the form of a module's `hooks`, registered after the modules' and before `modules:done`, optional; see below                                                                                                                               |
| `jsx`                        | `{ runtime: "automatic"; importSource: string; development?: boolean }`                                   | optional                                                                                                                                                                                                                                                  |
| `errorPage`                  | `string`                                                                                                  | the default error page, optional                                                                                                                                                                                                                          |
| `svgComponent`               | `{ types: string; module(svg: SvgSource): { contents: string; extension: string } }`                      | `./logo.svg?component`, optional                                                                                                                                                                                                                          |
| `serverComponent`            | `{ module(component: ServerComponentSource): { contents: string; extension: string } }`                   | server-only components (`app/components/**/<Name>.server.<ext>`), optional                                                                                                                                                                                |
| `clientComponent`            | `{ module(component: ClientComponentSource): { contents: string; extension: string } }`                   | client-only components (`app/components/**/<Name>.client.<ext>`), optional; without it a `.client` file is an empty module on the server                                                                                                                  |
| `markdownComponent`          | `{ module(source: MarkdownSource): { contents: string; extension: string } }`                             | the component a Markdown page (`app/pages/**/*.md`) default-exports, optional; without it a Markdown page fails the scan                                                                                                                                  |
| `mdx`                        | `{ jsxImportSource?: string; jsx?: boolean; componentType: string; page(source: MdxPageSource): string }` | MDX pages and `.mdx` imports, optional; without it an `.mdx` file fails                                                                                                                                                                                   |
| `keepAliveOutlet`            | `string`                                                                                                  | module specifier of the code that renders kept units; the browser bundle loads it with the keep-alive feature, optional                                                                                                                                   |
| `islandEntry`                | `string`                                                                                                  | module specifier of the island runtime (`AdapterIslandEntry`); island pages (`meta.hydrate: "islands"`), optional                                                                                                                                         |
| `islandApp`                  | `boolean`                                                                                                 | whether the island entry reads `IslandContext.app`, optional, default `true`; `false` (`@hamur/adapter-html`): its islands start without the islands' app, which the document then does not preload beside them, and their `ctx.app` throws `HAMUR_E3077` |
| `shells`                     | `boolean`                                                                                                 | its `Await` writes a held value (`isHeld`) as its fallback and the render ends without the value; without it a `prerender: "shell"` route is refused, optional                                                                                            |
| `resumes`                    | `true`                                                                                                    | the server's document resumes with no component code; see below, optional                                                                                                                                                                                 |
| `renderImports`              | `(input: RenderImportsInput) => Record<string, string[]>`                                                 | the modules the client render loads with `import()`, by module, optional; see [`RenderImportsInput`](#renderimportsinput)                                                                                                                                 |

`hooks` takes the form of a module's `hooks`: each key a build hook name, each value a function or an array of functions. They are registered for the app's adapter, then each island library, after every module's `setup` and `config:resolved`, so the first hook an adapter sees is `modules:done`, after the modules' own. They run in the Hamur context, so `addDevServerHandler` (in `modules:done`) and `useDevChannel()` of [`hamur/kit`](/api-reference/kit) work in them; a dev handler added there that throws logs `[hamur] dev handler /@ng/component (adapter @hamur/adapter-angular) threw: <message>`. Loading the adapter fails with `<specifier> (<file>) hooks must be an object of hook functions (got array)` when `hooks` is no plain object, `<specifier> (<file>) hooks "dev:change" must be a function or an array of functions (got string)` for another value, and `<specifier> (<file>) hooks "config:resolved" runs before the adapter loads; use "modules:done"`. An unknown name warns `Unknown hook "dev:chnage" (did you mean "dev:change"?)`.

### `ADAPTER_CONTRACT`

The version of the adapter contract this `hamur` implements, `2`. It goes up only when a change breaks an adapter that type-checked before (a field removed, made required or given another meaning); a new optional field keeps it. An adapter without `contract` fails the build with `@hamur/adapter-lit/adapter (<file>) sets no contract; this hamur supports adapter contract 2`, one with another value with `Adapter "lit" (<file>) implements contract 1; this hamur supports adapter contract 2`. A third-party adapter is registered by a module with kit [`addAdapter`](/api-reference/kit#addadapter).

```ts
const ADAPTER_CONTRACT: 2
```

### `AdapterTransform`, `TransformContext`, `TransformResult`

One source rewrite of an adapter, what `transforms(ctx)` returns. The core runs each as a loader step of the transform chain, before any `enforce: "pre"` transform of `addTransform` ([`hamur/kit`](/api-reference/kit)): it gets the code a plugin loaded, or the file as read from disk, and returns the new code, `{ code, map?, loader? }`, or `null`/`undefined` to keep it. `filter.id` is tested on `ctx.id` (the absolute path, or `<namespace>:<path>`) before the file is read; a path under `node_modules` is the transform's own test. A transform sees only the files of its adapter's library: the framework's every file outside the island library folders, a library of `experimental.islandLibraries` its `app/islands/<library>/` folders and the package files that are its. A throw fails the build with the thrown message. Bun calls into JavaScript once per file for all of them together, not once per adapter plugin.

`version(id)` is part of `hamur dev`'s cache key for module `id`, as `addTransform`'s is: return a new value when the output depends on more than the code, such as a template file the step reads, and the next load of `id` runs the step again. A build never calls it. A `version` that is not a function fails where `transforms(ctx)` returns: `@hamur/adapter-angular transforms(): "hamur-angular-compile" version must be a function (got number)`.

```ts
interface AdapterTransform {
  name: string
  filter: { id: RegExp }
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
```

### `ServerComponentSource`, `serverComponentModule`

What `serverComponent.module` gets for one server-only component in one build: `name`, the component name of its path without `.server` (`app/components/code/Highlight.server.tsx` is `CodeHighlight`), `target` (`"client"` or `"server"`), and `file`, the component's absolute path, on the server only. The build resolves every import of the file to the module `module` returns, written under `<buildDir>/server-components`; the client build never reads the file, only the stylesheets of its server render, which the client module imports. The server module renders the component inside `<hamur-component name="<Name>" uid="<id>">`, `uid` the library's SSR-stable id; the client module renders the same element with the HTML `takeServerHTML` gives for that `uid`, unhydrated, and calls `fetchServerComponent` when it has none or its props text changed. Both refuse children and check the props with `serverComponentProps`. Without `serverComponent` such a file is refused like any `.server` file.

Every server-only component is a public endpoint, `/_hamur/components/<Name>`, that anyone may call with any props; server middleware and route rules run there, page and route middleware do not. A component that shows one user's data authorizes the caller in the `#server` handler it reads through, as a server route does: `const { user } = await requireUserSession(event);` (`@hamur/auth/server`), then answer only that user's data.

`serverComponentModule(component, runtime)` (from `hamur/adapter/build`) writes that module for an adapter whose runtime exports `serverComponent(name, component)` from `<runtime>/server` and `serverComponent(name)` from `<runtime>/client`; all six adapters use it.

```ts
interface ServerComponentSource {
  name: string
  target: "client" | "server"
  file?: string
}

function serverComponentModule(
  component: ServerComponentSource,
  runtime: string,
): { contents: string; extension: string }
```

### `ClientComponentSource`, `clientComponentModule`

What `clientComponent.module` gets for one client-only component in one build: `name`, the component name of its path without `.client`, `target` (`"client"` or `"server"`), and `file`, the component's absolute path, in the client build only. The build resolves every import of the file to the module `module` returns, written under `<buildDir>/client-components`. The server module renders nothing; the client module renders nothing in the hydration render, imports the file after mount, then renders it, so the file is in a client chunk of its own and in no server file.

`clientComponentModule(component, runtime)` (from `hamur/adapter/build`) writes that module for an adapter whose runtime exports `clientComponent()` from `<runtime>/server` and `clientComponent(load)` from `<runtime>/client`, `load` returning the file's module; react, preact, vue, svelte and solid use it.

```ts
interface ClientComponentSource {
  name: string
  target: "client" | "server"
  file?: string
}

function clientComponentModule(
  component: ClientComponentSource,
  runtime: string,
): { contents: string; extension: string }
```

### `serverComponentProps`, `serverComponentAttributes`, `takeServerHTML`, `setServerHTML`, `emptyServerHTML`, `fetchServerComponent`, `ServerComponentView`

For the wrappers of server-only components. `serverComponentProps(name, props, children?)` is the props as the payload serializer writes them, the text the endpoint reads; `children` true throws `<Name>.server takes no children; pass data as props`, and a prop the serializer refuses, or one the endpoint's reader would refuse (a shared or cyclic object, a RegExp, a BigInt, an Error, a promise, a transport type), throws `Prop "onClick" of <Name>.server cannot be serialized`. The endpoint reads props with `parseServerComponentProps`: plain JSON plus `undefined`, `NaN`, `±Infinity`, `-0`, `Date`, `URL`, `Map` and `Set`, at most 64 deep, no back-reference and no app reviver. Call it on the server render too, so a prop that would fail in the browser fails the first SSR. At start the core reads the HTML of each `hamur-component[uid]` under the root; `takeServerHTML(app, uid, name?)` returns it once per element of that `uid`, in document order, through the core's Trusted Types policy, or `undefined`. Pass the wrapper's `name`: for a server-only page (`page:<route name>`) it returns the markup the navigator took from the page's document on every mount, so a page wrapper never fetches. `serverComponentAttributes(name)` is the attributes the wrapper's element carries beside `name` and `uid`, on the server and in the browser: `{ "data-hamur-page": "" }` for a page, by which the navigator finds the page's markup in its document, else `{}`. `setServerHTML(node, html)` writes server HTML into a wrapper element through the same policy, for a client wrapper that sets `innerHTML` itself; `emptyServerHTML()` returns empty HTML through the policy, for a library that assigns `dangerouslySetInnerHTML` to a new element itself, or `""` where Trusted Types are off. `fetchServerComponent(app, name, props, signal?)` requests `GET <baseURL>_hamur/components/<Name>?props=<props>`, or `POST` with the props as the body when that URL passes 2048 bytes, adds each stylesheet of the answer once, and resolves with the HTML (through the policy) and the head input the component pushed; a failed answer rejects with a `HamurError` of its status.

```ts
function serverComponentProps(name: string, props: Record<string, unknown>, children?: boolean): string

function serverComponentAttributes(name: string): Record<string, string>

function takeServerHTML(app: AppContext, uid: string, name?: string): string | TrustedHTML | undefined

function setServerHTML(node: Element, html: string | TrustedHTML): void
function emptyServerHTML(): string | TrustedHTML

function fetchServerComponent(
  app: AppContext,
  name: string,
  props: string,
  signal?: AbortSignal,
): Promise<ServerComponentView>

interface ServerComponentView {
  html: string | TrustedHTML
  head?: HeadInput
}
```

### `hamur/adapter/server-html`

`setServerHTML` and `emptyServerHTML` alone, the same functions `hamur/adapter` exports. An island entry that writes server HTML imports them from here, so the island's chunk holds them and the Trusted Types policy and nothing else of the adapter barrel.

```ts
import { setServerHTML } from "hamur/adapter/server-html"
```

### `SvgSource`, `SvgNode`, `SvgStyle`, `SvgValue`

What `svgComponent.module` gets for one `?component` import: the file after the core sanitised it. `attrs` are the root `<svg>`'s attributes, `children` its elements (`{ tag, attrs, children }`) and text (a `SvgValue`), `decorative` says the file has no `aria-hidden`, `aria-label`, `aria-labelledby` or `<title>` of its own, and `file` is the absolute path. Only SVG 2's elements and attributes are kept, matched case-sensitively and first copy first: `<script>`, `<foreignObject>`, `<style>`, `class`, every `on*` attribute and any DOM or framework name such as `innerHTML`, `ref` or `on:click` are gone. An `href` or `xlink:href` is `#…`, or `http:`/`https:` on `<a>`, or a PNG, JPEG, GIF or WebP `data:` URL on `<image>`. Every other CSS-valued attribute, and each declaration of a `style` attribute (SVG presentation properties only, without `!important` and without `;`, given as the element's `style` list rather than an attribute), holds no `<`, `&`, escape, control character in a string, brace or at-rule and no function but `url(#id)` of an id the file defines, `rgb`/`rgba`/`hsl`/`hsla` and, on a transform, the transform functions. An animation changes only a visual attribute, and never the root's size or what the root lost (`style`, `transform`, `transform-origin`, `overflow`, `filter`, `mask`, `clip-path`). A reference to an id no kept element defines is dropped, and elements nest at most 256 deep. A `SvgValue` is a string, or an array whose `{ id }` parts are ids the file defines and the references to them (`id`, `href="#…"`, `url(#…)`, `aria-labelledby`): the component writes each as `<instance id>-<id>`, the instance id coming from the library's SSR-stable id, so two copies on a page never share an id.

```ts
interface SvgSource {
  attrs: Record<string, SvgValue>
  children: SvgNode[]
  decorative: boolean
  file: string
}
type SvgNode = SvgValue | { tag: string; attrs: Record<string, SvgValue>; style?: SvgStyle; children: SvgNode[] }
type SvgStyle = Array<{ name: string; value: SvgValue }>
type SvgValue = string | Array<string | { id: string }>
```

`types` is the type typegen declares for `*.svg?component`. `module(svg)` returns `contents`, the module's source, whose default export is a component of the library rendering `<svg>` with the file's attributes, the props over them, `title` as the first child `<title>`, and, when `decorative` is true, `aria-hidden="true"` unless the props give `title`, `aria-label` or `aria-labelledby`; and `extension`, the module's file extension: `.js`, or one the library's compile plugin reads (svelte `.svelte`, solid `.jsx`). An adapter without `svgComponent` fails the import with `@hamur/adapter-<library> has no svgComponent; import "./logo.svg" for its URL`.

### `sanitizeSvg`

`sanitizeSvg(text, shown?)` reads `text` as the children of an `<svg>` root, such as an icon's body, and returns them as `SvgNode[]` after the sanitiser that reads a `?component` file (above): the same element, attribute, `href`, CSS-value and id rules, and a child animation that would change the root is dropped. It runs in the browser too, so a component draws markup from any source with its library's element calls and never through `innerHTML`. `shown` names the text in a parse error (`svg: unterminated <path> tag on line 1`).

```ts
import { sanitizeSvg } from "hamur/adapter"

sanitizeSvg('<path d="M0 0h24" onclick="x()"/><script>x()</script>')
// [{ tag: "path", attrs: { d: "M0 0h24" }, children: [] }]
```

### `styleMark`

`styleMark(id)` is the one CSS rule that stands for the stylesheet `id` in a build with `AdapterBuildContext.styleMarks`. The compile plugin returns it, with the loader `"css"`, for each of its style ids, and the core reads the ids back from the bundled CSS in cascade order.

```ts
import { styleMark } from "hamur/adapter"

build.onLoad({ filter: /./, namespace: "hamur-vue-style" }, ({ path }) => ({
  contents: styleMark(`hamur-vue-style:${path}`),
  loader: "css",
}))
```

### `diagnosticURL`, `DiagnosticCode`, `DiagnosticError`

`diagnosticURL(code)` is the docs page of a diagnostic code, `https://server.hamur.dev/errors/<code>`, for any code of the form `HAMUR_E<digits>` or `HAMUR_W<digits>` (`DiagnosticText["code"]` of `hamur/kit`), so an adapter's own code, which Hamur's table does not list, is linked as a core code is; `DiagnosticCode` is the union of the codes of Hamur's table. An adapter's built-in error page links it under the message when the error has a `code`, behind `import.meta.dev`, so a production client holds neither the link nor the URL.

`DiagnosticError` is the class of `hamur/kit`, for an error an adapter's hook or component throws because of the app's code, on the server and in the browser. Its message is `[<at>: ]<code> <text>; see <url>`, and `[<at>: ]<code> <text>` in a production client, which holds no docs URL; `code`, `text` and `at` are the same everywhere, and `code` is typed `DiagnosticText["code"]`, the code of the constant it was given. A client bundle that imports it holds none of Hamur's table of codes. A first-party adapter's codes are the rows of its own `src/diagnostics.ts` (`@hamur/adapter-<library>/diagnostics`), and each source imports the constant of a code from `./diagnostics/HAMUR_<code>.ts`, which `bun scripts/check-diagnostics.ts --write` writes.

```ts
import { DiagnosticError, diagnosticURL } from "hamur/adapter"
import { HAMUR_E4001 } from "./diagnostics/HAMUR_E4001.ts"

diagnosticURL("HAMUR_E3015")
// "https://server.hamur.dev/errors/HAMUR_E3015"
throw new DiagnosticError(HAMUR_E4001, { name: "useRoute()" })
```

### `svgCode`, `SvgCode`

`svgCode(svg, { title, props })` gives the code every `svgComponent.module` writes alike, as JavaScript source text. `value(v)` is an expression for a `SvgValue`, with each `{ id }` part as `uid + "-<id>"`, so the module declares `uid` from its library's SSR-stable id. `attrs(node)` is the element's attributes with its `style` list written in as one `name:value;…` value, for a library that takes a style string; React builds its style object from `node.style` instead, so no adapter parses CSS. `props(attrs, name?)` is an object literal of the attributes, each name passed through `name` (React camel-cases them). `hidden` is the condition under which a decorative file gets `aria-hidden="true"`, written with the module's variables named by `title` and `props`, or `undefined` when the file labels itself.

```ts
import { svgCode } from "hamur/adapter"

const code = svgCode(svg, { title: "title", props: "props" })
const root = `h("svg", { ...${code.props(svg.attrs)}, ...(${code.hidden ?? "false"} ? { "aria-hidden": "true" } : {}), ...props })`
```

### `MarkdownSource`, `markdownPageCode`

What `markdownComponent.module` gets for one Markdown page: `document`, the page's `MarkdownDocument` as `parseMarkdown` returned it at build ([`hamur/markdown`](/api-reference/markdown)), `file`, the absolute path of the `.md` file, `components`, component name to absolute file for the component nodes the document names that a file `app/components/content/<PascalName>.<ext>` of the app or a layer provides (a name with none is a build warning, `[markdown] app/pages/about.md: no component for "alert" (app/components/content/Alert.<ext>)`), and `html`, config `markdown.html`, under which the module passes `MarkdownRenderer` the core's Trusted Types writer as `raw`. The module it returns default-exports a component that pushes the page's head with the library's `useHead` and renders `document.ast` with the adapter's `MarkdownRenderer`; the build writes it under `<buildDir>/markdown` and serves the page as `export { default } from` that file plus `export const meta` from frontmatter `layout` and `meta`. Without `markdownComponent` a Markdown page fails the scan with `Markdown pages need an adapter with markdownComponent; @hamur/adapter-<library> has none`.

`markdownPageCode(source)` (from `hamur/adapter/build`) gives what every module writes alike, as JavaScript expressions safe inside a `<script>` block: `value`, the AST, and `head`, the `useHead` input (`title` from frontmatter `title`, else the first `h1` unless frontmatter `meta.head` sets a title; a `description` meta from frontmatter `description`), `undefined` when the page has neither; `props`, the `MarkdownRenderer` props over the module's `value` constant, and `imports`, the lines the module starts with (the core's writer for `raw` when `source.html` is set, imported by file so no public entry exports it, the imports of the page's relative images, and one default import per entry of `source.components`, which `props` passes as `components` by name). `assets` is set when the document has relative images: each `src` as written to its absolute file, and `markdownPageCode` imports each with `?meta` and wraps `value` so that every such `img` gets the asset URL, `width`, `height`, `loading="lazy"` and `decoding="async"`; `imageModule` is `@hamur/image/<library>` when that module is installed, whose `getSizes` then writes the URL and size. An adapter changes nothing: it writes `imports` and `value` as it does without images.

```ts
interface MarkdownSource {
  document: MarkdownDocument
  file: string
  components: Record<string, string>
  html: boolean
  assets?: Record<string, string>
  imageModule?: string
}

function markdownPageCode(source: MarkdownSource): {
  imports: string
  value: string
  props: string
  head: string | undefined
}
```

### `RenderImportsInput`

`renderImports` says which modules a module's component code loads with `import()` while the library renders it in the browser, before the paint: its **render imports**. Only the adapter can tell them from the module's other `import()`s, such as an event handler, code that runs after mount or an app's own lazy component, which it leaves out. `hamur build` calls it once, after the client build and before it names the chunks; not in `hamur dev`, under `build.clientBundle` `"single"` or `"inline"`, or with `app.scripts: false`. Each key of the result is an `inputs` key of `input.metafile`, and its value the `inputs` keys of that module's render imports; a module with none is left out. The chunk graph keeps them as edges between chunks, and a client navigation preloads the target route's in one round, at its start and when the visitor points at, focuses or taps a link ([Build output](/build-output)). Qwik sets it for the segments of `component$`, `useTask$` and the other functions that run while it renders, each under the module whose render uses its component: a page's, layout's or root's own component under its file, a task under its component's segment, any other component under each module that imports it by name, followed through `export *` and `export { … } from`, so a barrel file brings only the components a module imports from it; the other first-party adapters leave it out, as the code of their render is already the static closure of a route's chunks.

A result that is not a plain object, or a value that is not an array of strings, fails the build with `@hamur/adapter-<library> renderImports() must return an object of string arrays (got array)`; a key or a value that is no module of the client build with `@hamur/adapter-<library> renderImports(): "app/pages/a.tsx_A_component_x.js" is not a module of the client build`.

```ts
interface RenderImportsInput {
  metafile: Bun.BuildMetafile // the client build's metafile as Bun.build returned it
  cwd: string // the directory its inputs keys are relative to
}
```

### `MdxPageSource`

`mdx` says how the core's MDX compile (`@mdx-js/mdx`, the app's) becomes the library's code. `jsxImportSource` makes MDX's output call `<jsxImportSource>/jsx-runtime` (React `react`, Preact `preact`, Vue `@hamur/adapter-vue`), and the props of the elements it writes are React's (`className`) for `react` and `preact`, HTML's (`class`) otherwise; `jsx: true` keeps the JSX for the adapter's own transform, whose `filter.id` must take `.mdx` (Solid, Qwik). `componentType` is the type of the default export of an `.mdx` import, a type expression that typegen writes into `.hamur/types/markdown.d.ts`: React, Preact, Solid and Qwik give their function component type over `{ components?: import("mdx/types").MDXComponents }`, so another prop is a type error; Vue gives `import("vue").Component`, which checks no props. The core runs the compile as the loader step `hamur:mdx` of the transform chain, after `hamur:functions` and before the adapter's `transforms`. Every module exports `frontmatter` and `markdownPage`; for a page the core turns MDX's `export default function MDXContent` into a plain `function MDXContent`, adds `export const meta` from frontmatter `layout` and `meta`, and appends what `page(source)` returns, which must `export default` a component of the library that renders `MDXContent` with its props and calls the library's `useHead` with `title` and `description`. Without `mdx` an `.mdx` page fails the scan with `app/pages/guide.mdx: MDX needs an adapter that renders JSX; @hamur/adapter-<library> does not`, and an `.mdx` import fails the same way when it loads.

```ts
interface MdxPageSource {
  file: string // the absolute path of the .mdx file
  title?: string // frontmatter title, else the first h1; unset when frontmatter meta.head sets the title
  description?: string // frontmatter description
}
```

### `markdownView`, `markdownLink`, `MarkdownViewOptions`, `MdView`, `MdViewElement`, `MdViewHtml`, `MdViewComponent`

The nodes every `MarkdownRenderer` and `renderMarkdownAst` write for a Markdown AST node, a list of nodes or a document (its `ast`), with the safety rules applied once: only the Markdown elements and custom element names become elements, any other tag becomes a component node (`MdViewComponent`: `props` as written, for the component it resolves to; `attrs`, the same props checked as attributes, when its name is a custom element name, which renders as that element when nothing resolves it; `children`, its default slot; `slots`, each named slot's nodes by name, from its `["template", { slot }, …]` children, `slot: "default"` joining `children`; a `template` anywhere else is its children), and a value that is no node gives nothing; only a lowercase HTML attribute name (`/^[a-z][a-z0-9-]*$/`) or `xlink:href` becomes an attribute, never `on…`, `children`, `style`, `key` or `ref`, so no library reads one as a DOM property (`innerHTML`, `prop:x`); `href`, `src` and the other URL attributes are checked against `app.linkProtocols` (`#` for an `href`, empty otherwise) and percent-encoded as `Bun.markdown.html` writes them; `attrs` values are not HTML-escaped, `true` is a bare attribute. A task-list item gets its checkbox, a `pre`'s `language` becomes the `code`'s class, `math` is `x-equation`, an `html` node is `{ html }` with its raw HTML under `{ html: true }` and left out otherwise. With `components`, the components the renderer resolves by name, a component node whose name is not an own key of it logs `[markdown] no component for "alert"` once per name and per process; a renderer then writes its default slot (or the custom element). `markdownLink(view)` gives `{ to, attrs }` for an `a` whose `href` is an app path (`/…`, not `//…`), which a renderer writes as its `Link`; `undefined` for any other element.

```ts
type MdView = string | MdViewElement | MdViewHtml | MdViewComponent
interface MdViewElement {
  tag: string
  attrs: Record<string, string | true>
  children: MdView[]
}
interface MdViewHtml {
  html: string
}
interface MdViewComponent {
  component: string
  props: MdProps
  attrs?: Record<string, string | true>
  children: MdView[]
  slots: Record<string, MdView[]>
}

interface MarkdownViewOptions {
  html?: boolean
  components?: Readonly<Record<string, unknown>>
}

function markdownView(value: MdNode | MdNode[] | { ast: MdRoot }, options?: MarkdownViewOptions): MdView[]
function markdownLink(view: MdViewElement): { to: string; attrs: Record<string, string | true> } | undefined
```

### `canonicalURL`, `SiteHeadPage`

`canonicalURL(site, page)` gives the page's canonical URL, the one the site head defaults write as `<link rel="canonical">`: the site `url` plus the page's `baseURL` and `pathname` with the `trailingSlash` rule applied, and the query keys `site.canonicalQuery` lists. It returns `undefined` when the site has no `url`. `page` is a `SiteHeadPage`.

```ts
function canonicalURL(site: SiteConfig, page: SiteHeadPage): string | undefined
```

### `markdownProse`, `MarkdownProseOptions`

What every `MarkdownRenderer` does with the prose components in its `components`: each element whose tag has a `Prose<Tag>` there (`ProseA` for `a`, `ProseH2` for `h2`) becomes a component node of that component, with the element's attributes as `markdownView` checks them as its props; a `pre` gets `code`, `language`, `filename` and `highlights` besides, and a task-list item stays the plain element. It returns the value to render and the `components` with each prose component under a key no Markdown component name can have; a value with no prose component and nothing in `drop` comes back as it is. `drop` lists the tags whose element is removed and whose children are kept; `rename` maps an attribute name to the prop name a library spells differently (`class` to `className`). A `pre` also gives its own attributes as props, `class` and the like by the same checks; its `style` only with `html: true` (the renderer writes `html` nodes), in the form `style` returns for the CSS text, which is the text itself without it.

```ts
interface MarkdownProseOptions {
  drop?: ReadonlySet<string>
  rename?: Record<string, string>
  html?: boolean
  style?: (css: string) => unknown
}

function markdownProse<Component>(
  value: MdNode | MdNode[] | { ast: MdRoot },
  components: Record<string, Component>,
  options?: MarkdownProseOptions,
): { value: MdNode | MdNode[] | { ast: MdRoot }; components: Record<string, Component> }
```

### `styleObject`

`styleObject(css)` is the `style` object of a CSS declaration list, for a library that takes one (React): names camel-cased (`background-color` is `backgroundColor`, `-webkit-x` `WebkitX`, `-ms-x` `msX`), custom properties (`--name`) kept as written, values as written; a part with no `:` or no value is skipped. React's `MarkdownTree` writes a `pre`'s `style` through it, and passes it to `markdownProse` as `style`.

```ts
function styleObject(css: string): Record<string, string>
```

### `hamur/adapter/documents`, `documentFiles`, `documentComponents`, `loadDocument`, `DocumentFiles`, `DocumentComponents`

Import from `hamur/adapter/documents`, a separate entry so that only a page that renders a document holds this code: a module `hamur/adapter` exports is in the browser's first files once one page of the app uses it.

How an adapter's `MarkdownRenderer` finds the components a document names. `#hamur/markdown-components` default-exports a `DocumentFiles`: a loader for each `app/components/content/<PascalName>.<ext>` of the app and its layers, by Markdown name. The adapter's `./markdown` module imports it and calls `documentFiles(list)` once, marked `/* @__PURE__ */`; it returns the list, which the documents load from until another one is given. An adapter of an island library gets an empty list: its islands take components from the `components` prop.

`documentComponents(app, value, files, given)` gives the components to render `value` with: each own key of `given` that is not `undefined`, then each file the document names that is loaded. `loading` is set while one still loads, the same promise for the same document until it settles; render the document once it did, and keep the previous one on screen until then. `given: false` gives none. On the server `renderInPasses` renders again after `loading`, and the document gets the stylesheet and the preload of each file taken, so pass the render's `app`.

`loadDocument(value)` loads the files of a document ahead of its render, as code that fetches one does; it resolves at once while no module with a renderer ran.

@include samples/api/adapter-documents.ts

```ts
type DocumentFiles = Readonly<Record<string, () => Promise<{ default: unknown }>>>
interface DocumentComponents<Component> {
  components: Record<string, Component>
  loading?: Promise<void>
}

function documentFiles(list: DocumentFiles): DocumentFiles
function documentComponents<Component>(
  app: AppContext | undefined,
  value: MdNode | MdNode[] | { ast: MdRoot },
  files: DocumentFiles,
  given: Readonly<Record<string, Component>> | false | undefined,
): DocumentComponents<Component>
function loadDocument(value: MdNode | MdNode[] | { ast: MdRoot }): Promise<void>
```

### `documentReady`

The promise of the files the page's payload names while they load, and `undefined` when there are none. The browser's entry waits for them before it hydrates; a part that hydrates later, such as `defineLazyHydrationComponent`, awaits `documentReady()` after its own loader. It never rejects: a file that did not load is reported, and its name renders as an unknown one.

```ts
function documentReady(): Promise<void> | undefined
```

### `@hamur/adapter-<library>/markdown-tree`

Internal: an app never imports it, and any release may change it. `MarkdownTree` and `MarkdownTreeProps`: the renderer below `MarkdownRenderer`, which renders `value` with the `components` it is given and looks up no file. The module of a Markdown page (`markdownComponent.module`) imports it with the components the page names, so a Markdown page brings no list into the browser.

### `writeMarkdownView`, `WriteMarkdownOptions`

Writes `markdownView` nodes as an HTML string, the writer of `renderMarkdownAst` and of the html adapter's `MarkdownRenderer`. `link(to, attrs, children)` writes an internal link, `raw(html)` an `html` node (as it is without it), `components` a component node by name from its props, its rendered default slot and its rendered named slots by name.

```ts
function writeMarkdownView(views: MdView[], options?: WriteMarkdownOptions): string
interface WriteMarkdownOptions {
  components?: Record<string, (props: MdProps, children: string, slots: Record<string, string>) => string>
  link?(to: string, attrs: Record<string, string | true>, children: string): string
  raw?(html: string): string
}
```

### `AdapterBuildContext`

Given to `plugins` and `transforms`. `target` is `"client"` or `"server"`, `dev` is true under `hamur dev`, `hmr` is true only under `hamur dev` with `devServer.hmr` not `false`, for the app's own adapter (an adapter emits its HMR code only when it is true; the islands of an island library are mounted again instead), `rootDir` and `buildDir` are absolute, `components` lists `app/components/**` by name and file when the `components` option is on, and `preprocessStyle({ lang, code, file })`, set only when `@hamur/css` is in `use`, compiles a style block of `file` in `lang` to `{ code, dependencies }`, `dependencies` being the other files the compiler read. `roots` are the absolute folders whose files the adapter compiles (the framework's `srcDir` and each layer's, or an island library's `app/islands/<library>/` folders) and `excluded` the island library folders under the framework's `roots`; the core always sets both. `styleMarks` is set, with `target: "server"`, in the build that lists the stylesheets of island pages and server-only pages: a component that has style blocks then imports each of them by its style id, as it does with `target: "client"`, and the id loads [`styleMark(id)`](#stylemark) in place of the block's CSS. The client build imports a listed id from a module of its own, so a style id also loads when its component was not compiled. A style id is written `hamur-<library>-style:<path>`.

@include samples/api/adapter-build-context.ts

### `AdapterServerEntry`, `RenderContext`, `RenderResult`, `RenderTree`

`serverEntry` exports `render(ctx)`. `RenderContext` has `url`, `route`, `tree`, `payload`, `head`, `app`, `stream` (the adapter may return a `ReadableStream` as `body` when it is true), `baseURL`, `app.baseURL` with one trailing slash, which `Link` and `useRouter()` put app paths under, `href(to)`, which returns the href of an app path (`withBase`) or of a route location (`locationHref`) under that base and throws for an unknown name or a missing required param, so `Link` resolves `to` without a route table, `nonce`, the request's CSP nonce when the app or `server.csp` set one, which the adapter writes as `nonce="…"` on every inline `<script>` its library emits, and `scriptHashes`, set only on a document `server.csp` allows by hashes, onto which the adapter pushes `await cspHash(text)` for each executed inline `<script>` its library writes (it is never set together with `nonce`; render such a document to completion, not streamed). `RenderTree.components` lists the app root, the layout and the pages, outermost first, each a `RenderEntry`; `error` is set when the error page is rendered, and `route` only on an outlet's tree that renders another route than the page (an intercepting route, below). `RenderResult` is `{ body: string | ReadableStream<Uint8Array>; head?: string }`.

@include samples/api/adapter-server.ts

Of `payload`, what the document carries of the render and the browser hands back as `ClientContext.payload`, an adapter passes every key on as it is. These say which page it belongs to:

| Key              | Holds                                                                                                                                                                                                                                                                                                              |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `serverRendered` | `true` when the server rendered the page, `false` for an SPA shell                                                                                                                                                                                                                                                 |
| `prerendered`    | `true` when the build rendered it                                                                                                                                                                                                                                                                                  |
| `path`           | the app path and query the browser asked for, with a `?` at the end when it had no query (`/list?page=2`, `/list?`); the path alone in a prerendered answer or one a route rule caches; absent from `404.html`, `200.html` and an SPA shell. After a reload the app compares it with the location before it starts |
| `slotErrors`     | by `<owner>@<slot>`, the `{ id, error }` of each slot whose reads failed: the id of the entry its outlet shows in the failing route's place and the error that entry gets                                                                                                                                          |
| `reads`          | by the id of a `RenderEntry`, what the [`reads`](/api-reference/app#reads) of that page or layout gave; absent on a page without reads and after a client navigation                                                                                                                                               |

### `APP_ROOT_ID`

`"app:root"`, the `id` of the `app/app.<ext>` entry of `RenderTree.components`. The entry is first and only present when the app has that file; render it like a layout, with the rest of the tree as its child.

```ts
const APP_ROOT_ID: "app:root"
```

### `RenderEntry`, `routeBoundary`

One level of `RenderTree.components`: `id`, `component`, `props`, `key`, `boundary`, `caught` and `pending`. `boundary` is set on a page entry that a route boundary (`<page>.error.<ext>` or `_error.<ext>`) or a not-found component (`<page>.not-found.<ext>` or `_not-found.<ext>`) covers, with their components as `boundary.error` and `boundary.notFound`, or in the browser a promise of one while its chunk loads: the component takes the promise's place when it has loaded, and the key goes away when its chunk failed. `caught` is set on an entry that shows a caught error: when a page's load, route middleware or search schema fails, the tree already ends with it in the failing route's place, `{ id: "<route>:not-found", caught: "not-found", component, props: { error, clearError } }` for a 404 under a not-found component, else `{ id: "<route>:error", caught: "error", … }`, below the layout and the pages above it. A URL no page matches ends the tree with `{ id: ":not-found", caught: "not-found", … }` (`app/pages/_not-found.<ext>`, below the layout), or with `app.notFoundMode: "fuzzy"` with `{ id: "<parent>:outlet-not-found", … }` below the parent page whose `Outlet` holds it. Render such an entry as any entry, with `useError()` below it returning `props.error`.

`key` is set on a page entry whose `meta.key` is set and on a route template entry (`id: "template:<folder>"`, rendered with `Outlet` as its child). Key the level's element by it, so the level mounts again, with its state reset, when `key` changes, and keeps its state when it does not: React and Preact `key`, Vue `:key`, Svelte `{#key}`, Solid a memo that reads it. An html component is rendered again on every update, so it ignores `key`.

`markdownPage` is set on the entry of a Markdown or MDX page: the page module's `markdownPage` export, `{ frontmatter, headings, toc }`, on the server and in the browser. `markdownPageOf(tree)` of `hamur/app` reads the deepest entry's.

`pending` is set on the last entry of the tree a client navigation sends through `update` while it is still loading after 1000 ms: `{ id: "<route>:pending", component, pending: true }`, the pending component (`<page>.pending.<ext>` or `_pending.<ext>`) of the first page that is not on screen, in that page's place, below the entries on screen above it. `ctx.route` and `ctx.payload` are still those of the page on screen. Render it in that place, with no `Outlet` content, keep the levels above it mounted, and replace it with the page on the next `update`. The server and the first render never send one.

`outlets` is set on the entry of a page with slots (`app/pages/dash/@team/`): the tree of each slot by name, matched against the same URL as the page. `Outlet name="team"` renders `entry.outlets.team.components` in the entry it sits in, as the unnamed `Outlet` renders the next level; each slot entry's id is its route name (`dash@team`, `dash@team-settings`), so `useData(reads)` in it finds that route's data. A slot with no page for the URL holds its `default.<ext>` as `{ id: "<owner>@<slot>:default" }`, or no entry; after a client navigation it keeps the tree it showed. After a client navigation that an intercepting route of the slot took (`app/pages/feed/@modal/(..)photo/[id].<ext>`), the slot holds that route's chain and its tree has `route`, the route of the URL as that chain resolves it: `useRoute()` inside the outlet is that route, and elsewhere the page on screen's. A tree without `route` renders under `ctx.route`. The tree of a slot with a page for the URL has `match`, the `{ path, params, matched }` of that page, which `layoutSegments` reads; a tree that stays after a navigation keeps the `match` it had.

Wrap each entry that has `boundary` in the library's error boundary. When it catches, call `routeBoundary(ctx, entry, error)`: it returns the component to render in that place (the not-found component for a 404, else the route boundary), the masked error, which `useError()` below it returns, and the `id` and `caught` of the entry in that place; or `undefined` when nothing covers the entry for that error or the error is a redirect or `fatal`, and then rethrow. In the browser the component may be a promise: render nothing in that place until it settles, then call `routeBoundary` again, which returns the component, another one, or `undefined` when the chunk failed. On the server it also sets the answer's status and `payload.boundary` (`{ id, error, render: true }`), until the response has started streaming.

```ts
interface RenderEntry {
  id: string
  component: unknown
  props?: Record<string, unknown>
  key?: string
  boundary?: { error?: unknown; notFound?: unknown }
  caught?: "error" | "not-found"
  pending?: true
  outlets?: Record<string, RenderTree>
  markdownPage?: { frontmatter: Record<string, unknown>; headings: MdHeading[]; toc: TocLink[] }
  reads?: Readonly<Record<string, ReadRecord>> // what dataOfLevel compares with a declaration
}

function routeBoundary(
  ctx: RenderContext | ClientContext,
  entry: RenderEntry,
  error: unknown,
): { component: unknown; error: ErrorPageProps; id: string; caught: "error" | "not-found" } | undefined
```

### `clientFallback`, `takeClientFallbacks`

For a `ClientFallback` component. While the server renders, call `clientFallback(app, id, error, onSsrError?)` when the component's children threw, with the id the client's render of the same component gets (the library's `useId`): the id goes into `payload.clientFallback` for the browser to render the children at that id from scratch, `error` goes to `onSsrError` and to the server `error` hook with `handled: true`, and the answer keeps its status. Calling it again for the same id replaces the earlier error. The handler calls `takeClientFallbacks(app)` once the shell is rendered; an error recorded after the shell was sent is reported with the late errors of route boundaries. An `onSsrError` that throws or rejects is reported as an error of its own.

```ts
function clientFallback(app: AppContext, id: string, error: unknown, onSsrError?: (error: unknown) => unknown): void

function takeClientFallbacks(app: AppContext): { ids: string[]; errors: unknown[] }
```

### `whenAppReady`

`whenAppReady(app, fn)` is the core of `onAppReady` of the adapters: in the browser it runs `fn` once, when idle, after the app's first `app:mounted` (at the next idle if that already happened), and logs a throw or a rejection with `logClient("error")`. It does nothing where `window` is missing. `createAppContext` tracks `app:mounted` for every app.

```ts
function whenAppReady(app: AppContext, fn: () => void | Promise<unknown>): void
```

### `prehydrate`

For `onPrehydrate`. While the server renders, `prehydrate(app, fn)` records `fn`'s source and returns an id (`p0`, `p1`, … per render pass) for the component to write as `data-hamur-p="<id>"` on its first element; in the browser it records nothing and returns `undefined`, so the client renders no attribute. The handler writes the script, with the request's nonce or its hash in a hash policy, right after the end tag of the element carrying a recorded id, in a buffered body and in a stream; a script-free page gets none. The script removes the attribute and itself, then calls `fn` with the element, so hydration finds the markup the client renders. In `hamur dev` a function that reads a variable from its closure throws `onPrehydrate callback reads "theme" from its closure; it runs as a standalone script before hydration`, and a bound or native one `onPrehydrate callback has no source to inline (a bound or native function); pass a function written in place`.

```ts
function prehydrate(app: AppContext, fn: (el: Element) => void): string | undefined
```

### `KeptUnit`

A page subtree a client navigation left, kept with its component instances. When a navigation replaces a page entry whose route keeps its pages (`meta.keepalive`, else `app.keepalive`), the subtree from that entry down goes into `kept` of the entry above it (the layout for a top-level page), least recently shown first. `RenderEntry.keepalive` is the **keep-alive key** of a page entry of such a route: its id and the params of its pattern (`users-id:["7"]`), or its id and `meta.key` (`users-id#k`); the server and the first render set it too, and every update sets it from the route on screen. A unit is shown again, with its instances, when a later tree has an entry with its key at that place, and it is dropped when the entry above it leaves without being kept, when the layout or the app root changes, on the error page, and, least recently shown first, past `app.keepalive.max` units in the whole app. Render each unit of `entry.kept` hidden beside the current child of the entry's `Outlet`, keyed by `key`, with `useRoute()` inside reading `route` and `useData(reads)` reading `payload.reads`; key the current child by its `keepalive` so it keeps its instance when it turns into a unit. React renders each in `<Activity>`, Vue keeps them in `<KeepAlive>`, Preact, Solid and Svelte wrap every keep-alive page in `<div data-hamur-keepalive="<key>">`, `style="display:contents"` while shown and `hidden` while kept; the html adapter ignores `kept`. In an app with no layout and no app root the units of a top-level page are on `RenderTree.kept`; render them where the tree's first entry goes. While keep-alive is on in the app, the tree's top and every entry whose outlet renders a page level have `kept`, `[]` when they hold nothing: wrap exactly those places, so an outlet keeps its shape when its last unit goes. A unit holds the `useAsyncData` entries that were in use when it was kept until it is dropped.

```ts
interface RenderEntry {
  // …the fields above
  kept?: KeptUnit[]
  keepalive?: string
}

interface RenderTree {
  // …the fields above
  kept?: KeptUnit[]
}

interface KeptUnit {
  key: string
  tree: RenderTree
  payload: Payload
  route: ResolvedRoute
}
```

### `hamur/adapter/dev`

The entry for dev-only helpers: `OVERLAY_HOOK`, `OverlayHook`, `DEVTOOLS_HOOK`, `installDevtoolsHook`, `installTiming`, `installDevWarnings`, `installIndicator`, `INDICATOR_TAG`, `Indicator`, `IndicatorModes`, `IndicatorPosition`, `BuildState`, `reportHydrationMismatch`, `HydrationMismatch`, `snapshotHydration`, `HydrationSnapshot`, `hydrationDifference`, `installHydrationReport`, `mergeMappings` and `MapPiece`. It is separate from `hamur/adapter` so that no production client holds them.

### `OVERLAY_HOOK`, `OverlayHook`

Import from `hamur/adapter/dev`, which only dev code and build plugins use, so no production client holds it. `"__hamurOverlayHook"`, the `globalThis` key of the object the dev error overlay installs before any module script runs under `hamur dev`. Its `failed` turns `true` on the first uncaught error or unhandled rejection on the page, which the overlay takes from `window` before other listeners see it. A dev-only adapter runtime reads it to learn that an error happened, for example to reload after a failed hot update. It is absent from production pages.

```ts
const OVERLAY_HOOK: "__hamurOverlayHook"

interface OverlayHook {
  errors: unknown[]
  failed: boolean
  report?(error: unknown): void
}
```

### `DEVTOOLS_HOOK`, `installDevtoolsHook`

Import from `hamur/adapter/dev`. The `hamur dev` client entry calls `installDevtoolsHook(adapter)` before `start()`: it sets `window.__hamur_devtools` (`DEVTOOLS_HOOK`, `__<appId>_devtools` under another [`appId`](/configuration)), the page hook devtools tabs read as `ctx.page` (`DevtoolsPage` in `hamur/app`), and returns the client entry with `hydrate`, `mount` and `update` handing each `ClientContext` to the hook before they paint, so the hook reads the payload, the state and the navigator on screen. No production client holds it.

```ts
const DEVTOOLS_HOOK: string

function installDevtoolsHook<A extends AdapterClientEntry>(adapter: A): A
```

### `installTiming`

Import from `hamur/adapter/dev`. The `hamur dev` client entry calls `installTiming()` before `start()` while `devServer.timing` is on (the default). From then on the core wraps each app plugin setup, app hook call, route middleware, read, navigation, hydration and adapter `update` in `performance.measure`, on the `Hamur` track of Chrome's Performance panel (`detail.devtools` of `dataType: "track-entry"`), named `hamur:plugin:<name>`, `hamur:hook:<name>`, `hamur:middleware:<name>`, `hamur:read:<name>` and `hamur:navigation`. The call of a read sends a `traceparent` to this origin, and its measure carries the trace id in `detail.hamur.trace`, so the devtools Timeline can nest the server spans of that request under it. The page hook's `marks()` and `on("mark", fn)` read the measures. No production client holds it.

```ts
function installTiming(): void
```

### `installDevWarnings`

Import from `hamur/adapter/dev`. The `hamur dev` client entry calls `installDevWarnings(adapter, slowMs)` before `start()`, with `devServer.slowWarning` as `slowMs`, and starts with the returned entry. From then on a read, route middleware, app plugin setup or async-data handler still running after `slowMs` milliseconds logs `[hamur] read post of blog-slug is still running after 4 s (/blog/x)` once per call as a `console.warn` (`false` sets no timer); a client navigation to a page with `meta.instant` that waits more than 200 ms with no pending component and no prefetched data (each read it waited for sent by a prefetch counts as that) logs `[hamur] /slow blocked 300 ms on app/pages/slow.tsx` and shows it in a dismissible notice; and after each `mount` and `update` a parent route that rendered no `Outlet` while its child matched logs `[hamur] Route "parent" rendered no Outlet; "parent-child" is not shown` once per pair. `notice` replaces the function that shows the notice. No production client holds it.

```ts
function installDevWarnings<A extends AdapterClientEntry>(
  adapter: A,
  slowMs: number | false,
  notice?: (text: string) => void,
): A
```

### `installIndicator`, `INDICATOR_TAG`, `Indicator`, `IndicatorModes`, `IndicatorPosition`, `BuildState`

Import from `hamur/adapter/dev`. The `hamur dev` client entry calls `installIndicator({ position, modes, baseURL, route })` unless `devServer.indicator` is `false`. It draws one `<hamur-indicator>` element (`INDICATOR_TAG`) with its content in a shadow root, fixed at `position` (`"bottom-left"` or `"bottom-right"`), showing the server state (`rebuilding`, `build failed`) and `<route name> · <mode>`, such as `blog-slug · cached swr 60`. `modes` maps each route name to `{ path, mode }`, the mode being the route report's (`request`, `prerendered`, `cached swr 60`, `spa`, `script-free`); `route: true` finds the route of a page that has no router by its static path. The call returns an `Indicator`, whose `status("ok" | "building" | "failed")` the entry calls on each `status` message of the dev server. With `@hamur/devtools` on the page the text is in its toolbar (`DevtoolsPage.badge()`) and no element is drawn. No production client holds it.

```ts
type BuildState = "ok" | "building" | "failed"
type IndicatorPosition = "bottom-left" | "bottom-right"
type IndicatorModes = Record<string, { path: string; mode: string }>
interface Indicator {
  status(next: BuildState): void
}
const INDICATOR_TAG: "hamur-indicator"

function installIndicator(options: {
  position: IndicatorPosition
  modes: IndicatorModes
  baseURL: string
  route?: boolean
}): Indicator
```

### `reportHydrationMismatch`, `HydrationMismatch`, `snapshotHydration`, `HydrationSnapshot`, `hydrationDifference`, `installHydrationReport`

Import from `hamur/adapter/dev`, only from a module that the adapter's dev client build alone imports (each adapter's transform puts `runtime/hydration-dev.ts` first in its client runtime under `hamur dev`), so no production client holds them. The `hamur dev` client entry calls `installHydrationReport(mode, editor, send)` before `start()` unless `devServer.hydrationMismatch` is `false`; before that, and with `false`, `reportHydrationMismatch` does nothing and `snapshotHydration` returns a snapshot that compares nothing.

`reportHydrationMismatch(report)` reports one mismatch, once per `component` and `path` in the page: it prints `[hamur] hydration mismatch in <component> at <path>` in the browser console (not forwarded again by `devServer.console`), sends the report to the terminal, which prints it with the route as `(<route>)` once per component, path and route, increments `window.__hamur_hydration`, adds it to the page hook's `hydration()` and its `on("hydration")` listeners, and with `"overlay"` adds it to the panel at the bottom of the page. `server` and `client` are cut at 8,000 characters; `route` is the route on screen when the report leaves it out. `reason` is the library's own first sentence with its code (`NG0500: During hydration Angular expected <section> but found <p>.`), cut at 500 characters: when set, the console line and the terminal line end their `at <path>` with ` · <reason>`, the panel shows it under its title and `hydration()` returns it.

`snapshotHydration(root, server?)` saves the server markup of `root` (its `innerHTML`, or `server` when the adapter gives the markup the client must render there) before the library hydrates; `compare(component?, client?, signalled?, node?)` reports the first node where `client` (the root's `innerHTML` by default) differs, for `component` or else the route name, and returns whether it reported; `active` is `false` while reports are off. With `signalled`, the library said the hydration failed, and the whole root is reported when the markups agree; `node` is the element the library named, reported with its counterpart in the server markup when that is found. `hydrationDifference(root, server, client)` is that comparison: element names, attributes (a `style` read back through the CSSOM, so `top:0` and `top: 0px;` agree) and the text between elements, with comments, scripts and whitespace runs not counted; `path` is `#<root id> > main > p:nth-of-type(2)`, `server` and `client` the markup of the node on each side, `file` the nearest `data-hamur-src`.

React feeds it from `onRecoverableError` (a mismatch reported there no longer opens the error overlay as well), Vue from its hydration warnings in `console.warn` while the root hydrates, with the element they name, Svelte from its `hydration_mismatch` warning and the DOM after `hydrate`, Preact from the DOM after hydrating, Solid from its own `Hydration Mismatch. Unable to find DOM nodes for hydration key` error only, Angular from its `NG0500`, `NG0501`, `NG0502` and `NG0509` hydration errors (dev mode only; it sets `reason`), html from its render string; none reads a library's internal property.

```ts
interface HydrationMismatch {
  component: string
  path: string
  server: string
  client: string
  file?: string
  route?: string
  reason?: string
}
interface HydrationSnapshot {
  readonly active: boolean
  compare(component?: string, client?: string, signalled?: boolean, node?: Element): boolean
}
function reportHydrationMismatch(report: HydrationMismatch): void
function snapshotHydration(root: Element, server?: string): HydrationSnapshot
function hydrationDifference(
  root: Element,
  server: string,
  client: string,
): Omit<HydrationMismatch, "component" | "route"> | undefined
function installHydrationReport(
  mode: "overlay" | "console",
  editor: string | undefined,
  send: (text: string) => boolean,
): { flush(): void }
```

### `AdapterClientEntry`, `ClientContext`

`clientEntry` exports `hydrate`, `mount` and `update`. `ClientContext` has the same fields as `RenderContext` without `stream` and `nonce`, plus `navigator` and `root`. `navigator.get()` is the `NavigationState` that `useNavigation()` gives, one frozen object until `navigator.subscribe(listener)` reports a change; reading its `pending` records that the app shows the pending state, which lets a pending navigation hold its commit for `pendingMinMs`. `navigator.peek()` returns the same state without recording the read, for a reader that never shows `pending`. `root` is the element with id `app.rootId` that the app renders into; the core looks it up, so an adapter never names the id itself. `baseURL` is `app.baseURL` with one trailing slash, as on the server, and is set again on every `update`; `href` resolves against the browser's route table as `RenderContext.href` does on the server. `hydrate` attaches to server HTML, `mount` renders without it, `update` follows a navigation. A client entry may also export `transitionTargets(ctx)`, returning `{ page?: Element[]; layout?: Element[] }`, the elements of the page and the layout in `ctx`; the navigator calls it before and after `update` to find the elements a page or layout transition animates, and reads the update's DOM mutations when it is not exported. Only `@hamur/adapter-html` exports it: its `update` rewrites the whole root, so its renders write `<!--hamur-page-->` … `<!--/hamur-page-->` and `<!--hamur-layout-->` … `<!--/hamur-layout-->` around the deepest page entry and the layout, and `transitionTargets` returns the elements between each pair under `ctx.root`. The other five adapters export nothing: their `update` has changed the DOM when it settles. A client entry may also export `hydrationCanBeAborted = true`: `update` may then be called before the `hydrate` promise resolved and replaces the hydration in progress, so a link click during hydration becomes a client navigation instead of a document load; the generated client entry then holds such a click from its first statement until the navigator takes it. `@hamur/adapter-react`, `@hamur/adapter-preact` and `@hamur/adapter-solid` export it. An adapter that sets `keepAliveOutlet` also exports `installKeepAlive(outlet)`: the module `keepAliveOutlet` names is handed to it, once per call, before the first tree that holds kept units reaches `hydrate`, `mount` or `update`. With `app.keepalive` on the module is in the generated client entry; otherwise it is loaded, with the keep-alive feature, when a page with `meta.keepalive` is first shown.

An adapter that sets `resumes: true` writes a document the browser resumes with no component code. In `hamur build` the client then loads none of the route's modules for a document the server rendered, other than a `ssr: "data-only"` page: `hydrate` gets `ctx.tree` as `{ components: [] }`, the route's `meta` (only the keys the payload can serialize), validated `params` and `search` come from the payload, and the first navigation loads the page's modules beside the target's before its leave step. When `app.history` is not `"hash"` and the app has no client plugin, no `server.clientReports`, no `experimental.webmcp` tool, no service worker and no server island, such a document, unless it is a data-only page or its async data redirected, has no entry script and no `modulepreload`, only an inline script that imports the client entry on the first hover, focus or plain click of a link the client would take, inside the root for an `appId` other than `"hamur"`; a click is decided after the app's own handlers, those on `window` included, and that click becomes the client's first navigation. When the client cannot start, a held click loads its document. The adapter's `clientEntry` imports nothing of its library statically. `hamur dev` ignores `resumes`.

@include samples/api/adapter-client.ts

### `setAdapterInstance`

Sets `app.adapter` to the library's app instance and calls the app hook `app:adapter(instance, app)` once per app context and instance: the first time for that context, and again when a new non-null instance comes, as for Vue's error page on the server. `null` counts once per context. Await it in `render`, `hydrate` and `mount` before the first render, after the instance exists: Vue passes the `App` from `createSSRApp` or `createApp` before `mount`, the other adapters pass `null`. Do not call it in `update`. A handler that throws rejects the promise, so the render fails: the server answers the error page, the client start rejects.

```ts
function setAdapterInstance(app: object | undefined, instance: unknown): Promise<void>
```

```ts
export async function hydrate(ctx: ClientContext): Promise<void> {
  const app = createSSRApp(Root)
  await setAdapterInstance(ctx.app, app)
  app.mount(ctx.root)
}
```

### `renderInPasses`, `RenderInPassesOptions`

The server render loop for a library whose renderer cannot wait for data. It calls `render(head, pass)`, and when that render started a pending entry that is not `lazy` (the composable called `markWaiting`), it drops the result (`drop`, if given), disposes the head entries that pass pushed, awaits `app.asyncData.settled()` and renders again, up to 8 passes. It returns the last render. Push into the `head` that `render` receives, not into `ctx.head`, so a dropped pass leaves no entries behind.

```ts
interface RenderInPassesOptions<T> {
  app: object
  head: Head
  render(head: Head, pass: number): T | Promise<T>
  drop?(result: T): void | Promise<void>
}

function renderInPasses<T>(options: RenderInPassesOptions<T>): Promise<T>
```

```ts
export const render = async (ctx: RenderContext) =>
  renderInPasses<RenderResult>({
    app: ctx.app,
    head: ctx.head as Head,
    render: (head) => ({ body: renderToString(buildElement({ ...ctx, head })) }),
  })
```

### `noteOutlet`

An adapter's unnamed `Outlet` calls it under `import.meta.dev` with the id of the entry it sits in (the route name, or `layout:<name>`), so that `hamur dev` can tell a parent route that rendered no `Outlet` while a child matched: the server logs `[hamur] Route "parent" rendered no Outlet; "parent-child" is not shown` once per pair. It does nothing in a production build.

```ts
function noteOutlet(entry: string | null | undefined): void
```

### `markWaiting`

Call it from `useAsyncData` and `useFetch` on the server, with `app.asyncData`, when the entry the component started is pending and not `lazy`. It marks the current render as waiting, so `renderInPasses` renders again after the store has settled.

```ts
function markWaiting(store: object): void
```

### `settledOf`, `Settled`

For an `Await` component and `useDeferred`. A deferred value (the promise of a lazy read) carries its outcome once it has settled, in the `status`, `value` and `reason` fields that React's `use()` reads. On the server they are set before a buffered render, and in the browser they are set when the payload or a resolve script settles the value. `settledOf` returns that outcome, or `undefined` while the value is pending, so a component can render a settled value in its first pass and the hydration render matches the server's.

```ts
type Settled<T = unknown> = { status: "fulfilled"; value: T } | { status: "rejected"; reason: unknown }

function settledOf<T>(promise: PromiseLike<T>): Settled<T> | undefined
```

### `appGlobal`

For a module's or adapter's `window` global: `__<appId><name>` (`appGlobal("_scripts")` is `__hamur_scripts` by default; `appId` defaults to the build's [`appId`](/configuration)), so two apps on one page never share one.

```ts
function appGlobal(name: string, appId?: string): string
```

### `startPublicPath`

For a library that writes the client build's URLs itself (Qwik's container `base`): the prefix the server writes for the build's files at start, from the manifest's `publicPath`. `HAMUR_APP_CDN_URL` in `env` replaces it when set (empty means no CDN, so `baseURL` and `buildAssetsDir`); else a CDN URL the build wrote stays, else it is `baseURL` and `buildAssetsDir`. Returns `undefined` when the manifest has no `publicPath` (the override is not read then) or when the prefix is the one the build wrote, and throws `HAMUR_APP_CDN_URL must be an absolute URL such as "https://cdn.example.com/" (got "cdn")` for a value that is not an absolute `http:` or `https:` URL without `?` or `#`.

```ts
function startPublicPath(
  manifest: { publicPath?: string },
  env: Record<string, string | undefined>,
  baseURL: string,
  buildAssetsDir: string,
): string | undefined
```

@include samples/qwik/container-base.ts

### `deferPartId`

For a library's `Defer` placeholder: the id of deferred part `id`, `<appId>-d<id>` (`hamur-d<id>` by default; `appId` defaults to the build's [`appId`](/configuration)), so two apps streaming on one page never share an id. The server's swap script and its in-place replacement look the part up by this id, so the placeholder `<hamur-defer id="…">` must carry it.

```ts
function deferPartId(id: number, appId?: string): string
```

### `isHeld`

For an `Await` component, while the build renders the shell of a `prerender: "shell"` route. The build holds each deferred value of the route's loads and each of its lazy reads: the value never settles during that render. `isHeld` returns `true` for a held value. An `Await` given a held value writes its fallback, which the library leaves for the client to render, and does not wait for the value; the render then ends without it. Each request fills the hole with its own value. An adapter whose `Await` does this sets `shells: true` on its definition. Without that flag, the build refuses a `prerender: "shell"` route.

```ts
function isHeld(value: unknown): boolean
```

### `lazyModule`

Create one reader per lazy component definition on the server. Call it when rendering that component. While the import is pending, the reader gives the current render's `wait` callback a promise and returns `undefined`. Render again once the promise settles. The reader returns the module or throws the import error on that pass. Concurrent renders share the import.

```ts
function lazyModule<T>(loader: () => Promise<T>): (wait: (loading: Promise<void>) => void) => T | undefined
```

### `HydrateOn`, `HydrateOnOptions`, `whenTriggered`, `replayInteraction`

For `defineLazyHydrationComponent`. `whenTriggered(el, on, options?)` resolves once when the trigger fires for the `<hamur-hydrate>` element `el`: `"load"` at once, `"idle"` on `requestIdleCallback` (with `timeout`, default 2000 ms) or after 200 ms where the browser has none, `"visible"` when an `IntersectionObserver` with `rootMargin` (default `"0px"`) sees any element child of the element (the children of a child with `display: contents` in its place), or, with none, the element itself, or, when it has `display: contents`, an empty absolutely positioned `span` it holds at its place until the trigger fires, `"interaction"` on the first of `events` (default `pointerenter`, `focusin`, `click`) inside the element, listened for in the window's capture phase so a UI library's root listener cannot stop them first (`pointerenter`, `pointerleave`, `mouseenter` and `mouseleave` on the element, since browsers do not send them to the window), `{ media }` when `matchMedia(media)` matches now or later, `{ time }` after that many milliseconds. `"never"` never resolves. The promise never rejects. Firing, or an abort of `signal`, removes every observer, listener and timer it set up; after an abort the promise stays pending, so an adapter passes the signal it aborts when the component unmounts. `"interaction"` fires at once when the visitor already tapped inside the element: the page's inline script [keeps such a tap](/recipes/hydration#taps-before-hydration), and the listeners stop nothing. `whenTriggered` marks the element, for a `{ media }` once the query matches, as a part that keeps its taps until `replayInteraction(el)`, which gives it, once and in order, what was kept, and keeps nothing for it from then on, so an adapter calls it after the subtree hydrated. An unknown trigger throws `TypeError: defineLazyHydrationComponent: unknown trigger "hover"; use load, idle, visible, interaction, never, { media } or { time }`, and a `{ time }` that is not a non-negative finite number throws `TypeError: defineLazyHydrationComponent: time must be a number of milliseconds (got -1)`.

```ts
type HydrateOn = "load" | "idle" | "visible" | "interaction" | { media: string } | { time: number } | "never"
interface HydrateOnOptions {
  rootMargin?: string
  timeout?: number
  events?: string[]
  signal?: AbortSignal
}

function whenTriggered(el: Element, on: HydrateOn, options?: HydrateOnOptions): Promise<void>
function replayInteraction(el: Element): void
```

### `failHydration`

If the lazy import fails, call `failHydration(el)` to release held events to the browser and the page's scripts.

```ts
function failHydration(el: Element): void
```

### `holdPendingParts`

For a library that hydrates a page around a part whose code still loads. Call it before the page hydrates. `pending()` lists where such parts start: an element, or the comment that opens the part's range (`$` to `/$`, `&` to `/&`, `[` to `]`). A [tap on such a part](/recipes/hydration#taps-before-hydration) is then kept after the page hydrated too, and given back once `pending()` no longer lists the part. It is called on each tap until it lists nothing. A start inside a `<hamur-hydrate>` part or an island is left out, since each says itself when it hydrated.

```ts
function holdPendingParts(pending: () => Node[]): void
```

### `HYDRATE_ELEMENT`, `hydrateOnAttribute`, `parseHydrateOn`, `hydrateWrapper`

The server markup of a lazily hydrated subtree: the element `HYDRATE_ELEMENT` (`"hamur-hydrate"`) with an `on` attribute. `hydrateOnAttribute(on)` gives that attribute's value (`load`, `idle`, `visible`, `interaction`, `never`, `media:<query>` or `time:<ms>`) and throws the `TypeError`s of `whenTriggered` for a value that is not a trigger, so an adapter calls it when the component is defined. `parseHydrateOn(attribute)` is its inverse. A library renderer escapes the value itself; `hydrateWrapper(on, html)` writes the whole element around a string of HTML with the value escaped, for an adapter that renders strings. The element carries no `style` attribute.

```ts
const HYDRATE_ELEMENT: "hamur-hydrate"

function hydrateOnAttribute(on: HydrateOn): string
function parseHydrateOn(attribute: string): HydrateOn
function hydrateWrapper(on: HydrateOn, html: string): string
```

### `ISLAND_ELEMENT`, `SLOT_ELEMENT`, `renderIsland`, `IslandRender`, `IslandSlot`, `IslandOn`, `IslandPersist`, `HamurIslandDirectives`, `ComponentRenderContext`, `IslandContext`, `AdapterIslandEntry`

For an adapter's `Island` component on an island page (`meta.hydrate: "islands"`, `islands`). On the server, `renderIsland(app, id, component, props?, on?, slot?, persist?)` takes the app context, the library's SSR-stable id of the `Island`, the default export of an `app/islands/` file, its props and its island directive `on`: `"load"` (the default), `"idle"`, `"visible"`, `"interaction"`, `{ media }`, `{ time }` or `"only"`. It returns `uid` (`i0`, `i1`… in render order, the same for the same `id`), the `attributes` of the `ISLAND_ELEMENT` (`"<appId>-island"`, `"hamur-island"` by default): `uid`, `component` (the chunk specifier `#hamur-chunk/islands/<name>`), `library`, `on` (`media:<query>` and `time:<ms>` for the object forms), `props` (the serializer's text) and `ssr` (`""`), and `html`, a promise of the island's HTML, rendered as its own root by the server entry's `renderComponent` with `idPrefix` set to `uid` and the props the browser parses. The adapter writes the element with those attributes around `html`, unescaped; the values are escaped by the library renderer. With `on: "only"` nothing is rendered: `html` is absent, `attributes` has no `ssr`, and the adapter writes its `fallback` inside the element instead. `slot` is the `Island`'s children as an `IslandSlot`: a component of the library that renders them and its props. It is rendered first, by `renderComponent` with `idPrefix` `s<uid>` (so none of its ids start with the island's), and the island renders with its HTML as `ctx.slots.default`; `attributes` then holds `slot-uid` (`s<uid>`), and the adapter gives the island a `SLOT_ELEMENT` (`"hamur-slot"`) with `uid="s<uid>"` holding that HTML where the island renders its children. A `slot` with `on: "only"` throws `TypeError: Island Counter has children and on="only"; children need the island's server HTML, so give it another directive`. `on` may also name a directive a module added with `addIslandDirective` (`hamur/kit`), as a string (`"hover"`) or as the one key of an object (`{ hover: options }`), written `on="hover"` or `on="hover:<the serializer's text of options>"`; `IslandOn` is the type of `on`, the built-in values and the keys of `HamurIslandDirectives`, which typegen fills from the modules' directives. `persist` is an `IslandPersist`, `{ persist?, persistProps? }`: `persist` writes `persist="<id>"` and `persistProps: true` adds `persist-props=""`, for a swap that keeps the island (`only` islands included); a second island of the page with one id throws `Island persist id "player" is used twice`, a `persist` that is not a non-empty string `TypeError: Island Counter: persist must be a non-empty string (got 3)`, `persistProps` without `persist` `TypeError: Island Counter: persist must be a non-empty string (persistProps needs it)`, and options of a module's directive that do not serialize `TypeError: Island on.hover options of Counter cannot be serialized`. It throws `Island Counter on a fully hydrated page: use defineLazyHydrationComponent for a component that hydrates later, or set meta.hydrate: "islands"` outside an island page, `Island component of app/pages/post.tsx is not in app/islands/; move it there` for any other component, `TypeError: Island prop "onClick" of Counter cannot be serialized`, the directive `TypeError`s (`Island Counter has on="never"; use load, idle, visible, interaction, only, { media } or { time }`, `Island Counter has on="hover"; use load, idle, visible, interaction, only, { media } or { time }` for an unknown name as a string or as the one key of an object, `Island Counter: time must be a number of milliseconds (got -1)`, `Island Counter: media must be a media query string (got 3)`, and for any other value `Island Counter has on=5; use load, idle, visible, interaction, only, { media } or { time }`), and, for a value passed to `taint`, the payload's 500 (`props.user must not reach the client`); in dev, props holding a private runtime config value warn as the payload does. In the browser an `Island` runs only inside an island that hydrates: it writes the element with no attributes and keeps its server HTML (react `suppressHydrationWarning`, preact an empty `dangerouslySetInnerHTML`, vue a bare element, svelte `{@html}` that adopts the server nodes, solid an element with no children), and the inner element hydrates on its own. An adapter whose renderer is synchronous (preact, svelte, solid, html) drops a pass whose islands are still rendering and renders again once they settle, so each island's `html` is written in place.

In the browser the islands runtime defines the element. A `load` island imports its `component` at once and calls the `islandEntry` module's `hydrateIsland(el, component, props, ctx)`; an `only` island imports it at once and calls `mountIsland`, which replaces the fallback; any other island first imports its directive's own module (`#hamur-chunk/island-directives/<name>`), which imports the `component` and calls `hydrateIsland` once its trigger fires (an `interaction` island then replays the first click inside it). The `islandEntry` module of each library, the app's own included, is a chunk of its own (`#hamur-chunk/island-libraries/<library>`) that the runtime imports with the first island of that library. The document preloads the chunks of `load` and `only` islands, their libraries' island entries, the chunk of the app context they share and the directive modules the page uses; the chunk of an island under a directive, and of the app context when no island starts at load, is requested only when the directive fires. `ctx` is an `IslandContext`: one app context for the page, made from its payload's state and config (for a library whose adapter sets `islandApp: false`, on an island page and on a fully hydrated page alike, `app` is a getter that throws `IslandContext.app is not given to html islands: @hamur/adapter-html sets islandApp: false`, and the app context is made only when an island of a library that reads it starts, a plugin runs, a server island loads or an island fails), the frozen route the server rendered the islands with too (`name`, `path`, `fullPath`, `params`, `query` and `search` of the page; `hash` is `""`, `meta` is `{}` and `matched` is `[]`), `baseURL`, `idPrefix` (the `uid`) and `slots`, whose `default` is the HTML of the island's own `hamur-slot` as the server wrote it, read from the DOM as the element connects, before any island hydrates: only on an element with `slot-uid`, from the one slot whose `uid` it names and whose nearest island is this one (`""` when the island's own markup holds a second such slot, never a slot of an island the server gave no children). An island element that leaves the document, as one inside children shown again, has its root unmounted; one moved back within the task keeps it. In the browser the adapter's slot element keeps the server's nodes while hydrating (react `suppressHydrationWarning` and an empty `dangerouslySetInnerHTML` made with `emptyServerHTML`, preact the same, vue a bare element, svelte a raw snippet that adopts the element, solid an element with no children), and a slot element the library creates anew gets `slots.default` through `setServerHTML`. `mountIsland` renders into an empty element and `unmountIsland` removes the root. `updateIsland` is optional: a swap (`data-hamur-swap`) calls it for an island it keeps by `persist` whose `props` changed and that has no `persist-props`; it renders the live root with the new props and keeps its state (the route, slots and app context stay those the island started with). An entry without it keeps the old props.

```ts
const ISLAND_ELEMENT: string
const SLOT_ELEMENT: "hamur-slot"

function renderIsland(
  app: AppContext,
  id: string,
  component: unknown,
  props?: Record<string, unknown>,
  on?: IslandOn,
  slot?: IslandSlot,
  persist?: IslandPersist,
): IslandRender

type IslandOn =
  Exclude<HydrateOn, "never"> | "only" | /* each key K of HamurIslandDirectives */ K | { [K]: HamurIslandDirectives[K] }

interface HamurIslandDirectives {}

interface IslandPersist {
  persist?: string
  persistProps?: boolean
}

interface IslandRender {
  uid: string
  attributes: Record<string, string>
  html?: Promise<string>
}

interface IslandSlot {
  component: unknown
  props?: Record<string, unknown>
}

interface ComponentRenderContext {
  app: AppContext
  url: URL
  route: ResolvedRoute
  baseURL: string
  href?(path: string): string
  idPrefix: string
  nonce?: string
  slots?: { default?: string }
}

interface IslandContext {
  app: AppContext
  route: ResolvedRoute
  baseURL: string
  href?(path: string): string
  idPrefix: string
  slots: { default?: string }
  navigator?: { navigate(to: string | RouteLocation, options?: { replace?: boolean }): Promise<void> }
}

interface AdapterIslandEntry {
  hydrateIsland(
    el: Element,
    component: unknown,
    props: Record<string, unknown>,
    ctx: IslandContext,
  ): void | Promise<void>
  mountIsland(el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext): void | Promise<void>
  unmountIsland(el: Element): void
  updateIsland?(el: Element, props: Record<string, unknown>): void | Promise<void>
}
```

`hydrateIsland` and `mountIsland` return a promise when the library puts the island's listeners on the elements later than the call: once it resolves, the runtime gives the island the [taps made before](/recipes/hydration#taps-before-hydration).

`AdapterServerEntry.renderComponent(component, props, ctx: ComponentRenderContext)` renders one component as a root of its own, read to the end, to `{ html, head? }`; `head` is added to the document head. Every adapter exports it with its `islandEntry`; html renders a function that returns a string or an object with a `render` function, which is what `defineIsland` returns.

`ctx.href(path)` of both contexts is the URL to write for an app path: under `app.baseURL`, with `output` of `app/reroute.ts` and `app.trailingSlash` applied, as `RenderContext.href` gives it for the page. It is absent for a component rendered outside a page, such as a mail template, and in the browser for an adapter with `islandApp: false`; an adapter then uses `withBase(path, ctx.baseURL)`.

`IslandContext.navigator` is the page's navigation, given to the islands of a fully hydrated page and absent on an island page. An island entry passes it to [`createRouterApi`](#createrouterapi-routersource) as `navigator`, so `navigate`, `push` and `replace` of the island's router navigate on the client: `to` is the target with `app.baseURL` in front, and `options.replace` replaces the history entry. It has no other member, so the rest of the router does what it does on an island page. The field is optional, and an adapter that does not read it keeps working.

### `islandReference`, `isIslandReference`, `islandReferenceKey`, `islandAttributes`, `connectIslands`, `IslandComponent`, `IslandLibraryName`

For an adapter's `Island` given an island of another library (`experimental.islandLibraries`) on any page. In the browser an import of `app/islands/<library>/<path>` from outside its folder is `.hamur/islands/<library>/<path>.ts`, whose default export is `islandReference(key, library)`: a frozen `IslandComponent<L>` naming the chunk key `islands/<library>/<path>` and the `IslandLibraryName` (`"react"`, `"preact"`, `"vue"`, `"svelte"`, `"solid"`, `"angular"` or `"html"`). `isIslandReference(component)` tells it from a component, `islandReferenceKey(component)` gives its key, which keys the element so another island remounts it. `islandAttributes(component, props?, on?, persist?)` is the attributes the browser writes on the `ISLAND_ELEMENT`, equal to the server's `renderIsland` attributes but `uid`, `ssr` and `slot-uid`, so the page's hydration keeps the server's element and a later render with new `props` changes its `props` attribute, which the island takes through `updateIsland` or by mounting again; on the server it takes the marked island too. `connectIslands(app)` loads the `islands-runtime` chunk once per app and defines the element with `app` as every such island's app; the client entry calls it when the document holds an island, and each `Island` when it first mounts. Its `app` may be a function that returns a promise of the app: the script of a resumed page whose client waits for an event gives one that starts the client, called when the first island hydrates. On the server, `renderIsland` renders such an island with its library's adapter on a fully hydrated page, and throws `Island Counter on a fully hydrated page: …` only for an island of the page's own library.

```ts
function islandReference<L extends IslandLibraryName>(key: string, library: L): IslandComponent<L>
function isIslandReference(component: unknown): component is IslandComponent
function islandReferenceKey(component: IslandComponent): string
function islandAttributes(
  component: IslandComponent,
  props?: Record<string, unknown>,
  on?: IslandOn,
  persist?: IslandPersist,
): Record<string, string>
function connectIslands(app: AppContext | (() => Promise<AppContext>)): void
```

### `referenceOnly`

The default export of an island's reference module in the server bundle, which `hamur build` writes as `.hamur/islands/<name with / as __>-reference.js` for an island whose every use it read is `on="only"` ([What the server holds for an `on="only"` island](/islands-and-streaming)): `markIsland(referenceOnly(key), key, library)`, with no `library` for an island of the app's own library. It is a function with no code, which `markIsland` marks with the island's key and library. `renderIsland` renders it with `on="only"` as it renders the island's module, without calling the library's render; with another trigger it throws `Island vue/Chart has no code in the server bundle, because every use of it the build read has on="only"; it was rendered with on="visible". Render it with on="only", or import it in the file that renders it with another directive`, and a library that calls it as a component gets the same error with `as a component` in place of `with on="visible"`.

```ts
function referenceOnly(key: string): () => never
```

### `SERVER_ISLAND_ELEMENT`, `renderServerIsland`, `serverIslandProps`, `ServerIslandRender`

For an adapter's `ServerIsland` component (`islands`): a component of `app/server-islands/` that renders only on the server, in its own request after the page arrived. On the server, `renderServerIsland(app, id, name, props?)` takes the app context, the library's SSR-stable id of the `ServerIsland`, the island's name (the component name of its path: `app/server-islands/user/Menu.tsx` is `UserMenu`) and its props. It returns `uid` (`s0`, `s1`… in render order, the same for the same `id`) and `attributes`, a promise of the attributes of the `SERVER_ISLAND_ELEMENT` (`"hamur-server-island"`): `name`, `uid` and, when there are props, `p`, the props text sealed with the app key (`HAMUR_KEY`) for this island and this build. The adapter writes the element with those attributes around its `fallback`, rendered by the library. It throws `Unknown server island Cart` for a name the build has not, and `TypeError: Prop "onClick" of server island Cart cannot be serialized` for a prop the endpoint could not read (the same reader as `serverComponentProps`); without `HAMUR_KEY` in a build, the seal rejects `attributes` with the app key's error. An adapter whose renderer is synchronous waits for `attributes` as it waits for an island's `html`.

In the browser the core defines the element: once the page hydrated and the document's `DOMContentLoaded` fired, each element requests `GET <baseURL>_hamur/islands/<Name>?p=<p>` (a `POST` of `{ p }` as JSON when the URL passes 2048 bytes) and replaces its children with the answer's HTML through the core's Trusted Types policy; the answer's head stays while the element is in the document, and a failed request keeps the fallback and is logged. The library must not render or hydrate the element's children: render them once and leave them (react and preact `dangerouslySetInnerHTML`, vue a static vnode, svelte `{@html}`, solid `innerHTML`). An element a client render writes carries `props`, the text `serverIslandProps(name, props)` gives, in place of `p`; the endpoint takes it only when the island exports `propsSchema`. A changed `name`, `p` or `props` requests again.

```ts
const SERVER_ISLAND_ELEMENT: "hamur-server-island"

function renderServerIsland(
  app: AppContext,
  id: string,
  name: string,
  props?: Record<string, unknown>,
): ServerIslandRender

function serverIslandProps(name: string, props: Record<string, unknown>): string

interface ServerIslandRender {
  uid: string
  attributes: Promise<Record<string, string>>
}
```

### `mergeMappings`, `MapPiece`

Import from `hamur/adapter/dev`. For a build plugin that joins several compiled parts into one module for Bun, such as a script and a template. It merges the source maps of the parts into one `mappings` string over a single source file, for the inline map the plugin ends its `contents` with (`//# sourceMappingURL=data:application/json;base64,…`). In dev, the error overlay maps a position through that inline map to the original file, line and code frame; a production build follows it when it writes maps, so name the one source from the folder of the file (`["page.vue"]`). Each piece is a part's `map` (only its `mappings` is read) with the zero-based `line` of the module where the part starts and, when the part is cut out of the original file, the zero-based `sourceLine` and `sourceColumn` where it starts there.

```ts
interface MapPiece {
  map: { mappings: string }
  line: number
  sourceLine?: number
  sourceColumn?: number
}

function mergeMappings(pieces: MapPiece[]): string
```

### `hamur/adapter/build`, `dropDevOnly`

Import from `hamur/adapter/build`, a separate entry so that the dev client, which loads `hamur/adapter/dev`, does not carry the source scanner. For a build plugin: removes what `DevOnly` of an adapter would render only under `import.meta.dev`, in a module that imports `DevOnly` from `adapter`. `"markup"` empties the children of each `<DevOnly …>…</DevOnly>` element (react, preact, solid), keeping its props and line breaks; `"call"` turns the first argument of `DevOnly(fn, …)` into `undefined` (html). Imports that only the removed code used go with it. It returns `source` itself when nothing changes.

```ts
function dropDevOnly(source: string, adapter: string, syntax: "markup" | "call"): string
```

### `onlyIslandUses`, `IslandUsesOptions`, `IslandUses`, `KeptUse`

From `hamur/adapter/build`, for an adapter's `islandUses`. The server build calls `islandUses(source, file, bindings)` of the adapter of each file's library, before the file is compiled, with the names under which the file holds islands: a default import of an island outside the file's own library folder, and a `const`, not exported, bound to an `import.meta.glob(…)` whose matches are all islands. It returns `{ only, kept }`: `only` holds those of `bindings` that the file uses only as the `component` of an `Island` with the literal `on="only"` and no children, and the build gives each of them the island's reference module ([`referenceOnly`](#referenceonly)) in place of its code. `kept` holds a `KeptUse` for each occurrence that keeps one of the others, with its offset in `source` and its `kind`: `renders` for an `Island` the server renders (another literal `on`, or children), `on` for an `on` it cannot read (with that text as `on`), `spread` for a spread or an attribute it cannot read, `value` for any other occurrence, `unused` for a binding with none. `hamur build --debug` prints a line for each island kept for an `on`, `spread`, `value` or `unused` use, and none for an island the server renders. A bare `ReadonlySet<string>` of the only bindings is read as `only` with no reasons. It reads text and runs no code. Without it, every island a file of the library imports keeps its code.

`onlyIslandUses(source, { adapter, syntax, bindings })` is that reading for the `Island` imported from `adapter` (`@hamur/adapter-react`). `"markup"` reads each `<Island … />` element (react, preact, solid): its `component={…}` expression holds the name, `on` is `"only"`, `{"only"}` or `{'only'}`, and it has no spread and no children. `"call"` reads each `island(X, props, options)` call (html), whose `options` is an object literal with `on: "only"` and no spread. Every other occurrence of a name keeps it out, in a comment or a string too: another `on`, one it cannot read (`on={mode}`), the name in an array, an argument or an `export`. The import statements and the `const` of a glob do not count.

The Vue and Svelte adapters set `islandUses` with their own readers, since a template is not JSX. The Vue adapter reads the template of a single-file component with `@vue/compiler-sfc`: `<Island :component="X" on="only" />`, with `X` imported in `<script setup>` or `<script>`, where `on` is `on="only"` or `:on="'only'"` and the only child allowed is the `fallback` slot. The Svelte adapter reads the markup `svelte/compiler` parses: `<Island component={X} on="only" />`, where `on` is `on="only"`, `on={"only"}` or `on={'only'}` and the only child allowed is the `fallback` snippet. In both, a `v-bind` object or a `{...props}` spread, an `on` that is not a literal, children, a tag that is the island itself, and the name anywhere else in the file where it is code (a script, an expression, a directive, a tag) keep the island; the markup's text and a static attribute's value are not uses. A template or markup that does not parse keeps every island.

The Angular adapter reads the TypeScript of the file and the template with `@angular/compiler`, without compiling. An Angular page gives the island to its template through a class field, so a binding `X` is only when its one occurrence outside its import is the initializer of a field of a `@Component` class that lists `Island` in its `imports` (`readonly x = X`, any modifier but `static`, no decorator) and every use of `x` in that component's template, inline or `templateUrl`, is `[component]="x"` of a `hamur-island` with `on="only"` (`[on]="'only'"` too) and no children. `this.x` anywhere in the class, a use of `x` anywhere else in the template, and a template that is not a string literal or a `templateUrl` that holds a file keep the island. The template's text and a static attribute's value are not uses. The build gives the Angular program's output the same specifiers it gave the source.

```ts
interface IslandUsesOptions {
  adapter: string
  syntax: "markup" | "call"
  bindings: readonly string[]
}

interface KeptUse {
  binding: string
  offset: number
  kind: "renders" | "on" | "spread" | "value" | "unused"
  on?: string
}

interface IslandUses {
  only: ReadonlySet<string>
  kept: readonly KeptUse[]
}

function onlyIslandUses(source: string, options: IslandUsesOptions): IslandUses
```

```ts
import { defineAdapter } from "hamur/adapter"
import { onlyIslandUses } from "hamur/adapter/build"

export default defineAdapter({
  // …
  islandUses: (source, _file, bindings) =>
    onlyIslandUses(source, { adapter: "@hamur/adapter-react", syntax: "markup", bindings }),
})
```

### `sourcePackages`, `SourcePackages`

From `hamur/adapter/build`. The packages an app and its layers link from a workspace as source, for a compiler that must take them as the app's own files (the Angular adapter compiles their decorated files ahead of time). `packages` are the real folders of the packages that a `node_modules` folder above `rootDir` or one of `dirs` links from outside any `node_modules` and whose `dependencies` or `peerDependencies` name `dependency`; `root` is the nearest real folder holding `rootDir`, `dirs` and `packages`. The Angular adapter's build and the `ngc` projects that `hamur typegen` writes take `root` as `rootDir`, and add it to `rootDirs`, when it is not the app's folder.

```ts
interface SourcePackages {
  packages: string[]
  root: string
}

function sourcePackages(rootDir: string, dirs: readonly string[], dependency: string): SourcePackages
```

### `ResolvedRoute`

A matched route: `name`, `path`, `fullPath`, `params`, `query`, `search` (the query after the chain's `search` schemas, equal to `query` when no page exports one), `hash`, `meta` (a `PageMeta`) and `matched`, a `RouteMatch` per page from the outermost to the current one.

### `RouteMatch`

One entry of `route.matched`: the page's route `name`, its `path` pattern (`"/blog/:slug"`) and its own `meta` export, not merged with its parents' (`{}` when it exports none). The server and the browser build the same entries, and an entry stays the same object between navigations. The page file that `pages:extend` sees never reaches it.

```ts
interface RouteMatch {
  name: string
  path: string
  meta: PageMeta
}
```

### `PageMeta`

The type of the `meta` export of a page. `layout` picks a layout or turns layouts off with `false`, `middleware` is an imported or inline `Middleware` or an array of them, and `ssr: false` renders the page in the browser only, and `scripts: false` makes a page script-free (no script of Hamur's in its document, so its links are full loads). `key` is a string or a function of the route that returns one: the page mounts again, with its state reset, when it changes. `instant: true` says a navigation to the page should not wait: in `hamur dev` one that waits more than 200 ms with no pending component and no prefetched data logs a warning (`devServer.slowWarning` is its sibling for slow calls). Other keys are yours. `hamur/app` exports the same type, which is where an app imports it from.

@include samples/api/adapter-page-meta.ts

## `hamur/adapter/internal`

Internal: an app never imports it, and any release may change it. Hamur's own adapters use it to share compiler workers during a production build and the server builds of `hamur dev`.

## App primitives for adapters

The stores and helpers that an adapter, the client entry and tests build an app with. App code does not call them, so they are not in `hamur/app`.

### `isPreviewMode`

Whether preview mode (`usePreviewMode` in `hamur/app`) is enabled for an app context, read without writing state. An app context without `state`, or one where nothing enabled preview mode, gives `false`. Each adapter's default `getCachedData` calls it, so an adapter's own default should too.

```ts
function isPreviewMode(app: Pick<AppContext, "state"> | undefined): boolean
```

### `previewDraft`

Whether the server answered the first page as a draft request (the payload's `draft`), which is the one case where preview mode comes from the server. `?preview=true` on the first URL enables preview mode in the browser alone, so `isPreviewMode` is `true` there while `previewDraft` is `false`. Output that must be the same on the server and in the browser, such as markup that only a draft request writes, reads `previewDraft`. It reads without writing.

```ts
function previewDraft(app: AppContext): boolean
```

### `DraftPage`

What the browser runtime leaves at `globalThis[Symbol.for("hamur.draftPage")]` when the server answered the first page as a draft request, for a script that is not part of the app's bundle, such as the [live preview](/api-reference/cms#live-preview) of `@hamur/cms`. With it the script shows other data on the page without asking the server: `app.asyncData.setData(key, data)` for what `useAsyncData` read, `show(data)` for what a read gave. `show` changes what is painted and no cached value, so the next read of the same handler and input brings the server's value back. A page a visitor gets has no such global, and neither has one without an app in the browser (`app.scripts: false`, a page of islands).

```ts
interface DraftPage {
  app: AppContext
  data(): Record<string, Record<string, unknown>> // the values of the reads on screen, by route name, slot page or "layout:<name>", then by read; a lazy read's is a promise
  show(data: Record<string, Record<string, unknown>>): Promise<void> // paints the page again with these in place of its own: no request, no history entry; settles once painted
}
```

### `createAppContext`, `CreateAppContextOptions`

Makes the app context (`AppContext` of `hamur/app`): one per request on the server, one per page load in the browser.

```ts
function createAppContext(options: CreateAppContextOptions): AppContext
interface CreateAppContextOptions {
  state: State
  asyncData?: AsyncData
  config: AppConfigs
  head: Head
  cookies?: CookieJar
  fetch?: $Fetch
}
```

@include samples/api/app-context.ts

### `headOf`, `asyncDataOf`, `wholeApp`

An island page makes `app.head` and `app.asyncData` only when a module that reads them is on the page, so an adapter's hook reads each through the function that brings it. `headOf(app)` is `app.head` and `asyncDataOf(app)` is `app.asyncData`, each for a module that reads no other part. `wholeApp(app)` returns `app` itself with every part there, for a hook that hands the app to the user's code, as `useApp()` does; `null` and `undefined` are returned as they are. On a fully hydrated page and on the server every part is always there. A read of a part no module brought throws. So a third-party adapter that reads `app.head` or `app.asyncData` of an island's context directly calls these functions instead, and gives a user's callback `wholeApp(app)`.

```ts
function headOf(app: AppContext): Head
function asyncDataOf(app: AppContext): AsyncData
function wholeApp<T extends AppContext | null | undefined>(app: T): T
```

### `runtimeConfigOf`

What `useRuntimeConfig()` of every adapter returns (`ClientRuntimeConfig` of `hamur/app`). It builds the object once per app context and returns that object on every call.

```ts
function runtimeConfigOf(app: AppContext): ClientRuntimeConfig
```

### `siteConfigOf`

What `useSiteConfig()` of every adapter returns (`SiteConfig` of `hamur/app`). It builds the object once per app context.

```ts
function siteConfigOf(app: AppContext): SiteConfig
```

### `publicError`

The error a server-side `ErrorBoundary` may show and record for the client. On the server it is `app.maskError(error)`: a `HamurError` stays as it is, any other error is logged and becomes 500 `Internal Server Error` (or the foreign status and its status text) outside dev. In the browser, where the app context has no `maskError`, it returns the error unchanged.

```ts
function publicError(app: AppContext, error: unknown): unknown
```

### `reportClientError`

A browser error that reached the adapter's root error hook. It always calls the `app:error` hook. With `render: true` (the library cannot show the tree past the error) it shows the error page; with `render: false` it shows it only for a `HamurError` with `fatal: true`, otherwise the page stays. `source` is what `app:error` gets: `"render"` when `render` is true, else `"hook"`.

```ts
function reportClientError(
  app: object,
  error: unknown,
  options: {
    render: boolean
    source?: "render" | "navigation" | "plugin" | "hook" | "chunk" | "window" | "rejection" | "island"
  },
): void
```

An island's root reports with `reportIslandError` instead.

### `reportIslandError`, `IslandPhase`

A browser error of one island, which never shows the error page for a failure of the island alone ([When an island fails](/islands-and-streaming#when-an-island-fails)). An adapter's island root error hook calls it with the island's element (the `el` its `hydrateIsland` or `mountIsland` got); the islands runtime calls it for a throw or rejection of `hydrateIsland`, `mountIsland` or `updateIsland`, a chunk that fails to load and a directive that throws. It calls the `app:error` hook with `{ source: "island", island }`, `island` being what follows `islands/` in the element's `component` attribute (`Counter`, `vue/Chart`), and shows the error page only for a `HamurError` with `fatal: true`. With `render: true` (the island cannot show its tree) it also logs `new Error("Island <name> failed to <phase>", { cause: error })` with `reportError`, unmounts the island in a microtask and puts back the nodes its element held before the runtime's first call on it, or just before its last `updateIsland`; the element is not updated or started again. `IslandPhase` is the runtime's last call on the element. With `render: false` (an error the library recovered from) it only calls `app:error`. An error `app:error` already got, and any error of an island that already failed, is not reported again.

```ts
type IslandPhase = "hydrate" | "mount" | "update"
function reportIslandError(app: object, el: Element, error: unknown, options: { render: boolean }): void
```

### `createState`

Makes the keyed store `State` of `hamur/app`, optionally restored from the server's dump.

```ts
function createState(initial?: Record<string, unknown>): State
```

@include samples/api/app-state.ts

### `createAsyncData`, `CreateAsyncDataOptions`

Makes the keyed store behind `useAsyncData` and `useFetch` (`AsyncData` of `hamur/app`). `CreateAsyncDataOptions` is `{ ssr?: boolean; initial?; prerendered?: boolean; mask?; redirect? }`: `ssr` makes `server: false` skip the handler and turns off the purge, `initial` restores a server render's entries, `prerendered` says that the build rendered them, so `renewPrimed()` runs them too, `mask` turns the error of a failed run into the one the entry holds (the server passes its error masking), and `redirect` checks a thrown redirect before the entry holds it (the server passes its target checks; a throw there is the run's error).

```ts
function createAsyncData(options?: CreateAsyncDataOptions): AsyncData
```

@include samples/api/app-async-data.ts

### `asyncDataKey`, `isHandlerReference`, `HandlerReference`

The key of `useAsyncData(fn, input)`: `$fn:<handler id>:<functionInputHash(input)>`, the same hash that names the prerendered file of that input. An input the serializer refuses throws its `TypeError` at the call. `isHandlerReference(value)` is `true` for a client stub and for the handler on the server, so a handler and a getter key are told apart without reading `length`. Neither is for app code: a user names an entry with `(fn, input)`.

```ts
function asyncDataKey(fn: HandlerReference, input?: unknown): string
function isHandlerReference(value: unknown): boolean
```

### `requireApp`

`requireApp(name, text)` is what an adapter's hook or component calls where its context lookup found no app: it throws a `DiagnosticError` with the adapter's own text constant (`HAMUR_E4001`, imported from the adapter's own `./diagnostics/HAMUR_E4001.ts`), its `{name}` filled in as `<name>()`, such as `useRoute() must be used inside a Hamur app`.

```ts
function requireApp(
  name: string,
  text: { readonly code: `HAMUR_${"E" | "W"}${string}`; readonly message: string },
): never
```

```ts
const app = useContext(AppContext)
if (!app) requireApp("useApp", HAMUR_E4001)
```

### `valueOf`, `requestOf`, `signalOf`, `callHandler`, `fetchSlots`, `handlerSlots`

The pieces every adapter's `useFetch` and `useAsyncData` are made of. `valueOf(value)` calls a getter and returns anything else. `requestOf(request)` reads a `FetchRequest`, whose `query` and `body` may be getters, into `FetchOptions`. `signalOf(own, run)` combines the caller's `signal` with the run's. `callHandler(app, fn, input)` is the `AsyncDataHandler` of `useAsyncData(fn, input)`: in process with the request's event on the server, through the stub in the browser. `fetchSlots(url, options, fetcher?, fixedKey?)` and `handlerSlots(app, fn, input)` return `{ keyOf, handlerFor }` for a getter key: `keyOf()` reads the key as the input stands now, and `handlerFor(key)` is the handler of the url and request, or the input, that key was made from.

```ts
function valueOf<T>(value: T | (() => T)): T
function requestOf(request: FetchRequest): FetchOptions
function signalOf(own: AbortSignal | undefined, run: AbortSignal): AbortSignal
function callHandler<R>(app: AppContext, fn: HandlerReference, input: unknown): AsyncDataHandler<R>
function fetchSlots<R>(
  url: string | (() => string),
  options: FetchRequest,
  fetcher?: $Fetch,
  fixedKey?: string,
): { keyOf: () => string; handlerFor: (key: string) => AsyncDataHandler<R> }
function handlerSlots<R>(
  app: AppContext,
  fn: HandlerReference,
  input: unknown,
): { keyOf: () => string; handlerFor: (key: string) => AsyncDataHandler<R> }
```

### `asyncDataSlot`

For a component with one active key, pass a factory for `fetchSlots` or `handlerSlots`. Each call to `keyOf()` captures the current request. Call `handlerFor()` after reading the key to get that request's handler. A subsequent key replaces the handler while any run already in progress keeps its own inputs.

```ts
function asyncDataSlot<R>(make: () => { keyOf: () => string; handlerFor: (key: string) => AsyncDataHandler<R> }): {
  keyOf: () => string
  handlerFor: () => AsyncDataHandler<R>
}
```

### `asyncDataWatch`

Create one comparator per component read. Call it with the key, watched values and whether the initial fetch for that key started a read. It requests a watch refresh only when the values change and the new key has yet to start its own read. A watch change with the same key still refreshes.

```ts
function asyncDataWatch(): (key: string, values: readonly unknown[], started: boolean) => boolean
```

### `defaultGetCachedData`, `askCached`, `refreshCached`, `keepCached`

The `getCachedData` rules of `useFetch` and `useAsyncData`. `defaultGetCachedData(key, app, context)` is the restored payload entry's data while the app hydrates. For the cause `initial` in an app with [reads](/api-reference/app#reads) it is otherwise a mark that, given as `cached`, makes `asyncData.fetch` take the value a read on screen has for the key and run the handler without one. Else it is `undefined`. `askCached(app, key, getCachedData, cause)` is what `getCachedData` has for the key; its `app` has no `head` by type, and under `hamur dev` a read of it throws. `refreshCached(app, key, handler, options, getCachedData, cause)` serves `refresh()`, `execute()` and a `watch` change: it asks `getCachedData` with the cause and runs `handler` only when that has nothing. `keepCached(app, key, getCachedData)` keeps the entry of a caller that reads it back through its own `getCachedData` from being purged, and from taking the value of a read.

```ts
function defaultGetCachedData<T>(
  key: string,
  app: Omit<AppContext, "head">,
  context?: { cause: GetCachedDataCause },
): T | undefined
function askCached<T>(
  app: AppContext,
  key: string,
  getCachedData: GetCachedData<T>,
  cause: GetCachedDataCause,
): T | undefined
function refreshCached<T, R>(
  app: AppContext,
  key: string,
  handler: AsyncDataHandler<R>,
  options: AsyncDataOptions<T, R>,
  getCachedData: GetCachedData<T>,
  cause: GetCachedDataCause,
): Promise<void>
function keepCached<T>(app: AppContext, key: string, getCachedData: GetCachedData<T>): void
```

### `Activation`, `activation`, `detach`, `setHidden`, `shown`, `later`

The shown state of keep-alive wrappers and the `onPageActivated` and `onPageDeactivated` functions under them. `activation(parent, hidden)` makes the state of one wrapper below `parent` and `detach(own)` removes it. `setHidden(own, hidden)` changes it and fires the `on` or `off` functions of every page whose visibility changed. `shown(own)` is `true` when no wrapper above a page is hidden. `later(isShown, fn)` runs `fn` once the commit is done; within one commit every deactivation runs before any activation.

```ts
interface Activation {
  hidden: boolean
  readonly parent: Activation | undefined
  readonly children: Set<Activation>
  readonly on: Set<() => void>
  readonly off: Set<() => void>
}
function activation(parent: Activation | undefined, hidden: boolean): Activation
function detach(own: Activation): void
function setHidden(own: Activation, hidden: boolean): void
function shown(own: Activation | undefined): boolean
function later(isShown: boolean, fn: () => void): void
```

### `clientFallbackIds`

On the client, the ids of the `ClientFallback` boundaries whose children the server could not render (`payload.clientFallback`); the adapter's `ClientFallback` renders them fresh once and removes its id.

```ts
const clientFallbackIds: Set<string>
```

### `stateArguments`, `asyncDataArguments`

Read and check the arguments of `useState` and of `useAsyncData` / `useLazyAsyncData`. Every adapter calls them first and passes its own `(...args)` through, so the forms are not read again in an adapter. `stateArguments` takes `(key, init?)` or `(stateKey)` and throws `useState() needs a key: useState("name", init) or useState(defineState("name", init))` for anything else. `asyncDataArguments(name, args, isKey?)` returns `[first, second, options]` as `(key | getter, handler, options)` or `(handler, input, options)`, and throws `<name>() needs a key when its first argument is not a handler: <name>("name", fn)` when the first argument is neither a handler (`isHandlerReference`), a string, a getter followed by a function, nor a key `isKey` names (`@hamur/adapter-vue` passes `isRef`).

```ts
function stateArguments(args: readonly unknown[]): { key: string; init: unknown }
function asyncDataArguments(
  name: string,
  args: readonly unknown[],
  isKey?: (value: unknown) => boolean,
): [first: unknown, second: unknown, options: unknown]
```

### `fetchKey`

The store key of a `useFetch` call: `$fetch:<METHOD>:<url>` and, when other options identify the request, `:<stable JSON>` of them. The `cookie` and `authorization` request headers are left out, because the key is written into the page payload and the request-bound `$fetch` forwards them itself; every adapter builds its keys with it. A `URLSearchParams` or `FormData` body is written as its pairs; a `Blob`, a stream or a buffer throws [HAMUR_E3087](/errors/HAMUR_E3087).

```ts
function fetchKey(url: string, options?: FetchOptions): string
```

### `isOpaqueBody`

`true` for a body `fetchKey` cannot read: a `Blob`, a stream or a buffer. An adapter that watches the request of a call with its own key compares such a body by identity.

```ts
function isOpaqueBody(body: unknown): body is Blob | ReadableStream | ArrayBuffer | ArrayBufferView
```

### `timeView`, `watchTime`, `timeAttributes`, `TIME_PROPS`, `TimeInput`, `TimeView`

What `Time` of every adapter is built on. `timeView(app, path, props, now?)` resolves the `<time>` element of `props` (a `TimeInput`): `iso` for `datetime`, `locale` and `timeZone` for the `data-*` attributes, the formatted `text`, and `interval` for a `relative` text. The locale is `props.locale`, else the language of `app.i18n.localeOf(path)` when `@hamur/i18n` is on, else the first valid `Accept-Language` tag of the request, else `en`; the zone is `props.timeZone`, else `app.i18n.timeZone`, else `UTC`. The request's locale and the time of the server's render are kept in `app.state` under `$time`, so `payload.state` carries them and the client's first render prints the server's text; `now` replaces that time for a later refresh. A `datetime` that `Date` cannot read throws `TypeError: Time: datetime "<value>" is not a valid date`, and a `relativeInterval` that is not a positive number throws `TypeError: Time: relativeInterval <value> must be a positive number of milliseconds`. `watchTime(interval, update)` calls `update(Date.now())` every `interval` ms and returns the function that stops it: an adapter starts it after mount and stops it on unmount. `timeAttributes(props)` is `props` without the `Time` props and the `Intl.DateTimeFormatOptions` keys, the attributes of the element; `TIME_PROPS` lists the names left out.

```ts
interface TimeInput extends Intl.DateTimeFormatOptions {
  datetime: Date | number | string
  locale?: string
  timeZone?: string
  relative?: boolean
  relativeInterval?: number
}
interface TimeView {
  iso: string
  locale: string
  timeZone: string
  text: string
  interval: number | undefined
}
function timeView(app: AppContext, path: string, props: TimeInput, now?: number): TimeView
function watchTime(interval: number, update: (now: number) => void): () => void
function timeAttributes<T extends object>(props: T): Record<string, unknown>
```

### `createAppUpdate`, `APP_UPDATE_OFF`, `AppUpdateState`, `AppUpdateActions`, `AppUpdateStore`, `AppUpdateStartOptions`, `AppUpdateEnvironment`

What `useAppUpdate` of every adapter is built on. `createAppUpdate(app)` returns the app's one `AppUpdateStore`, made by the first call. `get()` is the immutable `AppUpdateState`, `subscribe(listener)` runs on every change and `check()` fetches the version file and resolves `available`, also after an update was found: the state follows the build the server serves, back to `APP_UPDATE_OFF` when that is the tab's own again. The client entry of a production build starts the store (`start`, not part of the adapter's use); on the server, under `hamur dev` and before it starts, `get()` is `APP_UPDATE_OFF` and `check()` resolves `false`. `reloads()` is `true` when an update is known and `app.update.reloadOnNavigate` is on, which the navigator reads.

```ts
interface AppUpdateState {
  readonly available: boolean
  readonly buildId: string | undefined
  readonly time: number | undefined
}
interface AppUpdateActions {
  check(): Promise<boolean>
}
interface AppUpdateStore extends AppUpdateActions {
  get(): AppUpdateState
  subscribe(listener: () => void): () => void
  start(options: AppUpdateStartOptions, environment?: AppUpdateEnvironment): void
  reloads(): boolean
}
interface AppUpdateStartOptions {
  buildId: string
  baseURL: string
  pollInterval: number | false
  reloadOnNavigate: boolean
}
interface AppUpdateEnvironment {
  fetch(url: string, init: RequestInit): Promise<Response>
  now(): number
  setInterval(run: () => void, ms: number): unknown
  document: { readonly visibilityState: string; addEventListener(type: "visibilitychange", listener: () => void): void }
}
const APP_UPDATE_OFF: AppUpdateState
function createAppUpdate(app: AppContext): AppUpdateStore
```

### `createLoadingIndicator`, `paintLoadingIndicator`, `loadingIndicatorOptions`, `defaultEstimatedProgress`, `LOADING_INDICATOR_PROPS`, `LOADING_INDICATOR_COLOR`, `LOADING_INDICATOR_ERROR_COLOR`, `LOADING_INDICATOR_HEIGHT`

What `LoadingIndicator` and `useLoadingIndicator` of every adapter are built on. `createLoadingIndicator(app, options?)` returns the app's one `LoadingIndicatorStore`, made by the first call (later calls ignore their `options`). `get()` is the immutable `LoadingIndicatorState` `{ progress, isLoading, error }`, `subscribe(listener)` runs on every change, and `start()`, `finish({ force?, error? })`, `set(progress)` and `clear()` drive it. `follow(source)` binds the store to anything with `get().state` and `subscribe`, the navigator store: it starts when `state` leaves `"idle"` and finishes when it is `"idle"` again. Calls count, and the remover of the last one unbinds and clears, so an adapter calls it on mount and removes it on unmount. The options are `duration` (2000), `throttle` (200), `hideDelay` (500), `resetDelay` (400) and `estimatedProgress`. When `app.event` is set (a request on the server) the store is inert. `paintLoadingIndicator(element, state, look?)` writes the bar's styles to `element.style`; `loadingIndicatorOptions(props)` keeps the defined store options of a props object; `defaultEstimatedProgress(duration, elapsed)` is the default estimate; `LOADING_INDICATOR_PROPS` lists the props of `LoadingIndicator` for libraries that declare props; the three constants are the default colors and height.

```ts
interface LoadingIndicatorState {
  progress: number
  isLoading: boolean
  error: boolean
}
interface LoadingIndicatorOptions {
  duration?: number
  throttle?: number
  hideDelay?: number
  resetDelay?: number
  estimatedProgress?: (duration: number, elapsed: number) => number
}
interface LoadingIndicatorStore {
  get(): LoadingIndicatorState
  subscribe(listener: () => void): () => void
  start(): void
  finish(options?: LoadingIndicatorFinish): void
  set(progress: number): void
  clear(): void
  follow(source: LoadingIndicatorSource): () => void
}
function createLoadingIndicator(app: AppContext, options?: LoadingIndicatorOptions): LoadingIndicatorStore
function paintLoadingIndicator(element: HTMLElement, state: LoadingIndicatorState, look?: LoadingIndicatorLook): void
```

### `LoadingIndicatorStore`, `LoadingIndicatorState`, `LoadingIndicatorOptions`, `LoadingIndicatorFinish`, `LoadingIndicatorSource`, `LoadingIndicatorLook`, `LoadingIndicatorProps`, `LoadingIndicatorActions`

The types of the section above. `LoadingIndicatorFinish` is `{ force?: boolean; error?: boolean }`, `LoadingIndicatorSource` is `{ get(): { state: string }; peek?(): { state: string }; subscribe(listener: () => void): () => void }` (`peek` is read when present, so following the navigator never counts as a read of `pending`), `LoadingIndicatorLook` is `{ color?: string; errorColor?: string; height?: number }`, `LoadingIndicatorProps` is the look plus `duration`, `throttle` and `estimatedProgress`, and `LoadingIndicatorActions` is the four methods `start`, `finish`, `set` and `clear`.

### `createRouteAnnouncer`, `createAnnouncer`, `announcerActions`, `announcerRole`, `hideAnnouncer`, `resetAnnouncerClaims`, `writeRouteAnnouncer`, `ROUTE_ANNOUNCER_ID`, `ANNOUNCER_POLITE_ID`, `ANNOUNCER_ASSERTIVE_ID`

What `RouteAnnouncer`, `useRouteAnnouncer`, `Announcer` and `useAnnouncer` of every adapter are built on. `createRouteAnnouncer(app)` returns the app's one `RouteAnnouncerStore`, reading `app.config.routeAnnouncer` (`false`, or `{ politeness }`, `"polite"` by default) when it makes it. `get()` is the immutable `RouteAnnouncerState` `{ message, politeness }`, `subscribe(listener)` runs on every change, and `set(message, politeness?)`, `polite(message)` and `assertive(message)` announce: they clear `message`, write `politeness`, and write the text 50 ms later. `enabled` is `false` under `app.routeAnnouncer: false`. `mount()` is called by a rendered region: the navigator's own region goes away while any is mounted and comes back when the last remover runs. `begin()`, `finish(token, message)` and `abort(token)` are the navigator's: `message` is a string or a function the 50 ms timer calls when it writes the text, a call to `set` between `begin` and `finish` replaces the text `finish` gets, and `abort` drops it. `dispose()` stops the timer and removes the navigator's region.

`createAnnouncer(app)` returns the app's one `AnnouncerStore`: `get()` is `{ message, politeness, regions: { polite, assertive } }` (the last call and the text each region holds), and `set(message, politeness = "polite")`, `polite`, `assertive`, `subscribe` and `mount` work as above. The first `set` creates the two regions on `body` unless one is mounted. `announcerActions(store, politeness = "polite")` returns `set`, `polite` and `assertive` with `set` defaulting to `politeness`, for `useAnnouncer({ politeness })`. When `app.event` is set (a request on the server) both stores are inert. `announcerRole(politeness)` is `"status"`, `"alert"` or `undefined` for `"off"`; `hideAnnouncer(element)` hides a region through `element.style.cssText`, which a CSP `style-src` does not govern; `resetAnnouncerClaims(app)` drops the `RouteAnnouncer` claims of an app (a server render calls it as each pass starts); `writeRouteAnnouncer(element, state)` writes `aria-live`, `aria-atomic`, `role` and the text. The three ids are `__hamur_announcer`, `__hamur_announcer_polite` and `__hamur_announcer_assertive`.

```ts
interface RouteAnnouncerState {
  message: string
  politeness: "polite" | "assertive" | "off"
}
function createRouteAnnouncer(app: AppContext): RouteAnnouncerStore
function createAnnouncer(app: AppContext): AnnouncerStore
function announcerActions(store: AnnouncerStore, politeness?: "polite" | "assertive"): AnnouncerActions
```

### `RouteAnnouncerStore`, `RouteAnnouncerState`, `RouteAnnouncerPoliteness`, `RouteAnnouncerActions`, `RouteAnnouncerProps`, `AnnouncerStore`, `AnnouncerState`, `AnnouncerPoliteness`, `AnnouncerActions`

The types of the section above. `RouteAnnouncerPoliteness` is `"polite" | "assertive" | "off"` and `AnnouncerPoliteness` is `"polite" | "assertive"`. `RouteAnnouncerActions` and `AnnouncerActions` are the methods `set`, `polite` and `assertive` that `useRouteAnnouncer()` and `useAnnouncer()` return next to the state. `RouteAnnouncerProps` is `{ politeness?, class?, style? }`, the props of `RouteAnnouncer(props)` of `@hamur/adapter-html`.

### `resolveCallOptions`, `mergeCallOptions`, `isPending`

What `createUseFetch`, `createUseAsyncData` and `pending` of every adapter are built on. `mergeCallOptions(defaults, options, read?)` puts a call's options over the defaults: a value of the call wins unless it is `undefined`, `headers` merge by name (the call's header replaces a default of the same name) and `query` by key. Objects that come from the defaults are copied, so a call that changes them never changes the defaults of the next; the call's own objects are passed on as they are, so a reactive query keeps tracking. `read` turns a `query` that is a getter or a ref into its value; such a query makes the merged one a getter. `resolveCallOptions(defaults, options, read?)` is `mergeCallOptions` for an object and, for a function, the result of calling it with a copy of the call's options. `isPending(app, entry)` is `entry.status === "pending"`, or an `idle` entry with no data under `app.asyncData.pendingWhenIdle`.

```ts
function mergeCallOptions<D extends object, O extends object = D>(
  defaults: D,
  options: O,
  read?: (value: unknown) => unknown,
): D & O
function resolveCallOptions<O extends object>(
  defaults: O | ((options: O) => O),
  options: O | undefined,
  read?: (value: unknown) => unknown,
): O
function isPending(app: Pick<AppContext, "config">, entry: Pick<AsyncDataEntry, "status" | "data">): boolean
```

### `dataOfLevel`, `LevelSource`

What `useData(reads)` returns: the values of the nearest level whose [`reads`](/api-reference/app#reads) are the declaration, from the entry `id` outwards through the outlets of the slots and the kept pages. `tree` is the whole tree of the page in each of them. `name` is the function as the adapter spells it, for the errors `HAMUR_E3082` and `HAMUR_E3083`. A level is a `RenderEntry` with `reads`, what the build read of the page or the layout; it matches when the read names, the id and the input of each handler and `lazy` are the same. Its values are `reads[id]` of the source, where `reads` is `payload.reads` (of the unit's own payload in a kept page); a level without them is passed over. `last` is one object per call site, for a library that evaluates a component of the page being left before it removes it. It holds the data the call gave last and the entries from the root to the component's own at that time. When the library does not keep the instance of one of those entries, the component is being removed and the call gives that data: `keeps(was, now)` says whether it does, by default when both have the same `key` and the same id or component; a component on screen gets only what its page holds, also when its instance came from another page with the same component. For an entry that stands in the place of a page (`<route>:error`, `<route>:pending`, `<route>:not-found`) the search starts above that page.

```ts
function dataOfLevel<R extends Reads>(name: string, reads: R, source: LevelSource, last?: LastData): DataOf<R>

interface LastData {
  data?: unknown
  path?: readonly RenderEntry[]
}

interface LevelSource {
  tree: RenderTree
  id: string | undefined
  reads: Readonly<Record<string, unknown>> | undefined
  route: Pick<ResolvedRoute, "path" | "matched">
  keeps?: (was: RenderEntry, now: RenderEntry) => boolean
}
```

### `matchesOf`, `MatchedRoute`

What `useMatches()` of every adapter is built on. `matchesOf(route, reads?)` is `route.matched` with each entry's `params` (the route params its path names) and `data`, the values of `reads[name]`, where `reads` is that of the render's payload. An omitted optional parameter stays absent even if its name matches a property of `Object.prototype`.

```ts
function matchesOf(route: Pick<ResolvedRoute, "matched" | "params">, reads?: Record<string, unknown>): MatchedRoute[]
interface MatchedRoute extends RouteMatch {
  params: ResolvedRoute["params"]
  data: any
}
```

### `layoutSegments`

What `useLayoutSegment()` and `useLayoutSegments()` of every adapter are built on. `layoutSegments(route, entryId)` is the segments of `route.path` below the level of the render entry `entryId`: the app root, a layout and an unmatched entry see every segment, a `template:<folder>` entry those below its folder, and a page (or its `<route>:error` entry) those below its own pattern in `route.matched`. A pathless group among the matches below the level is listed as `(group)` where it sits. `null` or `undefined` for `entryId` gives `[]`. An optional param before other segments counts as a segment of a pattern only when `route.params` has it.

With `slot`, the argument of `useLayoutSegments(slot)`, and `outlets`, the `outlets` of the entry `entryId`, it is the same for what that slot shows: the `match` of its tree below the entry, or the whole path of its `route` when an intercepting route took it. A slot without either, and a name with no slot, gives `[]`; `dev` (on in `hamur dev`) warns about the second once for each entry and name.

```ts
function layoutSegments(
  route: MatchedPath,
  entryId: string | null | undefined,
  slot?: string,
  outlets?: Readonly<Record<string, { route?: MatchedPath; match?: MatchedPath }>> | null,
  dev?: boolean,
): string[]

interface MatchedPath {
  path: string
  params?: Record<string, string | string[]>
  matched: ReadonlyArray<{ name: string; path: string }>
}
```

### `layoutOf`

What `useLayout()` of every adapter is built on. `layoutOf(tree)` is the name and props of the tree's `layout:<name>` entry, or `{ name: false, props: {} }` when the tree has none.

```ts
function layoutOf(tree: Pick<RenderTree, "components">): { name: string | false; props: Record<string, unknown> }
```

### `RouteName`, `RouteFor`

What `useRoute(name)` of every adapter is typed with. `RouteName` is the route names of `HamurRoutes` once `hamur typegen` wrote them, else `string`; `RouteFor<N>` is `RouteValue` for `never`, else the route with `params` from `HamurRoutes[N]`, `search` from `HamurSearch[N]` and `name` any `RouteName`. `RouteFor` distributes over a union `N`.

```ts
type RouteName = [keyof HamurRoutes] extends [never] ? string : keyof HamurRoutes & string
type RouteFor<N extends string> = [N] extends [never] ? RouteValue : RouteOf<N, RouteName>
```

### `RouteError`

What `useError()` of every adapter is typed with. While no page exports `Errors` it is `ErrorPageProps`. Once one does, it is a union discriminated by `route` and `status`: for each route of `HamurErrors`, one member per declared status, `{ route; status; data?: Serialized<Errors[status]> }`, and one for its other statuses from 400 to 599 with `data?: unknown`; and one plain member, `route` any other route name or absent, `data?: unknown`. So `if (error?.route === "blog-slug" && error.status === 404) error.data?.slug` compiles, and a check of any other route or status still does. `data` stays optional: an error of a declared status may carry none (a bare `createError({ status: 404 })`, `showError`). Only the routes that declare `Errors` enter the union.

```ts
type RouteError = [keyof HamurErrors] extends [never]
  ? ErrorPageProps
  : | { [N in keyof HamurErrors & string]: PageError<N, HamurErrors[N]> }[keyof HamurErrors & string]
    | (Omit<ErrorPageProps, "status" | "data" | "route"> & {
        route?: Exclude<RouteName, keyof HamurErrors>
        status: number
        data?: unknown
      })
```

### `routeStateOf`

What `status`, `error`, `renderMode`, `state`, `key`, `navigationType` and `mask` of `useRoute()` are built from. `routeStateOf({ route, app, payload, tree })` gives them for one render; `state`, `key`, `navigationType` and `mask` are those of `route`, which the navigator sets from the history entry on screen, else `{}`, `""`, `"initial"` and `undefined`. Of the others: `status` is the status of `tree.error` when an error page is shown, else the number in `payload.status`, else 200; `error` is the value `useError()` gives: while an error page is shown (`tree.error`), the app's error store when it holds one, else `tree.error.toJSON()`; on any other page, never the store's, which the navigator empties only after that page has rendered, but the `error` prop of the tree's entry with `caught`, which the layout and the pages above it read as well, unless `payload.boundary.render` is `true`: the server's render caught that error after those levels had rendered without it; `renderMode` is `"prerendered"` when `payload.prerendered` is `true`, else the mode of the page load, which it remembers per `app`: `"spa"` when the first payload it saw had `serverRendered: false`, `"ssr"` otherwise. The server sets `payload.status` when it is not 200 and `payload.prerendered` for a page the prerender requested; a client navigation takes the status a handler set during its reads (the last one other than 200), and a static build writes it into `_payload.json`. Every adapter calls it once per render and per navigation.

```ts
function routeStateOf(source: {
  route?: Pick<ResolvedRoute, "state" | "key" | "navigationType" | "mask">
  app?: object
  payload?: Record<string, unknown>
  tree?: { error?: HamurError }
}): RouteState
```

### `snapshotResponse`

Returns a function that puts the response status, status text and headers of `app.event` back as they are when `snapshotResponse` is called. An adapter that drops a render pass and renders again calls it before each pass and the function when it drops the pass, so a status or header written by the dropped pass does not reach the answer. `renderInPasses` does this itself.

```ts
function snapshotResponse(app: object): () => void
```

### `cspHash`

The CSP source of an inline script's text, `'sha256-<base64>'`, as a browser hashes it. An adapter pushes it onto `RenderContext.scriptHashes` for each inline script its library writes; Hamur lists those sources in the hash policy of `server.csp`.

```ts
function cspHash(text: string): Promise<string>
```

### `createHead`, `CreateHeadOptions`

Makes the head manager (`Head` of `hamur/app`). With `document`, `apply()` brings the real document in line with the entries; without it, `apply` has nothing to change. `nonce` (server only) is written on each script, style and nonce-checked link without one. `subresource(url)` returns the `integrity` and `crossOrigin` of a URL that is one of the build's files, or `undefined`; a `script` with that `src` or a `modulepreload`, `preload` or stylesheet link with that `href` gets them unless it sets `integrity` itself. `noindex: true` makes the head treat the page as a noindex page, as a `robots` meta holding `noindex` does: it writes no `hreflang` link and no `og:locale:alternate`; a request's head gets it from the page's route rule.

```ts
function createHead(options?: CreateHeadOptions): Head
interface CreateHeadOptions {
  document?: HeadDocument
  nonce?: string
  subresource?: (
    url: string,
  ) => { nonce?: string; integrity?: string; crossOrigin?: "anonymous" | "use-credentials" | false } | undefined
  noindex?: boolean
}
```

@include samples/api/app-head.ts

@include samples/api/app-head-document.ts

### `HEAD_MARK`

`"data-hamur-head"`, the attribute every head tag Hamur writes carries, so the browser can find and replace them.

### `sanitizeHead`

The allow-list behind `useHeadSafe`: returns the part of `input` that cannot run script, load a stylesheet, redirect or move the page's URLs, and drops everything else (see `useHeadSafe` of the adapters). It takes `unknown`, reads own keys only and returns objects with no prototype.

```ts
function sanitizeHead(input: unknown): HeadInput
```

### `seoMetaToHead`, `SEO_META_KEYS`

`seoMetaToHead` turns the flat keys of `useSeoMeta` (`SeoMetaInput` of `hamur/app`) into a `HeadInput`. `SEO_META_KEYS` maps each flat key to the `[attribute, name]` of its meta tag, such as `ogTitle` to `["property", "og:title"]`.

```ts
function seoMetaToHead(input: SeoMetaInput): HeadInput
```

@include samples/api/app-seo.ts

### `viewTransitionAttribute`

The rule behind the `viewTransition` prop of `Link`: it returns the `data-hamur-view-transition` value, `undefined` (no attribute) for an unset prop, `""` for `true`, `"false"` for `false` and the types joined with single spaces for `{ types }`. The navigator reads it back, `""` as `true`, `"false"` as `false` and any other text as the types. An empty `types` array gives `""`, which reads as `true`.

```ts
function viewTransitionAttribute(value: boolean | { types: readonly string[] } | undefined): string | undefined
```

### `checkTransitionName`

The rule behind `transitionName` in the six adapters: it returns `name` when it is a CSS `<custom-ident>` usable as a `view-transition-name`, and throws `TypeError('transitionName("1x") is not a CSS identifier')` otherwise. An identifier is made of ASCII letters, digits, `-`, `_` and non-ASCII characters; it does not start with a digit, or with a hyphen and a digit; `--brand` is allowed, `-` and `--` alone are not. Backslash escapes and spaces are refused. `none`, `auto`, `default`, `match-element`, `inherit`, `initial`, `unset`, `revert` and `revert-layer` are refused in any letter case.

```ts
function checkTransitionName(name: string): string
```

### `prefetchAttribute`, `PrefetchOn`, `PrefetchProps`, `PrefetchOptions`, `PrefetchResult`

The rule behind the prefetch props of `Link`: `prefetchAttribute({ prefetch, prefetchOn })` returns the `data-hamur-prefetch` value. `prefetch: false` gives `none`; otherwise `prefetchOn` (default `{ interaction: true, visibility: true, tap: true }`, so `hover visible tap`) gives the words of its triggers in the order `hover` (`interaction`), `visible` (`visibility`), `tap` and `render`, such as `hover visible` or `hover tap`, and an object with no flag true gives `none`. `prefetch` is a boolean: the old strings `"hover"`, `"visible"` and `"none"` are ignored.

```ts
type PrefetchOn =
  | "visibility"
  | "interaction"
  | "tap"
  | "render"
  | { visibility?: boolean; interaction?: boolean; tap?: boolean; render?: boolean }
function prefetchAttribute(props: { prefetch?: boolean; prefetchOn?: PrefetchOn }): string
```

`PrefetchOptions` is `{ data?: boolean }` and `PrefetchResult` what `prefetch(to, options)` of the navigator and of `RouterApi` resolves to. `prefetch(to, { data? })` resolves, never rejects, to `{ type: "loaded" }` (the reads ran, or the page's payload file was read), `{ type: "redirect", location }` or `{ type: "error", error }` (a read redirected or failed), `{ type: "chunks" }` (the chunks are loaded and no read ran: `data: false`, no read on the route, reads that wait for the click, or a static build whose payload file says to reload) or `{ type: "skipped" }` (a target on another origin, no page, a malformed path, a route name or params that match no page, or a prefetch cancelled by a navigation to the same page); a chunk that fails to load gives `error` when no read ran. A prefetch of a URL a navigation is already loading joins that load and runs none. The values are held 30 seconds, or the page's `staleTime` when that is longer, and the next `navigate()` to the same URL uses them once and sends no second request; a `redirect` or `error` result is not held. `data: false` loads the chunks only and calls no handler.

```ts
type PrefetchResult =
  | { type: "loaded" }
  | { type: "redirect"; location: string }
  | { type: "error"; error: HamurError }
  | { type: "chunks" }
  | { type: "skipped" }
```

### `linkState`, `LinkState`

The rule behind the active classes of `Link`: `linkState(to, route)` returns `{ active, exact }` for the app path `to` and a route (`path`, `params`, `matched`, `query`). `active` is true when the pathname of `to` equals `route.path`, or when it equals the path of a record in `route.matched` other than the last, filled with `route.params`. `exact` is true when the pathname equals `route.path` and the query of `to` equals `route.query`, both read as `URLSearchParams` and sorted by key, so the order of the keys does not matter. The hash, a trailing `/` and percent-encoding do not matter, and the query does not matter for `active`. A `to` that does not start with a single `/` is neither.

```ts
function linkState(
  to: string,
  route: Pick<ResolvedRoute, "path" | "params" | "matched" | "query">,
): { active: boolean; exact: boolean }
```

### `linkPending`, `PENDING_CLASS_ATTRIBUTE`

The rule behind `aria-busy` and the pending class of `Link`, and behind `useLinkStatus()`: `linkPending(href, state)` is true when `state.state` is `"loading"` and `state.to` has the same path and query as `href`; the hash of either is left out. `href` is the anchor's resolved `href` (based, as a `Link` writes it; `#/path` under the hash history), and a URL of another origin never matches. `state.requested`, the URL asked for before a rewrite or a canonical redirect, matches as well as `state.to`. `baseURL` (default `"/"`) puts a hash-history `#/path` under the base. `PENDING_CLASS_ATTRIBUTE` is `"data-hamur-pending-class"`, the attribute that names the class the navigator adds to an anchor it marks; without it the class is `router-link-pending`. The navigator marks `a[data-hamur-prefetch]` and `a[data-hamur-pending-class]`, which every `Link` is.

```ts
function linkPending(
  href: string,
  state: Pick<NavigationState, "state" | "to" | "requested">,
  baseURL?: string,
): boolean
```

### `resolveRelative`, `relativeTarget`

`resolveRelative(to, route, relative?)` is the rule behind `Link relative`, `useResolvedPath` and `navigate(to, { relative })`: the app path a relative `to` (`./x`, `x`, `..`) leads to from `route` (`path`, `params`, `matched`). With `relative` `"route"` it resolves against the path of the last `route.matched` pattern filled with `route.params`, and drops the trailing `/` that `.` and `..` leave; without it, against `route.path` as a browser does. A `to` that starts with `/`, has a scheme, or is empty or `?`/`#`-only is returned as given. `relativeTarget(to, route, relative?)` is `resolveRelative` for a string `to` when `relative` is `"route"`, and `to` itself otherwise, which is what an adapter's `Link` calls before `searchTarget`.

```ts
function resolveRelative(
  to: string,
  route: Pick<ResolvedRoute, "path" | "params" | "matched">,
  relative?: "route",
): string
function relativeTarget<T extends string | RouteLocation>(
  to: T,
  route: Pick<ResolvedRoute, "path" | "params" | "matched">,
  relative?: "route",
): T | string
```

### `resolveLinkTarget`, `ResolvedLinkTarget`

What every adapter's `Link`, `NavLink` and custom-rendered link call before they build the `href`: `to` through the link resolvers `addLinkResolver` gave `app`, in registration order, and `props` without the names those resolvers own. Pass the target after `relativeTarget` and `searchTarget`, the props the `Link` would write as attributes (the rest after its own props are taken out), the context's `href` (whose route table turns a named location into its app path) and `external`; then use the returned `to` for the `href`, the active state and the navigation, and write the returned `props`. An `external` link's `to` is returned as given; only an app path (one `/` first) reaches a resolver. With no resolver both come back as given, and the call costs a `WeakMap` lookup.

```ts
function resolveLinkTarget<T extends string | RouteLocation, P extends object>(
  app: object | null | undefined,
  to: T,
  props: P,
  href?: unknown,
  external?: boolean,
): ResolvedLinkTarget<T, P>
interface ResolvedLinkTarget<T, P> {
  to: T | string
  props: P
}
```

### `setLinkState`, `LinkBeforeNavigate`

Keeps the `state` and the `onBeforeNavigate` handler of a `Link` for its anchor element, in memory: `setLinkState(anchor, state, onBeforeNavigate?)` when the anchor mounts or either changes, `setLinkState(anchor, undefined)` to drop both. The navigator calls the handler for a click it intercepts on that element, after the `onBeforeNavigate` hooks, with the `Navigation`; `nav.cancel()` stops the navigation. A click the navigator intercepts on that element stores the state with the history entry it pushes, as `navigate(to, { state })` does. Nothing is read from the DOM, so an anchor in user HTML cannot set a state. A state that is not payload-serializable and structured-cloneable, or longer than 65 536 characters serialized, is logged and the click navigates without it.

```ts
function setLinkState(
  element: object,
  state: Record<string, unknown> | undefined,
  onBeforeNavigate?: LinkBeforeNavigate,
): void
type LinkBeforeNavigate = (nav: Navigation) => void
```

### `linkRel`, `linkTarget`, `linkExtraAttributes`, `linkAttributes`, `createLinkSlot`, `LinkRelInput`, `LinkExtraInput`, `LinkAttributeInput`, `LinkSlotInput`

The rules behind the `Link` props, which every adapter calls so that six `Link`s write one markup.

`linkRel({ href, target, rel, noRel, external, externalRelAttribute })` is the `rel` a `Link` renders, or `undefined` to leave what the props carry. A `target="_blank"` or an `href` that starts with `http://`, `https://` or `//` gets `"noopener noreferrer"` unless `rel` or `noRel` is given; `external` puts the `external` token first (`"external"`, `"external noopener noreferrer"`, `"external nofollow"`). `linkTarget(to, href)` is removed: `Link` has one prop for its target, `to`; see [`warnRemovedLinkProps`](#warnremovedlinkprops). `linkExtraAttributes({ href, external, noRel, rel, target, prefetchedClass, scroll, keepFocus, prefetchDelay })` returns the attributes the `Link` props add to the anchor and nothing for a prop that is not set: `rel`, `data-hamur-prefetched-class`, for `scroll: false`, `data-hamur-scroll="false"`, for `keepFocus`, `data-hamur-keepfocus=""` and, for a `prefetchDelay` above 0 on a link that is not `external`, `data-hamur-prefetch-delay`. `linkAttributes(input)` returns every attribute a `Link` writes (`href`, `data-hamur-prefetch` (none for `external`), `data-hamur-replace`, `data-hamur-view-transition`, `data-hamur-pending-class`, `data-hamur-trim`, `data-hamur-mask`, `data-hamur-unmask`, `aria-current`, `target` and the extras) for a custom render to spread on its own `<a>`. `createLinkSlot(input)` builds the [`LinkSlot`](#linkslot) a custom render is given from the resolved pieces and the router.

```ts
function linkRel(input: {
  href: string
  target?: unknown
  rel?: unknown
  noRel?: boolean
  external?: boolean
}): string | undefined
function linkExtraAttributes(
  input: LinkRelInput & { prefetchedClass?: string; scroll?: boolean; keepFocus?: boolean; prefetchDelay?: number },
): Record<string, string>
function linkAttributes(input: LinkAttributeInput): Record<string, string>
function createLinkSlot(input: LinkSlotInput): LinkSlot
```

`LinkRelInput`, `LinkExtraInput`, `LinkAttributeInput` and `LinkSlotInput` are the argument types of these functions.

### `formAttributes`

`formAttributes({ scroll, keepFocus, viewTransition })` returns the three attributes a `Form` writes for these props as `Link` writes them, `undefined` for an unset one.

```ts
function formAttributes(input: {
  scroll?: boolean
  keepFocus?: boolean
  viewTransition?: boolean | { types: readonly string[] }
}): Record<"data-hamur-scroll" | "data-hamur-keepfocus" | "data-hamur-view-transition", string | undefined>
```

### `LinkSlot`

What a custom-rendered `Link` is given (a children function in React, Preact and Solid and html, a scoped default slot with `custom` in Vue, the `children` snippet with `custom` in Svelte): `href` is the based href with `app.trailingSlash`'s form; `attrs` the attributes to spread on an `<a>`; `active`, `exact` and `pending` are the `linkState` and `linkPending` answers; `navigate(event?)` calls `preventDefault` on the event and then the navigator with the link's `replace`, `state`, `mask`, `viewTransition`, `scroll` and `keepFocus`, and resolves to what the navigator's `navigate` resolves to; `prefetch()` prefetches the target.

```ts
interface LinkSlot {
  href: string
  attrs: Record<string, string>
  active: boolean
  exact: boolean
  pending: boolean
  navigate(event?: Event): Promise<NavigationFailure | undefined>
  prefetch(): Promise<PrefetchResult>
}
```

### `warnRemovedLinkProps`

`warnRemovedLinkProps(props)` logs, in dev and once per prop name and process, `Link received href; write to`, `Link received noPrefetch; write prefetch={false}` and `Link received prefetch="hover"; write prefetch={false} or prefetchOn` (HAMUR_W3010) for the three props `Link` no longer takes; every adapter calls it and ignores the props.

```ts
function warnRemovedLinkProps(props: object): void
```

### `LinkDefaults`, `ResolvedLinkDefaults`, `LINK_DEFAULTS`, `linkDefaultsOf`, `linkPrefetchProps`, `UseLinkOptions`

What `app.link` and `defineLink` set for every `Link`, and what `useLink` takes. `LinkDefaults` is `{ activeClass?, exactActiveClass?, pendingClass?, prefetchedClass?, externalRelAttribute?, prefetch?, prefetchOn?, prefetchDelay? }`. `LINK_DEFAULTS` holds the three class names a `Link` uses when nothing says otherwise: `router-link-active`, `router-link-exact-active` and `router-link-pending`. `linkDefaultsOf(app, defaults?)` returns `LINK_DEFAULTS`, then `app.config.link` of the app (`null` or an app without it adds nothing), then `defaults` (what `defineLink` was given), a key of a later layer winning, as a `ResolvedLinkDefaults`; an adapter reads its props over that. `linkPrefetchProps({ prefetch, prefetchOn }, defaults)` returns those two props when the element carries either of them (a `prefetch` that is not a boolean counts as absent) and `{ prefetch, prefetchOn }` of the defaults otherwise, ready for `prefetchAttribute` or `linkAttributes`. `linkRel` and `linkExtraAttributes` take `externalRelAttribute` (default `"noopener noreferrer"`, `false` adds no `rel`). `UseLinkOptions` is `{ replace?, external?, relative?, query?, state?, scroll?, keepFocus?, viewTransition? }` and the props of `HamurLinkProps`, the `Link` props `useLink(to, options)` takes; an adapter passes `external` to `resolveLinkTarget`, `linkAttributes` and `createLinkSlot`.

```ts
interface LinkDefaults {
  activeClass?: string
  exactActiveClass?: string
  pendingClass?: string
  prefetchedClass?: string
  externalRelAttribute?: string | false
  prefetch?: boolean
  prefetchOn?: PrefetchOn
  prefetchDelay?: number
}
type ResolvedLinkDefaults = LinkDefaults & { activeClass: string; exactActiveClass: string; pendingClass: string }
const LINK_DEFAULTS: ResolvedLinkDefaults
function linkDefaultsOf(
  app: Pick<AppContext, "config"> | null | undefined,
  defaults?: LinkDefaults,
): ResolvedLinkDefaults
function linkPrefetchProps(props: PrefetchProps, defaults: LinkDefaults): PrefetchProps
interface UseLinkOptions {
  replace?: boolean
  relative?: "route"
  query?: (prev: RouteValue["search"]) => RouteValue["search"]
  state?: Record<string, unknown>
  scroll?: boolean
  keepFocus?: boolean
  viewTransition?: boolean | { types: readonly string[] }
}
```

### `pendingRuns`, `optimisticSource`, `OptimisticSource`

`pendingRuns(app)` lists the running [`PendingRun`](/api-reference/app#pendingrun)s of an app, oldest first; the array is the same until a run starts or ends. `optimisticSource(app)` is what `useOptimistic` reads: a store over `pendingRuns`, whose `get()` returns the same array until the list changed.

```ts
function pendingRuns(app: object): readonly PendingRun[]
function optimisticSource(app: object | null | undefined): OptimisticSource
interface OptimisticSource {
  get(): readonly OptimisticEntry[]
  subscribe(listener: () => void): () => void
}
```

### `runFunctionForm`, `linkActionRunner`

`<Form action={fn}>` with JavaScript: `runFunctionForm(app, fn, input, formData, refresh, form?, options?)` calls the handler through its stub with `input` (the form's fields as `formToObject` makes them), one call after another per function and app, and refreshes the page as `useAction` does. Each post keeps the `refresh` and the `options` it was called with, also while it waits behind the post of another form. The value lands in `state`, or the error in `error`, of the runners of the `useAction(fn)` called **below that form** (`form.owner`, which `useAction` finds through the form's context), else of the runners outside any form, linked with `linkActionRunner(app, fn.id, runner, instance?)` (the returned function unlinks). `options.instance` keys the post by (id, instance): its queue and its result stay with that instance, and only the runners linked with the same `instance` get it, through `form.owner.link(fn.id, runner, instance)` below a form. As the post's turn comes, their `failure` and `error` are cleared, as a `run` clears its own. The runners are taken when the post starts: one that was unlinked, mounted later or `reset()` since does not get the result (`ActionRunner.epoch()` and `adopt(result, epoch)`), and a result with no runner goes nowhere but the form's own callbacks. `form.track` hears the post, which is how `useFormStatus` is pending for it. It resolves `true` after a success, `"invalid"` after a `fail()` or an error whose data holds `issues`, and `false` after any other end, a redirect included (the stub follows the redirect). `ActionRunner.adopt` leaves `pending` and the queue alone, and `adopt({})` clears `failure` and `error` only.

```ts
function runFunctionForm<I, O>(
  app: object,
  fn: Handler<I, O>,
  input: I,
  formData: FormData,
  refresh: () => Promise<void>,
  form?: { owner; track(done: Promise<unknown>, action: string): void },
  options?: { refresh?: boolean; instance?: string | number },
): Promise<boolean | "invalid">
function linkActionRunner(
  app: object,
  id: string,
  runner: ActionRunner<any, any>,
  instance?: string | number,
): () => void
```

### `restoredResult`, `RestoredResult`

`restoredResult(state, id, instance?)` reads `payload.handlerState`, the result of a post without JavaScript to a handler, for the handler `id` and `instance`: `{ state }` for `{ id, value }`, `{ error }` (a `HamurError`) for `{ id, error }`, `{ failure }` (an `ActionFailure`) for `{ id, failure }`, `undefined` for another function, another instance or no state. Pass it as `restored` of `createActionRunner`, which then starts from it; `useAction` does.

```ts
function restoredResult<O>(state: unknown, id: string, instance?: string | number): RestoredResult<O> | undefined
interface RestoredResult<O> {
  state?: O
  error?: HamurError
  failure?: ActionFailure
}
```

### `functionFormAction`

The `action` of `Form action={fn}` without JavaScript: `functionFormAction(fn, page, instance?)` adds `_fn=<id>` to `page`, a path with its base and query, with `:<instance>` after the id, and drops any hash. The post runs the handler and renders the page in one answer. A `GET` handler throws `TypeError: Form posts through a POST handler in action={fn}, not the GET handler <label>`.

```ts
function functionFormAction(
  fn: Pick<Handler<never, unknown>, "id" | "method" | "label">,
  page: string,
  instance?: string | number,
): string
```

### `assertFormMethod`

The one check of every adapter's `Form`: `assertFormMethod(action, method)` throws `TypeError: Form posts through a POST handler in action={fn}, not method "post" without a handler` when `action` is not a function and `method` is anything but `get`.

```ts
function assertFormMethod(action: unknown, method: string | undefined): void
```

### `createActionRunner`, `ActionRunner`, `ActionRunnerConfig`, `ActionOptions`, `ActionSnapshot`, `Handler`

What `useAction` is made of: `createActionRunner(fn, { options, refresh })` runs the handler `fn` one call after another and keeps `{ state, pending, error, failure }`. With `app`, each call is listed in `pendingRuns(app)` under `instance`, and `post` is `run` with the entry to list and a `started` callback for the moment its turn comes. A `fail()` lands in `failure`, with no `onSuccess` and no refresh, and the next run clears it. `options()` returns the `ActionOptions` (`initial`, `onSuccess`, `onError`, `refresh`) and is read on every call, so an adapter hands in new callbacks without a new runner; `refresh()` is `router.refresh()` and runs after each success unless `refresh` is `false`. `run(input)` queues a call and returns its value, `get()` returns the same `ActionSnapshot` until something changed, `subscribe(listener)` hears each change, and `reset()` aborts the running call, drops the waiting ones and returns to `initial`: none of them commits. `pending` is true from `run` until the call and its refresh ended and the calls behind it did. A redirect rejects `run` and is no error. `Handler<I, O>` is the type of a function and of its client stub (`hamur/server` exports it for server code).

```ts
function createActionRunner<I, O>(
  fn: Handler<I, O>,
  config: {
    options(): ActionOptions<O>
    refresh(): Promise<void>
    restored?: RestoredResult<O>
    app?: object | null
    instance?: string | number
  },
): ActionRunner<I, O>
interface ActionRunner<I, O> {
  run(input: I): Promise<O>
  post(input: I, run: PendingRun, started?: () => void): Promise<O>
  get(): ActionSnapshot<O>
  subscribe(listener: () => void): () => void
  reset(): void
}
interface ActionSnapshot<O> {
  state: ActionValue<O> | undefined
  pending: boolean
  error: HamurError | undefined
  failure: FailureOf<O> | undefined
}
type FailureOf<O> = [Extract<O, ActionFailure<any>>] extends [never] ? ActionFailure : Extract<O, ActionFailure<any>>
interface ActionOptions<O> {
  initial?: ActionValue<O>
  onSuccess?(value: ActionValue<O>): void
  onError?(error: HamurError): void
  refresh?: boolean
}
```

### `FailureOf`, `ActionValue`

The type of `failure` in an `ActionSnapshot<O>`: the `ActionFailure<D>` members of the handler's value `O`, so `failure.data` is what the handler gave `fail()`. It is `ActionFailure`, whose `data` is `unknown`, when `O` has none. `ActionValue<O>` is `O` without its `ActionFailure` members and without a `redirect()`: the type of `state` and of the `initial` and `onSuccess` of `ActionOptions`, since a `fail()` lands in `failure`, and a redirect is followed and rejects the call.

```ts
type FailureOf<O> = [Extract<O, ActionFailure<any>>] extends [never] ? ActionFailure : Extract<O, ActionFailure<any>>
type ActionValue<O> = WithoutRedirect<Exclude<O, ActionFailure<any>>> // WithoutRedirect<O>: O without its redirect()
```

### `createFormStatus`, `FormStatus`, `FormStatusStore`, `IDLE_FORM_STATUS`

What `useFormStatus` reads: `createFormStatus()` makes the store of one `Form`. The `Form` passes the `FormData` of each submit it accepted to `submitted(formData)` (from the `call` it registers with `enhance`, which a submit `onSubmit` cancels never reaches); the store drops it when the last running post settles. `runFunctionForm` reports the post with `track(done, action)`, and `get()` is `{ pending: true, data, action }`, with the form's data and the handler's url as `action`, until it settles, and `IDLE_FORM_STATUS` otherwise. `get()` returns the same object until the status changed. `owner` is where the `useAction` runners called below the form link themselves (`owner.link(id, runner)`, `owner.runners(id)`). `subscribe` hears the tracked posts.

```ts
function createFormStatus(): FormStatusStore
interface FormStatus {
  pending: boolean
  data: FormData | null
  action: string | null
}
interface FormStatusStore {
  get(): FormStatus
  subscribe(listener: () => void): () => void
  submitted(formData: FormData): void
  track(done: Promise<unknown>, action: string): void
  readonly owner: {
    link(id: string, runner: ActionRunner<any, any>): () => void
    runners(id: string): ActionRunner<any, any>[]
  }
}
const IDLE_FORM_STATUS: FormStatus
```

### `locationHref`

Builds the URL of a location. Params are encoded, `**:name` takes an array, `query` and `hash` are appended, and the result starts with `baseURL`; a `null` or `undefined` query value is left out. A missing required param or an unknown name throws, and an object that is none of the [three forms](/api-reference/navigation-details#the-router) throws [HAMUR_E3079](/errors/HAMUR_E3079). A `{ query }` location has no path, so its URL is the relative `?…`.

```ts
function locationHref(routes: NamedRoute[], to: RouteLocation, baseURL?: string): string
```

`NamedRoute` is `{ name: string; path: string; children: NamedRoute[] }`.

@include samples/api/app-location.ts

### `isQueryLocation`, `pathTarget`

`isQueryLocation(to)` tells a `{ query }` location: `searchTarget` puts it on the page on screen, and a link to one is marked `data-hamur-trim`. `pathTarget(to, named)` is the app path of a target where no route table ships, as in an island: a string as given, a `{ path }` or `{ query }` location as its URL, and for a named route it throws the error `named(name)` makes.

```ts
function isQueryLocation(to: unknown): boolean
function pathTarget(to: string | RouteLocation, named: (name: string) => Error): string
```

### `CheckedTarget`

`CheckedTarget<T, External = true, Http = false>` is the type a string target `T` of `Link`, `navigate` or `redirect` is checked with: `T` itself when it may be given (any string before typegen, a `string`, a relative path, a path some entry of `HamurRoutePaths` can match or one with a `%` escape and, unless `External` is `false`, `//host` or a URL with a scheme `app.linkProtocols` lists, only `http(s)://` with `Http`). Else the union of the app's path patterns for a path, and for any other target a string type that names the cause (`"<T> needs { external: true }"`, `"<T> has a scheme app.linkProtocols does not list"`), so the call fails on its line. An adapter's `Link` takes `to: CheckedTarget<T> | RouteLocation` (`LinkTarget<T>`) with `T extends string` as a type parameter of the component.

```ts
type CheckedTarget<T extends string, External extends boolean = true, Http extends boolean = false>
```

### `rejectBlockedTarget`

What `useRouter().navigate()` and `replace()` check before they put `app.baseURL` in front of a string target. It returns a rejected promise holding the `HamurError` 400 that `navigate()` throws when the scheme of `to` is not in `app.linkProtocols`, so `history.pushState` is never called, and `undefined` for a path, an allowed scheme or a named route.

```ts
function rejectBlockedTarget(to: unknown): Promise<never> | undefined
```

### `startPoll`, `pollInterval`

What an adapter's `usePoll(ms, { keys? })` is built from. `pollInterval(ms)` returns `ms` when it is at least 1000 and otherwise throws `RangeError: usePoll() needs at least 1000 ms (got 200)`; call it where the hook is called, so the error is the component's. `startPoll(ms, run)` checks `ms` the same way, then calls `run` every `ms` while the document is visible and the browser online (hiding it stops the timer, showing it starts a new one; a tick while offline is skipped; a refresh a tick starts keeps the page when the network fails) and returns the stop function, which the adapter calls on unmount; `run` is `() => router.refresh({ keys })`. Without a document (the server) it does nothing.

```ts
function pollInterval(ms: number): number
function startPoll(ms: number, run: () => unknown): () => void
```

### `isOnline`, `subscribeOnline`

What an adapter's `useOnline()` is built from. `isOnline()` is `navigator.onLine`, and `true` on the server or where the browser does not say. `subscribeOnline(listener)` calls `listener(true)` on `online` and `listener(false)` on `offline` and returns the unsubscribe function. `useOnline()` is `true` on the server and during hydration, so the adapter reads `isOnline()` only once mounted.

```ts
function isOnline(): boolean
function subscribeOnline(listener: (online: boolean) => void): () => void
```

### `searchTarget`, `uncoveredQuery`, `equalSearch`, `SearchUpdate`, `SetSearch`

What an adapter's `Link query` and `useSearch` are built from. `searchTarget(to, route, update)` returns `to` with the query `update(route.search)` makes plus `uncoveredQuery(route)` (the raw query keys of `route` that no search schema outputs, such as one a layout reads), flat-encoded and untrimmed (arrays as repeated keys, `undefined` and `null` left out): for a string target the path and hash are kept and its old query is replaced, for a `{ name, … }` or `{ path, … }` location `query` is set. A `{ query }` location gives the path of `route` with that query, with or without `update`. The adapter's `Link` calls it with the route's `search` and marks the anchor `data-hamur-trim`; the navigator leaves out the keys at their default when that anchor is clicked. `equalSearch(a, b)` is the deep equality `useSearch(select)` uses to keep the previous selection. `SearchUpdate` is `{ query: (prev) => next, hash? }`, the extra target `RouterApi.navigate`, `push` and `replace` take; `SetSearch` is the type of the `set` that `useSearch` returns.

```ts
function searchTarget(
  to: string | RouteLocation,
  route: { path?: string; search: Record<string, unknown>; query?: Record<string, string | string[]> },
  update?: (prev: never) => Record<string, unknown>,
): string | RouteLocation
function equalSearch(a: unknown, b: unknown): boolean
```

### `setNavigateTarget`, `NavigateTarget`

What `navigateTo` navigates with in the browser. The client entry sets it before the first navigation: the navigator, `ClientContext.href` and the page origin. With none set (the server) `navigateTo` throws a redirect. Adapters do not call it; a test may.

```ts
function setNavigateTarget(target: NavigateTarget | undefined): void
interface NavigateTarget {
  navigator: Pick<Navigator, "navigate" | "replace">
  href(to: string | RouteLocation): string
  origin: string
}
```

### `createRouterApi`, `RouterSource`

Builds the `RouterApi` an adapter's `useRouter()` returns, so no adapter writes its own. In the browser `navigator` is `ClientContext.navigator`: a string target of `navigate`, `push`, `replace`, `prefetch` and `resolve` gets `baseURL` in front (a blocked scheme rejects first, as `rejectBlockedTarget` does), and a `beforeEach` guard's string answer gets it too. On the server, with no navigator, `resolve`, `getRoutes` and `hasRoute` read the route table `href` was built from (`RenderContext.href`), `currentRoute` is `route`, `beforeEach`, `afterEach` and `onError` register nothing, `go` does nothing, `isReady()` and `refresh` resolve, `prefetch` resolves to `{ type: "skipped" }`, and `navigate`, `push`, `replace`, `back` and `forward` throw `unavailable(name)`, by default `` `${name}() is only available in the browser` ``. In an island of an island page, which has no navigator, `navigate`, `push` and `replace` throw `navigate() is not available in an island; call navigateTo(to) of hamur/app`; in an island of another library on a fully hydrated page `navigator` is `IslandContext.navigator`. A partial navigator (a test double) falls back to the server behaviour for what it lacks.

```ts
function createRouterApi(source: RouterSource): RouterApi
interface RouterSource {
  navigator?: unknown
  baseURL?: string
  href?: (to: string | RouteLocation) => string
  route?: ResolvedRoute
  url?: URL
  unavailable?: (name: string) => Error
}
```

### `routerFrom`

The `RouterApi` of what an adapter's root holds: a `RouterApi` as it is, and one made with [`createRouterApi`](#createrouterapi-routersource) from a `RouterSource`, the same one on every call with that source. An island's root holds the source, so an island whose components read no router loads none. A `RouterSource` it takes has `baseURL`.

```ts
function routerFrom(held: RouterApi | RouterSource): RouterApi
```

### `islandHref`

The `href` an island's root gives its components, from `IslandContext` or `ComponentRenderContext`: the URL of `ctx.href(path)`, or `withBase(path, ctx.baseURL)` without one. An island holds no route table, so a target that names a route throws the error `named(name)` makes.

```ts
function islandHref(
  context: { href?(path: string): string; baseURL: string },
  named: (name: string) => Error,
): (to: string | RouteLocation) => string
```

### `navigationHook`, `NavigationHookKind`

Registers `fn` on the navigator of the page and returns its remover; with no navigator (the server, or before `start`) it registers nothing and returns a function that does nothing. An adapter's `onBeforeNavigate`, `onNavigate` and `onAfterNavigate` call it when the component mounts and call the remover when it unmounts.

```ts
type NavigationHookKind = "before" | "navigate" | "after"
function navigationHook(kind: "before", fn: BeforeNavigateHook): () => void
function navigationHook(kind: "navigate", fn: NavigateHook): () => void
function navigationHook(kind: "after", fn: AfterNavigateHook): () => void
```

### `routeGuard`, `RouteGuardKind`

Registers `fn` as the leave or update guard (step 3) of the tree entry `entry`, the `id` of `RenderTree.components` the calling component renders under, and returns its remover. With `entry` `undefined` the guard belongs to the leaf page on screen when it registers. With no navigator (the server, or before `start`) it registers nothing. An adapter's `onBeforeRouteLeave` and `onBeforeRouteUpdate` call it when the component mounts and call the remover when it unmounts.

```ts
type RouteGuardKind = "leave" | "update"
function routeGuard(kind: RouteGuardKind, entry: string | undefined, fn: NavigationGuard): () => void
```

### `navigationBlocker`, `NavigationBlocker`, `BlockerArgs`

Registers `fn` as a blocker on the navigator of the page and returns its remover; with no navigator it registers nothing. `fn` is asked after `onBeforeNavigate` of every navigation but a form's, in registration order: `true` blocks it, `false` lets it go, a promise is awaited (a back or forward is undone with `history.go` while it waits and repeated once all blockers let it go). An adapter's `usePreventNavigate` calls it.

```ts
interface BlockerArgs {
  from: ResolvedRoute
  to: ResolvedRoute | null
  type: NavigationType
}
type NavigationBlocker = (args: BlockerArgs) => boolean | Promise<boolean>
function navigationBlocker(fn: NavigationBlocker): () => void
```

### `createBlocker`, `Blocker`, `BlockerStore`, `ShouldBlock`, `UseBlockerOptions`

The store behind every adapter's `useBlocker`. `start()` registers its blocker with `navigationBlocker` and, unless `beforeUnload: false`, a `beforeunload` listener that calls `preventDefault()`, present only while `shouldBlock({ from, to: null, type: "leave" })` is true and skipped for an unload the navigator let go or a form submission's; it returns the remover, which also answers a blocked navigation `true`. `sync()` asks `shouldBlock` for `leave` again and adds or removes that listener; the adapter calls it after each render or in an effect, and the store calls it on document `input` and `change` and after each navigation. A blocked navigation that another one supersedes turns the store `unblocked`. `get()` is the current `Blocker`, a new object on every change, which `subscribe` reports. `setOptions` replaces `shouldBlock` and `beforeUnload` for the next navigation (React and Preact call it on each render).

```ts
type ShouldBlock = (args: BlockerArgs) => boolean
interface UseBlockerOptions {
  shouldBlock: ShouldBlock
  beforeUnload?: boolean
}
interface Blocker {
  state: "unblocked" | "blocked" | "proceeding"
  location?: ResolvedRoute
  proceed(): void
  reset(): void
}
interface BlockerStore {
  get(): Blocker
  subscribe(listener: () => void): () => void
  setOptions(options: ShouldBlock | UseBlockerOptions): void
  sync(): void
  start(): () => void
}
function createBlocker(options: ShouldBlock | UseBlockerOptions): BlockerStore
```

### `registerSnapshot`, `SnapshotOptions`

What every adapter's `useSnapshot` calls: registers `{ key, capture, restore }` and returns its remover; with no navigator it registers nothing. The first registration watches the page's navigator: before a navigation commits, every live `capture()` is kept (as a payload-serialized copy) under the history key of the page it leaves; after a `popstate` navigation or the first page of a reload (`enter`), each live `restore` whose `key` that entry holds gets its value, and a key that registers later, before the next navigation, gets it when it registers. A value over 65 536 characters serialized is logged and not kept, and a cookie change drops every value. On `pagehide` the entry on screen is captured and the map is written to `sessionStorage` item `hamur:snapshot` (at most 100 history keys, the oldest dropped).

```ts
interface SnapshotOptions<T> {
  capture: () => T
  restore: (value: T) => void
}
function registerSnapshot<T>(key: string, options: SnapshotOptions<T>): () => void
```

## Adapter API types

The types that app code names and that every adapter re-exports under the same name (`import type { RouterApi } from "@hamur/adapter-react"`). They are defined here once, so an adapter imports them and never declares its own.

### `RouteValue`, `RouterApi`, `NavigateOptions`, `NavigationState`, `GetCachedData`, `GetCachedDataCause`, `AsyncDataHandler`, `FetchRequest`, `ErrorBoundaryFallbackProps`, `RouteState`, `RenderMode`

```ts
type RouteValue = {
  path: string
  fullPath: string
  params: ResolvedRoute["params"]
  query: ResolvedRoute["query"]
  hash: string
  name: string
  meta: ResolvedRoute["meta"]
  matched: RouteMatch[]
  status: number
  error: ErrorPageProps | undefined
  renderMode: RenderMode
  state: Record<string, unknown>
  key: string
  navigationType: "initial" | "push" | "replace" | "pop"
  mask: string | undefined
}

type RenderMode = "ssr" | "spa" | "prerendered"
type RouteState = Pick<RouteValue, "status" | "error" | "renderMode" | "state" | "key" | "navigationType" | "mask">

interface NavigateOptions {
  replace?: boolean
  scroll?: boolean
  external?: boolean
  document?: true
  shallow?: boolean
  state?: Record<string, unknown>
  refreshAll?: boolean
  keepFocus?: boolean
  mask?: string
  unmaskOnReload?: boolean
  viewTransition?: boolean | { types: readonly string[] }
  block?: boolean
}

type RouterApi = Pick<
  Navigator,
  | "navigate"
  | "push"
  | "replace"
  | "back"
  | "forward"
  | "go"
  | "prefetch"
  | "refresh"
  | "resolve"
  | "beforeEach"
  | "afterEach"
  | "onError"
  | "isReady"
  | "getRoutes"
  | "hasRoute"
  | "canGoBack"
  | "pushState"
  | "replaceState"
> & {
  readonly revalidation: "idle" | "loading"
  readonly currentRoute: ResolvedRoute
}

interface NavigationState {
  state: "idle" | "loading" | "submitting"
  pending: boolean
  to?: string
  formMethod?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  formAction?: string
  formData?: FormData
  formEncType?: "application/x-www-form-urlencoded" | "multipart/form-data" | "application/json"
  json?: unknown
  revalidation?: "idle" | "loading"
  type?: NavigationType
  from?: ResolvedRoute
  complete?: Promise<void>
}

type GetCachedDataCause = "initial" | "refresh:hook" | "refresh:manual" | "watch"
type GetCachedData<T = unknown> = (
  key: string,
  app: Omit<AppContext, "head">,
  ctx: { cause: GetCachedDataCause },
) => T | undefined
type AsyncDataHandler<R> = (ctx: ReadContext) => R | Promise<R>

interface FetchRequest extends Omit<FetchOptions, "query" | "body"> {
  query?: FetchOptions["query"] | (() => FetchOptions["query"])
  body?: unknown
}

interface ErrorBoundaryFallbackProps {
  error: unknown
  reset: () => void
}
```

`RouterApi` has the signatures of the navigator: `navigate(to, options?)`, its alias `push`, and `replace(to, options?)` return `Promise<NavigationFailure | undefined>`, `refresh()`, with keys, a function and its input or a list of functions as well, and `isReady()` return `Promise<void>`, `prefetch(to, options?)` returns `Promise<PrefetchResult>`, and `back()`, `forward()` and `go(delta)` return `void`; `resolve(to)` returns a `ResolvedLocation` (below); `beforeEach`, `afterEach` and `onError` return their remover; `getRoutes()` returns `RouteListEntry[]` and `hasRoute(name)` a boolean; `revalidation` and `currentRoute` are read when you access them. `RouteValue` is the fields of `ResolvedRoute`; once `hamur typegen` wrote `HamurRoutes` and `HamurSearch`, `name` is the union of the route names and `params` and `search` are the route's types for a narrowed `name` (`if (route.name === "blog-slug") route.params.slug`), `string` and the record of `ResolvedRoute` before. The wrappers a library needs, such as `Accessor<…>` or `Ref<…>`, stay in the adapter.

### `Navigation`, `NavigationType`, `BeforeNavigateHook`, `NavigateHook`, `AfterNavigateHook`

One client navigation as the navigation hooks see it. `type` is `"enter"` for the first page of the document, `"link"` for an intercepted `<a>` click, `"goto"` for `navigate`, `push`, `replace`, `navigateTo` and every redirect, `"popstate"` for back and forward, `"form"` for a GET form and a submission's navigation, and `"leave"` for the document unloading. `from` is `null` for `enter`; `to` is `null` for `leave` and for a target that is no page (a full load), and is known once the target's route is resolved. `delta` is set for `popstate`. `willUnload` is `true` for `leave` and for a navigation that ends in a full load. `complete` resolves after the commit and rejects with a `NavigationFailure` (cancelled or superseded) or the error shown; a full load leaves it pending. `cancel()` works only inside `onBeforeNavigate`: the URL and the page stay, a back or forward is undone, and for `leave` the browser asks the user to stay.

```ts
type NavigationType = "enter" | "link" | "goto" | "popstate" | "form" | "leave"
interface Navigation {
  type: NavigationType
  from: ResolvedRoute | null
  to: ResolvedRoute | null
  delta?: number
  willUnload: boolean
  complete: Promise<void>
  cancel(): void
}
type BeforeNavigateHook = (navigation: Navigation) => void
type NavigateHook = (navigation: Navigation) => void | Promise<void>
type AfterNavigateHook = (navigation: Navigation) => void
```

### `ResolvedLocation`, `NavigationGuard`, `NavigationGuardResult`, `NavigationFailure`, `AfterEachHook`, `RouterErrorHandler`, `RouteListEntry`

The types of the router calls. `resolve(to)` gives a `ResolvedLocation`: `href` with `app.baseURL`, `path` without it, `name` and `params` of the page it matches (none and `{}` when it matches no page), `query` and `hash`; an unknown route name or a missing param throws as `locationHref` does. A guard returns `false` to cancel, an app path or a `RouteLocation` to redirect (through the checks of a middleware redirect, so a loop ends on the error page: at once with `Redirect loop: "<to>" was reached twice in one navigation` when the target is the page being loaded, else after 20 redirects with `Redirect loop: 20 redirects in one navigation, the last one to "<to>"`), anything else to go on; a throw shows the error page. `afterEach` runs once per navigation that reached its route: after the commit with no `failure`, or with `{ type: "cancelled" }` when a middleware or guard cancelled it, or `{ type: "superseded" }` when a newer navigation, submission or a back/forward started first. `onError` gets each error a navigation shows or reloads for, with the target route once it is known.

```ts
interface ResolvedLocation {
  href: string
  path: string
  name?: string
  params: Record<string, string | string[]>
  query: Record<string, string | string[]>
  hash: string
}
type NavigationGuardResult = void | boolean | string | RouteLocation
type NavigationGuard = (
  to: ResolvedRoute,
  from: ResolvedRoute,
) => NavigationGuardResult | Promise<NavigationGuardResult>
interface NavigationFailure {
  type: "cancelled" | "superseded"
}
type AfterEachHook = (to: ResolvedRoute, from: ResolvedRoute, failure?: NavigationFailure) => void
type RouterErrorHandler = (error: HamurError, to: ResolvedRoute | undefined) => void
interface RouteListEntry {
  name: string
  path: string
}
```
