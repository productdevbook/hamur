import { PageError, type Driver } from "./driver.ts"

export interface WebViewOptions {
  width: number
  height: number
  /** The DevTools WebSocket URL of the Chrome the test started; `"webkit"` takes none. */
  url?: string
}

const domClick = (selector: string) => `(() => {
  const element = document.querySelector(${JSON.stringify(selector)});
  if (!element) throw new Error("no element");
  element.scrollIntoView({ block: "center", inline: "center" });
  element.click();
  return true;
})()`

let webkitStarted = false

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** A test page on `Bun.WebView`; the first `navigate` (to `about:blank`) starts the browser and its DevTools session. */
export async function openWebView(kind: "chrome" | "webkit", options: WebViewOptions): Promise<Driver> {
  const backend: Bun.WebView.Backend = kind === "chrome" ? { type: "chrome", url: options.url! } : "webkit"
  const view = new Bun.WebView({ width: options.width, height: options.height, backend })
  if (kind === "webkit") webkitStarted = true
  try {
    await view.navigate("about:blank")
  } catch (error) {
    view.close()
    throw error
  }
  // A view runs one evaluate (and one DevTools command) at a time and throws on a second.
  let tail: Promise<unknown> = Promise.resolve()
  const queued = <T>(work: () => Promise<T>): Promise<T> => {
    const run = tail.then(work)
    tail = run.catch(() => undefined)
    return run
  }
  return {
    backend: kind,
    navigate: (url) => view.navigate(url),
    evaluate: (expression) =>
      queued(() => view.evaluate(expression)).catch((error: unknown) => {
        throw new PageError(message(error))
      }),
    // On webkit the view's native click resolved without the link's handler running (macOS CI), so the element is clicked in the page.
    click: (selector, timeout) =>
      kind === "chrome"
        ? view.click(selector, { timeout })
        : queued(() => view.evaluate(domClick(selector))).then(() => undefined),
    insertText: (text) => view.type(text),
    press: (key, modifiers) => view.press(key, { modifiers }),
    reload: () => view.reload(),
    screenshot: (format, quality) => view.screenshot({ format, ...(quality === undefined ? {} : { quality }) }),
    ...(kind === "chrome"
      ? {
          send: (method: string, params?: Record<string, unknown>) => queued(() => view.cdp(method, params)),
          on: (event: string, listener: (params: any) => void) =>
            view.addEventListener(event, (dispatched: Event) => listener((dispatched as MessageEvent).data)),
        }
      : {}),
    close: async () => view.close(),
  }
}

/** Kills the WebKit host of this process; a Chrome the test started is closed through its own handle. */
export function closeWebViews(): void {
  webkitStarted = false
  if (typeof Bun !== "undefined" && typeof Bun.WebView === "function") Bun.WebView.closeAll()
}

/**
 * `closeWebViews()` reports the host's exit later, and the report rejects every call pending on any view, one opened in between included.
 * A call left pending on a view of the old host settles with that report; a new host is safe to start after it.
 */
export async function stopWebViews(): Promise<void> {
  let exited: Promise<unknown> | undefined
  if (webkitStarted) {
    try {
      const view = new Bun.WebView({ width: 1, height: 1, backend: "webkit" })
      await view.navigate("about:blank")
      exited = view.evaluate("new Promise(() => {})").catch(() => undefined)
    } catch {}
  }
  closeWebViews()
  await exited
}
