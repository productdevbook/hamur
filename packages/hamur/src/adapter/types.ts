import type { BunPlugin } from "bun"
import type { AppContext } from "../app/app.ts"
import type { HamurError } from "../app/error.ts"
import type { Head, HeadInput } from "../app/head.ts"
import type { RouteLocation } from "../app/location.ts"
import type { Middleware } from "../app/middleware.ts"
import type { Navigator } from "../app/navigator/index.ts"
import type { PageTransition } from "../app/transition.ts"
import type { ViewTransitionOption } from "../app/view-transition-option.ts"
import type { RouteValue } from "./api.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import type { TransformContext, TransformResult } from "../build/transform-chain.ts"
import type { ModuleHooks } from "../kit/module.ts"
import type { HamurLayouts, HamurPageMeta } from "../app/registry.ts"
import type { MarkdownDocument } from "../markdown/parse.ts"
import type { MdHeading } from "../markdown/ast.ts"
import type { TocLink } from "../markdown/toc.ts"
import type { ReadRecord } from "../shared/page-reads.ts"

/** The keys of a registry interface typegen filled, `string` while it is empty. */
type NameOf<T> = [keyof T] extends [never] ? string : keyof T & string

/** A layout of `HamurLayouts`, any string while typegen wrote none. */
export type LayoutName = NameOf<HamurLayouts>

interface KnownPageMeta {
  /** The layout, `false` for none, or `{ name, props }` with the props the layout gets. */
  layout?: LayoutName | false | { name: LayoutName | false; props?: Record<string, unknown> }
  /** The middleware this page runs, imported functions; a folder config's run first. */
  middleware?: Middleware | Middleware[]
  /** `false` answers the shell, `"data-only"` runs the loads on the server and renders the page in the browser; a function decides per request on the server. A child less restrictive than a parent is raised to the parent's value. */
  ssr?:
    | boolean
    | "data-only"
    | ((ctx: {
        params: Record<string, string | string[]>
        query: Record<string, string | string[]>
      }) => boolean | "data-only")
  /** `false` makes the page script-free in every adapter; an adapter's `render` reads it as `ctx.route.meta.scripts`. */
  scripts?: false
  /** A server-only page: its code is left out of the client build and its markup never hydrates; a literal the build reads. */
  serverOnly?: true
  /** `"islands"` makes an island page, whose document hydrates only the `Island`s it renders, and needs `islands`; `"full"` hydrates the whole page. Absent, the page above decides, then `app.hydrate`. A literal the build reads. */
  hydrate?: "full" | "islands"
  /** What an invalid query does: `"error"` answers 400, `"strip"` drops the keys the issues name and validates again. */
  searchError?: "error" | "strip"
  /** `false`: only the paths the page's `entries` list exist, any other answers 404; a literal the build reads. */
  dynamicParams?: boolean
  /** Overrides `app.data.staleTime` for this page's client loader-data cache entries; the innermost page wins. */
  staleTime?: number
  /** Overrides `app.data.gcTime`. */
  gcTime?: number
  /** This page's own head, pushed in the `"route"` layer on the server and after each navigation; `titleTemplate` may be a function. */
  head?: HeadInput
  /** The page mounts again when this changes; a function gets the route. */
  key?: string | ((route: RouteValue) => string)
  /** A param schema per param name; the route's `params` hold the outputs, and an issue answers 404. */
  params?: Record<string, StandardSchemaV1>
  /** `false` answers 404 and a returned error is thrown, before any middleware. */
  validate?: (route: RouteValue) => boolean | HamurError | Promise<boolean | HamurError>
  /** `false` renders the page without its parent pages and pathless group layouts, the name of one keeps the parents down to that one; a literal the scanner reads at build, so `parents: someConst` fails the build. */
  parents?: boolean | string
  /** `true` passes the route's params (after `meta.params`) as props to the page component. */
  props?: boolean
  /** Replaces the path the file gives; a literal the build reads, so `path: someConst` fails the build. */
  path?: string
  /** More paths that serve this page under its name, with its params; a literal the build reads. */
  alias?: string | string[]
  /** Answers this page's path with a redirect (307 unless `status` says otherwise) without loading the page; a literal the build reads. */
  redirect?: string | { to: string; status?: 301 | 302 | 303 | 307 | 308 }
  /** `false` renders the page without `app/app.<ext>`. */
  appRoot?: false
  /** Renders the page in `app/documents/<name>.html`, a template that holds `<!--hamur-head-->` and `<!--hamur-body-->`. */
  document?: string
  /** `false` turns the page transition off, `true` is the app's, an object merges over `app.pageTransition` key by key; a middleware may set it on `to.meta`. */
  pageTransition?: boolean | PageTransition
  /** As `pageTransition`, for a layout swap. */
  layoutTransition?: boolean | PageTransition
  /** `false` turns the view transition off for this page, `true` and `"always"` turn it on, an object adds `types`; unset: the app's. */
  viewTransition?: ViewTransitionOption
  /** `true` keeps the page's component instances when a navigation leaves it, `false` never; unset: `app.keepalive`. */
  keepalive?: boolean
  /** ms the navigation to this page loads before `pending` turns true; overrides `app.navigation.pendingMs`. */
  pendingMs?: number
  /** ms its commit waits after `pending` turned true, while the pending state is shown; overrides `app.navigation.pendingMinMs`. */
  pendingMinMs?: number
  /** `true` says a navigation to this page should not wait; in `hamur dev` one that waits more than 200 ms with no pending component and no prefetched data logs a warning. */
  instant?: boolean
  /** `false`, or a function that returns `false`, keeps the scroll position on a navigation into this page; default `true`. A `scrollBehavior` reads it itself. */
  scrollToTop?: boolean | ((to: ResolvedRoute, from: ResolvedRoute) => boolean)
}

/** The known keys and, until the app declares its own in `HamurPageMeta`, any other key. */
export type PageMeta = KnownPageMeta &
  ([keyof HamurPageMeta] extends [never] ? { [key: string]: unknown } : HamurPageMeta)

/** What a route reads: a page without `meta`, one written without `satisfies` and the error route have none of the app's keys. */
type PageMetaRead = KnownPageMeta &
  ([keyof HamurPageMeta] extends [never] ? { [key: string]: unknown } : Partial<HamurPageMeta>)

export interface ResolvedRoute {
  name: string
  path: string
  fullPath: string
  params: Record<string, string | string[]>
  query: Record<string, string | string[]>
  /** The validated query of the chain's search schemas; equal to `query` when no page exports `search`. */
  search: Record<string, unknown>
  hash: string
  meta: PageMetaRead
  matched: RouteMatch[]
  /** The group folders of the matched page file, without parentheses, outermost first. */
  groups?: string[]
  /** Set by the navigator: `history.state.hamurState` of the entry on screen, `{}` when it holds none. */
  state?: Record<string, unknown>
  /** Set by the navigator: the `hamurKey` of the entry on screen. */
  key?: string
  /** Set by the navigator: how the entry on screen was reached; `"initial"` for the document's first. */
  navigationType?: "initial" | "push" | "replace" | "pop"
  /** Set by the navigator: the app path in the address bar while the entry on screen is masked. */
  mask?: string
}

/** One entry of `route.matched`, outermost first; the same on the server and in the browser. */
export interface RouteMatch {
  name: string
  path: string
  /** The page module's own `meta`, not merged with its parents; `{}` when it exports none. */
  meta: PageMetaRead
  /** The group folders of this page file; absent when it is in none. */
  groups?: string[]
  /** The page module's `searchRetain`; absent when it exports none. */
  searchRetain?: readonly string[]
}

/** Typed loosely. */
export type { HamurError }
export type Payload = Record<string, unknown>

export interface AdapterBuildContext {
  target: "client" | "server"
  dev: boolean
  /** False outside `hamur dev`, with `devServer.hmr: false` and for an island library, whose islands the core mounts again: the adapter emits no HMR code. */
  hmr: boolean
  rootDir: string
  buildDir: string
  /** The absolute folders whose files the adapter compiles: for the framework its `srcDir` and each layer's, for an island library its `app/islands/<library>/` folders in the app and every layer. */
  roots?: string[]
  /** For the framework, the island libraries' folders under its `roots`; otherwise empty. The core always sets both. */
  excluded?: string[]
  /**
   * Set with `target: "server"` in the build that lists a page's stylesheets: a component imports each of its style blocks by its
   * style id as with `target: "client"`, and the id loads `styleMark(id)`, not the block's CSS.
   */
  styleMarks?: true
  /** `experimental.svelteAsync`: the svelte adapter compiles with Svelte's `experimental.async`, the framework's files or `app/islands/svelte/`. */
  svelteAsync?: boolean
  /** `experimental.reactCompiler`: the react adapter runs Bun's React Compiler in a build and under `hamur dev`. */
  reactCompiler?: boolean
  /** `react`: set in an app of the react adapter; `strictMode` is `false` in a build whatever the config says. */
  react?: { strictMode: boolean; identifierPrefix?: string }
  /** Compiles a `scss`, `sass`, `less`, `styl` or `stylus` style block of `file` to CSS; set by `@hamur/css` through `setStylePreprocessor`, absent without it. */
  preprocessStyle?(input: {
    lang: string
    code: string
    file: string
  }): Promise<{ code: string; dependencies: string[] }>
}

/** A source rewrite the core runs as a loader step of the transform chain, before `enforce: "pre"` transforms. */
export interface AdapterTransform {
  /** Shown in `hamur dev --debug` lines; an adapter keeps its plugin's old name. */
  name: string
  /** What the step may see, tested on `ctx.id`; `node_modules` is the transform's own test. */
  filter: { id: RegExp }
  /** Part of `hamur dev`'s cache key for module `id`; changes when the output depends on more than the code, such as a `templateUrl` file the step reads. */
  version?(id: string): number | string
  transform(code: string, ctx: TransformContext): TransformResult | Promise<TransformResult>
}

/**
 * An occurrence of a binding that keeps its island on the server: `renders` for an `Island` the server renders (another
 * literal `on`, or children), `on` for an `on` the build cannot read, `spread` for an `Island` with a spread or an attribute
 * the reader cannot read, `value` for any other occurrence, `unused` for a binding with none.
 */
export interface KeptUse {
  binding: string
  /** In the source `islandUses` was given. */
  offset: number
  kind: "renders" | "on" | "spread" | "value" | "unused"
  /** For `on`: the text that sets it, `on={cond ? "only" : "load"}`. */
  on?: string
}

/** What `islandUses` read: the bindings that are only, and the occurrences that keep the others. */
export interface IslandUses {
  only: ReadonlySet<string>
  kept: readonly KeptUse[]
}

/** The adapter contract this hamur implements; it goes up only when a change breaks an adapter that type-checked before. */
export const ADAPTER_CONTRACT = 2

export interface Adapter {
  name: string
  /** The `ADAPTER_CONTRACT` the adapter was written for; the core loads it only when the two are equal. */
  contract: number
  extensions: string[]
  clientEntry: string
  serverEntry: string
  plugins?(ctx: AdapterBuildContext): BunPlugin[]
  /** Source rewrites run in the chain, after `hamur:functions`; each adapter's see only the files of its library. */
  transforms?(ctx: AdapterBuildContext): AdapterTransform[]
  /**
   * The server build: the names of `bindings`, each an island `source` imports, that `source` renders only with `on="only"`, so
   * the server bundle holds the island's reference instead of its code. It reads text and runs no code; `onlyIslandUses` of
   * `hamur/adapter/build` reads the markup and the call forms. Without it every island such a file imports keeps its code.
   * `kept` says why each other binding keeps its island, for `--debug`; a bare set gives no reason.
   */
  islandUses?(source: string, file: string, bindings: readonly string[]): IslandUses | ReadonlySet<string>
  /** Build hooks in the form of a module's `hooks`, registered before `modules:done` and run in the Hamur context. */
  hooks?: ModuleHooks
  jsx?: { runtime: "automatic"; importSource: string; development?: boolean }
  peers: string[]
  errorPage?: string
  /** The Trusted Types policies the library itself creates, written into `trusted-types` after `hamur`. */
  trustedTypesPolicies?: string[]
  /** `./logo.svg?component`; `types` is the default export's type, `module` the source of a component rendering one sanitised SVG. */
  svgComponent?: { types: string; module(svg: SvgSource): { contents: string; extension: string } }
  /** The source of the component a Markdown page (`app/pages/**\/*.md`) default-exports: its `MarkdownTree` over `document.ast`; without it a Markdown page fails the scan. */
  markdownComponent?: { module(source: MarkdownSource): { contents: string; extension: string } }
  /** MDX pages and `.mdx` imports: the core compiles them with `@mdx-js/mdx` to this library's JSX runtime calls (`jsxImportSource`) or, with `jsx`, to JSX this adapter's own transform compiles; without it an `.mdx` file fails. */
  mdx?: {
    /** MDX's `jsxImportSource`: the output calls `<jsxImportSource>/jsx-runtime`. */
    jsxImportSource?: string
    /** The output keeps its JSX for this adapter's own transform, whose filter takes `.mdx`. */
    jsx?: boolean
    /** The type of an `.mdx` import's default export, as a type expression. */
    componentType: string
    /** Code appended to a compiled MDX page that default-exports the page component around `MDXContent` and writes its head with the library's `useHead`. */
    page(source: MdxPageSource): string
  }
  /** Whether a page streams when its route rule sets no `stream`; absent means true. */
  stream?: boolean
  /** The source of the module an import of a server-only component resolves to in each build; without it such a file is refused like any `.server` file. */
  serverComponent?: { module(component: ServerComponentSource): { contents: string; extension: string } }
  /** The source of the module an import of a client-only component resolves to in each build; without it a `.client` file keeps the stub, whose exports are `undefined` on the server. */
  clientComponent?: { module(component: ClientComponentSource): { contents: string; extension: string } }
  /** The module exporting `hydrateIsland`, `mountIsland`, `unmountIsland` and optionally `updateIsland` (`AdapterIslandEntry`); without it the adapter renders no island page. */
  islandEntry?: string
  /** Whether the island entry reads `IslandContext.app`; absent means true. `false`: its islands start without the islands' app, and their `ctx.app` throws. */
  islandApp?: boolean
  /** The module that renders kept units. The client entry imports it with the core's keep-alive feature (statically when `app.keepalive` is on, else when a page asks) and hands it to `installKeepAlive`; the server entry imports it itself. */
  keepAliveOutlet?: string
  /** Whether its `Await` writes a held value (`isHeld`) as its fallback and lets the render end without it; without it the build refuses a `prerender: "shell"` route. */
  shells?: boolean
  /** The server's document resumes with no component code: `hamur build`'s client loads no route module until the first navigation, and its entry may wait for the first link event; `hydrate` gets `{ components: [] }` as `ctx.tree`. */
  resumes?: true
  /** The modules each module of the client build loads with `import()` while the library renders it in the browser, by the metafile's `inputs` keys; called once per `hamur build`, and a navigation preloads a route's in one round. */
  renderImports?(input: RenderImportsInput): Record<string, string[]>
}

/** What `Adapter.renderImports` is given: the client build as `Bun.build` returned it, before Hamur names the chunks. */
export interface RenderImportsInput {
  metafile: Bun.BuildMetafile
  /** The directory the metafile's `inputs` keys are relative to: `process.cwd()` of the build. */
  cwd: string
}

/** A server-only component `app/components/**\/<Name>.server.<ext>` as the build hands it to `Adapter.serverComponent`. */
export interface ServerComponentSource {
  /** The `componentName` of the path without `.server`: the endpoint's `<Name>` and the `name` attribute of `hamur-component`. */
  name: string
  target: "client" | "server"
  /** Absolute path of the component file, given on the server only: the client module never imports it. */
  file?: string
}

/** A client-only component `app/components/**\/<Name>.client.<ext>` as the build hands it to `Adapter.clientComponent`. */
export interface ClientComponentSource {
  /** The `componentName` of the path without `.client`. */
  name: string
  target: "client" | "server"
  /** Absolute path of the component file, given on the client only: the server module never imports it. */
  file?: string
}

/** A Markdown page as the build hands it to `Adapter.markdownComponent`. */
export interface MarkdownSource {
  document: MarkdownDocument
  /** Absolute path of the `.md` file. */
  file: string
  /** Component name → absolute file, for the component nodes the document names that `app/components/content/` provides. */
  components: Record<string, string>
  /** Config `markdown.html`, or a `markdown:highlight` hook returned HTML for this page: the page renders its `html` nodes as raw HTML. */
  html: boolean
  /** Relative image `src` as written → absolute file, set when the document has any; `markdownPageCode` imports them. */
  assets?: Record<string, string>
  /** The module whose `getSizes` writes those images' URLs, `@hamur/image/<library>`, when `@hamur/image` is installed. */
  imageModule?: string
}

/** An MDX page as the build hands it to `Adapter.mdx.page`. */
export interface MdxPageSource {
  /** Absolute path of the `.mdx` file. */
  file: string
  /** Frontmatter `title`, else the text of the first `h1`; unset when frontmatter `meta.head` sets the title. */
  title?: string
  /** Frontmatter `description`. */
  description?: string
}

/** An SVG file after the core sanitised it; an `{ id }` part is an id defined in the file, to prefix per rendered instance. */
export interface SvgSource {
  /** The root `<svg>`'s attributes. */
  attrs: Record<string, SvgValue>
  /** Elements and text; no `<style>` and no `class`. */
  children: SvgNode[]
  /** The file has no `aria-hidden`, `aria-label`, `aria-labelledby` or `<title>` of its own: the root gets `aria-hidden="true"` unless the props give `title`, `aria-label` or `aria-labelledby`. */
  decorative: boolean
  /** Absolute path of the file, for errors. */
  file: string
}

/** An element's `style` is its own list, never an attribute string to split again; absent when no declaration is kept. */
export type SvgNode = SvgValue | { tag: string; attrs: Record<string, SvgValue>; style?: SvgStyle; children: SvgNode[] }

/** `style` declarations in order: a lower-case SVG presentation property and a value with no `;`. */
export type SvgStyle = Array<{ name: string; value: SvgValue }>

export type SvgValue = string | Array<string | { id: string }>

/** `id` of the `app/app.<ext>` entry of `RenderTree.components`; `:` never occurs in a route name. */
export const APP_ROOT_ID = "app:root"

/** One level of `RenderTree.components`; an adapter renders each with the next as its child. */
export interface RenderEntry {
  id: string
  component: unknown
  props?: Record<string, unknown>
  /** `meta.key`, or a route template's path; an adapter keys the element by it so it mounts again when it changes. */
  key?: string
  /** Set on a page entry a route boundary or not-found component covers; render one in place of the level when the level's render throws (`routeBoundary`). Each is a component, or in the browser a promise of one while its chunk loads; a chunk that failed takes its key out. */
  boundary?: { error?: unknown; notFound?: unknown }
  /** Set on the entry that shows a caught error, a route boundary (`"error"`) or a not-found component (`"not-found"`); its props are `{ error, clearError }` and `useError()` below it returns `error`. */
  caught?: "error" | "not-found"
  /** The last entry of a client navigation's tree while it loads (`<route>:pending`); render it in that place and swap it for the page on the next `update`, keeping the levels above mounted. */
  pending?: true
  /** On a page with slots, the tree of each slot by name, which `Outlet name="<slot>"` renders; a slot with nothing to show has `{ components: [] }`. */
  outlets?: Record<string, RenderTree>
  /** The kept units this entry's outlet renders hidden beside its current child, least recently shown first; while keep-alive is on in the app, `[]` on every entry whose outlet renders a page level, so the outlet keeps one shape. */
  kept?: KeptUnit[]
  /** The keep-alive key of this page entry when its route has `meta.keepalive`; it is kept when it leaves. */
  keepalive?: string
  /** The `markdownPage` export of a Markdown or MDX page: its frontmatter, headings and table of contents. */
  markdownPage?: { frontmatter: Record<string, unknown>; headings: MdHeading[]; toc: TocLink[] }
  /** What the build read of the `reads` of this page or layout, which `dataOfLevel` compares with a declaration. */
  reads?: Readonly<Record<string, ReadRecord>>
}

/** A page subtree a navigation left, kept with its component instances in the outlet of the entry above it. */
export interface KeptUnit {
  /** The keep-alive key: the entry id and its params, or its id and `meta.key`. */
  key: string
  /** The subtree from the kept page entry down, as last shown. */
  tree: RenderTree
  /** The payload it was last shown with; `useData()` inside reads it. */
  payload: Payload
  /** The route it was last shown with; `useRoute()` inside reads it. */
  route: ResolvedRoute
}

export interface RenderTree {
  /** Outermost first: the app root (`APP_ROOT_ID`, only when the app has one), the layout (`layout:<name>`), then the pages; an entry with `caught` (`<route>:error`, `<route>:not-found`, `<parent>:outlet-not-found`, `:not-found`) ends the tree in the failing route's place, an entry with `pending` (`<route>:pending`) in the place of the first page not on screen. */
  components: RenderEntry[]
  error?: HamurError
  /** On an outlet's tree only, when it renders another route than the page: `useRoute()` inside it is this route. */
  route?: ResolvedRoute
  /** On an outlet's tree only, when its slot has a page for the URL: the path it matched, its params, and the records of the chain down to the slot's owner and of the slot's chain. `layoutSegments` reads it. */
  match?: { path: string; params: ResolvedRoute["params"]; matched: Pick<RouteMatch, "name" | "path">[] }
  /** The kept units of the top level, beside the first entry, when it is a page (no layout and no app root). */
  kept?: KeptUnit[]
}

export interface RenderContext {
  url: URL
  route: ResolvedRoute
  tree: RenderTree
  payload: Payload
  head: Head
  app: AppContext
  stream: boolean
  /** `app.baseURL` with one trailing slash (`"/"` by default); `Link` and `useRouter()` put app paths under it. */
  baseURL: string
  /** The based href of an app path or a named route, built from the server's route table; an unknown name or a missing required param throws. `Link` uses it for `to`. */
  href(to: string | RouteLocation): string
  /** The request's CSP nonce, set only when the app set a valid `event.context.nonce`; write it on every inline `<script>` the library emits. */
  nonce?: string
  /** Set only on a hash document; push `await cspHash(text)` for each executed inline `<script>` the library writes. */
  scriptHashes?: string[]
}

export interface RenderResult {
  body: string | ReadableStream<Uint8Array>
  head?: string
  /** Server-rendered teleport content: target selector (`#teleports`, `body`) to HTML. */
  teleports?: Record<string, string>
  /** Placeholders an adapter wrote for deferred values it cannot swap itself (html). */
  deferred?: Array<{
    id: number
    value: Promise<unknown>
    render(settled: { value: unknown } | { error: unknown }): string
  }>
}

export interface ClientContext {
  url: URL
  route: ResolvedRoute
  tree: RenderTree
  payload: Payload
  head: Head
  app: AppContext
  navigator: Omit<Navigator, "destroy">
  /** `app.baseURL` with one trailing slash, as in `RenderContext`. */
  baseURL: string
  /** As in `RenderContext`, built from the navigator's route table. */
  href(to: string | RouteLocation): string
  /** The element with id `app.rootId` that the app renders into. */
  root: Element
  /** Replaces the children of `root` with `html`, through the core's Trusted Types policy `hamur`. */
  setRootHTML(html: string): void
}

export interface AdapterServerEntry {
  render(ctx: RenderContext): Promise<RenderResult>
  /** Renders `component` with `props` as a root of its own, its ids prefixed with `ctx.idPrefix`; an island page needs it. */
  renderComponent?(
    component: unknown,
    props: Record<string, unknown>,
    ctx: ComponentRenderContext,
  ): Promise<{ html: string; head?: string }>
}

/** What `renderComponent` renders a root with: the request's app, URL and route. */
export interface ComponentRenderContext {
  app: AppContext
  url: URL
  route: ResolvedRoute
  baseURL: string
  /** `RenderContext.href` for a path, so an island's links and forms get the page's `output` of `app/reroute.ts`; absent for a root no page holds. */
  href?(path: string): string
  /** The island's `uid`: React `identifierPrefix`, Vue `config.idPrefix`, Solid `renderId`, Svelte `idPrefix`. */
  idPrefix: string
  nonce?: string
  /** Set only on a hash document, as `RenderContext.scriptHashes`; push `await cspHash(text)` for each executed inline `<script>` the island writes. */
  scriptHashes?: string[]
  /** server-rendered children. */
  slots?: { default?: string }
}

/** What the islands runtime hands each island: one app context for the islands of the page, made from its payload. */
export interface IslandContext {
  app: AppContext
  route: ResolvedRoute
  baseURL: string
  /** As in `ComponentRenderContext`; absent when the adapter sets `islandApp: false`. */
  href?(path: string): string
  idPrefix: string
  slots: { default?: string }
  /** The page's navigation, given on a fully hydrated page: `to` carries `app.baseURL`. Absent on an island page. */
  navigator?: { navigate(to: string | RouteLocation, options?: { replace?: boolean }): Promise<void> }
}

/** The module `Adapter.islandEntry` names; it does not import the navigator. */
export interface AdapterIslandEntry {
  hydrateIsland(
    el: Element,
    component: unknown,
    props: Record<string, unknown>,
    ctx: IslandContext,
  ): void | Promise<void>
  mountIsland(el: Element, component: unknown, props: Record<string, unknown>, ctx: IslandContext): void | Promise<void>
  unmountIsland(el: Element): void
  /** Renders the live island in `el` with new props and keeps its state; a swap calls it for a kept island whose props changed and that has no `persist-props`. */
  updateIsland?(el: Element, props: Record<string, unknown>): void | Promise<void>
}

export interface AdapterClientEntry {
  hydrate(ctx: ClientContext): void | Promise<void>
  mount(ctx: ClientContext): void | Promise<void>
  update(ctx: ClientContext): void | Promise<void>
  /** The elements of the page and the layout in `ctx`; without it the core reads them from the update's mutations. */
  transitionTargets?(ctx: ClientContext): { page?: Element[]; layout?: Element[] }
  /** `update` may be called before the `hydrate` promise resolved, which replaces the hydration in progress. */
  hydrationCanBeAborted?: boolean
  /** Receives the module `Adapter.keepAliveOutlet` names, before the first tree that holds kept units reaches `hydrate`, `mount` or `update`. */
  installKeepAlive?(outlet: object): void
}
