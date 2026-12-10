import {
  connectIslands,
  DiagnosticError,
  ISLAND_ELEMENT,
  islandAttributes,
  isIslandReference,
  SERVER_ISLAND_ELEMENT,
  renderIsland,
  renderServerIsland,
  serverIslandProps,
  type IslandOn,
} from "hamur/adapter"
import type { ComponentRenderContext } from "hamur/adapter"
import type { AppContext } from "hamur/app"
import { currentState } from "./context.ts"
import { settledIsland } from "./island-html.ts"

/** An html island: the string it renders on the server and the function that makes it live in the browser, which may return its cleanup. */
export interface HtmlIsland<P extends object = Record<string, unknown>> {
  render(props: P): string
  hydrate(el: Element, props: P): void | (() => void)
  /** Gives the live island new props when a swap keeps it; without it the island's HTML is written again from `render` and `hydrate` runs anew. */
  update?(el: Element, props: P): void
}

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

/** The default export of a file under `app/islands/`. */
export function defineIsland<P extends object>(island: HtmlIsland<P>): HtmlIsland<P> {
  return island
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
  if (!app) throw new DiagnosticError("HAMUR_E4501", `${caller}() must be called inside a Hamur app`)
  return { app, id: scope ? `${scope.prefix}.${scope.next++}` : pageId(state!.ids) }
}

const attributesOf = (attributes: Record<string, string>): string =>
  Object.entries(attributes)
    .map(([name, value]) =>
      value === "" ? ` ${name}` : ` ${name}="${value.replace(/[&<>"]/g, (char) => ESCAPES[char]!)}"`,
    )
    .join("")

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
