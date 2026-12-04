import { logClient } from "../app/client-log.ts"
import { trustedHTML } from "../app/trusted.ts"
import { unforwarded } from "../runtime/dev-console.ts"
import { showHydrationMismatch } from "../runtime/overlay.ts"
import { HYDRATION_MARKUP_MAX, HYDRATION_REASON_MAX, type HydrationMismatch } from "../shared/hydration.ts"
import { appGlobal } from "../shared/app-id.ts"

/** The `window` counter of the reports of this page. */
export const HYDRATION_COUNTER = appGlobal("_hydration")

const QUEUED = 50
const TEXT = 3
const ELEMENT = 1

interface Sink {
  mode: "overlay" | "console"
  editor?: string
  send(text: string): void
}

let sink: Sink | undefined
let routeName: () => string | undefined = () => undefined
const seen = new Set<string>()
const reports: HydrationMismatch[] = []
const listeners = new Set<(report: HydrationMismatch) => void>()

/** The reports of this page, oldest first (the page hook's `hydration()`). */
export function hydrationReports(): HydrationMismatch[] {
  return [...reports]
}

/** Calls `fn` with each report from now on; returns the function that stops it. */
export function onHydration(fn: (report: HydrationMismatch) => void): () => void {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

/** The page hook hands the reporter the name of the route on screen. */
export function setHydrationRoute(read: () => string | undefined): void {
  routeName = read
}

/**
 * The generated dev client entry turns the reports on when `devServer.hydrationMismatch` is not `false`. `send`
 * returns false while the reload socket is not open; up to `QUEUED` messages wait for `flush`.
 */
export function installHydrationReport(
  mode: "overlay" | "console",
  editor: string | undefined,
  send: (text: string) => boolean,
): { flush(): void } {
  const queue: string[] = []
  const flush = () => {
    while (queue.length && send(queue[0]!)) queue.shift()
  }
  sink = {
    mode,
    ...(editor === undefined ? {} : { editor }),
    send(text) {
      flush()
      if (queue.length === 0 && send(text)) return
      queue.push(text)
      if (queue.length > QUEUED) queue.shift()
    },
  }
  ;(globalThis as Record<string, unknown>)[HYDRATION_COUNTER] = 0
  return { flush }
}

const cut = (text: string) => (text.length > HYDRATION_MARKUP_MAX ? `${text.slice(0, HYDRATION_MARKUP_MAX)}…` : text)

/**
 * Reports one hydration mismatch, once per component and path in this page: a `[hamur] hydration mismatch in
 * <component> at <path>` line in the browser console, the `hydration` message the terminal prints, `window.__hamur_hydration`,
 * and with `"overlay"` the hydration panel. Nothing happens outside `hamur dev` or with `devServer.hydrationMismatch: false`.
 */
export function reportHydrationMismatch(report: HydrationMismatch): void {
  if (!sink) return
  const key = `${report.component}\0${report.path}`
  if (seen.has(key)) return
  seen.add(key)
  const route = report.route ?? routeName()
  const full: HydrationMismatch = {
    component: report.component,
    path: report.path,
    server: cut(report.server),
    client: cut(report.client),
    ...(report.file === undefined ? {} : { file: report.file }),
    ...(report.reason ? { reason: report.reason.slice(0, HYDRATION_REASON_MAX) } : {}),
    ...(route ? { route } : {}),
  }
  reports.push(full)
  const store = globalThis as Record<string, unknown>
  const count = store[HYDRATION_COUNTER]
  store[HYDRATION_COUNTER] = (typeof count === "number" ? count : 0) + 1
  unforwarded(() =>
    logClient(
      "warn",
      `[hamur] hydration mismatch in ${full.component} at ${full.path}${full.reason ? ` · ${full.reason}` : ""}`,
    ),
  )
  sink.send(JSON.stringify({ type: "hydration", ...full }))
  if (sink.mode === "overlay") showHydrationMismatch(full, sink.editor)
  for (const listener of [...listeners]) {
    try {
      listener(full)
    } catch {}
  }
}

/** The markup `html` as the children of a `div` in an inert template, so nothing in it loads or runs. */
function parse(html: string): Element {
  const template = document.createElement("template")
  template.innerHTML = trustedHTML(`<div>${html}</div>`) as string
  return template.content.firstElementChild!
}

/** The element children and the text between them, comments skipped and whitespace collapsed; a script never counts. */
function items(parent: Element): Array<Element | string> {
  const out: Array<Element | string> = []
  let text = ""
  const flush = () => {
    const value = text.replace(/\s+/g, " ").trim()
    if (value) out.push(value)
    text = ""
  }
  for (const node of Array.from(parent.childNodes)) {
    if (node.nodeType === TEXT) text += node.nodeValue ?? ""
    else if (node.nodeType === ELEMENT && (node as Element).localName !== "script") {
      flush()
      out.push(node as Element)
    }
  }
  flush()
  return out
}

// A style set through the CSSOM serializes as `top: 0px;` where the server wrote `top:0`; both are read back through it.
const attributes = (element: Element) =>
  Array.from(
    element.attributes,
    ({ name, value }) => `${name}=${name === "style" ? ((element as HTMLElement).style?.cssText ?? value) : value}`,
  )
    .sort()
    .join("\n")

function step(element: Element): string {
  const same = Array.from(element.parentElement?.children ?? []).filter(
    (child) => child.localName === element.localName,
  )
  return same.length > 1 ? `${element.localName}:nth-of-type(${same.indexOf(element) + 1})` : element.localName
}

interface Difference {
  path: string
  server: Element
  client: Element
}

function differ(server: Element, client: Element, path: string): Difference | undefined {
  const a = items(server)
  const b = items(client)
  if (a.length !== b.length) return { path, server, client }
  for (let index = 0; index < a.length; index++) {
    const x = a[index]!
    const y = b[index]!
    if (typeof x === "string" || typeof y === "string") {
      if (x !== y) return { path, server, client }
      continue
    }
    if (x.localName !== y.localName) return { path, server, client }
    const inner = `${path} > ${step(y)}`
    if (attributes(x) !== attributes(y)) return { path: inner, server: x, client: y }
    const found = differ(x, y, inner)
    if (found) return found
  }
  return undefined
}

/** `#<id>` of the app root, or its tag without an id. */
const rootPath = (root: Element) => (root.id ? `#${root.id}` : root.localName)

/** The library named the differing element: its counterpart in the server markup, found by tag and position among its kind. */
function nodeDifference(
  root: Element,
  server: string,
  node: Element,
): Omit<HydrationMismatch, "component" | "route"> | undefined {
  if (node === root || !root.contains(node)) return undefined
  const chain: Element[] = []
  for (let current: Element | null = node; current && current !== root; current = current.parentElement)
    chain.unshift(current)
  let found: Element | undefined = parse(server)
  for (const element of chain) {
    const same = Array.from(element.parentElement!.children).filter((child) => child.localName === element.localName)
    found = Array.from(found.children).filter((child) => child.localName === element.localName)[same.indexOf(element)]
    if (!found) return undefined
  }
  if (found.outerHTML === node.outerHTML) return undefined
  const file = node.closest("[data-hamur-src]")?.getAttribute("data-hamur-src") ?? undefined
  return {
    path: [rootPath(root), ...chain.map(step)].join(" > "),
    server: found.outerHTML,
    client: node.outerHTML,
    ...(file ? { file } : {}),
  }
}

/**
 * The first node where `client` differs from `server`, both the inner markup of `root`: its path from the root, the
 * markup of that node on each side, and `file` from the nearest `data-hamur-src`. Comments, scripts and whitespace do not count.
 */
export function hydrationDifference(
  root: Element,
  server: string,
  client: string,
): Omit<HydrationMismatch, "component" | "route"> | undefined {
  if (server === client) return undefined
  const found = differ(parse(server), parse(client), rootPath(root))
  if (!found) return undefined
  const markup = (element: Element) => (element.parentElement === null ? element.innerHTML : element.outerHTML)
  const file = found.client.closest("[data-hamur-src]")?.getAttribute("data-hamur-src") ?? undefined
  return { path: found.path, server: markup(found.server), client: markup(found.client), ...(file ? { file } : {}) }
}

export interface HydrationSnapshot {
  /** Whether reports are on: `false` before `installHydrationReport` and with `devServer.hydrationMismatch: false`. */
  readonly active: boolean
  /**
   * Reports the first difference between the markup saved at the snapshot and `client` (the root's markup now by default) for
   * `component`, the route name when it is `undefined`. With `signalled`, the library said the hydration failed: the whole root
   * is reported when the markups agree. `node` is the element the library said differs: it is reported, with its counterpart in
   * the server markup, when that is found. Returns whether it reported.
   */
  compare(component?: string, client?: string, signalled?: boolean, node?: Element): boolean
}

/**
 * Saves the server markup of `root` before the library hydrates it, or `server` when the adapter gives the markup the
 * client must render there; nothing is saved or compared while the reports are off.
 */
export function snapshotHydration(root: Element, server?: string): HydrationSnapshot {
  if (!sink) return { active: false, compare: () => false }
  const saved = server ?? root.innerHTML
  return {
    active: true,
    compare(component, client = root.innerHTML, signalled = false, node) {
      const found =
        (node ? nodeDifference(root, saved, node) : undefined) ??
        hydrationDifference(root, saved, client) ??
        (signalled ? { path: rootPath(root), server: saved, client } : undefined)
      if (!found) return false
      reportHydrationMismatch({ component: component || routeName() || "app", ...found })
      return true
    },
  }
}
