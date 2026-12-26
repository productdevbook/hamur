import type { AppContext } from "./app.ts"
import type { ComponentRenderContext } from "../adapter/types.ts"
import type { HydrateOn } from "./hydrate-on.ts"
import { parse } from "../shared/parse.ts"
import { stringify, type TaintCheck } from "../shared/stringify.ts"
import { appGlobal, chunkPrefix } from "../shared/app-id.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3028 } from "../shared/diagnostics/client/HAMUR_E3028.ts"
import { HAMUR_E3030 } from "../shared/diagnostics/client/HAMUR_E3030.ts"
import { HAMUR_E3031 } from "../shared/diagnostics/client/HAMUR_E3031.ts"
import { HAMUR_E3032 } from "../shared/diagnostics/client/HAMUR_E3032.ts"
import { HAMUR_E3033 } from "../shared/diagnostics/client/HAMUR_E3033.ts"
import { HAMUR_E3034 } from "../shared/diagnostics/client/HAMUR_E3034.ts"
import { HAMUR_E3035 } from "../shared/diagnostics/client/HAMUR_E3035.ts"
import { HAMUR_E3036 } from "../shared/diagnostics/client/HAMUR_E3036.ts"
import { HAMUR_E3037 } from "../shared/diagnostics/client/HAMUR_E3037.ts"
import { HAMUR_E3038 } from "../shared/diagnostics/client/HAMUR_E3038.ts"
import { HAMUR_E3075 } from "../shared/diagnostics/client/HAMUR_E3075.ts"
import { logClient } from "./client-log.ts"
import { islandScope } from "./island-link.ts"
import { peekPart } from "./parts.ts"
import {
  BUILT_IN_DIRECTIVES,
  DIRECTIVE_CHUNKS,
  ISLAND_ELEMENT,
  LIBRARY_CHUNKS,
  SLOT_ELEMENT,
  SLOT_UID,
} from "./island-keys.ts"

export {
  BUILT_IN_DIRECTIVES,
  DIRECTIVE_CHUNKS,
  ISLAND_APP_CHUNK,
  ISLAND_ELEMENT,
  LIBRARY_CHUNKS,
  SLOT_ELEMENT,
  SLOT_UID,
} from "./island-keys.ts"

/** Every name `addIslandDirective` refuses. */
export const RESERVED_DIRECTIVES: ReadonlySet<string> = new Set([...BUILT_IN_DIRECTIVES, "load", "only", "never"])

/**
 * The island directives modules add, name → the type of their options; typegen fills it from `addIslandDirective`:
 * `declare module "hamur/adapter" { interface HamurIslandDirectives { hover: { delay?: number } } }`.
 */
export interface HamurIslandDirectives {}

type ModuleOn = {
  [K in keyof HamurIslandDirectives & string]: K | { [P in K]: HamurIslandDirectives[K] }
}[keyof HamurIslandDirectives & string]

/** The `on` of `Island`: a hydration trigger but `"never"`, `"only"`, or a directive a module adds. */
export type IslandOn = Exclude<HydrateOn, "never"> | "only" | ModuleOn

/** An island kept across swaps by its `persist` id; `persistProps` keeps its old props. */
export interface IslandPersist {
  persist?: string
  persistProps?: boolean
}

/** A library of `experimental.islandLibraries`. */
export type IslandLibraryName = "react" | "preact" | "vue" | "svelte" | "solid" | "angular" | "html"

declare const LIBRARY: unique symbol

/**
 * An island of a library folder as a file outside it imports it (`#app/islands/solid/Accordion`): in the browser its island
 * reference, never its code; on the server its component, marked with its key. `Island` and `island()` take it as `component`.
 */
export interface IslandComponent<L extends IslandLibraryName = IslandLibraryName> {
  readonly [LIBRARY]?: L
}

interface Reference {
  readonly key: string
  readonly library: string
}

const references = new WeakSet<object>()

/** The default export of `.hamur/islands/<library>/<path>.ts`: island `key` of `library`, which the browser loads as its own chunk. */
export function islandReference<L extends IslandLibraryName>(key: string, library: L): IslandComponent<L> {
  const reference: Reference = Object.freeze({ key, library })
  references.add(reference)
  return reference as IslandComponent<L>
}

/** Whether `component` is an island reference, what a page's `Island` holds for a foreign island in the browser. */
export function isIslandReference(component: unknown): component is IslandComponent {
  return typeof component === "object" && component !== null && references.has(component)
}

/**
 * The attributes a page's `Island` writes in the browser for the island reference `component`, equal to the server's but the
 * server-only `uid`, `ssr` and `slot-uid`, so the page hydrates the server's element and a later render sets new `props`. On the
 * server `component` is the marked island, for a page that carries them to the browser.
 */
export function islandAttributes(
  component: IslandComponent,
  props: Record<string, unknown> = {},
  on: IslandOn = "load",
  persist: IslandPersist = {},
): Record<string, string> {
  const { key, library } = isIslandReference(component)
    ? (component as unknown as Reference)
    : { key: islandKeyOf(component), library: islandLibraryOf(component) ?? "" }
  if (!key) throw new DiagnosticError(HAMUR_E3035, { name: nameOf(component) })
  const name = key.startsWith(ISLANDS_DIR) ? key.slice(ISLANDS_DIR.length) : key
  return {
    component: `${chunkPrefix()}${key}`,
    library,
    on: directiveOf(name, on, true),
    props: propsText(name, props),
    ...persistOf(name, persist),
  }
}

/** The chunk key of an island reference, `islands/<library>/<path>`, which keys the page's element. */
export const islandReferenceKey = (component: IslandComponent): string => (component as unknown as Reference).key

/** The head rule that makes `<hamur-island>` and `<hamur-slot>`, custom elements a browser lays out as inline boxes, no box of their own. */
export const ISLAND_ELEMENTS_RULE = `${ISLAND_ELEMENT},${SLOT_ELEMENT}{display:contents}`
const ISLAND_ELEMENTS_STYLE = { style: [{ key: "hamur-elements", innerHTML: ISLAND_ELEMENTS_RULE }] }

const connected = new WeakSet<object>()
const styled = new WeakSet<object>()
const serverIslands = new WeakMap<AppContext, Element[]>()

/** The client entry, before the page hydrates: the island elements the server wrote under `root`, for the islands runtime. */
export function readServerIslands(app: AppContext, root: ParentNode): void {
  serverIslands.set(app, [...root.querySelectorAll(`${ISLAND_ELEMENT}[ssr]`)])
}

/**
 * Loads the islands runtime of a fully hydrated page once per app and defines `<hamur-island>` with `app` as every foreign island's
 * app. The client entry calls it when the document holds an island, each adapter's `Island` when it first mounts. It imports the
 * runtime through `__<appId>_import`, which the chunk graph installs, or `hamur dev`'s client entry, else by its specifier. A page
 * whose client entry waits for an event gives a function that starts it, called when the first island hydrates; its server wrote
 * the style. After a failed import the next call loads it again.
 */
export function connectIslands(app: AppContext | (() => Promise<AppContext>)): void {
  if (typeof document === "undefined" || connected.has(app)) return
  connected.add(app)
  // An island page's app may hold no head; the server wrote the style with the page's islands.
  if (typeof app !== "function" && !styled.has(app) && peekPart("head")) {
    styled.add(app)
    app.head.push(ISLAND_ELEMENTS_STYLE, { layer: "base" })
  }
  const specifier = `${chunkPrefix()}islands-runtime`
  const load = (globalThis as Record<string, unknown>)[appGlobal("_import")] as
    ((specifier: string) => Promise<unknown>) | undefined
  const loading = load ? load(specifier) : import(/* @hamur-ignore */ specifier)
  loading
    .then(
      (runtime) =>
        (runtime as { defineIslands(options: { app: typeof app; server: readonly Element[] }): void }).defineIslands({
          app,
          server: (typeof app !== "function" && serverIslands.get(app)) || [],
        }),
      (error: unknown) => {
        connected.delete(app)
        throw error
      },
    )
    .catch((error: unknown) => logClient("error", error))
}

const ISLANDS_DIR = "islands/"
const NAMED: ReadonlySet<string> = new Set(["load", "idle", "visible", "interaction", "only"])
const keys = new WeakMap<object, { key: string; library?: string; entry?: { renderComponent?: RenderComponent } }>()

/**
 * Marks `component`, the default export of an `app/islands/` file in the server bundle, with its chunk key and, for a second-library
 * island, its library and that library's server entry, which only the modules of its islands import.
 */
export function markIsland<T>(
  component: T,
  key: string,
  library?: string,
  entry?: { renderComponent?: RenderComponent },
): T {
  if ((typeof component === "function" || typeof component === "object") && component !== null)
    keys.set(component, { key, ...(library ? { library } : {}), ...(entry ? { entry } : {}) })
  return component
}

const referencesOnly = new WeakSet<object>()

const withoutCode = (name: string, rendered: string) => new DiagnosticError(HAMUR_E3075, { name, rendered })

/**
 * The default export of an island's reference module in the server bundle, which the build writes for an island whose every
 * use it read is `on="only"`: a function that throws when a library calls it, which `markIsland` marks with its key and library.
 */
export function referenceOnly(key: string): () => never {
  const name = key.startsWith(ISLANDS_DIR) ? key.slice(ISLANDS_DIR.length) : key
  const reference = (): never => {
    throw withoutCode(name, "as a component")
  }
  referencesOnly.add(reference)
  return reference
}

/** The chunk key the server bundle marked `component` with, or `undefined` for a component from outside `app/islands/`. */
export function islandKeyOf(component: unknown): string | undefined {
  return (typeof component === "function" || typeof component === "object") && component !== null
    ? keys.get(component)?.key
    : undefined
}

/** The second library `component` was marked with, or `undefined` for an island of the app's own adapter. */
export function islandLibraryOf(component: unknown): string | undefined {
  return (typeof component === "function" || typeof component === "object") && component !== null
    ? keys.get(component)?.library
    : undefined
}

type RenderComponent = (
  component: unknown,
  props: Record<string, unknown>,
  ctx: ComponentRenderContext,
) => Promise<{ html: string; head?: string }>

/** One island of the page as `Island` writes it: the element's attributes and the HTML its own root renders. */
export interface IslandRender {
  uid: string
  attributes: Record<string, string>
  /** The HTML its own root renders; absent for `on: "only"`, whose element holds the adapter's `fallback` instead. */
  html?: Promise<string>
}

/** An island's children as the page's adapter renders them: a component of its library and its props, rendered as a root of its own. */
export interface IslandSlot {
  component: unknown
  props?: Record<string, unknown>
}

/** What an island page's render needs besides its app: the props reach the HTML, so they pass the payload's checks. */
export interface IslandPageOptions {
  /** The page file, from `app/` on, for the message of a component outside `app/islands/`. */
  file: string
  library: string
  render: RenderComponent
  context: Omit<ComponentRenderContext, "idPrefix">
  /** The request's taint check, as the payload's serializer runs it. */
  taint?: TaintCheck
  /** Dev: the payload's check of each props text for a private runtime config value. */
  checkText?: (text: string) => void
  /** The names of the directives modules added with `addIslandDirective`. */
  directives?: readonly string[]
  /** A fully hydrated page: only islands of another library render there. */
  full?: boolean
}

interface IslandPage extends IslandPageOptions {
  /** The page's head holds `ISLAND_ELEMENTS_RULE`. */
  styled?: boolean
  /** An island's own render resolved a `Link` target (`noteIslandLink`). */
  linked?: boolean
  uids: Map<string, string>
  /** `persist` id → the `uid` of the island that holds it. */
  persisted?: Map<string, string>
  rendered: Map<string, IslandRender>
  heads: string[]
}

const pages = new WeakMap<AppContext, IslandPage>()

/** The render of `app` is an island page's, or with `full` a fully hydrated page's that may hold foreign islands; each `Island` renders through its library's `renderComponent`. */
export function beginIslandPage(app: AppContext, page: IslandPageOptions): void {
  pages.set(app, { ...page, uids: new Map(), rendered: new Map(), heads: [] })
}

/**
 * The islands an island page's render wrote and the directive modules they use, as chunk keys in render order;
 * `lazy` the keys of islands whose every use waits for a directive, whose JS the document does not preload; the head their
 * roots returned; `only` the library of each `on="only"` island, whose markup the server never saw; and `linked`, whether an
 * island's own render resolved a `Link`, always `true` where the server has no island scope. `undefined` on any other page.
 */
export function renderedIslands(
  app: AppContext,
): { keys: string[]; lazy: string[]; head: string[]; only: string[]; linked: boolean } | undefined {
  const page = pages.get(app)
  if (!page) return undefined
  const found = new Set<string>()
  const eager = new Set<string>()
  const only = new Set<string>()
  for (const island of page.rendered.values()) {
    const key = island.attributes.component!.slice(chunkPrefix().length)
    const on = island.attributes.on!
    found.add(key)
    const library = island.attributes.library
    const libraryKey = library ? `${LIBRARY_CHUNKS}${library}` : undefined
    if (libraryKey) found.add(libraryKey)
    if (on === "only" && library) only.add(library)
    if (on === "load" || on === "only") {
      eager.add(key)
      if (libraryKey) eager.add(libraryKey)
      continue
    }
    const directive = `${DIRECTIVE_CHUNKS}${on.split(":", 1)[0]}`
    found.add(directive)
    eager.add(directive)
  }
  return {
    keys: [...found],
    lazy: [...found].filter((key) => !eager.has(key)),
    head: page.heads,
    only: [...only],
    linked: page.linked === true,
  }
}

const nameOf = (component: unknown): string => {
  const named = component as { displayName?: unknown; name?: unknown } | null
  return typeof named?.displayName === "string"
    ? named.displayName
    : typeof named?.name === "string" && named.name
      ? named.name
      : "component"
}

function propsText(name: string, props: Record<string, unknown>, taint?: TaintCheck): string {
  try {
    return stringify(props, "props", undefined, undefined, taint)
  } catch (error) {
    if (!(error instanceof TypeError) && (error as { code?: unknown }).code !== "HAMUR_E2481") throw error
  }
  for (const key of Object.keys(props)) {
    try {
      stringify(props[key], "props")
    } catch {
      throw new DiagnosticError(HAMUR_E3030, { part: `prop ${JSON.stringify(key)}`, name })
    }
  }
  throw new DiagnosticError(HAMUR_E3030, { part: "props", name })
}

const shown = (value: unknown): string => {
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}

/**
 * The `on` attribute of island `name`: a hydration trigger but `"never"`, `"only"`, or a directive in `added`,
 * whose options follow `<name>:` as the serializer's text.
 */
function directiveOf(name: string, on: unknown, added: readonly string[] | true): string {
  const adds = (key: string) => added === true || added.includes(key)
  const extra = added === true ? [] : [...added]
  const forms = () => `${[...NAMED, ...extra].join(", ")}, { media } or { time }`
  if (on === "never") throw new DiagnosticError(HAMUR_E3031, { name, value: shown(on), forms: forms() })
  if (typeof on === "string") {
    if (NAMED.has(on) || adds(on)) return on
    throw new DiagnosticError(HAMUR_E3031, { name, value: shown(on), forms: forms() })
  }
  const entries = on !== null && typeof on === "object" && !Array.isArray(on) ? Object.entries(on) : []
  const key = entries.length === 1 ? entries[0]?.[0] : undefined
  const value = entries[0]?.[1]
  if (key !== undefined && key !== "media" && key !== "time" && !NAMED.has(key) && key !== "never" && adds(key)) {
    if (value === undefined) return key
    try {
      return `${key}:${stringify(value, "options")}`
    } catch {
      throw new DiagnosticError(HAMUR_E3030, { part: `on.${key} options`, name })
    }
  }
  if (key === "media") {
    if (typeof value === "string") return `media:${value}`
    throw new DiagnosticError(HAMUR_E3032, { name, value: shown(value) })
  }
  if (key === "time") {
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) return `time:${value}`
    throw new DiagnosticError(HAMUR_E3028, {
      name: `Island ${name}`,
      value: typeof value === "number" ? value : shown(value),
    })
  }
  if (key !== undefined && !NAMED.has(key) && key !== "never")
    throw new DiagnosticError(HAMUR_E3031, { name, value: shown(key), forms: forms() })
  throw new DiagnosticError(HAMUR_E3031, { name, value: shown(on), forms: forms() })
}

/** The `persist` and `persist-props` attributes of island `name`. */
function persistOf(name: string, { persist, persistProps }: IslandPersist): Record<string, string> {
  if (persist === undefined) {
    if (persistProps) throw new DiagnosticError(HAMUR_E3033, { name, reason: "persistProps needs it" })
    return {}
  }
  if (typeof persist !== "string" || persist === "")
    throw new DiagnosticError(HAMUR_E3033, { name, reason: `got ${shown(persist)}` })
  return { persist, ...(persistProps ? { "persist-props": "" } : {}) }
}

/**
 * The island `component` with `props` on the island page `app` renders, `id` the library's own stable id of the `Island`, so a
 * render pass that runs it again gets the same `uid` (`i<n>` in render order) and the same render. The props go through the
 * serializer and the root renders with what the browser parses of them. `on` is an island directive; with `"only"` nothing
 * renders here and the element carries no `ssr`. `slot` renders the island's children first, as a root of its own, and the island
 * gets their HTML as `slots.default`. `persist` names the island across swaps; one id is one island of the page.
 */
export function renderIsland(
  app: AppContext,
  id: string,
  component: unknown,
  props: Record<string, unknown> = {},
  on: IslandOn = "load",
  slot?: IslandSlot,
  persist: IslandPersist = {},
): IslandRender {
  const page = pages.get(app)
  const key = islandKeyOf(component)
  const name = key?.startsWith(ISLANDS_DIR) ? key.slice(ISLANDS_DIR.length) : nameOf(component)
  if (!page) throw new DiagnosticError(HAMUR_E3034, { name })
  if (!key) throw new DiagnosticError(HAMUR_E3035, { name: page.file ? `component of ${page.file}` : name })
  if (!page.styled) {
    page.styled = true
    app.head.push(ISLAND_ELEMENTS_STYLE, { layer: "base", server: true })
  }
  const trigger = directiveOf(name, on, page.directives ?? [])
  if (slot && trigger === "only") throw new DiagnosticError(HAMUR_E3036, { name })
  const kept = persistOf(name, persist)
  const text = propsText(name, props, page.taint)
  page.checkText?.(text)
  let uid = page.uids.get(id)
  if (uid === undefined) page.uids.set(id, (uid = `i${page.uids.size}`))
  if (kept.persist !== undefined) {
    const persisted = (page.persisted ??= new Map())
    const holder = persisted.get(kept.persist)
    if (holder !== undefined && holder !== uid)
      throw new DiagnosticError(HAMUR_E3037, { id: JSON.stringify(kept.persist) })
    persisted.set(kept.persist, uid)
  }
  const cacheKey = `${uid}\0${key}\0${trigger}\0${text}\0${kept.persist ?? ""}\0${"persist-props" in kept}`
  const cached = page.rendered.get(cacheKey)
  if (cached) return cached
  const library = islandLibraryOf(component) ?? page.library
  if (page.full && library === page.library) throw new DiagnosticError(HAMUR_E3034, { name })
  const entry =
    typeof component === "function" || (typeof component === "object" && component !== null)
      ? keys.get(component)?.entry
      : undefined
  const reference = referencesOnly.has(component as object)
  if (trigger !== "only" && reference) throw withoutCode(name, `with on="${trigger}"`)
  const render = reference ? undefined : library === page.library ? page.render : entry?.renderComponent?.bind(entry)
  if (!render && !reference) throw new DiagnosticError(HAMUR_E3038, { name, library })
  const attributes: Record<string, string> = {
    uid,
    component: `${chunkPrefix()}${key}`,
    library,
    on: trigger,
    props: text,
  }
  const island: IslandRender = { uid, attributes }
  if (render && trigger !== "only") {
    const rendered = ({ html, head }: { html: string; head?: string }) => {
      if (head && !page.heads.includes(head)) page.heads.push(head)
      return html
    }
    // The children's root takes `s<uid>`, so none of its ids or hydration keys start with the island's own `uid`.
    const draw = render
    const scope = islandScope()
    if (!scope) page.linked = true
    const drawn = (slots?: { default: string }) =>
      draw(component, parse(text) as Record<string, unknown>, {
        ...page.context,
        idPrefix: uid,
        ...(slots ? { slots } : {}),
      })
    const own = (slots?: { default: string }) =>
      (scope ? scope.run(page, () => drawn(slots)) : drawn(slots)).then(rendered)
    const html = slot
      ? page
          .render(slot.component, slot.props ?? {}, { ...page.context, idPrefix: `s${uid}` })
          .then(rendered)
          .then((slotHTML) => own({ default: slotHTML }))
      : own()
    html.catch(() => {})
    attributes.ssr = ""
    if (slot) attributes[SLOT_UID] = `s${uid}`
    island.html = html
  }
  if (kept.persist !== undefined) Object.assign(attributes, kept)
  page.rendered.set(cacheKey, island)
  return island
}
