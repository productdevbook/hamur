import type { ChunkGraph } from "./preload.ts"

/** A held click and the absolute URL of its link, as `HeldClicks.stop()` returns it. */
interface Held {
  click: MouseEvent
  href: string
}

/** A file the trigger preloads once the page is idle, with its `integrity` under `build.sri`. */
export interface PrefetchFile {
  url: string
  integrity?: string
}

/** The function the trigger defines as `globalThis[name]`; `clicks` is the `HeldClicks` the entry hands to `start`. */
export interface StartFunction {
  (): Promise<void>
  clicks: { stop(): Held | undefined }
}

/**
 * The inline script of a resumed document with no client entry on load: defines `globalThis[name]()`, which imports `entry` once
 * and settles with its `started`, and calls it on the first hover, focus or plain click of a link the navigator would take
 * (`decideIntercept` without the page probe), with `rootId` only inside that root. A click is decided at `window` in the
 * bubble phase, after the app's handlers on the document and on `window` ran. After `load`, once the browser is idle, it adds a
 * `modulepreload` for each of `prefetch` the document does not link yet, with `crossOrigin`, its `integrity` and the script's nonce,
 * unless the start began or the reader saves data (`canAutoPrefetch`'s rule). With `graph`, the chunk graph's URL, it then imports the
 * graph and adds one for each chunk the render keys in the script's `data-hamur-render` (a JSON array) reach through static and render
 * imports, as `__hamur_render` walks them: the page on screen's levels, which its first navigation renders again. The build writes this
 * function's text, minified, into the document; it reads nothing outside itself.
 */
export function startTrigger(
  name: string,
  entry: string,
  baseURL: string,
  rootId?: string | null,
  prefetch: PrefetchFile[] = [],
  crossOrigin?: string,
  graph?: string,
): void {
  const types = ["pointerover", "focusin", "click"]
  const base = baseURL.replace(/\/+$/, "")
  let held: Held | undefined
  let started: Promise<void> | undefined
  const hrefOf = (event: Event): string | undefined => {
    const anchor = (event.target as Element | null)?.closest?.("a[href]")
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
  const stop = () => {
    for (const type of types) window.removeEventListener(type, listen)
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
      held = {
        click: {
          target: click.target,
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
  const preload = () => {
    if (started) return
    const linked = new Set(
      Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]'), (link) => link.href),
    )
    const add = ({ url, integrity }: PrefetchFile) => {
      const link = document.createElement("link")
      link.rel = "modulepreload"
      link.href = url
      if (linked.has(link.href)) return
      linked.add(link.href)
      if (crossOrigin) link.setAttribute("crossorigin", crossOrigin)
      if (integrity) link.integrity = integrity
      if (nonce) link.nonce = nonce
      document.head.appendChild(link)
    }
    for (const file of prefetch) add(file)
    if (!graph || !keys.length) return
    import(graph).then(
      ({ default: chunks }: { default: ChunkGraph }) => {
        if (started) return
        const { render = {}, routes = {} } = chunks
        const mark = graph.indexOf("?")
        const query = mark < 0 ? "" : graph.slice(mark)
        const path = mark < 0 ? graph : graph.slice(0, mark)
        const folder = path.slice(0, path.lastIndexOf("/") + 1)
        const seen = new Set<number>()
        const stack = chunks.keys.at(-1) === "entry" ? [chunks.keys.length - 1] : []
        for (const key of keys) if (Object.hasOwn(routes, key)) stack.push(routes[key]!)
        while (stack.length) {
          const at = stack.pop()!
          if (seen.has(at)) continue
          seen.add(at)
          if (chunks.keys[at] !== "entry") add({ url: `${folder}${chunks.files[at]}.js${query}` })
          stack.push(...(chunks.imports[at] ?? []), ...(render[String(at)] ?? []))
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
