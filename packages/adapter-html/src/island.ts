import {
  connectIslands,
  ISLAND_ELEMENT,
  islandAttributes,
  isIslandReference,
  SERVER_ISLAND_ELEMENT,
  renderIsland,
  renderServerIsland,
  serverIslandProps,
  type IslandOn,
  requireApp,
} from "hamur/adapter"
import type { ComponentRenderContext } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import { currentState } from "./context.ts"
import { settledIsland } from "./island-html.ts"
import type { HtmlIsland } from "./define-island.ts"
import { HAMUR_E4501 } from "./diagnostics/HAMUR_E4501.ts"

export interface IslandOptions {
  /** The island directive: when the island hydrates, `"only"` to mount it in the browser alone, or a directive a module adds; default `"load"`. */
  on?: IslandOn
  /** The island's id across swaps; a swap to a page with the same id keeps its element and state. */
  persist?: string
  /** With `persist`, a swap keeps the island's old props. */
  persistProps?: boolean
  /** What the server writes in place of the island under `on: "only"`. */
  fallback?: string
}

interface Scope {
  app: AppContext
  prefix: string
  next: number
}

export interface ServerIslandOptions {
  /** What the server writes inside the element until the browser has the island's HTML. */
  fallback?: string
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }
const counters = new WeakMap<object, number>()
let scope: Scope | undefined

function pageId(ids: object): string {
  const next = counters.get(ids) ?? 0
  counters.set(ids, next + 1)
  return String(next)
}

/** Runs `render` for the island root `ctx.idPrefix`: the islands it writes count their ids from this root, so a render done again gives them the same ones. */
export function inIslandRoot<T>(ctx: Pick<ComponentRenderContext, "app" | "idPrefix"> | undefined, render: () => T): T {
  const outer = scope
  scope = ctx ? { app: ctx.app, prefix: ctx.idPrefix, next: 0 } : outer
  try {
    return render()
  } finally {
    scope = outer
  }
}

function target(caller: string): { app: AppContext; id: string } {
  const state = scope ? undefined : currentState()
  const app = scope?.app ?? state?.app
  if (!app) requireApp(caller, HAMUR_E4501)
  return { app, id: scope ? `${scope.prefix}.${scope.next++}` : pageId(state!.ids) }
}

function attributesOf(attributes: Record<string, string>): string {
  let text = ""
  for (const name of Object.keys(attributes)) {
    const value = attributes[name]!
    text += " " + name
    if (value !== "") {
      const escaped = /[&<>]/.test(value)
        ? value.replace(/[&<>"]/g, (char) => ESCAPES[char]!)
        : value.replaceAll('"', "&quot;")
      text += `="${escaped}"`
    }
  }
  return text
}

/** An island of another library, imported from `app/islands/<library>/` by its `imports` specifier (`#app/islands/<library>/<name>`). */
export type LibraryComponent = object

/**
 * On an island page, `component` rendered as a root of its own inside `<hamur-island>` and hydrated on its own in the browser.
 * An island of a library in `experimental.islandLibraries` is rendered and hydrated by that library's adapter, on any page.
 */
export function island<P extends object>(component: HtmlIsland<P>, props?: P, options?: IslandOptions): string
export function island(component: LibraryComponent, props?: Record<string, unknown>, options?: IslandOptions): string
export function island(component: object, props?: object, options: IslandOptions = {}): string {
  const { app, id } = target("island")
  if (typeof document !== "undefined" && isIslandReference(component)) {
    connectIslands(app)
    const attributes = islandAttributes(component, (props ?? {}) as Record<string, unknown>, options.on, options)
    return `<${ISLAND_ELEMENT}${attributesOf(attributes)}></${ISLAND_ELEMENT}>`
  }
  const rendered = renderIsland(
    app,
    id,
    component,
    (props ?? {}) as Record<string, unknown>,
    options.on,
    undefined,
    options,
  )
  const body = rendered.html ? (settledIsland(rendered.html) ?? "") : (options.fallback ?? "")
  return `<${ISLAND_ELEMENT}${attributesOf(rendered.attributes)}>${body}</${ISLAND_ELEMENT}>`
}

/**
 * The server island `name` with `props`, rendered on the server in its own request: the page holds `fallback`, the core swaps the
 * answer in, and the page's own paints never see it. A browser render has no seal for the props, so the element carries them in the clear.
 */
export function serverIsland(
  name: string,
  props: Record<string, unknown> = {},
  options: ServerIslandOptions = {},
): string {
  const fallback = options.fallback ?? ""
  if (typeof document !== "undefined") {
    const attributes: Record<string, string> = { name }
    if (Object.keys(props).length) attributes.props = serverIslandProps(name, props)
    return `<${SERVER_ISLAND_ELEMENT}${attributesOf(attributes)}>${fallback}</${SERVER_ISLAND_ELEMENT}>`
  }
  const { app, id } = target("serverIsland")
  const attributes = settledIsland(renderServerIsland(app, id, name, props).attributes) ?? {}
  return `<${SERVER_ISLAND_ELEMENT}${attributesOf(attributes)}>${fallback}</${SERVER_ISLAND_ELEMENT}>`
}
