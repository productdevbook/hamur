import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { existsSync } from "node:fs"
import { resolve } from "node:path"
import type { LayoutMap, LazyRoute } from "../app/routes.ts"
import type { RenderedPage, RenderPageOptions } from "../runtime/handler.ts"
import { markFullRender } from "../shared/prerender.ts"
import { underBase } from "./app.ts"
import { isRouteStub } from "./route-stub.ts"
import { renders, testRoot, testTarget, type RenderOverrides } from "./render-store.ts"

export interface RenderPageTestOptions {
  /**
   * The values of the matched page's reads by name, those of its layout and its slots too; a read it names does not run, one it leaves
   * out does. For a page with a `load`, the result of that `load`, which does not run.
   */
  data?: unknown
  /** `useState` values before the render. */
  state?: Record<string, unknown>
  /** Merged over the app's runtime config for this render. */
  runtimeConfig?: Record<string, unknown>
  headers?: HeadersInit
}

export interface RenderedTestPage {
  status: number
  headers: Headers
  /** The whole document. */
  html: string
  /** The text between `<head>` and `</head>`. */
  head: string
  payload: unknown
  /** A redirect answer's `Location`; `html` is `""` then. */
  redirect?: string
  /** The value the render threw, as thrown; `html` is the app's error page. Absent when nothing was caught. */
  error?: unknown
}

export interface RenderComponentOptions {
  props?: Record<string, unknown>
  /** Path, query and hash of `useRoute()`; `"/"` by default. */
  route?: string
  params?: Record<string, string | string[]>
  state?: Record<string, unknown>
  runtimeConfig?: Record<string, unknown>
}

export interface RenderedComponent {
  /** 200, or the status of the error page the render ended in; an error page with no app root element is `html` whole. */
  status: number
  /** The inner HTML of `#<app.rootId>`. */
  html: string
  head: string
  /** The value the render threw, as thrown; `html` is the app's error page. Absent when nothing was caught. */
  error?: unknown
}

function componentResult(rendered: RenderedPage, rootTag: string, rootId: string): RenderedComponent {
  const inner = innerOf(rendered.html, rootTag, rootId)
  const whole = inner === undefined && "error" in rendered
  return {
    status: rendered.status,
    html: whole ? rendered.html : (inner ?? ""),
    head: headOf(rendered.html),
    ...("error" in rendered ? { error: rendered.error } : {}),
  }
}

interface ServerEntry {
  renderPage(request: Request, options?: RenderPageOptions): Promise<RenderedPage>
}

const ORIGIN = "http://localhost"
const shown = (value: unknown) => (typeof value === "string" ? JSON.stringify(value) : String(value))
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** The source place needs Bun's module loader under `bun test`, and renders only on the server target. */
function checkPlace(name: string): void {
  if (typeof Bun === "undefined" || process.env.VITEST)
    throw new DiagnosticError("HAMUR_E1330", diagnostic("HAMUR_E1330", { subject: `hamur/test: ${name}`, advice: "" }))
  if (testTarget() === "client")
    throw new DiagnosticError(
      "HAMUR_E1344",
      diagnostic("HAMUR_E1344", {
        subject: name,
        problem: 'renders on the server; unset HAMUR_TEST_TARGET or set it to "server"',
      }),
    )
}

async function testLoader() {
  const { useTestLoader } = await import("./loader.ts")
  return useTestLoader()
}

function headOf(html: string): string {
  return /<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(html)?.[1] ?? ""
}

/** The inner HTML of the element `<tag id="id">`, nested elements of the same tag counted. */
function innerOf(html: string, tag: string, id: string): string | undefined {
  const open = new RegExp(`<${escape(tag)}\\b[^>]*\\bid=(["'])${escape(id)}\\1[^>]*>`, "i").exec(html)
  if (!open) return undefined
  const start = open.index + open[0].length
  const tags = new RegExp(`<(/?)${escape(tag)}\\b[^>]*>`, "gi")
  tags.lastIndex = start
  let depth = 1
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[1] ? -1 : 1
    if (depth === 0) return html.slice(start, match.index)
  }
  return html.slice(start)
}

/** The route pattern of `pathname` with each of `params` in the segments that hold its value. */
function componentPath(pathname: string, params: Record<string, string | string[]> = {}): string {
  const segments = pathname.split("/")
  const value = (segment: string) => {
    try {
      return decodeURIComponent(segment)
    } catch {
      return segment
    }
  }
  for (const [name, param] of Object.entries(params)) {
    const values = typeof param === "string" ? [param] : param
    const at = segments.findIndex(
      (_, index) =>
        index > 0 &&
        values.length > 0 &&
        values.every(
          (item, offset) => segments[index + offset] !== undefined && value(segments[index + offset]!) === item,
        ),
    )
    if (at === -1)
      throw new DiagnosticError(
        "HAMUR_E1344",
        diagnostic("HAMUR_E1344", {
          subject: `renderComponent params.${name}`,
          problem: `is not a segment of route ${JSON.stringify(pathname)}`,
        }),
      )
    segments.splice(at, values.length, typeof param === "string" ? `:${name}` : `**:${name}`)
  }
  return segments.join("/")
}

/** Renders `path` through the test preload's server entry, in this process, from the app's source. */
export async function renderPage(path: string, options: RenderPageTestOptions = {}): Promise<RenderedTestPage> {
  // The render takes these promises only after the app has loaded, and Bun fails a test for a rejection nobody handles by then.
  for (const value of Object.values<unknown>(Object(options.data))) if (value instanceof Promise) value.catch(() => {})
  checkPlace("renderPage")
  const loader = await testLoader()
  const entry = await loader.load<ServerEntry>("#hamur/server-entry")
  const { baseURL } = loader.hamur.options.app
  const url = new URL(underBase(baseURL, path), ORIGIN)
  const overrides: RenderOverrides = {
    ...(options.state ? { state: options.state } : {}),
    ...(options.runtimeConfig ? { runtimeConfig: options.runtimeConfig } : {}),
  }
  const { pathname } = new URL(path, ORIGIN)
  let checkReads: (() => void) | undefined
  if (options.data !== undefined) {
    const app = await import("./render-app.ts")
    const routes = (await loader.load<{ default: LazyRoute[] }>("#hamur/routes")).default
    const match = app.matchedPage(routes, url.pathname, baseURL)
    const page = match?.chain.at(-1)
    if (match && page) {
      if (await app.hasLoad(page)) overrides.data = { route: page.name, value: options.data }
      else {
        const layouts = (await loader.load<{ default: LayoutMap }>("#hamur/layouts")).default
        const given = await app.givenReads(match, url, layouts, options.data, pathname)
        overrides.reads = given
        checkReads = () => app.checkTaken(given, pathname)
      }
    }
  }
  const request = new Request(url, options.headers ? { headers: options.headers } : {})
  const rendered = await renders.run(overrides, () => entry.renderPage(request))
  const { serverRendered } = (rendered.payload ?? {}) as { serverRendered?: boolean }
  if (serverRendered && rendered.error === undefined && rendered.redirect === undefined) checkReads?.()
  return {
    status: rendered.status,
    headers: rendered.headers,
    html: rendered.html,
    head: headOf(rendered.html),
    payload: rendered.payload,
    ...(rendered.redirect === undefined ? {} : { redirect: rendered.redirect }),
    ...("error" in rendered ? { error: rendered.error } : {}),
  }
}

/** Renders the route of `route` in the stub's table; its loaders run in this process. */
async function renderStub(id: string, route: string, options: RenderComponentOptions): Promise<RenderedComponent> {
  const loader = await testLoader()
  const entry = await loader.load<ServerEntry>(await loader.stubEntry(id))
  const { baseURL, rootId, rootTag } = loader.hamur.options.app
  const overrides: RenderOverrides = {
    ...(options.state ? { state: options.state } : {}),
    ...(options.runtimeConfig ? { runtimeConfig: options.runtimeConfig } : {}),
  }
  const request = markFullRender(new Request(new URL(underBase(baseURL, route), ORIGIN)))
  const rendered = await renders.run(overrides, () => entry.renderPage(request))
  return componentResult(rendered, rootTag, rootId)
}

/** Renders one component as the page of `route`, with no layout and no app root, once its async data settled. */
export async function renderComponent(
  component: unknown,
  options: RenderComponentOptions = {},
): Promise<RenderedComponent> {
  checkPlace("renderComponent")
  const stub = isRouteStub(component) ? component : undefined
  const route: unknown = options.route ?? stub?.initialURL ?? "/"
  if (typeof route !== "string" || !route.startsWith("/"))
    throw new DiagnosticError(
      "HAMUR_E1342",
      diagnostic("HAMUR_E1342", {
        subject: "renderComponent route",
        rule: 'be a path starting with "/"',
        value: shown(route),
      }),
    )
  if (stub) return renderStub(stub.id, route, options)
  let load: () => Promise<unknown>
  if (typeof component === "string") {
    const rootDir = testRoot()
    const file = resolve(rootDir, component)
    if (!existsSync(file))
      throw new DiagnosticError(
        "HAMUR_E1341",
        diagnostic("HAMUR_E1341", {
          subject: "hamur/test: renderComponent",
          path: JSON.stringify(component),
          directory: rootDir,
        }),
      )
    load = async () => ((await import(file)) as { default?: unknown }).default
  } else if (typeof component === "function" || (typeof component === "object" && component !== null)) {
    load = async () => component
  } else {
    throw new DiagnosticError(
      "HAMUR_E1344",
      diagnostic("HAMUR_E1344", {
        subject: "renderComponent component",
        problem: `must be a module path, a component or a route stub (got ${component === null ? "null" : typeof component})`,
      }),
    )
  }
  const url = new URL(route, ORIGIN)
  const path = componentPath(url.pathname, options.params)
  const loader = await testLoader()
  const entry = await loader.load<ServerEntry>(await loader.componentEntry(path))
  const { baseURL, rootId, rootTag } = loader.hamur.options.app
  const overrides: RenderOverrides = {
    component: { load, ...(options.props ? { props: options.props } : {}) },
    ...(options.state ? { state: options.state } : {}),
    ...(options.runtimeConfig ? { runtimeConfig: options.runtimeConfig } : {}),
  }
  const request = markFullRender(new Request(new URL(underBase(baseURL, route), ORIGIN)))
  const rendered = await renders.run(overrides, () => entry.renderPage(request))
  return componentResult(rendered, rootTag, rootId)
}
