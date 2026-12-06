/** A held click and the absolute URL of its link, as `HeldClicks.stop()` returns it. */
interface Held {
  click: MouseEvent
  href: string
}

/** The function the trigger defines as `globalThis[name]`; `clicks` is the `HeldClicks` the entry hands to `start`. */
export interface StartFunction {
  (): Promise<void>
  clicks: { stop(): Held | undefined }
}

/**
 * The inline script of a resumed document with no client entry on load: defines `globalThis[name]()`, which imports `entry` once
 * and settles with its `started`, and calls it on the first hover, focus or plain click of an app link under `baseURL`.
 * The build writes this function's text, minified, into the document; it reads nothing outside itself.
 */
export function startTrigger(name: string, entry: string, baseURL: string): void {
  const types = ["pointerover", "focusin", "click"]
  const base = new URL(baseURL, location.href)
  const prefix = base.pathname.replace(/\/?$/, "/")
  let held: Held | undefined
  let started: Promise<void> | undefined
  const linkOf = (event: Event): HTMLAnchorElement | undefined => {
    const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null | undefined
    if (!anchor) return undefined
    const target = anchor.getAttribute("target")
    if ((target && target !== "_self") || anchor.hasAttribute("download")) return undefined
    const reload = anchor.closest("[data-hamur-reload]")?.getAttribute("data-hamur-reload")
    if (reload != null && reload !== "false") return undefined
    const url = new URL(anchor.getAttribute("href")!, location.href)
    return url.origin === base.origin && `${url.pathname}/`.startsWith(prefix) ? anchor : undefined
  }
  const stop = () => {
    for (const type of types) document.removeEventListener(type, listen, true)
  }
  const start = (() =>
    (started ??= import(entry)
      .then((module: { started?: Promise<void> }) => module.started)
      .then(stop, (error: unknown) => {
        stop()
        const last = held
        held = undefined
        if (last) location.assign(last.href)
        throw error
      }))) as StartFunction
  start.clicks = {
    stop() {
      const last = held
      held = undefined
      return last
    },
  }
  function listen(event: Event): void {
    const anchor = linkOf(event)
    if (!anchor) return
    if (event.type === "click") {
      const click = event as MouseEvent
      if (
        click.defaultPrevented ||
        click.button !== 0 ||
        click.metaKey ||
        click.ctrlKey ||
        click.shiftKey ||
        click.altKey
      )
        return
      click.preventDefault()
      held = {
        click: {
          target: click.target,
          button: 0,
          metaKey: false,
          ctrlKey: false,
          shiftKey: false,
          altKey: false,
          defaultPrevented: false,
          preventDefault() {},
        } as unknown as MouseEvent,
        href: new URL(anchor.getAttribute("href")!, location.href).href,
      }
    }
    void start().catch(() => {})
  }
  ;(globalThis as unknown as Record<string, StartFunction>)[name] = start
  for (const type of types) document.addEventListener(type, listen, true)
}
