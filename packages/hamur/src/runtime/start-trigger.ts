import type { ChunkGraph } from "./preload.ts"

/** A held click and the absolute URL of its link, as `HeldClicks.stop()` returns it. */
interface Held {
  click: MouseEvent
  href: string
}

/** A file the trigger preloads once the page is idle, with its `integrity` under `build.sri`; `as: "fetch"` for the chunk graph's file, which is data and whose `fetch` checks it. */
export interface PrefetchFile {
  url: string
  integrity?: string
  as?: "fetch"
}

/**
 * The function the trigger defines as `globalThis[name]`; `clicks` is the `HeldClicks` the entry hands to `start`, `graph` the
 * trigger's read of the chunk graph, which the entry's first read takes in place of its own.
 */
export interface StartFunction {
  (): Promise<void>
  clicks: { stop(): Held | undefined }
  graph?: Promise<ChunkGraph>
}

/**
 * The inline script of a resumed document with no client entry on load: defines `globalThis[name]()`, which imports `entry` once
 * and settles with its `started`, and calls it on the first hover, focus or plain click of a link the navigator would take
 * (`decideIntercept` without the page probe), with `rootId` only inside that root. A click is decided at `window` in the
 * bubble phase, after the app's handlers on the document and on `window` ran. A back or forward to another path or query calls it too. After `load`, once the browser is idle and no resource
 * of the page finished in the last 500 ms, it adds a `modulepreload` for each of `prefetch` the document does not link yet, with
 * `crossOrigin`, its `integrity` and the script's nonce, and for a file `as: "fetch"` a `preload` with `crossorigin` always set, as the
 * `fetch` that reads it, and no `integrity`, which Chromium ignores on it with a console warning, unless the start began or the reader
 * saves data (`canAutoPrefetch`'s rule):
 * what the page loads after `load`, such as the content its visible tasks fetch, loads first. With
 * `graph`, the chunk graph's URL, it then reads the graph and adds one, in one task, for each chunk the names in the script's
 * `data-hamur-render` (a JSON array) reach through static and render imports, in the order `__hamur_render` links them and with the
 * `integrity` the import map lists: the levels of the page on screen, which its first navigation renders again. A failed import adds
 * none. The build writes this function's text, minified, into the document; it reads nothing outside itself.
 */
export function startTrigger(
  name: string,
  entry: string,
  baseURL: string,
  rootId?: string | null,
  prefetch: PrefetchFile[] = [],
  crossOrigin?: string | null,
  graph?: string | null,
): void {
  const types = ["pointerover", "focusin", "click"]
  const base = baseURL.replace(/\/+$/, "")
  let held: Held | undefined
  let started: Promise<void> | undefined
  const hrefOf = (event: Event): string | undefined => {
    // `window`, the last of the path, has a property for each element id, `matches` too.
    const anchor = (event.composedPath() as Element[]).find(
      (node) => typeof node.matches === "function" && node.matches("a[href],area[href]"),
    )
    if (!anchor) return undefined
    if (rootId != null && !document.getElementById(rootId)?.contains(anchor)) return undefined
    const target = anchor.getAttribute("target")
    if ((target && target !== "_self") || anchor.hasAttribute("download")) return undefined
    const reload = anchor.closest("[data-hamur-reload]")?.getAttribute("data-hamur-reload")
    if (reload != null && reload !== "false") return undefined
    const href = anchor.getAttribute("href")
    if (!href) return undefined
    const from = new URL(location.href)
    let url: URL
    try {
      url = new URL(href, from)
    } catch {
      return undefined
    }
    if ((url.protocol !== "http:" && url.protocol !== "https:") || url.origin !== from.origin) return undefined
    if (base !== "" && url.pathname !== base && !url.pathname.startsWith(`${base}/`)) return undefined
    if (url.pathname === from.pathname && url.search === from.search && url.hash !== "") return undefined
    if (anchor.getAttribute("rel")?.toLowerCase().split(/\s+/).includes("external")) return undefined
    return url.href
  }
  const pageOf = () => location.href.split("#")[0]
  const shown = pageOf()
  const onPop = () => {
    if (pageOf() !== shown) void start().catch(() => {})
  }
  const stop = () => {
    for (const type of types) window.removeEventListener(type, listen)
    window.removeEventListener("popstate", onPop)
  }
  const start = (() =>
    (started ??= import(entry)
      .then(
        (module: { started?: Promise<void> }) =>
          module.started ?? Promise.reject(new Error("[hamur] the app did not start")),
      )
      .then(stop, (error: unknown) => {
        stop()
        const last = held
        held = undefined
        if (last) location.assign(last.href)
        throw error
      }))) as StartFunction
  start.clicks = {
    stop() {
      stop()
      const last = held
      held = undefined
      return last
    },
  }
  function listen(event: Event): void {
    const click = event.type === "click" ? (event as MouseEvent) : undefined
    if (
      click &&
      (click.defaultPrevented || click.button !== 0 || click.metaKey || click.ctrlKey || click.shiftKey || click.altKey)
    )
      return
    const href = hrefOf(event)
    if (href === undefined) return
    if (click) {
      const path = click.composedPath()
      held = {
        click: {
          target: click.target,
          composedPath: () => path,
          button: click.button,
          metaKey: click.metaKey,
          ctrlKey: click.ctrlKey,
          shiftKey: click.shiftKey,
          altKey: click.altKey,
          defaultPrevented: click.defaultPrevented,
          preventDefault() {},
        } as unknown as MouseEvent,
        href,
      }
      click.preventDefault()
    }
    void start().catch(() => {})
  }
  ;(globalThis as unknown as Record<string, StartFunction>)[name] = start
  for (const type of types) window.addEventListener(type, listen)
  window.addEventListener("popstate", onPop)
  const connection = (
    globalThis.navigator as { connection?: { saveData?: boolean; effectiveType?: string } } | undefined
  )?.connection
  if (
    !prefetch.length ||
    connection?.saveData === true ||
    connection?.effectiveType?.includes("2g") ||
    (typeof matchMedia === "function" && matchMedia("(prefers-reduced-data: reduce)").matches)
  )
    return
  const script = document.currentScript
  const nonce = script?.nonce
  let keys: string[] = []
  try {
    const listed: unknown = JSON.parse(script?.getAttribute?.("data-hamur-render") ?? "[]")
    if (Array.isArray(listed)) keys = listed.filter((key): key is string => typeof key === "string")
  } catch {}
  let settled = 0
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        settled = Math.max(settled, (entry as PerformanceResourceTiming).responseEnd)
    }).observe({ type: "resource", buffered: true })
  } catch {}
  const preload = () => {
    if (started) return
    const quiet = settled && settled + 500 - performance.now()
    if (quiet > 0) return void setTimeout(idle, quiet)
    const linked = new Set(
      Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]'), (link) => link.href),
    )
    const add = ({ url, integrity, as }: PrefetchFile) => {
      const link = document.createElement("link")
      link.rel = as ? "preload" : "modulepreload"
      if (as) link.as = as
      link.href = url
      if (linked.has(link.href)) return
      linked.add(link.href)
      if (crossOrigin || as) link.setAttribute("crossorigin", crossOrigin || "anonymous")
      if (integrity && !as) link.integrity = integrity
      if (nonce) link.nonce = nonce
      document.head.appendChild(link)
    }
    for (const file of prefetch) add(file)
    if (!graph || !keys.length) return
    const integrity: Record<string, string> = {}
    for (const map of Array.from(document.querySelectorAll('script[type="importmap"]'))) {
      try {
        const listed = (JSON.parse(map.textContent ?? "{}") as { integrity?: Record<string, string> }).integrity
        for (const url in listed) integrity[url] ??= listed[url]!
      } catch {}
    }
    start.graph = fetch(graph, {
      mode: "cors",
      credentials: crossOrigin === "use-credentials" ? "include" : "same-origin",
      ...(integrity[graph] ? { integrity: integrity[graph] } : {}),
    }).then((response) => (response.ok ? (response.json() as Promise<ChunkGraph>) : Promise.reject()))
    start.graph.then(
      (chunks: ChunkGraph) => {
        const { keys: chunkKeys, render = {}, routes = {} } = chunks
        const mark = graph.indexOf("?")
        const query = mark < 0 ? "" : graph.slice(mark)
        const path = mark < 0 ? graph : graph.slice(0, mark)
        const folder = path.replace(path.endsWith("/entry.json") ? /[^/]+\/[^/]+\/[^/]*$/ : /[^/]*$/, "")
        const edgesOf = (at: number): number[] => [...(chunks.imports[at] ?? []), ...(render[String(at)] ?? [])]
        const rendered = new Set<number>()
        const entryAt = chunkKeys.at(-1) === "entry" ? [chunkKeys.length - 1] : []
        for (const name of [...entryAt, ...keys]) {
          const root = typeof name === "number" ? name : Object.hasOwn(routes, name) ? routes[name] : undefined
          if (root === undefined || rendered.has(root)) continue
          rendered.add(root)
          const stack: Array<[number, number]> = [[root, 0]]
          while (stack.length) {
            const top = stack[stack.length - 1]!
            const [at, next] = top
            const edges = edgesOf(at)
            if (next < edges.length) {
              top[1]++
              const to = edges[next]!
              if (to === root || rendered.has(to)) continue
              rendered.add(to)
              stack.push([to, 0])
            } else {
              stack.pop()
              if (chunkKeys[at] === "entry") continue
              const url = `${folder}${chunks.files[at]}.js${query}`
              add(integrity[url] ? { url, integrity: integrity[url] } : { url })
            }
          }
        }
      },
      () => {},
    )
  }
  const idle = () => {
    if (typeof requestIdleCallback === "function") requestIdleCallback(preload, { timeout: 3000 })
    else setTimeout(preload, 1)
  }
  if (document.readyState === "complete") idle()
  else window.addEventListener("load", idle, { once: true })
}
